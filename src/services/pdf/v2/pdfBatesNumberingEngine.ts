import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
} from '@cantoo/pdf-lib';
import JSZip from 'jszip';
import { cloneIsolatedPdfBytes, inspectByteLength } from './pdfByteUtils';
import { loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import { serializeAndVerifyPdfV2 } from './pdfOutputIntegrity';
import { resolvePdfPageSelection } from './pdfPageRangeParser';
import {
  PdfDocumentInput,
  PdfOperationResult,
  PdfOutputFile,
  PdfPageSelection,
  PdfProcessingError,
} from './pdfTypes';
import { parsePdfColorInput } from './pdfUnicodeCanvasRenderer';
import { drawTextWithUnicodeFallback } from './pdfEditingGeometryEngine';

export type BatesNumberPositionPreset =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'custom';

export interface PdfBatesNumberingOptions {
  /** Prefix text (e.g. "CASE-2026-") */
  prefix?: string;
  /** Suffix text */
  suffix?: string;
  /** Starting sequence number (default: 1) */
  startNumber?: number;
  /** Number of digits with leading zero padding (default: 6) */
  digitPadding?: number;
  /** Optional separator between prefix, number, and suffix */
  separator?: string;
  /** Whether numbering restarts for each document when multiple PDFs are processed (default: false for continuous) */
  restartPerDocument?: boolean;
  /** Page selection / range */
  selection?: PdfPageSelection | string | number[];
  /** Position preset */
  position?: BatesNumberPositionPreset;
  /** Custom X coordinate in points */
  customX?: number;
  /** Custom Y coordinate in points */
  customY?: number;
  /** Font size in points (default: 10) */
  fontSize?: number;
  /** Font style */
  fontStyle?: 'Helvetica' | 'HelveticaBold' | 'TimesRoman' | 'Courier';
  /** Text color (hex string or rgb) */
  color?: string;
  /** Margin in points from page edges (default: 36) */
  marginPt?: number;
  /** Opacity in (0, 1] (default: 1.0) */
  opacity?: number;
  /** Custom output file name or archive name */
  outputFileName?: string;
  /** Whether to package multiple processed documents into a single ZIP archive (default: true when multiple files) */
  packageZipWhenMultiple?: boolean;
}

export interface BatesDocumentSummary {
  fileName: string;
  pageCount: number;
  startBatesNumber: string;
  endBatesNumber: string;
}

export interface PdfBatesNumberingDetails {
  canonicalId: 'pdf-bates-numbering';
  documentsProcessed: number;
  totalPagesNumbered: number;
  restartPerDocument: boolean;
  prefix: string;
  suffix: string;
  startNumber: number;
  digitPadding: number;
  documentSummaries: BatesDocumentSummary[];
  signatureWarningIssued: boolean;
  securityNote: string;
}

function stripPdfExtension(fileName: string | undefined, fallback = 'document'): string {
  if (!fileName || typeof fileName !== 'string') return fallback;
  const cleaned = fileName.trim().replace(/\.pdf$/i, '');
  return cleaned.length > 0 ? cleaned : fallback;
}

function buildErrorResult(
  resolvedCanonicalId: string,
  error: PdfProcessingError,
  startTime: number,
  inputBytes = 0,
  warnings: string[] = [],
  limitations: string[] = []
): PdfOperationResult {
  return {
    status: error.status,
    resolvedCanonicalId,
    outputFiles: [],
    summary: error.message,
    metrics: {
      inputBytes,
      outputBytes: 0,
      durationMs: Math.round((performance.now() - startTime) * 100) / 100,
    },
    warnings,
    limitations,
    error,
  };
}

function resolveBatesCoordinates(
  position: BatesNumberPositionPreset,
  pageBox: { x: number; y: number; width: number; height: number },
  marginPt: number,
  fontSize: number,
  customX?: number,
  customY?: number
): { x: number; y: number; align: 'left' | 'center' | 'right' } {
  if (position === 'custom') {
    return {
      x: customX ?? pageBox.x + marginPt,
      y: customY ?? pageBox.y + marginPt,
      align: 'left',
    };
  }

  const left = pageBox.x + marginPt;
  const right = pageBox.x + pageBox.width - marginPt;
  const center = pageBox.x + pageBox.width / 2;
  const top = pageBox.y + pageBox.height - marginPt - fontSize;
  const bottom = pageBox.y + marginPt;

  switch (position) {
    case 'top-left':
      return { x: left, y: top, align: 'left' };
    case 'top-center':
      return { x: center, y: top, align: 'center' };
    case 'top-right':
      return { x: right, y: top, align: 'right' };
    case 'bottom-left':
      return { x: left, y: bottom, align: 'left' };
    case 'bottom-center':
      return { x: center, y: bottom, align: 'center' };
    case 'bottom-right':
    default:
      return { x: right, y: bottom, align: 'right' };
  }
}

export async function batesNumberingPdfV2(
  inputs: PdfDocumentInput | PdfDocumentInput[],
  options: PdfBatesNumberingOptions = {}
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-bates-numbering';
  const fileList = Array.isArray(inputs) ? inputs : [inputs];
  const totalInputBytes = fileList.reduce((acc, f) => acc + inspectByteLength(f?.bytes), 0);

  const warnings: string[] = [
    'DIGITAL SIGNATURE WARNING: Applying Bates numbering modifies document content streams and can invalidate existing cryptographic digital signatures.',
  ];
  const limitations: string[] = [
    'Bates numbers are stamped onto selected page coordinates while preserving original searchable text, vector graphics, and page dimensions.',
  ];

  if (fileList.length === 0 || fileList.every((f) => inspectByteLength(f?.bytes) === 0)) {
    return buildErrorResult(
      canonicalId,
      createPdfProcessingError('ERR_EMPTY_FILE', 'No valid PDF files were provided for Bates numbering.'),
      startTime,
      totalInputBytes
    );
  }

  const prefix = options.prefix ?? '';
  const suffix = options.suffix ?? '';
  const startNumber = options.startNumber !== undefined ? Math.max(0, Number(options.startNumber) || 1) : 1;
  const digitPadding = options.digitPadding !== undefined ? Math.max(1, Math.min(12, Number(options.digitPadding) || 6)) : 6;
  const separator = options.separator ?? '';
  const restartPerDocument = Boolean(options.restartPerDocument);
  const position = options.position || 'bottom-right';
  const fontSize = options.fontSize !== undefined ? Math.max(4, Math.min(72, Number(options.fontSize) || 10)) : 10;
  const marginPt = options.marginPt !== undefined ? Math.max(0, Number(options.marginPt) || 36) : 36;
  const opacity = options.opacity !== undefined ? Math.max(0.05, Math.min(1, Number(options.opacity) || 1.0)) : 1.0;

  const documentSummaries: BatesDocumentSummary[] = [];
  const outputFiles: PdfOutputFile[] = [];
  let currentGlobalNumber = startNumber;
  let totalPagesNumbered = 0;

  try {
    for (let fileIdx = 0; fileIdx < fileList.length; fileIdx++) {
      const input = fileList[fileIdx];
      const bytes = input?.bytes;
      if (!bytes || inspectByteLength(bytes) === 0) continue;

      const loadRes = await loadPdfDocumentV2(input, { password: input.password });
      if (!loadRes.success || !loadRes.document) {
        if (loadRes.dispose) await loadRes.dispose();
        return buildErrorResult(
          canonicalId,
          loadRes.error || createPdfProcessingError('ERR_PDF_LOAD_FAILED'),
          startTime,
          totalInputBytes,
          warnings,
          limitations
        );
      }

      const doc = loadRes.document;
      if (loadRes.warnings?.length) warnings.push(...loadRes.warnings);

      const pages = doc.getPages();
      const pageCount = pages.length;
      const parsedSelection = resolvePdfPageSelection(options.selection, pageCount, {
        defaultToAll: true,
        allowDuplicates: false,
      });

      if (!parsedSelection.isValid || parsedSelection.error) {
        await loadRes.dispose();
        return buildErrorResult(
          canonicalId,
          parsedSelection.error || createPdfProcessingError('ERR_INVALID_PAGE_RANGE'),
          startTime,
          totalInputBytes,
          warnings,
          limitations
        );
      }

      const fontName = options.fontStyle || 'Helvetica';
      let font: PDFFont;
      try {
        font = await doc.embedFont(StandardFonts[fontName] || StandardFonts.Helvetica);
      } catch {
        font = await doc.embedFont(StandardFonts.Helvetica);
      }
      const color = parsePdfColorInput(options.color, { r: 0.1, g: 0.1, b: 0.1 });

      const docStartNumber = restartPerDocument ? startNumber : currentGlobalNumber;
      let firstBatesStr = '';
      let lastBatesStr = '';

      for (let i = 0; i < parsedSelection.pageIndices.length; i++) {
        const pageIdx = parsedSelection.pageIndices[i];
        const page = pages[pageIdx];
        const cropBox = page.getCropBox();

        const seqNum = restartPerDocument ? startNumber + i : currentGlobalNumber++;
        totalPagesNumbered++;

        const paddedNum = String(seqNum).padStart(digitPadding, '0');
        const parts = [prefix, paddedNum, suffix].filter(Boolean);
        const batesLabel = parts.join(separator);

        if (i === 0) firstBatesStr = batesLabel;
        lastBatesStr = batesLabel;

        const coords = resolveBatesCoordinates(
          position,
          cropBox,
          marginPt,
          fontSize,
          options.customX,
          options.customY
        );

        await drawTextWithUnicodeFallback({
          doc,
          page,
          font,
          text: batesLabel,
          x: coords.x,
          y: coords.y,
          fontSize,
          color,
          opacity,
          rotationDegrees: 0,
          align: coords.align,
        });
      }

      const { bytes: outBytes, integrity } = await serializeAndVerifyPdfV2(
        doc,
        { useObjectStreams: false },
        { expectedPageCount: pageCount, verifyWithPdfJs: true }
      );

      if (!integrity.isValid || integrity.error) {
        await loadRes.dispose();
        return buildErrorResult(
          canonicalId,
          integrity.error || createPdfProcessingError('ERR_OUTPUT_INTEGRITY'),
          startTime,
          totalInputBytes,
          warnings,
          limitations
        );
      }

      const baseName = stripPdfExtension(input.fileName, `document_${fileIdx + 1}`);
      const outFileName = `${baseName}_bates.pdf`;

      outputFiles.push({
        fileName: outFileName,
        bytes: outBytes,
        byteLength: outBytes.byteLength,
        mimeType: 'application/pdf',
      });

      documentSummaries.push({
        fileName: input.fileName || outFileName,
        pageCount,
        startBatesNumber: firstBatesStr || 'N/A',
        endBatesNumber: lastBatesStr || 'N/A',
      });

      await loadRes.dispose();
    }

    if (outputFiles.length === 0) {
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError('ERR_EMPTY_FILE', 'No pages were processed with Bates numbering.'),
        startTime,
        totalInputBytes,
        warnings,
        limitations
      );
    }

    let primaryFile = outputFiles[0];
    let finalOutputBytes = primaryFile.bytes;
    const additionalOutputs: PdfOutputFile[] = outputFiles.length > 1 ? outputFiles.slice(1) : [];

    // If multiple documents and packageZipWhenMultiple is true (default), or if user wants ZIP
    if (outputFiles.length > 1 && options.packageZipWhenMultiple !== false) {
      const zip = new JSZip();
      for (const outFile of outputFiles) {
        zip.file(outFile.fileName, outFile.bytes);
      }
      const zipBytes = (await zip.generateAsync({ type: 'uint8array' })) as Uint8Array;
      const zipName = options.outputFileName || 'bates_numbered_documents.zip';
      primaryFile = {
        fileName: zipName,
        bytes: zipBytes,
        byteLength: zipBytes.byteLength,
        mimeType: 'application/zip',
      };
      finalOutputBytes = zipBytes;
    }

    const details: PdfBatesNumberingDetails = {
      canonicalId: 'pdf-bates-numbering',
      documentsProcessed: documentSummaries.length,
      totalPagesNumbered,
      restartPerDocument,
      prefix,
      suffix,
      startNumber,
      digitPadding,
      documentSummaries,
      signatureWarningIssued: true,
      securityNote:
        'Bates numbering stamps sequential legal identification markers onto PDF pages while preserving original searchable text, page dimensions, and vector streams. Existing digital signatures may be invalidated.',
    };

    const summary = `Successfully applied sequential Bates numbering to ${totalPagesNumbered} page(s) across ${documentSummaries.length} document(s). Range: ${documentSummaries[0]?.startBatesNumber} to ${documentSummaries[documentSummaries.length - 1]?.endBatesNumber}.`;

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles: [primaryFile, ...additionalOutputs],
      outputBytes: finalOutputBytes,
      summary,
      metrics: {
        inputBytes: totalInputBytes,
        outputBytes: finalOutputBytes.byteLength,
        durationMs: Math.round((performance.now() - startTime) * 100) / 100,
      },
      warnings,
      limitations,
      details: {
        bates: details,
      },
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, { phase: 'execute' });
    return buildErrorResult(canonicalId, procErr, startTime, totalInputBytes, warnings, limitations);
  }
}

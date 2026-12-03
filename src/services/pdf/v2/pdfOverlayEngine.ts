import { PDFDocument, PDFPage } from '@cantoo/pdf-lib';
import { inspectByteLength } from './pdfByteUtils';
import { loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import { serializeAndVerifyPdfV2 } from './pdfOutputIntegrity';
import { PdfDocumentInput, PdfOperationResult, PdfOutputFile, PdfProcessingError } from './pdfTypes';

export type PdfOverlayPositionPreset =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'custom';

export type PdfOverlayMappingMode = 'matching' | 'single' | 'custom';

export interface PdfOverlayOptions {
  /** Page mapping mode ('matching' | 'single' | 'custom') */
  mappingMode?: PdfOverlayMappingMode;
  /** Page index of overlay PDF to use when mappingMode === 'single' (0-based, default: 0) */
  singleOverlayPageIndex?: number;
  /** Position preset ('center' | 'top' | 'bottom' | 'left' | 'right' | 'custom', default: 'center') */
  position?: PdfOverlayPositionPreset;
  /** Custom X coordinate in points (when position === 'custom') */
  customX?: number;
  /** Custom Y coordinate in points (when position === 'custom') */
  customY?: number;
  /** Scale factor for overlay page in (0.05, 5] (default: 1.0) */
  scale?: number;
  /** Opacity for overlay page in (0, 1] (default: 1.0) */
  opacity?: number;
  /** Custom output file name */
  outputFileName?: string;
  /** Optional second input object if passed via secondaryInputs */
  secondaryInputs?: PdfDocumentInput[];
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

export async function overlayPdfV2(
  baseInput: PdfDocumentInput,
  overlayInput: PdfDocumentInput,
  options: PdfOverlayOptions = {}
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-overlay';
  const baseBytesLen = inspectByteLength(baseInput?.bytes);
  const overlayBytesLen = inspectByteLength(overlayInput?.bytes);
  const totalInputBytes = baseBytesLen + overlayBytesLen;
  const warnings: string[] = [];
  const limitations: string[] = [
    'Preserves original base PDF searchable text and vector streams while stamping overlay pages at the requested position, scale, and opacity.',
  ];

  if (!baseInput || !baseInput.bytes || baseBytesLen === 0) {
    return buildErrorResult(
      canonicalId,
    createPdfProcessingError('ERR_EMPTY_FILE', 'No base PDF document was provided for overlay.'),
      startTime,
      totalInputBytes
    );
  }

  if (!overlayInput || !overlayInput.bytes || overlayBytesLen === 0) {
    return buildErrorResult(
      canonicalId,
      createPdfProcessingError('ERR_EMPTY_FILE', 'No second PDF document was provided to overlay.'),
      startTime,
      totalInputBytes
    );
  }

  const baseLoadRes = await loadPdfDocumentV2(baseInput, { password: baseInput.password });
  warnings.push(...baseLoadRes.warnings);

  const overlayLoadRes = await loadPdfDocumentV2(overlayInput, { password: overlayInput.password });
  warnings.push(...overlayLoadRes.warnings);

  try {
    if (!baseLoadRes.success || !baseLoadRes.document || baseLoadRes.error) {
      return buildErrorResult(
        canonicalId,
        baseLoadRes.error || createPdfProcessingError('ERR_INVALID_PDF', 'Failed to load base PDF.'),
        startTime,
        totalInputBytes,
        warnings
      );
    }

    if (!overlayLoadRes.success || !overlayLoadRes.document || overlayLoadRes.error) {
      return buildErrorResult(
        canonicalId,
        overlayLoadRes.error || createPdfProcessingError('ERR_INVALID_PDF', 'Failed to load overlay PDF.'),
        startTime,
        totalInputBytes,
        warnings
      );
    }

    const baseDoc = baseLoadRes.document;
    const overlayDoc = overlayLoadRes.document;

    const baseTotalPages = baseDoc.getPageCount();
    const overlayTotalPages = overlayDoc.getPageCount();

    const mappingMode = options.mappingMode || 'matching';
    const singleIndex = Math.max(0, Math.min(options.singleOverlayPageIndex || 0, overlayTotalPages - 1));
    const position = options.position || 'center';
    const scale = typeof options.scale === 'number' && options.scale > 0 ? options.scale : 1.0;
    const opacity = typeof options.opacity === 'number' && options.opacity > 0 && options.opacity <= 1 ? options.opacity : 1.0;

    if (mappingMode === 'matching' && overlayTotalPages < baseTotalPages) {
      warnings.push(
        `Overlay PDF has fewer pages (${overlayTotalPages}) than base PDF (${baseTotalPages}). Later base pages will not receive an overlay.`
      );
    }

    // Embed all pages of overlayDoc into baseDoc
    const embeddedOverlayPages = await baseDoc.embedPdf(overlayDoc);

    for (let baseIdx = 0; baseIdx < baseTotalPages; baseIdx++) {
      let overlayPageIndex = -1;
      if (mappingMode === 'single') {
        overlayPageIndex = singleIndex;
      } else if (mappingMode === 'matching') {
        if (baseIdx < embeddedOverlayPages.length) {
          overlayPageIndex = baseIdx;
        }
      }

      if (overlayPageIndex >= 0 && overlayPageIndex < embeddedOverlayPages.length) {
        const basePage = baseDoc.getPage(baseIdx);
        const { width: baseWidth, height: baseHeight } = basePage.getSize();
        const embeddedOverlay = embeddedOverlayPages[overlayPageIndex];
        const { width: overlayWidth, height: overlayHeight } = embeddedOverlay.scale(scale);

        let x = 0;
        let y = 0;

        switch (position) {
          case 'center':
            x = (baseWidth - overlayWidth) / 2;
            y = (baseHeight - overlayHeight) / 2;
            break;
          case 'top':
            x = (baseWidth - overlayWidth) / 2;
            y = baseHeight - overlayHeight - 20;
            break;
          case 'bottom':
            x = (baseWidth - overlayWidth) / 2;
            y = 20;
            break;
          case 'left':
            x = 20;
            y = (baseHeight - overlayHeight) / 2;
            break;
          case 'right':
            x = baseWidth - overlayWidth - 20;
            y = (baseHeight - overlayHeight) / 2;
            break;
          case 'custom':
            x = options.customX ?? (baseWidth - overlayWidth) / 2;
            y = options.customY ?? (baseHeight - overlayHeight) / 2;
            break;
          default:
            x = (baseWidth - overlayWidth) / 2;
            y = (baseHeight - overlayHeight) / 2;
            break;
        }

        basePage.drawPage(embeddedOverlay, {
          x,
          y,
          xScale: scale,
          yScale: scale,
          opacity,
        });
      }
    }

    const { bytes: verifiedBytes, integrity } = await serializeAndVerifyPdfV2(
      baseDoc,
      { useObjectStreams: false },
      { expectedPageCount: baseTotalPages, verifyWithPdfJs: true }
    );

    if (!integrity.isValid || integrity.error) {
      return buildErrorResult(
        canonicalId,
        integrity.error || createPdfProcessingError('ERR_OUTPUT_INTEGRITY', 'Overlay output failed PDF.js verification.'),
        startTime,
        totalInputBytes,
        warnings,
        limitations
      );
    }

    const baseName = stripPdfExtension(baseInput.fileName, 'document');
    const outputFileName = options.outputFileName || `${baseName}_overlay.pdf`;

    const primaryFile: PdfOutputFile = {
      fileName: outputFileName,
      mimeType: 'application/pdf',
      bytes: verifiedBytes,
      byteLength: verifiedBytes.byteLength,
      pageCount: baseTotalPages,
    };

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles: [primaryFile],
      outputBytes: verifiedBytes,
      summary: `Successfully overlaid second PDF onto base PDF (${baseTotalPages} pages) using "${mappingMode}" mapping and "${position}" positioning.`,
      metrics: {
        inputBytes: totalInputBytes,
        outputBytes: verifiedBytes.byteLength,
        inputPageCount: baseTotalPages,
        outputPageCount: baseTotalPages,
        durationMs: Math.round((performance.now() - startTime) * 100) / 100,
      },
      warnings,
      limitations,
    };
  } catch (err: unknown) {
    return buildErrorResult(
      canonicalId,
      normalizeCaughtPdfError(err, { phase: 'execute' }),
      startTime,
      totalInputBytes,
      warnings,
      limitations
    );
  } finally {
    await baseLoadRes.dispose();
    await overlayLoadRes.dispose();
  }
}

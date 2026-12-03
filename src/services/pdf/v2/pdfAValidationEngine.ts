/**
 * GLOVOTOOLS PDF ENGINE 2.0 — PDF-05: PDF/A VALIDATOR (`pdfa-validator`)
 *
 * Performs a 100% browser-local PDF/A archival preflight inspection using `@cantoo/pdf-lib`
 * and `pdfjs-dist` (`withPdfJsDocument`).
 *
 * Critical Accuracy & Integrity Guarantees:
 * - Never claims ISO 19005 certification or treats XMP declaration alone as compliance.
 * - Explicitly distinguishes declared PDF/A profile (`pdfaid:part` / `pdfaid:conformance`)
 *   from independently verified technical findings.
 * - Does NOT generate a misleading compliance score.
 * - Marks any check whose PDF/A requirement cannot be reliably verified in the browser as `NOT_CHECKED`.
 * - Read-only analysis: caller-owned byte buffers are cloned and never mutated.
 */

import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  decodePDFRawStream,
} from '@cantoo/pdf-lib';
import { withPdfJsDocument } from '../pdfRuntime';
import {
  cloneIsolatedPdfBytes,
  inspectByteLength,
  wipeInternalBuffer,
} from './pdfByteUtils';
import { loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import {
  PdfDocumentInput,
  PdfInspectionReport,
  PdfOperationRequest,
  PdfOperationResult,
  PdfOutputFile,
} from './pdfTypes';

export type PdfACheckStatus = 'PASS' | 'FAIL' | 'WARNING' | 'NOT_CHECKED';

export type PdfAPreflightStatus =
  | 'PREFLIGHT_PASS_WITH_LIMITATIONS'
  | 'PREFLIGHT_WARNINGS'
  | 'PREFLIGHT_FAILED'
  | 'NO_PDFA_DECLARATION';

export interface PdfAFinding {
  id: string;
  checkId: string;
  checkNumber: number;
  checkName: string;
  severity: 'error' | 'warning' | 'info';
  pageNumber: number | null;
  location: string;
  message: string;
  remediation: string;
}

export interface PdfACheckResult {
  id: string;
  checkNumber: number;
  name: string;
  category:
    | 'Identification & Metadata'
    | 'Fonts'
    | 'Color & Output Intent'
    | 'Prohibited Features'
    | 'Attachments & Dependencies';
  status: PdfACheckStatus;
  verifiableScope: string;
  unverifiedScope?: string;
  summary: string;
  recommendation: string;
  metrics?: Record<string, string | number | boolean>;
  findings: PdfAFinding[];
}

export interface PdfAValidatorOptions {
  password?: string;
  signal?: AbortSignal;
}

export interface PdfAProfileDeclaration {
  declared: boolean;
  part: string | null;
  conformance: string | null;
  amd: string | null;
  displayLabel: string;
  isValidPartConformanceCombination: boolean;
}

export interface PdfAValidationReportData {
  fileName: string;
  byteLength: number;
  pageCount: number;
  pdfVersion: string;
  isEncrypted: boolean;
  declaredProfile: PdfAProfileDeclaration;
  preflightStatus: PdfAPreflightStatus;
  preflightStatusLabel: string;
  preflightSummary: string;
  disclaimer: string;
  counts: {
    totalChecks: number;
    passed: number;
    failed: number;
    warnings: number;
    notChecked: number;
    totalFindings: number;
  };
  summaryFacts: {
    hasXmpMetadata: boolean;
    xmpMetadataCompressed: boolean;
    totalFontsInspected: number;
    unembeddedFontsCount: number;
    hasOutputIntents: boolean;
    hasPdfAOutputIntent: boolean;
    iccProfileCount: number;
    hasJavaScript: boolean;
    embeddedFilesCount: number;
    hasTransparency: boolean;
    hasExternalDependencies: boolean;
  };
  checks: PdfACheckResult[];
  generatedAtIso: string;
}

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

const STANDARD_14_PDF_FONTS = new Set([
  'courier',
  'courier-bold',
  'courier-oblique',
  'courier-boldoblique',
  'helvetica',
  'helvetica-bold',
  'helvetica-oblique',
  'helvetica-boldoblique',
  'times-roman',
  'times-bold',
  'times-italic',
  'times-bolditalic',
  'symbol',
  'zapfdingbats',
]);

function stripExt(fileName: string): string {
  const clean = (fileName || 'document').trim();
  const idx = clean.lastIndexOf('.');
  return idx > 0 ? clean.slice(0, idx) : clean;
}

function decodePdfTextObj(obj: unknown, doc: PDFDocument): string | null {
  const resolved = obj instanceof PDFRef ? doc.context.lookup(obj) : obj;
  if (resolved instanceof PDFString || resolved instanceof PDFHexString) {
    try {
      const txt = resolved.decodeText().trim();
      // Filter out garbled binary ciphertext if an encrypted Info entry wasn't decrypted
      if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(txt)) {
        return null;
      }
      return txt.length > 0 ? txt : null;
    } catch {
      return null;
    }
  }
  return null;
}

function getRawStreamInfo(
  streamObj: unknown,
  doc: PDFDocument
): {
  exists: boolean;
  rawByteLength: number;
  decodedBytes: Uint8Array | null;
  filterNames: string[];
  dict: PDFDict | null;
} {
  const resolved = streamObj instanceof PDFRef ? doc.context.lookup(streamObj) : streamObj;
  if (resolved instanceof PDFRawStream) {
    const filterVal = resolved.dict.lookup(PDFName.of('Filter'));
    const filterNames: string[] = [];
    if (filterVal instanceof PDFName) {
      filterNames.push(filterVal.decodeText().replace(/^\//, ''));
    } else if (filterVal instanceof PDFArray) {
      for (let i = 0; i < filterVal.size(); i++) {
        const f = filterVal.get(i);
        const fr = f instanceof PDFRef ? doc.context.lookup(f) : f;
        if (fr instanceof PDFName) filterNames.push(fr.decodeText().replace(/^\//, ''));
      }
    }
    let decodedBytes: Uint8Array | null = null;
    try {
      decodedBytes = decodePDFRawStream(resolved).decode();
    } catch {
      decodedBytes = resolved.contents;
    }
    return {
      exists: true,
      rawByteLength: resolved.contents.byteLength,
      decodedBytes,
      filterNames,
      dict: resolved.dict,
    };
  }
  if (resolved instanceof PDFStream) {
    let contents: Uint8Array | null = null;
    try {
      const getter = (resolved as unknown as { getContents?: () => Uint8Array }).getContents;
      contents = typeof getter === 'function' ? getter.call(resolved) : null;
    } catch {
      contents = null;
    }
    return {
      exists: true,
      rawByteLength: contents?.byteLength ?? 0,
      decodedBytes: contents,
      filterNames: [],
      dict: resolved.dict,
    };
  }
  return { exists: false, rawByteLength: 0, decodedBytes: null, filterNames: [], dict: null };
}

function extractXmpStringAndMeta(doc: PDFDocument): {
  hasMetadataEntry: boolean;
  metadataType: string | null;
  metadataSubtype: string | null;
  filterNames: string[];
  xmpText: string;
} {
  const metaRef = doc.catalog.get(PDFName.of('Metadata'));
  if (!metaRef) {
    return {
      hasMetadataEntry: false,
      metadataType: null,
      metadataSubtype: null,
      filterNames: [],
      xmpText: '',
    };
  }
  const info = getRawStreamInfo(metaRef, doc);
  const typeObj = info.dict?.lookup(PDFName.of('Type'));
  const subObj = info.dict?.lookup(PDFName.of('Subtype'));
  const metadataType = typeObj instanceof PDFName ? typeObj.decodeText().replace(/^\//, '') : null;
  const metadataSubtype = subObj instanceof PDFName ? subObj.decodeText().replace(/^\//, '') : null;
  const xmpText = info.decodedBytes ? new TextDecoder('utf-8', { fatal: false }).decode(info.decodedBytes) : '';

  return {
    hasMetadataEntry: info.exists,
    metadataType,
    metadataSubtype,
    filterNames: info.filterNames,
    xmpText,
  };
}

function extractXmlTagOrAttr(xmp: string, namePattern: string): string | null {
  if (!xmp) return null;
  // 1. Element form: <pdfaid:part>1</pdfaid:part>
  const elemRe = new RegExp(`<${namePattern}[^>]*>([\\s\\S]*?)<\\/${namePattern}>`, 'i');
  const elemMatch = xmp.match(elemRe);
  if (elemMatch) {
    const liMatch = elemMatch[1].match(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/i);
    const raw = (liMatch ? liMatch[1] : elemMatch[1]).replace(/<[^>]+>/g, '').trim();
    if (raw.length > 0) return raw;
  }
  // 2. Attribute form: pdfaid:part="1" or pdfaid:part='1'
  const attrRe = new RegExp(`\\b${namePattern}\\s*=\\s*["']([^"']+)["']`, 'i');
  const attrMatch = xmp.match(attrRe);
  if (attrMatch && attrMatch[1].trim().length > 0) {
    return attrMatch[1].trim();
  }
  return null;
}

function parseDeclaredPdfAProfile(xmpText: string): PdfAProfileDeclaration {
  const part = extractXmlTagOrAttr(xmpText, 'pdfaid:part');
  const rawConf = extractXmlTagOrAttr(xmpText, 'pdfaid:conformance');
  const conformance = rawConf ? rawConf.toUpperCase() : null;
  const amd = extractXmlTagOrAttr(xmpText, 'pdfaid:amd');

  if (!part && !conformance) {
    return {
      declared: false,
      part: null,
      conformance: null,
      amd: null,
      displayLabel: 'None declared (no pdfaid XMP identification)',
      isValidPartConformanceCombination: false,
    };
  }

  let validCombo = false;
  if (part === '1') {
    validCombo = conformance === 'A' || conformance === 'B';
  } else if (part === '2' || part === '3') {
    validCombo = conformance === 'A' || conformance === 'B' || conformance === 'U';
  } else if (part === '4') {
    validCombo = conformance === null || conformance === 'E' || conformance === 'F';
  }

  const label =
    part && conformance
      ? `PDF/A-${part}${conformance.toLowerCase()}`
      : part
        ? `PDF/A-${part} (missing conformance level)`
        : `Incomplete PDF/A declaration (conformance=${conformance}, missing part)`;

  return {
    declared: true,
    part,
    conformance,
    amd,
    displayLabel: amd ? `${label} (Amd ${amd})` : label,
    isValidPartConformanceCombination: validCombo,
  };
}

function getPageStreamText(pageDict: PDFDict, doc: PDFDocument): string {
  const contents = pageDict.get(PDFName.of('Contents'));
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  if (resolved instanceof PDFArray) {
    const out: string[] = [];
    for (let i = 0; i < resolved.size(); i++) {
      const s = getRawStreamInfo(resolved.get(i), doc);
      if (s.decodedBytes) out.push(new TextDecoder('latin1').decode(s.decodedBytes));
    }
    return out.join('\n');
  }
  const s = getRawStreamInfo(resolved, doc);
  return s.decodedBytes ? new TextDecoder('latin1').decode(s.decodedBytes) : '';
}

function validateIccProfileBytes(bytes: Uint8Array | null, expectedN: number | null): {
  validHeader: boolean;
  majorVersion: number | null;
  minorVersion: number | null;
  colorSpaceTag: string | null;
  expectedChannelsForTag: number | null;
  channelMismatch: boolean;
  reason?: string;
} {
  if (!bytes || bytes.byteLength < 128) {
    return {
      validHeader: false,
      majorVersion: null,
      minorVersion: null,
      colorSpaceTag: null,
      expectedChannelsForTag: null,
      channelMismatch: false,
      reason: `ICC profile stream is too short (${bytes?.byteLength ?? 0} bytes; ICC header requires >= 128 bytes).`,
    };
  }

  const sig = String.fromCharCode(bytes[36], bytes[37], bytes[38], bytes[39]);
  if (sig !== 'acsp') {
    return {
      validHeader: false,
      majorVersion: null,
      minorVersion: null,
      colorSpaceTag: null,
      expectedChannelsForTag: null,
      channelMismatch: false,
      reason: `Invalid ICC magic signature at offset 36 ("${sig}" instead of "acsp").`,
    };
  }

  const majorVersion = bytes[8];
  const minorVersion = (bytes[9] >> 4) & 0x0f;
  const colorSpaceTag = String.fromCharCode(bytes[16], bytes[17], bytes[18], bytes[19]);
  let expectedChannelsForTag: number | null = null;
  if (colorSpaceTag === 'RGB ') expectedChannelsForTag = 3;
  else if (colorSpaceTag === 'CMYK') expectedChannelsForTag = 4;
  else if (colorSpaceTag === 'GRAY') expectedChannelsForTag = 1;

  const channelMismatch =
    expectedN !== null && expectedChannelsForTag !== null && expectedN !== expectedChannelsForTag;

  return {
    validHeader: true,
    majorVersion,
    minorVersion,
    colorSpaceTag,
    expectedChannelsForTag,
    channelMismatch,
  };
}

// ----------------------------------------------------------------------------
// Primary Engine Entry Function (`checkPdfAComplianceV2`)
// ----------------------------------------------------------------------------

export async function checkPdfAComplianceV2(
  input: PdfDocumentInput,
  options: PdfAValidatorOptions = {},
  _request?: PdfOperationRequest<Record<string, unknown>>
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdfa-validator';
  const inputBytes = inspectByteLength(input?.bytes);
  const signal = options.signal ?? _request?.signal;

  const failWithError = (err: ReturnType<typeof createPdfProcessingError>): PdfOperationResult => ({
    status: err.status,
    resolvedCanonicalId: canonicalId,
    outputFiles: [],
    summary: err.message,
    metrics: {
      inputBytes,
      outputBytes: 0,
      durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
    },
    warnings: [],
    limitations: [],
    error: err,
  });

  if (!input || inputBytes === 0) {
    return failWithError(
      createPdfProcessingError('ERR_EMPTY_FILE', 'A valid PDF file is required to run the PDF/A Validator.')
    );
  }

  if (signal?.aborted) {
    return failWithError(
      createPdfProcessingError('ERR_OPERATION_ABORTED', 'PDF/A validation was cancelled before execution.')
    );
  }

  const isolatedBytes = cloneIsolatedPdfBytes(input.bytes);
  const loaded = await loadPdfDocumentV2(
    { ...input, bytes: isolatedBytes },
    {
      password: options.password,
      allowTolerantParse: false,
    }
  );

  const fileName = input.fileName || 'document.pdf';
  const disclaimer =
    'Browser-Local Preflight Notice: Passing these browser-local checks does NOT certify ISO 19005 (PDF/A) compliance. Metadata declaration alone is not proof of technical conformance. Use a full ISO 19005 validator such as veraPDF for archival certification.';

  // Special archival handling for password-protected PDFs when no password is provided:
  // Any encrypted PDF is strictly non-compliant with PDF/A (ISO 19005 prohibits encryption).
  if (!loaded.success || !loaded.document) {
    if (loaded.error?.code === 'ERR_PASSWORD_REQUIRED') {
      const pdfVersion = loaded.validation.pdfVersion || '1.7';
      await loaded.dispose();
      wipeInternalBuffer(isolatedBytes);

      const lockedChecks: PdfACheckResult[] = [
        {
          id: 'pdfa-identification',
          checkNumber: 1,
          name: 'PDF/A Identification & Declared Level',
          category: 'Identification & Metadata',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires unencrypted access to /Catalog/Metadata.',
          unverifiedScope: 'Document is password-locked; XMP stream cannot be read without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Decrypt the document (remove password security) before running PDF/A preflight.',
          findings: [],
        },
        {
          id: 'font-embedding',
          checkNumber: 2,
          name: 'Embedded Fonts & Font Embedding',
          category: 'Fonts',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted page/font dictionaries.',
          unverifiedScope: 'Encrypted object streams cannot be inspected without unlocking.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Remove password protection and re-run validation.',
          findings: [],
        },
        {
          id: 'color-spaces-output-intent',
          checkNumber: 3,
          name: 'Color Spaces & OutputIntents',
          category: 'Color & Output Intent',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted catalog OutputIntents and page ColorSpace resources.',
          unverifiedScope: 'Encrypted catalog cannot be verified without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Remove password protection and re-run validation.',
          findings: [],
        },
        {
          id: 'icc-profile',
          checkNumber: 4,
          name: 'ICC Profile Availability',
          category: 'Color & Output Intent',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted ICC profile streams.',
          unverifiedScope: 'Encrypted streams cannot be inspected without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Remove password protection and re-run validation.',
          findings: [],
        },
        {
          id: 'encryption',
          checkNumber: 5,
          name: 'Encryption & Password Protection',
          category: 'Prohibited Features',
          status: 'FAIL',
          verifiableScope: 'Detects PDF /Encrypt trailer dictionary and password protection.',
          summary: 'Document is encrypted and requires a password. ISO 19005 (all PDF/A levels) strictly prohibits encryption.',
          recommendation: 'Permanently remove all password protection and encryption before archiving as PDF/A.',
          metrics: { isEncrypted: true, passwordRequiredToOpen: true },
          findings: [
            {
              id: 'enc-prohibited-locked',
              checkId: 'encryption',
              checkNumber: 5,
              checkName: 'Encryption & Password Protection',
              severity: 'error',
              pageNumber: null,
              location: 'PDF Trailer /Encrypt Dictionary',
              message: 'Document uses PDF encryption and requires an open password, violating ISO 19005.',
              remediation: 'Unlock and re-save the document without encryption, or re-export cleanly as PDF/A.',
            },
          ],
        },
        {
          id: 'javascript-interactive',
          checkNumber: 6,
          name: 'JavaScript & Prohibited Interactive Features',
          category: 'Prohibited Features',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted catalog actions and annotations.',
          unverifiedScope: 'Encrypted document actions cannot be inspected without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Unlock document to inspect actions and JavaScript.',
          findings: [],
        },
        {
          id: 'embedded-files',
          checkNumber: 7,
          name: 'Embedded Files & Attachments',
          category: 'Attachments & Dependencies',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted /Names /EmbeddedFiles and page FileAttachment annotations.',
          unverifiedScope: 'Encrypted catalog names cannot be inspected without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Unlock document to inspect attachments.',
          findings: [],
        },
        {
          id: 'transparency-features',
          checkNumber: 8,
          name: 'Transparency & Unsupported Features',
          category: 'Prohibited Features',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted page ExtGState, Group, and XObject resources.',
          unverifiedScope: 'Encrypted page resources cannot be inspected without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Unlock document to inspect transparency and layers.',
          findings: [],
        },
        {
          id: 'xmp-metadata-consistency',
          checkNumber: 9,
          name: 'Metadata & XMP Consistency',
          category: 'Identification & Metadata',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted /Info dictionary and /Metadata XMP packet.',
          unverifiedScope: 'Encrypted metadata streams cannot be compared without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Unlock document to verify XMP metadata consistency.',
          findings: [],
        },
        {
          id: 'external-dependencies-archival',
          checkNumber: 10,
          name: 'External Dependencies & Archival Risks',
          category: 'Attachments & Dependencies',
          status: 'NOT_CHECKED',
          verifiableScope: 'Requires decrypted page actions, Filespecs, and external references.',
          unverifiedScope: 'Encrypted content streams cannot be inspected without password.',
          summary: 'Not checked because the document is password-protected.',
          recommendation: 'Unlock document to inspect external dependencies.',
          findings: [],
        },
      ];

      const lockedReport: PdfAValidationReportData = {
        fileName,
        byteLength: inputBytes,
        pageCount: 0,
        pdfVersion,
        isEncrypted: true,
        declaredProfile: {
          declared: false,
          part: null,
          conformance: null,
          amd: null,
          displayLabel: 'Unknown (password-protected PDF)',
          isValidPartConformanceCombination: false,
        },
        preflightStatus: 'PREFLIGHT_FAILED',
        preflightStatusLabel: 'Failed Preflight (Encrypted PDF)',
        preflightSummary:
          'PDF/A preflight failed: this PDF is encrypted and requires a password. All PDF/A standards strictly prohibit encryption; enter the open password to inspect inner structural checks or remove encryption first.',
        disclaimer,
        counts: {
          totalChecks: lockedChecks.length,
          passed: 0,
          failed: 1,
          warnings: 0,
          notChecked: 9,
          totalFindings: 1,
        },
        summaryFacts: {
          hasXmpMetadata: false,
          xmpMetadataCompressed: false,
          totalFontsInspected: 0,
          unembeddedFontsCount: 0,
          hasOutputIntents: false,
          hasPdfAOutputIntent: false,
          iccProfileCount: 0,
          hasJavaScript: false,
          embeddedFilesCount: 0,
          hasTransparency: false,
          hasExternalDependencies: false,
        },
        checks: lockedChecks,
        generatedAtIso: new Date().toISOString(),
      };

      const txtOutput = buildTextReport(lockedReport);
      const txtBytes = new TextEncoder().encode(txtOutput);
      const jsonBytes = new TextEncoder().encode(JSON.stringify(lockedReport, null, 2));
      const stem = stripExt(fileName);
      const txtFile: PdfOutputFile = {
        fileName: `${stem}_pdfa_preflight.txt`,
        mimeType: 'text/plain',
        bytes: txtBytes,
        byteLength: txtBytes.byteLength,
      };
      const jsonFile: PdfOutputFile = {
        fileName: `${stem}_pdfa_preflight.json`,
        mimeType: 'application/json',
        bytes: jsonBytes,
        byteLength: jsonBytes.byteLength,
      };

      return {
        status: 'SUCCESS',
        resolvedCanonicalId: canonicalId,
        primaryFile: txtFile,
        outputFiles: [txtFile, jsonFile],
        outputBytes: txtFile.bytes,
        summary: lockedReport.preflightSummary,
        metrics: {
          inputBytes,
          outputBytes: txtFile.byteLength,
          durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
        },
        previewText: txtOutput,
        warnings: [
          'Encrypted PDF opened without password: only encryption prohibition could be confirmed; enter the PDF password to inspect internal fonts/metadata/actions as well.',
        ],
        limitations: [disclaimer],
        details: { pdfaReport: lockedReport },
      };
    }

    wipeInternalBuffer(isolatedBytes);
    await loaded.dispose();
    return failWithError(
      loaded.error ||
        createPdfProcessingError('ERR_PDF_LOAD_FAILED', 'Unable to open PDF for PDF/A preflight inspection.')
    );
  }

  const doc = loaded.document;
  const warnings: string[] = [...loaded.warnings];

  try {
    const pageCount = doc.getPageCount();
    const pdfVersion = loaded.validation.pdfVersion || '1.7';
    const isEncrypted = loaded.validation.hasEncryptDictionary;
    const xmpInfo = extractXmpStringAndMeta(doc);

    // Hydrate XMP if PDF.js extracted any metadata stream (useful for encrypted streams unlocked with password)
    let jsXmpRaw = '';
    const pdfJsOpts =
      typeof options.password === 'string' && options.password.length > 0
        ? { password: options.password }
        : {};
    try {
      await withPdfJsDocument(
        isolatedBytes,
        async (pdfJsDoc) => {
          const meta = (await pdfJsDoc.getMetadata()) as {
            metadata?: { getRaw?: () => string };
          };
          if (meta?.metadata && typeof meta.metadata.getRaw === 'function') {
            jsXmpRaw = meta.metadata.getRaw() || '';
          }
        },
        pdfJsOpts
      );
    } catch {
      // Ignore PDF.js fallback errors; pdf-lib inspection remains authoritative
    }

    const effectiveXmpText = xmpInfo.xmpText || jsXmpRaw;
    const declaredProfile = parseDeclaredPdfAProfile(effectiveXmpText);

    // ------------------------------------------------------------------------
    // Check 1: PDF/A identification metadata & declared conformance level
    // ------------------------------------------------------------------------
    let check1: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      if (!xmpInfo.hasMetadataEntry && !jsXmpRaw) {
        status = 'FAIL';
        summary = 'No XMP /Catalog/Metadata stream exists; no PDF/A identification is declared.';
        findings.push({
          id: 'pdfaid-no-xmp',
          checkId: 'pdfa-identification',
          checkNumber: 1,
          checkName: 'PDF/A Identification & Declared Level',
          severity: 'error',
          pageNumber: null,
          location: 'Document Catalog /Metadata',
          message: 'PDF/A requires an XMP metadata stream carrying pdfaid:part and pdfaid:conformance.',
          remediation: 'Export the document as PDF/A-1b, PDF/A-2b, or PDF/A-3b from a PDF/A-capable producer.',
        });
      } else if (!declaredProfile.declared) {
        status = 'FAIL';
        summary = 'XMP metadata is present, but no PDF/A identification namespace (pdfaid:part / pdfaid:conformance) was found.';
        findings.push({
          id: 'pdfaid-missing',
          checkId: 'pdfa-identification',
          checkNumber: 1,
          checkName: 'PDF/A Identification & Declared Level',
          severity: 'error',
          pageNumber: null,
          location: 'XMP Metadata Packet',
          message: 'This appears to be a standard PDF without PDF/A archival identification.',
          remediation: 'Convert the document to PDF/A-2b (recommended) or PDF/A-1b using a compliant converter, then validate with veraPDF.',
        });
      } else if (!declaredProfile.isValidPartConformanceCombination) {
        status = 'FAIL';
        summary = `Declared PDF/A identification ("${declaredProfile.displayLabel}") has an invalid or incomplete part/conformance combination.`;
        findings.push({
          id: 'pdfaid-invalid-combo',
          checkId: 'pdfa-identification',
          checkNumber: 1,
          checkName: 'PDF/A Identification & Declared Level',
          severity: 'error',
          pageNumber: null,
          location: 'XMP pdfaid:part / pdfaid:conformance',
          message: `part="${declaredProfile.part ?? '[missing]'}" and conformance="${declaredProfile.conformance ?? '[missing]'}" do not form a valid ISO 19005-1/2/3 profile (note: conformance "U" applies only to PDF/A-2 and PDF/A-3).`,
          remediation: 'Correct the pdfaid XMP identification fields using a compliant PDF/A authoring tool.',
        });
      } else {
        // Declared validly in XMP — explicitly state that declaration !== verified compliance
        if (declaredProfile.part === '1' && parseFloat(pdfVersion) > 1.4) {
          status = 'WARNING';
          summary = `Metadata declares ${declaredProfile.displayLabel}, but the file header specifies PDF ${pdfVersion} (PDF/A-1 is based on PDF 1.4).`;
          findings.push({
            id: 'pdfaid-version-mismatch',
            checkId: 'pdfa-identification',
            checkNumber: 1,
            checkName: 'PDF/A Identification & Declared Level',
            severity: 'warning',
            pageNumber: null,
            location: 'PDF Header Version vs XMP pdfaid:part',
            message: `PDF/A-1 requires PDF 1.4 syntax compatibility, whereas the header reports PDF ${pdfVersion}.`,
            remediation: 'Re-export targeting PDF/A-2b (which supports PDF 1.7) or regenerate as PDF 1.4 / PDF/A-1.',
          });
        } else {
          status = 'PASS';
          summary = `Metadata declares ${declaredProfile.displayLabel}. Note: Metadata declaration alone does not establish ISO 19005 compliance.`;
        }
      }

      check1 = {
        id: 'pdfa-identification',
        checkNumber: 1,
        name: 'PDF/A Identification & Declared Level',
        category: 'Identification & Metadata',
        status,
        verifiableScope: 'Parses XMP /Metadata packet for pdfaid:part, pdfaid:conformance, and pdfaid:amd.',
        unverifiedScope: 'Does not prove full ISO 19005 conformance; XMP schema extension blocks require veraPDF.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'Verify remaining technical requirements below and confirm final archival compliance using veraPDF.'
            : 'Re-export the file using a PDF/A-compliant generator targeting PDF/A-1b, PDF/A-2b, or PDF/A-3b.',
        metrics: {
          declared: declaredProfile.declared,
          declaredProfile: declaredProfile.displayLabel,
          part: declaredProfile.part || 'none',
          conformance: declaredProfile.conformance || 'none',
        },
        findings,
      };
    }

    // ------------------------------------------------------------------------
    // Traverse Pages & Resources for Fonts, Color, ICC, JS, Embedded Files,
    // Transparency, and External Dependencies
    // ------------------------------------------------------------------------
    const inspectedFonts: Array<{
      name: string;
      subtype: string;
      pageNumber: number;
      isEmbedded: boolean;
      hasToUnicode: boolean;
      isType3: boolean;
      isStandard14Unembedded: boolean;
      reason?: string;
    }> = [];
    const seenFontKeys = new Set<string>();

    const deviceColorUsages: Array<{ pageNumber: number; model: string }> = [];
    const iccProfilesFound: Array<{
      location: string;
      pageNumber: number | null;
      nChannels: number | null;
      validHeader: boolean;
      majorVersion: number | null;
      minorVersion: number | null;
      colorSpaceTag: string | null;
      channelMismatch: boolean;
      errorReason?: string;
    }> = [];
    const seenIccRefs = new Set<string>();

    const jsFindings: Array<{ pageNumber: number | null; location: string; message: string }> = [];
    const prohibitedInteractiveFindings: Array<{ pageNumber: number | null; location: string; message: string }> = [];
    const embeddedFileItems: Array<{
      fileName: string;
      mimeType: string | null;
      afRelationship: string | null;
      pageNumber: number | null;
      source: 'Names/EmbeddedFiles' | 'FileAttachmentAnnotation';
    }> = [];
    const transparencyFindings: Array<{ pageNumber: number; location: string; detail: string }> = [];
    const externalDepFindings: Array<{ pageNumber: number | null; location: string; detail: string; isSevere: boolean }> = [];

    const visitedResourceDicts = new Set<string>();

    const inspectIccStream = (
      iccObj: unknown,
      location: string,
      pageNumber: number | null,
      declaredN: number | null
    ) => {
      const key = iccObj instanceof PDFRef ? iccObj.toString() : `${location}-${pageNumber}`;
      if (seenIccRefs.has(key)) return;
      seenIccRefs.add(key);

      const sInfo = getRawStreamInfo(iccObj, doc);
      if (!sInfo.exists) {
        iccProfilesFound.push({
          location,
          pageNumber,
          nChannels: declaredN,
          validHeader: false,
          majorVersion: null,
          minorVersion: null,
          colorSpaceTag: null,
          channelMismatch: false,
          errorReason: 'ICC profile reference points to a missing or non-stream object.',
        });
        return;
      }

      const nObj = declaredN === null ? sInfo.dict?.lookup(PDFName.of('N')) : null;
      const effN = declaredN ?? (nObj instanceof PDFNumber ? nObj.asNumber() : null);
      const header = validateIccProfileBytes(sInfo.decodedBytes, effN);
      iccProfilesFound.push({
        location,
        pageNumber,
        nChannels: effN,
        validHeader: header.validHeader,
        majorVersion: header.majorVersion,
        minorVersion: header.minorVersion,
        colorSpaceTag: header.colorSpaceTag,
        channelMismatch: header.channelMismatch,
        errorReason: header.reason,
      });
    };

    const inspectFontDict = (fontObj: unknown, pageNumber: number, fontKeyLabel: string) => {
      const fRefKey =
        fontObj instanceof PDFRef ? `${pageNumber}:${fontObj.toString()}` : `${pageNumber}:${fontKeyLabel}`;
      if (seenFontKeys.has(fRefKey)) return;
      seenFontKeys.add(fRefKey);

      const fDict = fontObj instanceof PDFRef ? doc.context.lookup(fontObj) : fontObj;
      if (!(fDict instanceof PDFDict)) return;

      const subObj = fDict.lookup(PDFName.of('Subtype'));
      const subtype = subObj instanceof PDFName ? subObj.decodeText().replace(/^\//, '') : 'Unknown';
      const baseFontObj = fDict.lookup(PDFName.of('BaseFont'));
      const baseFont =
        baseFontObj instanceof PDFName ? baseFontObj.decodeText().replace(/^\//, '') : fontKeyLabel;
      const hasToUnicode = Boolean(fDict.get(PDFName.of('ToUnicode')));

      if (subtype === 'Type3') {
        inspectedFonts.push({
          name: baseFont,
          subtype,
          pageNumber,
          isEmbedded: Boolean(fDict.get(PDFName.of('CharProcs'))),
          hasToUnicode,
          isType3: true,
          isStandard14Unembedded: false,
        });
        return;
      }

      let descriptorDict: PDFDict | null = fDict.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict) ?? null;

      if (subtype === 'Type0') {
        const descArr = fDict.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray);
        if (descArr && descArr.size() > 0) {
          const cidObj = descArr.get(0);
          const cidDict = cidObj instanceof PDFRef ? doc.context.lookup(cidObj) : cidObj;
          if (cidDict instanceof PDFDict) {
            descriptorDict = cidDict.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict) ?? descriptorDict;
          }
        }
      }

      const fontFileObj =
        descriptorDict?.get(PDFName.of('FontFile')) ||
        descriptorDict?.get(PDFName.of('FontFile2')) ||
        descriptorDict?.get(PDFName.of('FontFile3'));
      const fontStream = fontFileObj ? getRawStreamInfo(fontFileObj, doc) : { exists: false, rawByteLength: 0 };
      const isEmbedded = Boolean(descriptorDict && fontStream.exists && fontStream.rawByteLength > 0);
      const isStandard14Unembedded = !isEmbedded && STANDARD_14_PDF_FONTS.has(baseFont.toLowerCase());

      let reason: string | undefined;
      if (!isEmbedded) {
        if (isStandard14Unembedded) {
          reason = `Standard 14 font "${baseFont}" is referenced without an embedded font program (/FontFile*).`;
        } else if (!descriptorDict) {
          reason = `Font "${baseFont}" (${subtype}) is missing a /FontDescriptor dictionary.`;
        } else {
          reason = `Font "${baseFont}" (${subtype}) has a /FontDescriptor but is missing an embedded /FontFile, /FontFile2, or /FontFile3 stream.`;
        }
      }

      inspectedFonts.push({
        name: baseFont,
        subtype,
        pageNumber,
        isEmbedded,
        hasToUnicode,
        isType3: false,
        isStandard14Unembedded,
        reason,
      });
    };

    const inspectActionDict = (actionObj: unknown, pageNumber: number | null, location: string) => {
      const aDict = actionObj instanceof PDFRef ? doc.context.lookup(actionObj) : actionObj;
      if (!(aDict instanceof PDFDict)) return;

      const sObj = aDict.lookup(PDFName.of('S'));
      const actionType = sObj instanceof PDFName ? sObj.decodeText().replace(/^\//, '') : '';

      if (actionType === 'JavaScript' || aDict.get(PDFName.of('JS'))) {
        jsFindings.push({
          pageNumber,
          location,
          message: `Executable JavaScript action detected (${location}). JavaScript is strictly prohibited in PDF/A.`,
        });
      } else if (
        actionType === 'Launch' ||
        actionType === 'Sound' ||
        actionType === 'Movie' ||
        actionType === 'ResetForm' ||
        actionType === 'ImportData' ||
        actionType === 'Hide' ||
        actionType === 'SetOCGState' ||
        actionType === 'Rendition' ||
        actionType === 'GoTo3DView'
      ) {
        prohibitedInteractiveFindings.push({
          pageNumber,
          location,
          message: `Prohibited action subtype "/${actionType}" detected; forbidden by ISO 19005.`,
        });
      }

      if (actionType === 'GoToR' || actionType === 'GoToE' || actionType === 'Launch') {
        externalDepFindings.push({
          pageNumber,
          location,
          detail: `External action "/${actionType}" references an external file/target outside this document.`,
          isSevere: true,
        });
      } else if (actionType === 'SubmitForm') {
        externalDepFindings.push({
          pageNumber,
          location,
          detail: 'Form submission action (/SubmitForm) creates an external network dependency.',
          isSevere: true,
        });
      } else if (actionType === 'URI') {
        const uri = decodePdfTextObj(aDict.get(PDFName.of('URI')), doc);
        externalDepFindings.push({
          pageNumber,
          location,
          detail: `External hyperlink (/URI${uri ? `: ${uri.slice(0, 64)}` : ''}) detected.`,
          isSevere: false,
        });
      }

      const nextAction = aDict.get(PDFName.of('Next'));
      if (nextAction) {
        if (nextAction instanceof PDFArray) {
          for (let i = 0; i < nextAction.size(); i++) {
            inspectActionDict(nextAction.get(i), pageNumber, `${location} -> Next[${i}]`);
          }
        } else {
          inspectActionDict(nextAction, pageNumber, `${location} -> Next`);
        }
      }
    };

    const inspectResourcesRecursive = (resDict: PDFDict | undefined, pageNumber: number, depth = 0) => {
      if (!resDict || depth > 5) return;

      // Fonts
      const fontDict = resDict.lookupMaybe(PDFName.of('Font'), PDFDict);
      if (fontDict) {
        for (const [fKey, fVal] of fontDict.entries()) {
          inspectFontDict(fVal, pageNumber, fKey.decodeText().replace(/^\//, ''));
        }
      }

      // ColorSpaces
      const csDict = resDict.lookupMaybe(PDFName.of('ColorSpace'), PDFDict);
      if (csDict) {
        for (const [csKey, csVal] of csDict.entries()) {
          const csName = csKey.decodeText().replace(/^\//, '');
          const resolvedCs = csVal instanceof PDFRef ? doc.context.lookup(csVal) : csVal;
          if (resolvedCs instanceof PDFArray && resolvedCs.size() >= 2) {
            const head = resolvedCs.get(0);
            const headRes = head instanceof PDFRef ? doc.context.lookup(head) : head;
            if (headRes instanceof PDFName && headRes.decodeText().replace(/^\//, '') === 'ICCBased') {
              inspectIccStream(resolvedCs.get(1), `Page ${pageNumber} ColorSpace /${csName}`, pageNumber, null);
            }
          }
        }
      }

      // ExtGState (check CA, ca, BM, SMask)
      const extGs = resDict.lookupMaybe(PDFName.of('ExtGState'), PDFDict);
      if (extGs) {
        for (const [gsKey, gsVal] of extGs.entries()) {
          const gsName = gsKey.decodeText().replace(/^\//, '');
          const gsDict = gsVal instanceof PDFRef ? doc.context.lookup(gsVal) : gsVal;
          if (!(gsDict instanceof PDFDict)) continue;

          const caObj = gsDict.lookup(PDFName.of('ca'));
          const CAObj = gsDict.lookup(PDFName.of('CA'));
          if (caObj instanceof PDFNumber && caObj.asNumber() < 1) {
            transparencyFindings.push({
              pageNumber,
              location: `Page ${pageNumber} ExtGState /${gsName}`,
              detail: `Non-opaque fill alpha (/ca = ${caObj.asNumber()}) uses PDF transparency.`,
            });
          }
          if (CAObj instanceof PDFNumber && CAObj.asNumber() < 1) {
            transparencyFindings.push({
              pageNumber,
              location: `Page ${pageNumber} ExtGState /${gsName}`,
              detail: `Non-opaque stroke alpha (/CA = ${CAObj.asNumber()}) uses PDF transparency.`,
            });
          }
          const bmObj = gsDict.lookup(PDFName.of('BM'));
          if (bmObj instanceof PDFName) {
            const bmName = bmObj.decodeText().replace(/^\//, '');
            if (bmName !== 'Normal' && bmName !== 'Compatible') {
              transparencyFindings.push({
                pageNumber,
                location: `Page ${pageNumber} ExtGState /${gsName}`,
                detail: `Non-normal blend mode (/BM ${bmName}) uses PDF transparency.`,
              });
            }
          }
          const smask = gsDict.lookup(PDFName.of('SMask'));
          if (smask && !(smask instanceof PDFName && smask.decodeText().replace(/^\//, '') === 'None')) {
            transparencyFindings.push({
              pageNumber,
              location: `Page ${pageNumber} ExtGState /${gsName}`,
              detail: 'Graphics state defines a transparency /SMask soft mask.',
            });
          }
        }
      }

      // XObjects (Images & Form XObjects)
      const xobjDict = resDict.lookupMaybe(PDFName.of('XObject'), PDFDict);
      if (xobjDict) {
        for (const [xKey, xVal] of xobjDict.entries()) {
          const xRefStr = xVal instanceof PDFRef ? xVal.toString() : `P${pageNumber}:${xKey.decodeText()}`;
          if (visitedResourceDicts.has(xRefStr)) continue;
          visitedResourceDicts.add(xRefStr);

          const xStream = xVal instanceof PDFRef ? doc.context.lookup(xVal) : xVal;
          if (!(xStream instanceof PDFRawStream || xStream instanceof PDFStream)) continue;
          const xDict = xStream.dict;
          const sub = xDict.lookup(PDFName.of('Subtype'));
          const subName = sub instanceof PDFName ? sub.decodeText().replace(/^\//, '') : '';

          if (xDict.get(PDFName.of('OPI'))) {
            externalDepFindings.push({
              pageNumber,
              location: `Page ${pageNumber} XObject ${xKey.decodeText()}`,
              detail: 'OPI (Open Prepress Interface) external image proxy dictionary detected.',
              isSevere: true,
            });
          }
          if (xDict.get(PDFName.of('Ref'))) {
            externalDepFindings.push({
              pageNumber,
              location: `Page ${pageNumber} XObject ${xKey.decodeText()}`,
              detail: 'Reference XObject (/Ref) pointing to an external PDF file detected.',
              isSevere: true,
            });
          }

          if (subName === 'Image') {
            const imgCs = xDict.lookup(PDFName.of('ColorSpace'));
            if (imgCs instanceof PDFName) {
              const csNm = imgCs.decodeText().replace(/^\//, '');
              if (csNm === 'DeviceRGB' || csNm === 'DeviceCMYK' || csNm === 'DeviceGray') {
                deviceColorUsages.push({ pageNumber, model: csNm });
              }
            } else if (imgCs instanceof PDFArray && imgCs.size() >= 2) {
              const head = imgCs.get(0);
              const headRes = head instanceof PDFRef ? doc.context.lookup(head) : head;
              if (headRes instanceof PDFName && headRes.decodeText().replace(/^\//, '') === 'ICCBased') {
                inspectIccStream(imgCs.get(1), `Page ${pageNumber} Image ${xKey.decodeText()}`, pageNumber, null);
              }
            }

            if (xDict.get(PDFName.of('SMask'))) {
              transparencyFindings.push({
                pageNumber,
                location: `Page ${pageNumber} Image ${xKey.decodeText()}`,
                detail: 'Image XObject uses an alpha soft mask (/SMask).',
              });
            }

            const filterVal = xDict.lookup(PDFName.of('Filter'));
            const filterTxt = filterVal instanceof PDFName ? filterVal.decodeText().replace(/^\//, '') : '';
            if (filterTxt === 'JPXDecode') {
              transparencyFindings.push({
                pageNumber,
                location: `Page ${pageNumber} Image ${xKey.decodeText()}`,
                detail: 'JPEG2000 (/JPXDecode) compression detected (prohibited in PDF/A-1; permitted in PDF/A-2/3).',
              });
            }
          } else if (subName === 'Form') {
            const grp = xDict.lookupMaybe(PDFName.of('Group'), PDFDict);
            if (grp) {
              const grpS = grp.lookup(PDFName.of('S'));
              if (grpS instanceof PDFName && grpS.decodeText().replace(/^\//, '') === 'Transparency') {
                transparencyFindings.push({
                  pageNumber,
                  location: `Page ${pageNumber} Form XObject ${xKey.decodeText()}`,
                  detail: 'Form XObject contains a transparency group (/Group /S /Transparency).',
                });
              }
            }
            const childRes = xDict.lookupMaybe(PDFName.of('Resources'), PDFDict);
            if (childRes) {
              inspectResourcesRecursive(childRes, pageNumber, depth + 1);
            }
          }
        }
      }
    };

    // Catalog-level OutputIntents inspection
    const outputIntentsArr = doc.catalog.lookupMaybe(PDFName.of('OutputIntents'), PDFArray);
    let hasOutputIntents = false;
    let hasPdfAOutputIntent = false;
    const outputIntentProfileDetails: Array<{
      subtype: string;
      identifier: string | null;
      hasDestProfile: boolean;
    }> = [];

    if (outputIntentsArr && outputIntentsArr.size() > 0) {
      hasOutputIntents = true;
      for (let i = 0; i < outputIntentsArr.size(); i++) {
        const oiObj = outputIntentsArr.get(i);
        const oiDict = oiObj instanceof PDFRef ? doc.context.lookup(oiObj) : oiObj;
        if (!(oiDict instanceof PDFDict)) continue;
        const sObj = oiDict.lookup(PDFName.of('S'));
        const subtype = sObj instanceof PDFName ? sObj.decodeText().replace(/^\//, '') : 'Unknown';
        const identifier = decodePdfTextObj(oiDict.get(PDFName.of('OutputConditionIdentifier')), doc);
        const destProf = oiDict.get(PDFName.of('DestOutputProfile'));
        const hasDestProfile = Boolean(destProf);
        if (subtype === 'GTS_PDFA1') {
          hasPdfAOutputIntent = true;
        }
        if (destProf) {
          inspectIccStream(destProf, `Catalog /OutputIntents[${i}] (${subtype})`, null, null);
        }
        outputIntentProfileDetails.push({ subtype, identifier, hasDestProfile });
      }
    }

    // Catalog-level Actions, JavaScript, OCProperties, XFA, NeedAppearances, EmbeddedFiles
    if (doc.catalog.get(PDFName.of('OpenAction'))) {
      inspectActionDict(doc.catalog.get(PDFName.of('OpenAction')), null, 'Catalog /OpenAction');
    }
    const catAA = doc.catalog.lookupMaybe(PDFName.of('AA'), PDFDict);
    if (catAA) {
      for (const [k, v] of catAA.entries()) {
        inspectActionDict(v, null, `Catalog /AA/${k.decodeText()}`);
      }
    }

    const namesDict = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    if (namesDict) {
      const jsNames = namesDict.lookupMaybe(PDFName.of('JavaScript'), PDFDict);
      if (jsNames) {
        jsFindings.push({
          pageNumber: null,
          location: 'Catalog /Names/JavaScript',
          message: 'Document-level JavaScript name tree (/Names/JavaScript) detected. Strictly prohibited in PDF/A.',
        });
      }

      // /Names/EmbeddedFiles traversal
      const efTree = namesDict.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict);
      if (efTree) {
        const walkEfTree = (node: unknown, depth = 0) => {
          if (depth > 8) return;
          const dict = node instanceof PDFRef ? doc.context.lookup(node) : node;
          if (!(dict instanceof PDFDict)) return;

          const namesArr = dict.lookupMaybe(PDFName.of('Names'), PDFArray);
          if (namesArr) {
            for (let i = 0; i + 1 < namesArr.size(); i += 2) {
              const nameStr = decodePdfTextObj(namesArr.get(i), doc) || `embedded_${i / 2 + 1}`;
              const fsObj = namesArr.get(i + 1);
              const fsDict = fsObj instanceof PDFRef ? doc.context.lookup(fsObj) : fsObj;
              if (fsDict instanceof PDFDict) {
                const ufName = decodePdfTextObj(fsDict.get(PDFName.of('UF')), doc);
                const fName = decodePdfTextObj(fsDict.get(PDFName.of('F')), doc);
                const afRelObj = fsDict.lookup(PDFName.of('AFRelationship'));
                const afRelationship =
                  afRelObj instanceof PDFName ? afRelObj.decodeText().replace(/^\//, '') : null;

                let mimeType: string | null = null;
                const efDict = fsDict.lookupMaybe(PDFName.of('EF'), PDFDict);
                const efStreamObj = efDict?.get(PDFName.of('UF')) || efDict?.get(PDFName.of('F'));
                if (efStreamObj) {
                  const sInfo = getRawStreamInfo(efStreamObj, doc);
                  const subObj = sInfo.dict?.lookup(PDFName.of('Subtype'));
                  if (subObj instanceof PDFName) {
                    mimeType = subObj.decodeText().replace(/^\//, '').replace(/#2F/gi, '/');
                  }
                } else if (fName || ufName) {
                  externalDepFindings.push({
                    pageNumber: null,
                    location: `Catalog /Names/EmbeddedFiles ("${ufName || fName}")`,
                    detail: 'Filespec references a file name without an embedded /EF stream.',
                    isSevere: true,
                  });
                }

                embeddedFileItems.push({
                  fileName: ufName || fName || nameStr,
                  mimeType,
                  afRelationship,
                  pageNumber: null,
                  source: 'Names/EmbeddedFiles',
                });
              }
            }
          }

          const kidsArr = dict.lookupMaybe(PDFName.of('Kids'), PDFArray);
          if (kidsArr) {
            for (let i = 0; i < kidsArr.size(); i++) {
              walkEfTree(kidsArr.get(i), depth + 1);
            }
          }
        };
        walkEfTree(efTree);
      }
    }

    const hasOptionalContentLayers = Boolean(doc.catalog.get(PDFName.of('OCProperties')));

    const acroForm = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
    if (acroForm) {
      if (acroForm.get(PDFName.of('XFA'))) {
        prohibitedInteractiveFindings.push({
          pageNumber: null,
          location: 'Catalog /AcroForm/XFA',
          message: 'Dynamic XFA form payload detected. All PDF/A levels strictly prohibit XFA forms.',
        });
      }
      const needApp = acroForm.lookup(PDFName.of('NeedAppearances'));
      if (needApp instanceof PDFBool && needApp.asBoolean() === true) {
        prohibitedInteractiveFindings.push({
          pageNumber: null,
          location: 'Catalog /AcroForm/NeedAppearances',
          message: '/NeedAppearances is set to true. PDF/A requires fixed appearance streams (/AP) rather than runtime viewer rendering.',
        });
      }
    }

    // Per-page inspection loop
    for (let pIdx = 0; pIdx < pageCount; pIdx++) {
      if (signal?.aborted) {
        throw createPdfProcessingError('ERR_OPERATION_ABORTED', 'PDF/A preflight cancelled.');
      }
      const pageNum = pIdx + 1;
      const pageNode = doc.getPage(pIdx).node;

      // Page transparency group
      const pageGroup = pageNode.lookupMaybe(PDFName.of('Group'), PDFDict);
      if (pageGroup) {
        const gs = pageGroup.lookup(PDFName.of('S'));
        if (gs instanceof PDFName && gs.decodeText().replace(/^\//, '') === 'Transparency') {
          transparencyFindings.push({
            pageNumber: pageNum,
            location: `Page ${pageNum} /Group`,
            detail: 'Page defines a /Transparency blending group.',
          });
        }
      }

      // Page Resources
      inspectResourcesRecursive(pageNode.Resources(), pageNum, 0);

      // Page content stream color operators
      const streamTxt = getPageStreamText(pageNode, doc);
      if (/\b(?:rg|RG)\b/.test(streamTxt)) {
        deviceColorUsages.push({ pageNumber: pageNum, model: 'DeviceRGB' });
      }
      if (/\b(?:k|K)\b/.test(streamTxt)) {
        deviceColorUsages.push({ pageNumber: pageNum, model: 'DeviceCMYK' });
      }
      if (/\b(?:g|G)\b/.test(streamTxt)) {
        deviceColorUsages.push({ pageNumber: pageNum, model: 'DeviceGray' });
      }

      // Page AA
      const pageAA = pageNode.lookupMaybe(PDFName.of('AA'), PDFDict);
      if (pageAA) {
        for (const [k, v] of pageAA.entries()) {
          inspectActionDict(v, pageNum, `Page ${pageNum} /AA/${k.decodeText()}`);
        }
      }

      // Page Annots
      const annotsArr = pageNode.lookupMaybe(PDFName.of('Annots'), PDFArray);
      if (annotsArr) {
        for (let aIdx = 0; aIdx < annotsArr.size(); aIdx++) {
          const aObj = annotsArr.get(aIdx);
          const aDict = aObj instanceof PDFRef ? doc.context.lookup(aObj) : aObj;
          if (!(aDict instanceof PDFDict)) continue;

          const subObj = aDict.lookup(PDFName.of('Subtype'));
          const subtype = subObj instanceof PDFName ? subObj.decodeText().replace(/^\//, '') : 'Unknown';

          if (
            subtype === 'Sound' ||
            subtype === 'Movie' ||
            subtype === 'Screen' ||
            subtype === 'RichMedia' ||
            subtype === '3D'
          ) {
            prohibitedInteractiveFindings.push({
              pageNumber: pageNum,
              location: `Page ${pageNum} Annotation #${aIdx + 1} (/${subtype})`,
              message: `Multimedia/interactive annotation "/${subtype}" is forbidden under ISO 19005 archival rules.`,
            });
          } else if (subtype === 'FileAttachment') {
            const fsDict = aDict.lookupMaybe(PDFName.of('FS'), PDFDict);
            const fName = fsDict ? decodePdfTextObj(fsDict.get(PDFName.of('UF')) || fsDict.get(PDFName.of('F')), doc) : null;
            const afRelObj = fsDict?.lookup(PDFName.of('AFRelationship'));
            embeddedFileItems.push({
              fileName: fName || `Attachment_P${pageNum}_${aIdx + 1}`,
              mimeType: null,
              afRelationship: afRelObj instanceof PDFName ? afRelObj.decodeText().replace(/^\//, '') : null,
              pageNumber: pageNum,
              source: 'FileAttachmentAnnotation',
            });
          }

          if (aDict.get(PDFName.of('A'))) {
            inspectActionDict(aDict.get(PDFName.of('A')), pageNum, `Page ${pageNum} Annotation #${aIdx + 1}`);
          }
          const annAA = aDict.lookupMaybe(PDFName.of('AA'), PDFDict);
          if (annAA) {
            for (const [k, v] of annAA.entries()) {
              inspectActionDict(v, pageNum, `Page ${pageNum} Annotation #${aIdx + 1} /AA/${k.decodeText()}`);
            }
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // Build Checks 2..10
    // ------------------------------------------------------------------------

    // Check 2: Embedded fonts and font embedding problems
    let check2: PdfACheckResult;
    const unembeddedFonts = inspectedFonts.filter((f) => !f.isEmbedded);
    {
      const findings: PdfAFinding[] = [];
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      for (const uf of unembeddedFonts) {
        findings.push({
          id: `font-unembedded-p${uf.pageNumber}-${uf.name}`,
          checkId: 'font-embedding',
          checkNumber: 2,
          checkName: 'Embedded Fonts & Font Embedding',
          severity: 'error',
          pageNumber: uf.pageNumber,
          location: `Page ${uf.pageNumber} · Font "${uf.name}" (${uf.subtype})`,
          message: uf.reason || `Font "${uf.name}" is not embedded.`,
          remediation: 'Re-export the PDF with all fonts (including Standard 14 fonts such as Helvetica/Times) fully embedded.',
        });
      }

      const missingUnicodeFonts = inspectedFonts.filter(
        (f) => f.isEmbedded && !f.hasToUnicode && (f.subtype === 'Type0' || declaredProfile.conformance === 'A' || declaredProfile.conformance === 'U')
      );

      if (inspectedFonts.length === 0) {
        status = 'NOT_CHECKED';
        summary = 'No font resources were referenced across document pages (document may be blank or scanned image-only).';
      } else if (unembeddedFonts.length > 0) {
        status = 'FAIL';
        summary = `Detected ${unembeddedFonts.length} unembedded font(s) out of ${inspectedFonts.length} inspected font reference(s). PDF/A requires 100% font embedding.`;
      } else if (
        missingUnicodeFonts.length > 0 &&
        (declaredProfile.conformance === 'A' || declaredProfile.conformance === 'U')
      ) {
        status = 'FAIL';
        summary = `All ${inspectedFonts.length} fonts are embedded, but ${missingUnicodeFonts.length} font(s) lack a /ToUnicode CMap required for PDF/A-${declaredProfile.part}${declaredProfile.conformance.toLowerCase()}.`;
        for (const mf of missingUnicodeFonts) {
          findings.push({
            id: `font-tounicode-p${mf.pageNumber}-${mf.name}`,
            checkId: 'font-embedding',
            checkNumber: 2,
            checkName: 'Embedded Fonts & Font Embedding',
            severity: 'error',
            pageNumber: mf.pageNumber,
            location: `Page ${mf.pageNumber} · Font "${mf.name}"`,
            message: 'Missing /ToUnicode mapping required by level A / U conformance.',
            remediation: 'Re-export with Unicode CMap generation enabled.',
          });
        }
      } else if (missingUnicodeFonts.length > 0) {
        status = 'WARNING';
        summary = `All ${inspectedFonts.length} font resource(s) have embedded streams, though ${missingUnicodeFonts.length} lack /ToUnicode CMaps (allowed in level B, disallowed in level A/U).`;
        for (const mf of missingUnicodeFonts) {
          findings.push({
            id: `font-tounicode-warn-p${mf.pageNumber}-${mf.name}`,
            checkId: 'font-embedding',
            checkNumber: 2,
            checkName: 'Embedded Fonts & Font Embedding',
            severity: 'warning',
            pageNumber: mf.pageNumber,
            location: `Page ${mf.pageNumber} · Font "${mf.name}"`,
            message: 'Composite or subset font omits a /ToUnicode CMap (problematic for PDF/A-2u or archival text copy).',
            remediation: 'Embed /ToUnicode CMaps for reliable character mapping.',
          });
        }
      } else {
        status = 'PASS';
        summary = `All ${inspectedFonts.length} inspected font reference(s) include embedded font programs (/FontFile*).`;
      }

      check2 = {
        id: 'font-embedding',
        checkNumber: 2,
        name: 'Embedded Fonts & Font Embedding',
        category: 'Fonts',
        status,
        verifiableScope: 'Checks /FontDescriptor and non-empty /FontFile*/CharProcs streams plus /ToUnicode CMaps across pages & Form XObjects.',
        unverifiedScope: 'Does not parse CFF/TrueType internal Widths tables, CIDToGIDMap consistency, or glyph bounding-box parity (use veraPDF).',
        summary,
        recommendation:
          status === 'PASS'
            ? 'Embedded streams verified; verify glyph-width table parity with veraPDF if full certification is needed.'
            : 'Re-export the PDF with complete font embedding enabled for all typefaces, including Helvetica/Times/Courier.',
        metrics: {
          totalFontsInspected: inspectedFonts.length,
          unembeddedFontsCount: unembeddedFonts.length,
        },
        findings,
      };
    }

    // Check 3: Color-space & OutputIntent information
    let check3: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      const uniqueDeviceModels = [...new Set(deviceColorUsages.map((d) => d.model))];
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      if (uniqueDeviceModels.length > 0 && !hasOutputIntents) {
        status = 'FAIL';
        summary = `Uncalibrated device color (${uniqueDeviceModels.join(', ')}) is used without a Catalog /OutputIntents entry.`;
        findings.push({
          id: 'color-no-output-intent',
          checkId: 'color-spaces-output-intent',
          checkNumber: 3,
          checkName: 'Color Spaces & OutputIntents',
          severity: 'error',
          pageNumber: deviceColorUsages[0]?.pageNumber ?? null,
          location: 'Document Catalog /OutputIntents',
          message: `Document uses ${uniqueDeviceModels.join(', ')} without a GTS_PDFA1 archival OutputIntent.`,
          remediation: 'Add a GTS_PDFA1 /OutputIntents entry with an embedded ICC /DestOutputProfile (e.g., sRGB IEC61966-2.1 or CMYK profile).',
        });
      } else if (hasOutputIntents && !hasPdfAOutputIntent) {
        status = 'FAIL';
        summary = `Catalog /OutputIntents is present, but none use subtype /GTS_PDFA1 (found: ${outputIntentProfileDetails.map((d) => d.subtype).join(', ')}).`;
        findings.push({
          id: 'color-wrong-oi-subtype',
          checkId: 'color-spaces-output-intent',
          checkNumber: 3,
          checkName: 'Color Spaces & OutputIntents',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /OutputIntents',
          message: 'ISO 19005 requires an archival OutputIntent dictionary with /S /GTS_PDFA1.',
          remediation: 'Re-export with a valid /GTS_PDFA1 OutputIntent and matching ICC profile.',
        });
      } else if (uniqueDeviceModels.includes('DeviceRGB') && uniqueDeviceModels.includes('DeviceCMYK')) {
        status = 'WARNING';
        summary = `GTS_PDFA1 OutputIntent is present, but document mixes uncalibrated DeviceRGB and DeviceCMYK across pages.`;
        findings.push({
          id: 'color-mixed-device-models',
          checkId: 'color-spaces-output-intent',
          checkNumber: 3,
          checkName: 'Color Spaces & OutputIntents',
          severity: 'warning',
          pageNumber: null,
          location: 'Page Color Operators / Image Resources',
          message: 'Mixing DeviceRGB and DeviceCMYK cannot both match a single OutputIntent color space under strict PDF/A color rules.',
          remediation: 'Convert DeviceRGB or DeviceCMYK objects to ICCBased color spaces so color interpretation is unambiguous.',
        });
      } else if (uniqueDeviceModels.length === 0 && !hasOutputIntents && iccProfilesFound.length === 0) {
        status = 'NOT_CHECKED';
        summary = 'No device color operators, ICCBased spaces, or /OutputIntents were found to evaluate color conformance.';
      } else {
        const oiList = outputIntentProfileDetails
          .map((d) => `${d.subtype}${d.identifier ? ` (${d.identifier})` : ''}`)
          .join(', ');
        status = 'PASS';
        summary = hasPdfAOutputIntent
          ? `GTS_PDFA1 OutputIntent detected (${oiList})${uniqueDeviceModels.length > 0 ? ` covering ${uniqueDeviceModels.join(', ')}` : ''}.`
          : `No uncalibrated device color misuse detected; document uses ICCBased/calibrated spaces.`;
      }

      check3 = {
        id: 'color-spaces-output-intent',
        checkNumber: 3,
        name: 'Color Spaces & OutputIntents',
        category: 'Color & Output Intent',
        status,
        verifiableScope: 'Inspects Catalog /OutputIntents (/S /GTS_PDFA1), device color operators, and ICCBased color space declarations.',
        unverifiedScope: 'Does not verify spot-color /Separation /DeviceN consistency tables or rendering intent rules inside streams.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'Verify OutputIntent vs page color space compatibility using veraPDF.'
            : 'Include a valid /GTS_PDFA1 /OutputIntents dictionary with an embedded ICC DestOutputProfile.',
        metrics: {
          hasOutputIntents,
          hasPdfAOutputIntent,
          deviceColorsDetected: uniqueDeviceModels.join(', ') || 'None',
        },
        findings,
      };
    }

    // Check 4: ICC profile availability
    let check4: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      const invalidIccs = iccProfilesFound.filter((p) => !p.validHeader || p.channelMismatch);
      const v4InPdfA1 =
        declaredProfile.part === '1'
          ? iccProfilesFound.filter((p) => p.majorVersion !== null && p.majorVersion >= 4)
          : [];

      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      if (hasOutputIntents && iccProfilesFound.length === 0) {
        status = 'FAIL';
        summary = 'Catalog /OutputIntents is present, but no embedded ICC /DestOutputProfile stream was found.';
        findings.push({
          id: 'icc-missing-destprofile',
          checkId: 'icc-profile',
          checkNumber: 4,
          checkName: 'ICC Profile Availability',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /OutputIntents/DestOutputProfile',
          message: 'OutputIntent lacks an embedded ICC profile stream.',
          remediation: 'Embed a standard RGB or CMYK ICC profile stream inside /DestOutputProfile.',
        });
      } else if (iccProfilesFound.length === 0) {
        status = 'NOT_CHECKED';
        summary = 'No embedded ICC profiles were found in OutputIntents or page /ICCBased ColorSpaces.';
      } else if (invalidIccs.length > 0) {
        status = 'FAIL';
        summary = `Detected ${invalidIccs.length} malformed or channel-mismatched ICC profile stream(s).`;
        for (const inv of invalidIccs) {
          findings.push({
            id: `icc-invalid-${inv.location}`,
            checkId: 'icc-profile',
            checkNumber: 4,
            checkName: 'ICC Profile Availability',
            severity: 'error',
            pageNumber: inv.pageNumber,
            location: inv.location,
            message:
              inv.errorReason ||
              `ICC profile color space "${inv.colorSpaceTag}" conflicts with /N=${inv.nChannels}.`,
            remediation: 'Re-embed a valid ICC color profile matching the declared channel count.',
          });
        }
      } else if (v4InPdfA1.length > 0) {
        status = 'FAIL';
        summary = `Detected ${v4InPdfA1.length} ICC v${v4InPdfA1[0].majorVersion} profile(s), which are prohibited by PDF/A-1 (requires ICC v2).`;
        for (const p of v4InPdfA1) {
          findings.push({
            id: `icc-v4-pdfa1-${p.location}`,
            checkId: 'icc-profile',
            checkNumber: 4,
            checkName: 'ICC Profile Availability',
            severity: 'error',
            pageNumber: p.pageNumber,
            location: p.location,
            message: `ICC profile version ${p.majorVersion}.${p.minorVersion} exceeds PDF/A-1's ICC v2 restriction.`,
            remediation: 'Use an ICC v2 profile or target PDF/A-2 / PDF/A-3 which permit ICC v4.',
          });
        }
      } else {
        const desc = iccProfilesFound
          .map((p) => `${p.colorSpaceTag?.trim() || 'ICC'} v${p.majorVersion ?? '?'}.${p.minorVersion ?? 0}`)
          .join(', ');
        status = 'PASS';
        summary = `Found ${iccProfilesFound.length} valid embedded ICC profile stream(s) with acsp signature (${desc}).`;
      }

      check4 = {
        id: 'icc-profile',
        checkNumber: 4,
        name: 'ICC Profile Availability',
        category: 'Color & Output Intent',
        status,
        verifiableScope: 'Verifies ICC stream presence, 128-byte header acsp magic bytes, major version vs PDF/A-1 limit, and channel count.',
        unverifiedScope: 'Does not parse full LUT tag tables or verify profile rendering conformance against ISO 15076.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'ICC header and stream presence verified.'
            : 'Ensure a valid embedded ICC profile (v2 for PDF/A-1, v2/v4 for PDF/A-2/3) is present.',
        metrics: {
          iccProfileCount: iccProfilesFound.length,
        },
        findings,
      };
    }

    // Check 5: Encryption & password protection
    const check5: PdfACheckResult = {
      id: 'encryption',
      checkNumber: 5,
      name: 'Encryption & Password Protection',
      category: 'Prohibited Features',
      status: isEncrypted ? 'FAIL' : 'PASS',
      verifiableScope: 'Detects PDF /Encrypt trailer dictionary and permission/password locks.',
      summary: isEncrypted
        ? 'Document contains a PDF /Encrypt dictionary. Encryption and permission passwords are strictly prohibited by all PDF/A levels.'
        : 'Document is unencrypted (no /Encrypt dictionary detected).',
      recommendation: isEncrypted
        ? 'Remove all open passwords and permission locks before archival conversion.'
        : 'No encryption detected.',
      metrics: { isEncrypted },
      findings: isEncrypted
        ? [
            {
              id: 'enc-present',
              checkId: 'encryption',
              checkNumber: 5,
              checkName: 'Encryption & Password Protection',
              severity: 'error',
              pageNumber: null,
              location: 'PDF Trailer /Encrypt',
              message: 'ISO 19005 strictly prohibits encrypted PDF documents (including owner-only permission locks).',
              remediation: 'Decrypt the PDF and save without security restrictions before archiving as PDF/A.',
            },
          ]
        : [],
    };

    // Check 6: JavaScript & prohibited interactive features
    let check6: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      for (let i = 0; i < jsFindings.length; i++) {
        findings.push({
          id: `js-finding-${i}`,
          checkId: 'javascript-interactive',
          checkNumber: 6,
          checkName: 'JavaScript & Prohibited Interactive Features',
          severity: 'error',
          pageNumber: jsFindings[i].pageNumber,
          location: jsFindings[i].location,
          message: jsFindings[i].message,
          remediation: 'Remove all JavaScript actions and scripts from the document.',
        });
      }
      for (let i = 0; i < prohibitedInteractiveFindings.length; i++) {
        findings.push({
          id: `interactive-finding-${i}`,
          checkId: 'javascript-interactive',
          checkNumber: 6,
          checkName: 'JavaScript & Prohibited Interactive Features',
          severity: 'error',
          pageNumber: prohibitedInteractiveFindings[i].pageNumber,
          location: prohibitedInteractiveFindings[i].location,
          message: prohibitedInteractiveFindings[i].message,
          remediation: 'Flatten XFA/interactive scripts and replace non-archival multimedia/actions.',
        });
      }

      const hasProblems = findings.length > 0;
      check6 = {
        id: 'javascript-interactive',
        checkNumber: 6,
        name: 'JavaScript & Prohibited Interactive Features',
        category: 'Prohibited Features',
        status: hasProblems ? 'FAIL' : 'PASS',
        verifiableScope: 'Scans Catalog /Names/JavaScript, /OpenAction, /AA, page/annotation actions, XFA, NeedAppearances, and multimedia annotations.',
        unverifiedScope: 'Does not inspect individual widget /AP appearance flags for every interactive form field annotation.',
        summary: hasProblems
          ? `Detected ${findings.length} prohibited JavaScript or non-archival interactive feature(s).`
          : 'No JavaScript, XFA forms, NeedAppearances flags, or prohibited multimedia/action subtypes detected.',
        recommendation: hasProblems
          ? 'Strip all JavaScript, Launch/multimedia actions, and XFA payloads before archival export.'
          : 'No prohibited scripts or interactive payloads found in scanned structures.',
        metrics: {
          hasJavaScript: jsFindings.length > 0,
          prohibitedFeaturesCount: prohibitedInteractiveFindings.length,
        },
        findings,
      };
    }

    // Check 7: Embedded files & attachments
    let check7: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      if (embeddedFileItems.length === 0) {
        status = 'PASS';
        summary = 'No embedded files (/Names/EmbeddedFiles) or FileAttachment annotations detected.';
      } else if (declaredProfile.part === '1') {
        status = 'FAIL';
        summary = `Detected ${embeddedFileItems.length} embedded file(s), which are strictly prohibited under declared PDF/A-1.`;
        for (const item of embeddedFileItems) {
          findings.push({
            id: `ef-pdfa1-${item.fileName}`,
            checkId: 'embedded-files',
            checkNumber: 7,
            checkName: 'Embedded Files & Attachments',
            severity: 'error',
            pageNumber: item.pageNumber,
            location: `${item.source} ("${item.fileName}")`,
            message: 'PDF/A-1 strictly prohibits all embedded files and file attachment annotations.',
            remediation: 'Remove all embedded attachments or convert to PDF/A-3 if non-PDF attachments must be retained.',
          });
        }
      } else if (declaredProfile.part === '2') {
        const nonPdfItems = embeddedFileItems.filter(
          (i) => i.mimeType && !i.mimeType.toLowerCase().includes('pdf')
        );
        if (nonPdfItems.length > 0) {
          status = 'FAIL';
          summary = `PDF/A-2 permits only PDF/A-compliant PDF attachments, but found non-PDF attachment(s): ${nonPdfItems.map((i) => i.fileName).join(', ')}.`;
        } else {
          status = 'WARNING';
          summary = `Detected ${embeddedFileItems.length} embedded file(s). PDF/A-2 permits attachments ONLY if every attached file is itself PDF/A compliant (cannot be certified here).`;
        }
        for (const item of embeddedFileItems) {
          findings.push({
            id: `ef-pdfa2-${item.fileName}`,
            checkId: 'embedded-files',
            checkNumber: 7,
            checkName: 'Embedded Files & Attachments',
            severity: nonPdfItems.includes(item) ? 'error' : 'warning',
            pageNumber: item.pageNumber,
            location: `${item.source} ("${item.fileName}")`,
            message: nonPdfItems.includes(item)
              ? `Attachment MIME type "${item.mimeType}" is not PDF; PDF/A-2 forbids non-PDF attachments.`
              : 'PDF/A-2 requires recursively validating that this attached PDF is also PDF/A compliant.',
            remediation: 'Ensure all attachments are PDF/A compliant or upgrade parent document to PDF/A-3 with /AFRelationship.',
          });
        }
      } else if (declaredProfile.part === '3') {
        const missingMeta = embeddedFileItems.filter((i) => !i.afRelationship || !i.mimeType);
        if (missingMeta.length > 0) {
          status = 'FAIL';
          summary = `PDF/A-3 requires /AFRelationship and MIME /Subtype metadata on embedded files, missing on ${missingMeta.length} attachment(s).`;
        } else {
          status = 'WARNING';
          summary = `Detected ${embeddedFileItems.length} embedded file(s) with PDF/A-3 /AFRelationship metadata; confirm /AF catalog associations with veraPDF.`;
        }
        for (const item of embeddedFileItems) {
          findings.push({
            id: `ef-pdfa3-${item.fileName}`,
            checkId: 'embedded-files',
            checkNumber: 7,
            checkName: 'Embedded Files & Attachments',
            severity: !item.afRelationship || !item.mimeType ? 'error' : 'warning',
            pageNumber: item.pageNumber,
            location: `${item.source} ("${item.fileName}")`,
            message: !item.afRelationship || !item.mimeType
              ? `Missing required PDF/A-3 metadata (/AFRelationship=${item.afRelationship ?? 'MISSING'}, MIME=${item.mimeType ?? 'MISSING'}).`
              : `Embedded file declares /AFRelationship=${item.afRelationship}, MIME=${item.mimeType}.`,
            remediation: 'Ensure every embedded file is linked via Catalog/StructElem /AF and includes valid /AFRelationship and MIME /Subtype.',
          });
        }
      } else {
        status = 'FAIL';
        summary = `Detected ${embeddedFileItems.length} embedded file(s)/attachment(s) in an unprofiled PDF (prohibited in PDF/A-1; restricted in PDF/A-2/3).`;
        for (const item of embeddedFileItems) {
          findings.push({
            id: `ef-unprofiled-${item.fileName}`,
            checkId: 'embedded-files',
            checkNumber: 7,
            checkName: 'Embedded Files & Attachments',
            severity: 'error',
            pageNumber: item.pageNumber,
            location: `${item.source} ("${item.fileName}")`,
            message: `Embedded attachment "${item.fileName}"${item.mimeType ? ` (${item.mimeType})` : ''} violates PDF/A-1 and requires strict PDF/A-2/3 constraints.`,
            remediation: 'Remove attachments for PDF/A-1/2b compliance or package explicitly as PDF/A-3.',
          });
        }
      }

      check7 = {
        id: 'embedded-files',
        checkNumber: 7,
        name: 'Embedded Files & Attachments',
        category: 'Attachments & Dependencies',
        status,
        verifiableScope: 'Inspects /Catalog/Names/EmbeddedFiles and page /FileAttachment annotations, including MIME /Subtype and /AFRelationship.',
        unverifiedScope: 'Does not recursively validate whether PDF attachments inside PDF/A-2 are themselves compliant.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'No embedded attachments found.'
            : 'Remove attachments (PDF/A-1) or ensure valid PDF/A-2/3 embedding rules.',
        metrics: { embeddedFilesCount: embeddedFileItems.length },
        findings,
      };
    }

    // Check 8: Transparency & unsupported features (e.g. OCProperties / JPXDecode)
    let check8: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      const hasTransparencyOrLayers = transparencyFindings.length > 0 || hasOptionalContentLayers;
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      if (!hasTransparencyOrLayers) {
        status = 'PASS';
        summary = 'No PDF transparency groups, soft masks, non-opaque alpha states, JPEG2000 images, or Optional Content layers detected.';
      } else if (declaredProfile.part === '2' || declaredProfile.part === '3') {
        status = 'PASS';
        summary = `Transparency and/or layers detected (${transparencyFindings.length} transparency indicator(s), OCG layers=${hasOptionalContentLayers}); permitted under declared PDF/A-${declaredProfile.part}.`;
        for (const tf of transparencyFindings.slice(0, 12)) {
          findings.push({
            id: `transp-info-p${tf.pageNumber}-${tf.location}`,
            checkId: 'transparency-features',
            checkNumber: 8,
            checkName: 'Transparency & Unsupported Features',
            severity: 'info',
            pageNumber: tf.pageNumber,
            location: tf.location,
            message: `${tf.detail} Allowed in PDF/A-${declaredProfile.part}.`,
            remediation: 'No action needed for PDF/A-2/3; flatten if targeting PDF/A-1.',
          });
        }
      } else {
        // PDF/A-1 (FAIL) or undeclared profile (WARNING)
        const isStrictFail = declaredProfile.part === '1';
        status = isStrictFail ? 'FAIL' : 'WARNING';
        summary = isStrictFail
          ? `Detected ${transparencyFindings.length} transparency/JPX indicator(s)${hasOptionalContentLayers ? ' and /OCProperties layers' : ''}, which are strictly prohibited in PDF/A-1.`
          : `Detected ${transparencyFindings.length} transparency/JPX indicator(s)${hasOptionalContentLayers ? ' and /OCProperties layers' : ''} (disallowed in PDF/A-1; permitted in PDF/A-2/3).`;

        if (hasOptionalContentLayers) {
          findings.push({
            id: 'ocg-layers-detected',
            checkId: 'transparency-features',
            checkNumber: 8,
            checkName: 'Transparency & Unsupported Features',
            severity: isStrictFail ? 'error' : 'warning',
            pageNumber: null,
            location: 'Catalog /OCProperties',
            message: 'Optional Content Groups (PDF layers) are prohibited in PDF/A-1.',
            remediation: 'Flatten layers or export as PDF/A-2b/3b.',
          });
        }
        for (const tf of transparencyFindings.slice(0, 20)) {
          findings.push({
            id: `transp-${tf.pageNumber}-${tf.location}`,
            checkId: 'transparency-features',
            checkNumber: 8,
            checkName: 'Transparency & Unsupported Features',
            severity: isStrictFail ? 'error' : 'warning',
            pageNumber: tf.pageNumber,
            location: tf.location,
            message: tf.detail,
            remediation: 'Flatten transparency when targeting PDF/A-1, or use PDF/A-2b/3b.',
          });
        }
      }

      check8 = {
        id: 'transparency-features',
        checkNumber: 8,
        name: 'Transparency & Unsupported Features',
        category: 'Prohibited Features',
        status,
        verifiableScope: 'Checks page/Form XObject /Group/S/Transparency, ExtGState /ca, /CA, /BM, /SMask, Image /SMask, /JPXDecode, and /OCProperties.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'No conflicting transparency or layer violations detected.'
            : 'Flatten transparency and layers for PDF/A-1, or target PDF/A-2/3.',
        metrics: {
          hasTransparency: transparencyFindings.length > 0,
          hasOptionalContentLayers,
        },
        findings,
      };
    }

    // Check 9: Metadata & XMP consistency
    let check9: PdfACheckResult;
    {
      const findings: PdfAFinding[] = [];
      let status: PdfACheckStatus = 'PASS';
      let summary = '';

      const infoPairs: Array<{ label: string; infoVal: string | null; xmpTag: string }> = [
        { label: 'Title', infoVal: (() => { try { return doc.getTitle()?.trim() || null; } catch { return null; } })(), xmpTag: 'dc:title' },
        { label: 'Author', infoVal: (() => { try { return doc.getAuthor()?.trim() || null; } catch { return null; } })(), xmpTag: 'dc:creator' },
        { label: 'Subject', infoVal: (() => { try { return doc.getSubject()?.trim() || null; } catch { return null; } })(), xmpTag: 'dc:description' },
        { label: 'Creator', infoVal: (() => { try { return doc.getCreator()?.trim() || null; } catch { return null; } })(), xmpTag: 'xmp:CreatorTool' },
        { label: 'Producer', infoVal: (() => { try { return doc.getProducer()?.trim() || null; } catch { return null; } })(), xmpTag: 'pdf:Producer' },
        { label: 'Keywords', infoVal: (() => { try { return doc.getKeywords()?.trim() || null; } catch { return null; } })(), xmpTag: 'pdf:Keywords' },
      ];

      // Filter binary garble if encrypted Info wasn't decrypted
      for (const pair of infoPairs) {
        if (pair.infoVal && /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(pair.infoVal)) {
          pair.infoVal = null;
        }
      }

      if (!xmpInfo.hasMetadataEntry && !jsXmpRaw) {
        status = 'FAIL';
        summary = 'Catalog /Metadata XMP packet is missing; PDF/A requires synchronized XMP metadata.';
        findings.push({
          id: 'xmp-missing',
          checkId: 'xmp-metadata-consistency',
          checkNumber: 9,
          checkName: 'Metadata & XMP Consistency',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /Metadata',
          message: 'No XMP packet exists to synchronize with PDF /Info entries.',
          remediation: 'Embed an uncompressed UTF-8 XMP metadata packet synchronized with PDF /Info properties.',
        });
      } else {
        if (declaredProfile.part === '1' && xmpInfo.filterNames.length > 0) {
          status = 'FAIL';
          findings.push({
            id: 'xmp-compressed-pdfa1',
            checkId: 'xmp-metadata-consistency',
            checkNumber: 9,
            checkName: 'Metadata & XMP Consistency',
            severity: 'error',
            pageNumber: null,
            location: 'Catalog /Metadata /Filter',
            message: `Catalog /Metadata stream uses compression filter (${xmpInfo.filterNames.join(', ')}); PDF/A-1 requires uncompressed XMP metadata streams.`,
            remediation: 'Write /Catalog/Metadata without stream compression filters for PDF/A-1.',
          });
        }

        let mismatchCount = 0;
        for (const p of infoPairs) {
          const xmpVal = extractXmlTagOrAttr(effectiveXmpText, p.xmpTag);
          if (p.infoVal && !xmpVal) {
            mismatchCount++;
            findings.push({
              id: `xmp-missing-mirror-${p.label}`,
              checkId: 'xmp-metadata-consistency',
              checkNumber: 9,
              checkName: 'Metadata & XMP Consistency',
              severity: 'error',
              pageNumber: null,
              location: `/Info /${p.label} vs XMP ${p.xmpTag}`,
              message: `/Info ${p.label} ("${p.infoVal.slice(0, 60)}") exists, but matching XMP ${p.xmpTag} entry is missing.`,
              remediation: `Synchronize XMP ${p.xmpTag} with /Info /${p.label}.`,
            });
          } else if (p.infoVal && xmpVal && p.infoVal !== xmpVal) {
            mismatchCount++;
            findings.push({
              id: `xmp-mismatch-${p.label}`,
              checkId: 'xmp-metadata-consistency',
              checkNumber: 9,
              checkName: 'Metadata & XMP Consistency',
              severity: 'error',
              pageNumber: null,
              location: `/Info /${p.label} vs XMP ${p.xmpTag}`,
              message: `/Info ${p.label} ("${p.infoVal.slice(0, 40)}") does not match XMP ${p.xmpTag} ("${xmpVal.slice(0, 40)}").`,
              remediation: `Align /Info /${p.label} and XMP ${p.xmpTag} to identical values.`,
            });
          }
        }

        if (findings.some((f) => f.severity === 'error')) {
          status = 'FAIL';
          summary = `Found ${findings.length} XMP metadata consistency issue(s) between Catalog /Metadata and /Info.`;
        } else {
          status = 'PASS';
          summary = 'Catalog /Metadata XMP packet is present and inspected /Info fields match their XMP properties.';
        }
      }

      check9 = {
        id: 'xmp-metadata-consistency',
        checkNumber: 9,
        name: 'Metadata & XMP Consistency',
        category: 'Identification & Metadata',
        status,
        verifiableScope: 'Checks Catalog /Metadata stream filters and compares /Info Title/Author/Subject/Creator/Producer/Keywords against XMP tags.',
        unverifiedScope: 'Does not validate PDF/A custom extension schema descriptors (pdfaExtension) or timezone syntax beyond string matching.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'Core XMP and /Info fields are consistent; verify custom XMP extension schemas via veraPDF.'
            : 'Synchronize PDF /Info properties with the XMP metadata stream and keep XMP uncompressed for PDF/A-1.',
        metrics: {
          hasXmpMetadata: xmpInfo.hasMetadataEntry || Boolean(jsXmpRaw),
          xmpMetadataCompressed: xmpInfo.filterNames.length > 0,
        },
        findings,
      };
    }

    // Check 10: External dependencies & archival risks
    let check10: PdfACheckResult;
    {
      const severeDeps = externalDepFindings.filter((d) => d.isSevere);
      const nonSevereDeps = externalDepFindings.filter((d) => !d.isSevere);
      const findings: PdfAFinding[] = externalDepFindings.map((d, idx) => ({
        id: `ext-dep-${idx}`,
        checkId: 'external-dependencies-archival',
        checkNumber: 10,
        checkName: 'External Dependencies & Archival Risks',
        severity: d.isSevere ? 'error' : 'warning',
        pageNumber: d.pageNumber,
        location: d.location,
        message: d.detail,
        remediation: d.isSevere
          ? 'Remove external stream, OPI, Reference XObject, or GoToR/Launch dependencies so the document is self-contained.'
          : 'Note that external web URIs depend on external network resources remaining reachable.',
      }));

      let status: PdfACheckStatus = 'PASS';
      let summary = '';
      if (severeDeps.length > 0) {
        status = 'FAIL';
        summary = `Detected ${severeDeps.length} self-containment violation(s) (external files, Reference XObjects, OPI, or remote/launch actions).`;
      } else if (nonSevereDeps.length > 0) {
        status = 'WARNING';
        summary = `No external file/stream references found, but detected ${nonSevereDeps.length} external URI link(s).`;
      } else {
        status = 'PASS';
        summary = 'No external file specifications, Reference XObjects, OPI proxies, or remote launch/form actions detected.';
      }

      check10 = {
        id: 'external-dependencies-archival',
        checkNumber: 10,
        name: 'External Dependencies & Archival Risks',
        category: 'Attachments & Dependencies',
        status,
        verifiableScope: 'Checks for external /F without /EF, Reference XObjects (/Ref), /OPI proxies, /GoToR, /Launch, /SubmitForm, and /URI links.',
        unverifiedScope: 'Cannot inspect external HTTP destinations or non-standard third-party plug-in dependencies.',
        summary,
        recommendation:
          status === 'PASS'
            ? 'Document appears structurally self-contained for inspected external references.'
            : 'Embed or remove all external file/stream references before archival.',
        metrics: {
          severeExternalDeps: severeDeps.length,
          uriLinksCount: nonSevereDeps.length,
        },
        findings,
      };
    }

    const checks = [
      check1,
      check2,
      check3,
      check4,
      check5,
      check6,
      check7,
      check8,
      check9,
      check10,
    ];

    const passed = checks.filter((c) => c.status === 'PASS').length;
    const failed = checks.filter((c) => c.status === 'FAIL').length;
    const warningsCount = checks.filter((c) => c.status === 'WARNING').length;
    const notChecked = checks.filter((c) => c.status === 'NOT_CHECKED').length;
    const totalFindings = checks.reduce((s, c) => s + c.findings.length, 0);

    let preflightStatus: PdfAPreflightStatus;
    let preflightStatusLabel: string;
    let preflightSummary: string;

    if (!declaredProfile.declared) {
      preflightStatus = 'NO_PDFA_DECLARATION';
      preflightStatusLabel =
        failed > 0 ? 'Not Declared PDF/A · Preflight Issues Found' : 'No PDF/A Profile Declared';
      preflightSummary =
        `No PDF/A metadata identification found. Automated preflight completed: ${passed} passed, ${failed} failed, ${warningsCount} warning(s), ${notChecked} not checked.`;
    } else if (failed > 0) {
      preflightStatus = 'PREFLIGHT_FAILED';
      preflightStatusLabel = `Declares ${declaredProfile.displayLabel} · Failed Preflight (${failed})`;
      preflightSummary =
        `Document declares ${declaredProfile.displayLabel}, but browser-local preflight found ${failed} failing check(s) (${warningsCount} warning(s), ${notChecked} not checked). Metadata declaration does not guarantee compliance.`;
    } else if (warningsCount > 0) {
      preflightStatus = 'PREFLIGHT_WARNINGS';
      preflightStatusLabel = `Declares ${declaredProfile.displayLabel} · Preflight Warnings (${warningsCount})`;
      preflightSummary =
        `Document declares ${declaredProfile.displayLabel} with 0 hard preflight failures, ${warningsCount} warning(s), and ${notChecked} not checked item(s). Run veraPDF to verify full ISO 19005 conformance.`;
    } else {
      preflightStatus = 'PREFLIGHT_PASS_WITH_LIMITATIONS';
      preflightStatusLabel = `Declares ${declaredProfile.displayLabel} · Preflight Checks Passed (Not Certified)`;
      preflightSummary =
        `Document declares ${declaredProfile.displayLabel} and passed ${passed} automated browser-local preflight checks (${notChecked} not checked). Not a certified ISO 19005 validation — confirm with veraPDF.`;
    }

    const reportData: PdfAValidationReportData = {
      fileName,
      byteLength: inputBytes,
      pageCount,
      pdfVersion,
      isEncrypted,
      declaredProfile,
      preflightStatus,
      preflightStatusLabel,
      preflightSummary,
      disclaimer,
      counts: {
        totalChecks: checks.length,
        passed,
        failed,
        warnings: warningsCount,
        notChecked,
        totalFindings,
      },
      summaryFacts: {
        hasXmpMetadata: xmpInfo.hasMetadataEntry || Boolean(jsXmpRaw),
        xmpMetadataCompressed: xmpInfo.filterNames.length > 0,
        totalFontsInspected: inspectedFonts.length,
        unembeddedFontsCount: unembeddedFonts.length,
        hasOutputIntents,
        hasPdfAOutputIntent,
        iccProfileCount: iccProfilesFound.length,
        hasJavaScript: jsFindings.length > 0,
        embeddedFilesCount: embeddedFileItems.length,
        hasTransparency: transparencyFindings.length > 0,
        hasExternalDependencies: externalDepFindings.some((d) => d.isSevere),
      },
      checks,
      generatedAtIso: new Date().toISOString(),
    };

    const previewText = buildTextReport(reportData);
    const stem = stripExt(fileName);
    const txtBytes = new TextEncoder().encode(previewText);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(reportData, null, 2));

    const txtFile: PdfOutputFile = {
      fileName: `${stem}_pdfa_preflight.txt`,
      mimeType: 'text/plain',
      bytes: txtBytes,
      byteLength: txtBytes.byteLength,
    };
    const jsonFile: PdfOutputFile = {
      fileName: `${stem}_pdfa_preflight.json`,
      mimeType: 'application/json',
      bytes: jsonBytes,
      byteLength: jsonBytes.byteLength,
    };

    const inspectionReport: PdfInspectionReport = {
      reportType: 'pdfa-validator',
      summaryMetrics: [
        { label: 'Declared Profile', value: declaredProfile.displayLabel },
        { label: 'Preflight Status', value: preflightStatusLabel },
        { label: 'Passed', value: passed },
        { label: 'Failed', value: failed },
        { label: 'Warnings', value: warningsCount },
        { label: 'Not Checked', value: notChecked },
      ],
      tableHeaders: ['#', 'Check', 'Status', 'Summary'],
      tableRows: checks.map((c) => [c.checkNumber, c.name, c.status, c.summary]),
      rawData: { pdfaReport: reportData } as unknown as Record<string, unknown>,
    };

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile: txtFile,
      outputFiles: [txtFile, jsonFile],
      outputBytes: txtFile.bytes,
      summary: preflightSummary,
      metrics: {
        inputBytes,
        outputBytes: txtFile.byteLength,
        inputPageCount: pageCount,
        outputPageCount: pageCount,
        durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
      },
      inspectionReport,
      previewText,
      warnings,
      limitations: [disclaimer],
      details: { pdfaReport: reportData },
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, { phase: 'execute' });
    return failWithError(procErr);
  } finally {
    wipeInternalBuffer(isolatedBytes);
    await loaded.dispose();
  }
}

function buildTextReport(report: PdfAValidationReportData): string {
  const statusLabel = (s: PdfACheckStatus) => (s === 'NOT_CHECKED' ? 'NOT CHECKED' : s);
  const lines: string[] = [
    '========================================================================',
    'GLOVOTOOLS — PDF/A BROWSER-LOCAL PREFLIGHT REPORT',
    '========================================================================',
    `File Name            : ${report.fileName}`,
    `Page Count           : ${report.pageCount}`,
    `PDF Version          : ${report.pdfVersion}`,
    `Declared PDF/A       : ${report.declaredProfile.displayLabel}`,
    `Preflight Outcome    : ${report.preflightStatusLabel}`,
    `Check Counts         : Passed=${report.counts.passed} | Failed=${report.counts.failed} | Warnings=${report.counts.warnings} | Not Checked=${report.counts.notChecked}`,
    '------------------------------------------------------------------------',
    'IMPORTANT DISCLAIMER:',
    report.disclaimer,
    '------------------------------------------------------------------------',
    'PREFLIGHT CHECKS (10 CHECKS):',
    ...report.checks.flatMap((c) => {
      const items = [
        `[${statusLabel(c.status)}] ${c.checkNumber}. ${c.name}`,
        `   Summary : ${c.summary}`,
        `   Fix     : ${c.recommendation}`,
      ];
      for (const f of c.findings) {
        items.push(`   - [${f.severity.toUpperCase()}] ${f.location}: ${f.message}`);
      }
      return items;
    }),
    '========================================================================',
  ];
  return lines.join('\n');
}

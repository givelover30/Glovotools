import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFRef,
  PDFRawStream,
  PDFArray,
} from '@cantoo/pdf-lib';
import { openManagedPdfDocument } from '../pdfRuntime';
import { inspectByteLength } from './pdfByteUtils';
import { loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import {
  buildEngineEFailureResult,
  stripFileExtension,
} from './pdfInspectionAnalysisEngine';
import type {
  PdfDocumentInput,
  PdfOperationRequest,
  PdfOperationResult,
  PdfInspectionReport,
  PdfOutputFile,
} from './pdfTypes';

export interface PdfSensitiveFinding {
  id: string;
  category: 'PERSONAL_INFO' | 'DOCUMENT_SECURITY' | 'REDACTION_INSPECTION' | 'METADATA';
  type: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  pageNumber: number | null;
  snippet: string;
  maskedSnippet: string;
  confidence: 'CONFIRMED' | 'SUSPECTED' | 'HEURISTIC';
  description: string;
  recommendedAction: string;
}

export interface PdfSensitiveScanReportData {
  fileName: string;
  byteLength: number;
  pageCount: number;
  totalFindings: number;
  highSeverityCount: number;
  mediumSeverityCount: number;
  lowSeverityCount: number;
  findings: PdfSensitiveFinding[];
  hasScannedPagesWithoutText: boolean;
  metadataFindingsCount: number;
  attachmentFindingsCount: number;
}

/**
 * Luhn algorithm validation for suspected credit card numbers.
 */
function isValidLuhnCardNumber(cardNumberStr: string): boolean {
  const digits = cardNumberStr.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function maskSensitiveValue(value: string, type: string): string {
  if (!value || value.length === 0) return '***';
  if (type === 'Email Address') {
    const parts = value.split('@');
    if (parts.length === 2) {
      const namePart = parts[0];
      const maskedName = namePart.length > 2 ? namePart.slice(0, 2) + '***' : '***';
      return `${maskedName}@${parts[1]}`;
    }
  }
  if (type === 'Credit Card Number') {
    const digits = value.replace(/\D/g, '');
    if (digits.length >= 4) {
      return `****-****-****-${digits.slice(-4)}`;
    }
  }
  if (type === 'Social Security Number (SSN)') {
    return '***-**-' + value.slice(-4);
  }
  if (type === 'Telephone Number') {
    return value.length > 4 ? '***-***-' + value.slice(-4) : '***-****';
  }
  if (value.length <= 6) return '***' + value.slice(-2);
  return value.slice(0, 3) + '***' + value.slice(-3);
}

function createReportOutputFiles(
  baseFileName: string,
  suffix: string,
  textReport: string,
  jsonPayload: Record<string, unknown>
): {
  primaryFile: PdfOutputFile;
  jsonFile: PdfOutputFile;
  outputFiles: PdfOutputFile[];
} {
  const stem = stripFileExtension(baseFileName);
  const txtBytes = new TextEncoder().encode(textReport);
  const jsonBytes = new TextEncoder().encode(JSON.stringify(jsonPayload, null, 2));

  const primaryFile: PdfOutputFile = {
    fileName: `${stem}_${suffix}.txt`,
    mimeType: 'text/plain',
    bytes: txtBytes,
    byteLength: txtBytes.byteLength,
  };

  const jsonFile: PdfOutputFile = {
    fileName: `${stem}_${suffix}.json`,
    mimeType: 'application/json',
    bytes: jsonBytes,
    byteLength: jsonBytes.byteLength,
  };

  return {
    primaryFile,
    jsonFile,
    outputFiles: [primaryFile, jsonFile],
  };
}

export async function scanPdfSensitiveInfoV2(
  input: PdfDocumentInput | undefined,
  options: { password?: string; signal?: AbortSignal } = {},
  request?: Partial<PdfOperationRequest>
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-sensitive-info-scanner';
  const byteLength = inspectByteLength(input?.bytes);
  const signal = options.signal ?? request?.signal;

  if (signal?.aborted) {
    return buildEngineEFailureResult(
      canonicalId,
      createPdfProcessingError('ERR_OPERATION_ABORTED', 'Sensitive info scan was cancelled.'),
      startTime,
      byteLength
    );
  }

  if (!input) {
    return buildEngineEFailureResult(
      canonicalId,
      createPdfProcessingError('ERR_EMPTY_FILE', 'A PDF file is required for sensitive information scanning.'),
      startTime,
      byteLength
    );
  }

  request?.onProgress?.({
    percent: 10,
    stage: 'LOADING',
    message: 'Loading PDF document for sensitive information analysis...',
  });

  const loaded = await loadPdfDocumentV2(input, { password: options.password ?? input.password });
  if (!loaded.success || !loaded.document || !loaded.isolatedBytes) {
    await loaded.dispose();
    return buildEngineEFailureResult(
      canonicalId,
      loaded.error || createPdfProcessingError('ERR_INVALID_PDF'),
      startTime,
      byteLength,
      loaded.warnings
    );
  }

  let pdfJsSession: Awaited<ReturnType<typeof openManagedPdfDocument>> | null = null;

  try {
    const doc = loaded.document;
    const warnings = [...loaded.warnings];
    const pageCount = doc.getPageCount();

    pdfJsSession = await openManagedPdfDocument(
      loaded.isolatedBytes,
      input.password ? { password: input.password } : {}
    );

    const findings: PdfSensitiveFinding[] = [];
    let findingCounter = 1;

    // 1. Scan Metadata
    const infoDict = doc.catalog.context.lookup(doc.catalog.get(PDFName.of('Info')));
    if (infoDict instanceof PDFDict) {
      const metaKeys = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'];
      for (const k of metaKeys) {
        const val = infoDict.lookup(PDFName.of(k));
        if (val) {
          const str = val.toString().replace(/^$$|$$$/g, '').trim();
          if (str.length > 0 && str !== 'undefined' && str !== 'null') {
            if (/[\w.-]+@[\w.-]+\.\w{2,}/.test(str)) {
              findings.push({
                id: `finding-${findingCounter++}`,
                category: 'METADATA',
                type: 'Email Address in Metadata',
                severity: 'HIGH',
                pageNumber: null,
                snippet: `${k}: ${str}`,
                maskedSnippet: `${k}: ${maskSensitiveValue(str, 'Email Address')}`,
                confidence: 'CONFIRMED',
                description: `Document metadata field "${k}" contains an email address.`,
                recommendedAction: 'Remove or sanitize document metadata before public distribution.',
              });
            } else if (/\b(confidential|secret|restricted|internal|private)\b/i.test(str)) {
              findings.push({
                id: `finding-${findingCounter++}`,
                category: 'METADATA',
                type: 'Confidential Keyword in Metadata',
                severity: 'MEDIUM',
                pageNumber: null,
                snippet: `${k}: ${str}`,
                maskedSnippet: `${k}: ${str}`,
                confidence: 'CONFIRMED',
                description: `Document metadata field "${k}" contains sensitivity flags ("${str}").`,
                recommendedAction: 'Verify metadata before sharing externally.',
              });
            }
          }
        }
      }
    }

    // 2. Scan Embedded Files / Attachments
    try {
      const catalog = doc.catalog;
      const names = catalog.lookup(PDFName.of('Names'));
      if (names instanceof PDFDict) {
        const embeddedFiles = names.lookup(PDFName.of('EmbeddedFiles'));
        if (embeddedFiles instanceof PDFDict) {
          findings.push({
            id: `finding-${findingCounter++}`,
            category: 'DOCUMENT_SECURITY',
            type: 'Embedded Files / Attachments',
            severity: 'HIGH',
            pageNumber: null,
            snippet: 'Embedded files dictionary found in catalog /Names tree',
            maskedSnippet: 'Embedded files present in document',
            confidence: 'CONFIRMED',
            description: 'The PDF contains embedded file attachments which may contain hidden data.',
            recommendedAction: 'Inspect and remove unwanted attachments if distributing publicly.',
          });
        }
      }
    } catch {
      // ignore
    }

    // 3. Scan Page Text & Redactions
    let hasScannedPagesWithoutText = false;

    for (let idx = 0; idx < pageCount; idx++) {
      if (signal?.aborted) {
        throw createPdfProcessingError('ERR_OPERATION_ABORTED', 'Scan cancelled.');
      }

      const pageNumber = idx + 1;
      request?.onProgress?.({
        percent: Math.round(20 + ((idx + 1) / pageCount) * 70),
        stage: 'PROCESSING_PAGES',
        message: `Scanning page ${pageNumber} of ${pageCount} for sensitive data...`,
        currentPage: pageNumber,
        totalPages: pageCount,
      });

      let pageText = '';
      try {
        const page = await pdfJsSession.pdfDoc.getPage(pageNumber);
        const tc = await page.getTextContent();
        const items = (tc.items || []).map((i: any) => i.str || '').filter(Boolean);
        pageText = items.join(' ');
      } catch {
        // Fallback
      }

      if (pageText.trim().length === 0) {
        hasScannedPagesWithoutText = true;
        findings.push({
          id: `finding-${findingCounter++}`,
          category: 'DOCUMENT_SECURITY',
          type: 'Scanned / Image-Only Page',
          severity: 'MEDIUM',
          pageNumber,
          snippet: 'Page contains no extractable text layer (scanned/raster image)',
          maskedSnippet: 'Scanned image page with no text layer',
          confidence: 'CONFIRMED',
          description: `Page ${pageNumber} has no selectable text layer. Text-based PII scanning could not inspect this page.`,
          recommendedAction: 'Run OCR on this document if text-based sensitive information scanning is required.',
        });
      }

      // Check Emails
      const emailMatches = pageText.matchAll(/[\w.-]+@[\w.-]+\.\w{2,}/g);
      for (const m of emailMatches) {
        const val = m[0];
        findings.push({
          id: `finding-${findingCounter++}`,
          category: 'PERSONAL_INFO',
          type: 'Email Address',
          severity: 'HIGH',
          pageNumber,
          snippet: val,
          maskedSnippet: maskSensitiveValue(val, 'Email Address'),
          confidence: 'CONFIRMED',
          description: `Detected email address "${val}" on page ${pageNumber}.`,
          recommendedAction: 'Redact or remove email address if confidential.',
        });
      }

      // Check Telephone numbers
      const phoneMatches = pageText.matchAll(/(?:\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g);
      for (const m of phoneMatches) {
        const val = m[0];
        if (val.replace(/\D/g, '').length >= 10) {
          findings.push({
            id: `finding-${findingCounter++}`,
            category: 'PERSONAL_INFO',
            type: 'Telephone Number',
            severity: 'MEDIUM',
            pageNumber,
            snippet: val,
            maskedSnippet: maskSensitiveValue(val, 'Telephone Number'),
            confidence: 'SUSPECTED',
            description: `Detected telephone number pattern "${val}" on page ${pageNumber}.`,
            recommendedAction: 'Verify if phone number requires redaction.',
          });
        }
      }

      // Check SSN
      const ssnMatches = pageText.matchAll(/\b\d{3}-\d{2}-\d{4}\b/g);
      for (const m of ssnMatches) {
        const val = m[0];
        findings.push({
          id: `finding-${findingCounter++}`,
          category: 'PERSONAL_INFO',
          type: 'Social Security Number (SSN)',
          severity: 'HIGH',
          pageNumber,
          snippet: val,
          maskedSnippet: maskSensitiveValue(val, 'Social Security Number (SSN)'),
          confidence: 'CONFIRMED',
          description: `Detected US Social Security Number pattern on page ${pageNumber}.`,
          recommendedAction: 'Immediately redact or remove SSN from document.',
        });
      }

      // Check Credit Card Numbers with Luhn validation
      const ccMatches = pageText.matchAll(/\b(?:\d[ -]*?){13,19}\b/g);
      for (const m of ccMatches) {
        const val = m[0];
        if (isValidLuhnCardNumber(val)) {
          findings.push({
            id: `finding-${findingCounter++}`,
            category: 'PERSONAL_INFO',
            type: 'Credit Card Number',
            severity: 'HIGH',
            pageNumber,
            snippet: val,
            maskedSnippet: maskSensitiveValue(val, 'Credit Card Number'),
            confidence: 'CONFIRMED',
            description: `Detected valid credit card number matching Luhn checksum on page ${pageNumber}.`,
            recommendedAction: 'Permanently redact credit card numbers before publication.',
          });
        }
      }

      // 4. Redaction / Opaque Overlay Inspection (Content stream analysis)
      try {
        const pageObj = doc.getPage(idx);
        const contentsObj = pageObj.node.Contents();
        if (contentsObj) {
          let streamStr = '';
          const appendBytes = (obj: unknown) => {
            const resolved = obj instanceof PDFRef ? doc.context.lookup(obj) : obj;
            if (resolved instanceof PDFRawStream) {
              streamStr += new TextDecoder('latin1').decode(resolved.contents);
            }
          };
          if (contentsObj instanceof PDFArray) {
            for (let k = 0; k < contentsObj.size(); k++) appendBytes(contentsObj.get(k));
          } else {
            appendBytes(contentsObj);
          }

          if (/0\s+0\s+0\s+(?:rg|RG)/.test(streamStr) && /re\s+[fS]/.test(streamStr)) {
            findings.push({
              id: `finding-${findingCounter++}`,
              category: 'REDACTION_INSPECTION',
              type: 'Opaque Black Rectangle Overlay',
              severity: 'MEDIUM',
              pageNumber,
              snippet: 'Detected solid black fill graphics operators (re, f) covering page regions',
              maskedSnippet: 'Solid black rectangle graphic overlay detected',
              confidence: 'HEURISTIC',
              description: `Page ${pageNumber} contains solid black rectangle fills which may be visual masks or redaction overlays. If underlying text was not permanently removed, text may remain extractable.`,
              recommendedAction: 'Inspect page in PDF Redact tool to verify whether underlying text is permanently removed.',
            });
          }
        }
      } catch {
        // ignore
      }
    }

    const highSeverityCount = findings.filter((f) => f.severity === 'HIGH').length;
    const mediumSeverityCount = findings.filter((f) => f.severity === 'MEDIUM').length;
    const lowSeverityCount = findings.filter((f) => f.severity === 'LOW').length;
    const metadataFindingsCount = findings.filter((f) => f.category === 'METADATA').length;
    const attachmentFindingsCount = findings.filter((f) => f.type.includes('Embedded')).length;

    const reportData: PdfSensitiveScanReportData = {
      fileName: input.fileName || 'document.pdf',
      byteLength,
      pageCount,
      totalFindings: findings.length,
      highSeverityCount,
      mediumSeverityCount,
      lowSeverityCount,
      findings,
      hasScannedPagesWithoutText,
      metadataFindingsCount,
      attachmentFindingsCount,
    };

    const textReportLines = [
      `========================================================================`,
      `GLOVOTOOLS PDF SENSITIVE INFORMATION SCANNER REPORT`,
      `========================================================================`,
      `File Name          : ${reportData.fileName}`,
      `File Size          : ${byteLength} bytes (${pageCount} page(s))`,
      `Total Findings     : ${findings.length} (High: ${highSeverityCount}, Medium: ${mediumSeverityCount}, Low: ${lowSeverityCount})`,
      `Scanned Pages Alert: ${hasScannedPagesWithoutText ? 'Yes (image-only pages detected with limited text coverage)' : 'No'}`,
      `------------------------------------------------------------------------`,
      `FINDINGS SUMMARY (Sensitive values masked for privacy):`,
      ...findings.map(
        (f) => `  [${f.severity}] [${f.category}] Page ${f.pageNumber ?? 'N/A'}: ${f.type} -> ${f.maskedSnippet}\n    Action: ${f.recommendedAction}`
      ),
      `========================================================================`,
    ];
    const previewText = textReportLines.join('\n');

    const { primaryFile, outputFiles } = createReportOutputFiles(
      reportData.fileName,
      'sensitive_scan_report',
      previewText,
      reportData as unknown as Record<string, unknown>
    );

    const inspectionReport: PdfInspectionReport = {
      reportType: 'pdf-sensitive-info-scanner',
      summaryMetrics: [
        { label: 'Total Findings', value: findings.length },
        { label: 'High Severity', value: highSeverityCount },
        { label: 'Medium Severity', value: mediumSeverityCount },
        { label: 'Scanned Pages', value: hasScannedPagesWithoutText ? 'Yes' : 'No' },
      ],
      tableHeaders: ['Severity', 'Category', 'Type', 'Page', 'Masked Value', 'Recommended Action'],
      tableRows: findings.map((f) => [
        f.severity,
        f.category,
        f.type,
        f.pageNumber ?? 'N/A',
        f.maskedSnippet,
        f.recommendedAction,
      ]),
      rawData: reportData as unknown as Record<string, unknown>,
    };

    const summary =
      findings.length === 0
        ? `Scan completed for "${reportData.fileName}": No sensitive PII or high-risk exposure patterns detected. (Note: Not a legal compliance guarantee).`
        : `Scan completed for "${reportData.fileName}": Found ${findings.length} potential finding(s) (${highSeverityCount} high, ${mediumSeverityCount} medium severity).`;

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles,
      outputBytes: primaryFile.bytes,
      summary,
      metrics: {
        inputBytes: byteLength,
        outputBytes: primaryFile.byteLength,
        inputPageCount: pageCount,
        outputPageCount: pageCount,
        durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
      },
      inspectionReport,
      previewText,
      warnings: hasScannedPagesWithoutText
        ? ['Document contains scanned / image-only pages with no selectable text layer. Text-based PII scanning was limited on these pages.']
        : [],
      limitations: [
        'Automated security heuristic scanner only — not a legal compliance certification or guaranteed confidentiality audit.',
      ],
      details: reportData as unknown as Record<string, unknown>,
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, { phase: 'execute' });
    return buildEngineEFailureResult(canonicalId, procErr, startTime, byteLength);
  } finally {
    if (pdfJsSession) await pdfJsSession.dispose();
    await loaded.dispose();
  }
}

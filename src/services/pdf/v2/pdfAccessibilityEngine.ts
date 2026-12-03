/**
 * GLOVOTOOLS PDF ENGINE 2.0 — PDF ACCESSIBILITY CHECKER (`pdf-accessibility-checker`)
 *
 * Performs comprehensive, honest, 100% browser-local automated accessibility analysis
 * using `@cantoo/pdf-lib` (Catalog, MarkInfo, StructTreeRoot, RoleMap, Info/XMP,
 * AcroForm/Widget, Annots, Outlines, Resources/XObject, content streams) and
 * `pdfjs-dist` (`withPdfJsDocument`: text extraction, page geometry, outlines, annotations).
 *
 * Security & Integrity Guarantees:
 * - Read-only analysis: caller-owned byte buffers are cloned and never mutated.
 * - No external APIs, paid services, or network calls.
 * - Never falsely reports `PASS` when PDF structure lacks verifiable information
 *   (uses `NOT_CHECKED` transparently where automated inspection is inconclusive).
 * - Clearly distinguishes automated structural checks from checks requiring human review.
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
import { cleanupPdfPage, withPdfJsDocument } from '../pdfRuntime';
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

export type PdfAccessibilityCheckStatus = 'PASS' | 'FAIL' | 'WARNING' | 'NOT_CHECKED';

export type PdfAccessibilitySeverity = 'critical' | 'serious' | 'moderate' | 'minor' | 'info';

export type PdfAccessibilityAutomationType = 'automated' | 'partial-manual';

export interface PdfAccessibilityFinding {
  id: string;
  checkId: string;
  checkNumber: number;
  checkName: string;
  severity: 'error' | 'warning' | 'info';
  pageNumber: number | null;
  location: string;
  bboxPt?: { x: number; y: number; width: number; height: number };
  message: string;
  remediation: string;
}

export interface PdfAccessibilityCheckResult {
  id: string;
  checkNumber: number;
  name: string;
  category:
    | 'Metadata & Document'
    | 'Tagging & Structure'
    | 'Non-Text Content'
    | 'Navigation & Forms'
    | 'Visual Presentation';
  automationType: PdfAccessibilityAutomationType;
  status: PdfAccessibilityCheckStatus;
  severity: PdfAccessibilitySeverity;
  summary: string;
  recommendation: string;
  humanReviewRequired: boolean;
  humanReviewNote?: string;
  metrics?: Record<string, string | number | boolean>;
  findings: PdfAccessibilityFinding[];
}

export interface PdfAccessibilityCheckerOptions {
  password?: string;
  signal?: AbortSignal;
}

export interface PdfAccessibilityReportData {
  fileName: string;
  byteLength: number;
  pageCount: number;
  pdfVersion: string;
  isEncrypted: boolean;
  isScannedLikely: boolean;
  scannedPages: number[];
  isTagged: boolean;
  overallScore: number;
  scoreMethodology: string;
  disclaimer: string;
  counts: {
    totalChecks: number;
    passed: number;
    failed: number;
    warnings: number;
    notChecked: number;
    automatedChecks: number;
    partialManualChecks: number;
    totalFindings: number;
  };
  documentMetadata: {
    title: string | null;
    language: string | null;
    displayDocTitle: boolean | null;
    hasMarkInfoMarked: boolean;
    hasStructTreeRoot: boolean;
    hasOutlines: boolean;
    outlineCount: number;
    hasAcroForm: boolean;
    hasXfaForm: boolean;
  };
  checks: PdfAccessibilityCheckResult[];
  pagesWithIssues: number[];
  generatedAtIso: string;
}

// ----------------------------------------------------------------------------
// Internal Helpers
// ----------------------------------------------------------------------------

function stripExt(fileName: string): string {
  const clean = (fileName || 'document').trim();
  const idx = clean.lastIndexOf('.');
  return idx > 0 ? clean.slice(0, idx) : clean;
}

function decodePdfTextObj(obj: unknown, doc: PDFDocument): string | null {
  const resolved = obj instanceof PDFRef ? doc.context.lookup(obj) : obj;
  if (resolved instanceof PDFString || resolved instanceof PDFHexString) {
    try {
      return resolved.decodeText().trim();
    } catch {
      return null;
    }
  }
  return null;
}

function extractStreamText(streamObj: unknown, doc: PDFDocument): string {
  const resolved = streamObj instanceof PDFRef ? doc.context.lookup(streamObj) : streamObj;
  if (resolved instanceof PDFRawStream) {
    try {
      const decoded = decodePDFRawStream(resolved).decode();
      return new TextDecoder('latin1').decode(decoded);
    } catch {
      return new TextDecoder('latin1').decode(resolved.contents);
    }
  }
  if (resolved instanceof PDFStream) {
    try {
      const bytes = (resolved as unknown as { getContents?: () => Uint8Array }).getContents?.();
      if (bytes) return new TextDecoder('latin1').decode(bytes);
    } catch {
      return '';
    }
  }
  return '';
}

function getPageCombinedContentStreamText(pageNode: PDFDict, doc: PDFDocument): string {
  const contents = pageNode.get(PDFName.of('Contents'));
  if (!contents) return '';
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  if (resolved instanceof PDFArray) {
    const chunks: string[] = [];
    for (let i = 0; i < resolved.size(); i++) {
      chunks.push(extractStreamText(resolved.get(i), doc));
    }
    return chunks.join('\n');
  }
  return extractStreamText(resolved, doc);
}

function extractXmpText(doc: PDFDocument): string {
  try {
    const metaRef = doc.catalog.get(PDFName.of('Metadata'));
    if (!metaRef) return '';
    return extractStreamText(metaRef, doc);
  } catch {
    return '';
  }
}

function extractXmpFirstValue(xmp: string, tagPattern: string): string | null {
  if (!xmp) return null;
  const re = new RegExp(`<${tagPattern}[^>]*>([\\s\\S]*?)<\\/${tagPattern}>`, 'i');
  const m = xmp.match(re);
  if (!m) return null;
  // Handle rdf:Alt / rdf:Seq / rdf:li nesting inside dc:title or dc:language
  const liMatch = m[1].match(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/i);
  const raw = (liMatch ? liMatch[1] : m[1]).replace(/<[^>]+>/g, '').trim();
  return raw.length > 0 ? raw : null;
}

function readRectFromDict(dict: PDFDict, doc: PDFDocument): { x: number; y: number; width: number; height: number } | undefined {
  try {
    const rectObj = dict.lookupMaybe(PDFName.of('Rect'), PDFArray);
    if (!rectObj || rectObj.size() < 4) return undefined;
    const nums: number[] = [];
    for (let i = 0; i < 4; i++) {
      const item = rectObj.get(i);
      const resolved = item instanceof PDFRef ? doc.context.lookup(item) : item;
      if (resolved instanceof PDFNumber) {
        nums.push(resolved.asNumber());
      }
    }
    if (nums.length < 4) return undefined;
    const minX = Math.min(nums[0], nums[2]);
    const minY = Math.min(nums[1], nums[3]);
    const maxX = Math.max(nums[0], nums[2]);
    const maxY = Math.max(nums[1], nums[3]);
    return {
      x: Math.round(minX * 100) / 100,
      y: Math.round(minY * 100) / 100,
      width: Math.round((maxX - minX) * 100) / 100,
      height: Math.round((maxY - minY) * 100) / 100,
    };
  } catch {
    return undefined;
  }
}

function formatRectShort(bbox?: { x: number; y: number; width: number; height: number }): string {
  if (!bbox) return '';
  return ` at [${Math.round(bbox.x)}, ${Math.round(bbox.y)}, ${Math.round(bbox.width)}×${Math.round(bbox.height)} pt]`;
}

// ----------------------------------------------------------------------------
// Structure Tree Traversal (`StructTreeRoot` + `RoleMap`)
// ----------------------------------------------------------------------------

interface StructNodeSummary {
  role: string;
  rawRole: string;
  pageNumber: number | null;
  altText: string | null;
  actualText: string | null;
  scope: string | null;
  hasHeadersAttr: boolean;
  childRoles: string[];
}

interface StructTreeInspection {
  hasMarkInfo: boolean;
  hasMarkInfoMarkedTrue: boolean;
  hasStructTreeRoot: boolean;
  totalElements: number;
  truncatedAtLimit: boolean;
  roleMap: Record<string, string>;
  headings: Array<{ role: string; level: number | null; pageNumber: number | null }>;
  figures: Array<{ pageNumber: number | null; altText: string | null; actualText: string | null }>;
  tables: Array<{
    pageNumber: number | null;
    rowCount: number;
    thCount: number;
    tdCount: number;
    thWithoutScope: number;
  }>;
  links: Array<{ pageNumber: number | null }>;
  formStructCount: number;
  pagesReferencedOrder: number[];
}

function inspectStructTree(
  doc: PDFDocument,
  pageRefToNumber: Map<string, number>
): StructTreeInspection {
  const markInfo = doc.catalog.lookupMaybe(PDFName.of('MarkInfo'), PDFDict);
  const hasMarkInfo = Boolean(markInfo);
  let hasMarkInfoMarkedTrue = false;
  if (markInfo) {
    const markedObj = markInfo.lookup(PDFName.of('Marked'));
    if (markedObj instanceof PDFBool && markedObj.asBoolean()) {
      hasMarkInfoMarkedTrue = true;
    }
  }

  const structRoot = doc.catalog.lookupMaybe(PDFName.of('StructTreeRoot'), PDFDict);
  if (!structRoot) {
    return {
      hasMarkInfo,
      hasMarkInfoMarkedTrue,
      hasStructTreeRoot: false,
      totalElements: 0,
      truncatedAtLimit: false,
      roleMap: {},
      headings: [],
      figures: [],
      tables: [],
      links: [],
      formStructCount: 0,
      pagesReferencedOrder: [],
    };
  }

  // Extract RoleMap custom-role -> standard PDF role mapping
  const roleMap: Record<string, string> = {};
  const roleMapDict = structRoot.lookupMaybe(PDFName.of('RoleMap'), PDFDict);
  if (roleMapDict) {
    for (const [k, v] of roleMapDict.entries()) {
      const target = v instanceof PDFRef ? doc.context.lookup(v) : v;
      if (target instanceof PDFName) {
        roleMap[k.decodeText().replace(/^\//, '')] = target.decodeText().replace(/^\//, '');
      }
    }
  }

  const resolveRole = (raw: string): string => {
    let curr = raw;
    const seen = new Set<string>();
    while (roleMap[curr] && !seen.has(curr)) {
      seen.add(curr);
      curr = roleMap[curr];
    }
    return curr;
  };

  const resolvePageNumFromDict = (dict: PDFDict): number | null => {
    const pgVal = dict.get(PDFName.of('Pg'));
    if (pgVal instanceof PDFRef) {
      return pageRefToNumber.get(pgVal.toString()) ?? null;
    }
    return null;
  };

  const visited = new Set<string>();
  const headings: StructTreeInspection['headings'] = [];
  const figures: StructTreeInspection['figures'] = [];
  const tables: StructTreeInspection['tables'] = [];
  const links: StructTreeInspection['links'] = [];
  const pagesReferencedOrder: number[] = [];
  let formStructCount = 0;
  let totalElements = 0;
  let truncatedAtLimit = false;
  const MAX_NODES = 6000;

  const collectTableStats = (tableDict: PDFDict, inheritedPage: number | null) => {
    let rowCount = 0;
    let thCount = 0;
    let tdCount = 0;
    let thWithoutScope = 0;
    const localVisited = new Set<string>();

    const walkTable = (nodeObj: unknown, curPage: number | null) => {
      if (nodeObj instanceof PDFRef) {
        const key = nodeObj.toString();
        if (localVisited.has(key)) return;
        localVisited.add(key);
        nodeObj = doc.context.lookup(nodeObj);
      }
      if (nodeObj instanceof PDFArray) {
        for (let i = 0; i < nodeObj.size(); i++) walkTable(nodeObj.get(i), curPage);
        return;
      }
      if (!(nodeObj instanceof PDFDict)) return;

      const sName = nodeObj.lookup(PDFName.of('S'));
      const rawRole = sName instanceof PDFName ? sName.decodeText().replace(/^\//, '') : '';
      const role = resolveRole(rawRole);
      const pg = resolvePageNumFromDict(nodeObj) ?? curPage;

      if (role === 'TR') rowCount++;
      if (role === 'TH') {
        thCount++;
        // Check /A attribute dict or array for /Scope or /Headers
        let hasScope = false;
        const attrObj = nodeObj.get(PDFName.of('A'));
        const checkAttrDict = (d: unknown) => {
          const rd = d instanceof PDFRef ? doc.context.lookup(d) : d;
          if (rd instanceof PDFDict) {
            if (rd.get(PDFName.of('Scope')) || rd.get(PDFName.of('Headers'))) {
              hasScope = true;
            }
          } else if (rd instanceof PDFArray) {
            for (let j = 0; j < rd.size(); j++) checkAttrDict(rd.get(j));
          }
        };
        if (attrObj) checkAttrDict(attrObj);
        if (!hasScope) thWithoutScope++;
      }
      if (role === 'TD') tdCount++;

      const kids = nodeObj.get(PDFName.of('K'));
      if (kids) walkTable(kids, pg);
    };

    const tableKids = tableDict.get(PDFName.of('K'));
    if (tableKids) walkTable(tableKids, inheritedPage);

    tables.push({
      pageNumber: resolvePageNumFromDict(tableDict) ?? inheritedPage,
      rowCount,
      thCount,
      tdCount,
      thWithoutScope,
    });
  };

  const walk = (node: unknown, inheritedPage: number | null) => {
    if (totalElements >= MAX_NODES) {
      truncatedAtLimit = true;
      return;
    }
    if (node instanceof PDFRef) {
      const refStr = node.toString();
      if (visited.has(refStr)) return;
      visited.add(refStr);
      node = doc.context.lookup(node);
    }
    if (node instanceof PDFArray) {
      for (let i = 0; i < node.size(); i++) {
        walk(node.get(i), inheritedPage);
        if (truncatedAtLimit) return;
      }
      return;
    }
    if (!(node instanceof PDFDict)) return;

    const sName = node.lookup(PDFName.of('S'));
    const pg = resolvePageNumFromDict(node) ?? inheritedPage;

    if (sName instanceof PDFName) {
      totalElements++;
      const rawRole = sName.decodeText().replace(/^\//, '');
      const role = resolveRole(rawRole);

      if (pg !== null) {
        if (
          pagesReferencedOrder.length === 0 ||
          pagesReferencedOrder[pagesReferencedOrder.length - 1] !== pg
        ) {
          pagesReferencedOrder.push(pg);
        }
      }

      if (role === 'H' || /^H[1-6]$/.test(role)) {
        const level = role === 'H' ? null : Number(role.slice(1));
        headings.push({ role, level, pageNumber: pg });
      } else if (role === 'Figure') {
        const altText = decodePdfTextObj(node.get(PDFName.of('Alt')), doc);
        const actualText = decodePdfTextObj(node.get(PDFName.of('ActualText')), doc);
        figures.push({ pageNumber: pg, altText, actualText });
      } else if (role === 'Table') {
        collectTableStats(node, pg);
      } else if (role === 'Link') {
        links.push({ pageNumber: pg });
      } else if (role === 'Form') {
        formStructCount++;
      }
    }

    const kids = node.get(PDFName.of('K'));
    if (kids) {
      walk(kids, pg);
    }
  };

  const rootKids = structRoot.get(PDFName.of('K'));
  if (rootKids) walk(rootKids, null);

  return {
    hasMarkInfo,
    hasMarkInfoMarkedTrue,
    hasStructTreeRoot: true,
    totalElements,
    truncatedAtLimit,
    roleMap,
    headings,
    figures,
    tables,
    links,
    formStructCount,
    pagesReferencedOrder,
  };
}

// ----------------------------------------------------------------------------
// WCAG 2.1 Color Contrast Extraction from Reliable RGB / Gray Content Streams
// ----------------------------------------------------------------------------

interface ContrastSampleResult {
  reliableSamplesEvaluated: number;
  unverifiedPages: number[];
  failures: Array<{
    pageNumber: number;
    fgHex: string;
    bgHex: string;
    ratio: number;
    threshold: number;
    isLargeText: boolean;
    snippet: string;
  }>;
}

function srgbChannelToLinear(c255: number): number {
  const c = Math.max(0, Math.min(1, c255));
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb01: [number, number, number]): number {
  const r = srgbChannelToLinear(rgb01[0]);
  const g = srgbChannelToLinear(rgb01[1]);
  const b = srgbChannelToLinear(rgb01[2]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function computeWcagContrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

function rgb01ToHex(rgb01: [number, number, number]): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * 255)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(rgb01[0])}${toHex(rgb01[1])}${toHex(rgb01[2])}`;
}

interface PaintedBgRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: [number, number, number];
}

function analyzePageContentStreamContrast(
  streamText: string,
  pageNumber: number,
  pageHasRasterImagesOrForms: boolean
): {
  evaluatedCount: number;
  unverifiableReason: string | null;
  failures: ContrastSampleResult['failures'];
} {
  if (!streamText.trim()) {
    return {
      evaluatedCount: 0,
      unverifiableReason: pageHasRasterImagesOrForms
        ? 'Page contains only raster images/forms with no text stream'
        : 'Empty content stream',
      failures: [],
    };
  }

  const hasTextOperators = /\b(?:Tj|TJ)\b|['"]/.test(streamText);
  if (pageHasRasterImagesOrForms && hasTextOperators) {
    // Text may sit over an image or Form XObject whose pixel colors are not guaranteed white
    return {
      evaluatedCount: 0,
      unverifiableReason:
        'Page includes embedded image or Form XObject layers alongside text; background behind text cannot be reliably guaranteed programmatically.',
      failures: [],
    };
  }
  if (!hasTextOperators) {
    return {
      evaluatedCount: 0,
      unverifiableReason: null,
      failures: [],
    };
  }

  // Detect non-RGB color operators (CMYK k/K, ColorSpace cs/CS/sc/SC/scn/SCN, Shading sh)
  if (/\b(?:k|K|cs|CS|sc|SC|scn|SCN|sh)\b/.test(streamText)) {
    return {
      evaluatedCount: 0,
      unverifiableReason:
        'Uses CMYK, ICC/Spot, Pattern, or Shading color spaces whose device-independent luminance requires visual inspection.',
      failures: [],
    };
  }

  // Tokenize numbers, strings, names, and operators simply for state tracking
  const tokenRegex = /\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]+>|\/[^\s()<>\[\]{}%/]+|\[|\]|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z*'"]+/g;
  const tokens = streamText.match(tokenRegex) || [];

  const stack: Array<{ fill: [number, number, number]; fontSize: number }> = [];
  let fillColor: [number, number, number] = [0, 0, 0];
  let fontSize = 12;
  let tx = 0;
  let ty = 0;
  let isBoldFont = false;
  let inText = false;
  let pendingRect: { x: number; y: number; w: number; h: number } | null = null;
  const bgRects: PaintedBgRect[] = [];
  const operands: string[] = [];

  let evaluatedCount = 0;
  const failures: ContrastSampleResult['failures'] = [];

  const numAt = (idxFromEnd: number, fallback = 0): number => {
    const raw = operands[operands.length - idxFromEnd];
    const v = Number(raw);
    return Number.isFinite(v) ? v : fallback;
  };

  const decodeHexSnippet = (hexToken: string): string => {
    const hex = hexToken.slice(1, -1).replace(/\s+/g, '');
    if (!hex) return '';
    let out = '';
    for (let i = 0; i + 1 < hex.length; i += 2) {
      const code = parseInt(hex.slice(i, i + 2), 16);
      if (code >= 32 && code <= 126) {
        out += String.fromCharCode(code);
      }
    }
    return out.trim() || `[hex:${hex.slice(0, 12)}]`;
  };

  for (const tok of tokens) {
    if (
      tok.startsWith('(') ||
      tok.startsWith('<') ||
      tok.startsWith('/') ||
      tok === '[' ||
      tok === ']' ||
      /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(tok)
    ) {
      operands.push(tok);
      continue;
    }

    const op = tok;
    if (op === 'q') {
      stack.push({ fill: [...fillColor], fontSize });
    } else if (op === 'Q') {
      const prev = stack.pop();
      if (prev) {
        fillColor = prev.fill;
        fontSize = prev.fontSize;
      }
    } else if (op === 'rg' && operands.length >= 3) {
      fillColor = [numAt(3), numAt(2), numAt(1)];
    } else if (op === 'g' && operands.length >= 1) {
      const g = numAt(1);
      fillColor = [g, g, g];
    } else if (op === 're' && operands.length >= 4) {
      const x = numAt(4);
      const y = numAt(3);
      const w = numAt(2);
      const h = numAt(1);
      pendingRect = {
        x: w < 0 ? x + w : x,
        y: h < 0 ? y + h : y,
        w: Math.abs(w),
        h: Math.abs(h),
      };
    } else if ((op === 'f' || op === 'F' || op === 'f*' || op === 'B' || op === 'B*') && pendingRect) {
      bgRects.push({ ...pendingRect, color: [...fillColor] });
      pendingRect = null;
    } else if (op === 'n' || op === 'S' || op === 's') {
      pendingRect = null;
    } else if (op === 'BT') {
      inText = true;
      tx = 0;
      ty = 0;
    } else if (op === 'ET') {
      inText = false;
    } else if (op === 'Tf' && operands.length >= 2) {
      const fName = operands[operands.length - 2] || '';
      isBoldFont = /bold|black|heavy/i.test(fName);
      fontSize = Math.abs(numAt(1, 12)) || 12;
    } else if (op === 'Tm' && operands.length >= 6) {
      tx = numAt(2);
      ty = numAt(1);
    } else if ((op === 'Td' || op === 'TD') && operands.length >= 2) {
      tx += numAt(2);
      ty += numAt(1);
    } else if (inText && (op === 'Tj' || op === 'TJ' || op === "'" || op === '"')) {
      const literalParts = operands
        .filter((o) => o.startsWith('('))
        .map((o) => o.slice(1, -1).replace(/\\([()\\])/g, '$1'))
        .join('')
        .trim();
      const hexParts = operands
        .filter((o) => o.startsWith('<'))
        .map(decodeHexSnippet)
        .join('')
        .trim();
      const rawTextParts = literalParts || hexParts;
      if (rawTextParts.length > 0) {
        // Find topmost painted background rectangle containing (tx, ty), otherwise default paper white
        let bg: [number, number, number] = [1, 1, 1];
        for (let bIdx = bgRects.length - 1; bIdx >= 0; bIdx--) {
          const r = bgRects[bIdx];
          if (tx >= r.x - 2 && tx <= r.x + r.w + 2 && ty >= r.y - 4 && ty <= r.y + r.h + 4) {
            bg = r.color;
            break;
          }
        }
        const ratio = computeWcagContrastRatio(fillColor, bg);
        const isLargeText = fontSize >= 18 || (isBoldFont && fontSize >= 14);
        const threshold = isLargeText ? 3.0 : 4.5;
        evaluatedCount++;
        if (ratio < threshold) {
          failures.push({
            pageNumber,
            fgHex: rgb01ToHex(fillColor),
            bgHex: rgb01ToHex(bg),
            ratio,
            threshold,
            isLargeText,
            snippet: rawTextParts.slice(0, 48),
          });
        }
      }
    }

    operands.length = 0;
  }

  return {
    evaluatedCount,
    unverifiableReason:
      evaluatedCount === 0
        ? 'No extractable RGB/Gray text operators found in content stream.'
        : null,
    failures,
  };
}

// ----------------------------------------------------------------------------
// Per-Page Structural & Visual Resource Inspection
// ----------------------------------------------------------------------------

interface PageResourceSummary {
  pageNumber: number;
  rasterImageCount: number;
  inlineImageCount: number;
  formXObjectCount: number;
  vectorGridLikeScore: number;
  hasTabsStructure: boolean;
  tabsValue: string | null;
  annotations: Array<{
    subtype: string;
    contents: string;
    hasActionOrDest: boolean;
    hasStructParent: boolean;
    bbox?: { x: number; y: number; width: number; height: number };
  }>;
  extractedTextCharCount: number;
  extractedTextSnippet: string;
  bareUrlsInText: string[];
  hasReadingOrderBackwardJump: boolean;
  backwardJumpCount: number;
  linkRectTexts: Array<{ rect: { x: number; y: number; width: number; height: number }; text: string }>;
}

// ----------------------------------------------------------------------------
// Primary Engine Entry Function (`checkPdfAccessibilityV2`)
// ----------------------------------------------------------------------------

export async function checkPdfAccessibilityV2(
  input: PdfDocumentInput,
  options: PdfAccessibilityCheckerOptions = {},
  _request?: PdfOperationRequest<Record<string, unknown>>
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-accessibility-checker';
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
      createPdfProcessingError('ERR_EMPTY_FILE', 'A valid PDF file is required to run the Accessibility Checker.')
    );
  }

  if (signal?.aborted) {
    return failWithError(
      createPdfProcessingError('ERR_OPERATION_ABORTED', 'Accessibility check was cancelled before execution.')
    );
  }

  // Clone input bytes for defensive read-only isolation
  const isolatedBytes = cloneIsolatedPdfBytes(input.bytes);

  const loaded = await loadPdfDocumentV2(
    { ...input, bytes: isolatedBytes },
    {
      password: options.password,
      allowTolerantParse: false,
    }
  );

  if (!loaded.success || !loaded.document) {
    wipeInternalBuffer(isolatedBytes);
    await loaded.dispose();
    return failWithError(
      loaded.error ||
        createPdfProcessingError('ERR_PDF_LOAD_FAILED', 'Unable to open PDF for accessibility analysis.')
    );
  }

  const doc = loaded.document;
  const warnings: string[] = [...loaded.warnings];
  const limitations: string[] = [
    'Automated PDF accessibility checker — NOT a certified PDF/UA (ISO 14289) or full WCAG 2.2 compliance validator.',
    'Semantic accuracy of alternative text, logical reading order on complex multi-column layouts, complex table cell associations, and color contrast over images/CMYK graphics require human review.',
  ];

  try {
    const fileName = input.fileName || 'document.pdf';
    const pageCount = doc.getPageCount();
    const pdfVersion = loaded.validation.pdfVersion || '1.7';
    const isEncrypted = loaded.validation.hasEncryptDictionary;
    const xmpText = extractXmpText(doc);

    // 1. Metadata & Catalog Flags
    let infoTitle: string | null = null;
    try {
      const t = doc.getTitle();
      if (typeof t === 'string' && t.trim().length > 0) infoTitle = t.trim();
    } catch {
      infoTitle = null;
    }
    let xmpTitle = extractXmpFirstValue(xmpText, 'dc:title');
    let effectiveTitle = infoTitle || xmpTitle || null;

    const langObj = doc.catalog.get(PDFName.of('Lang'));
    let catalogLang = decodePdfTextObj(langObj, doc);
    let xmpLang = extractXmpFirstValue(xmpText, 'dc:language');
    let effectiveLang = catalogLang || xmpLang || null;

    let displayDocTitle: boolean | null = null;
    const viewerPrefs = doc.catalog.lookupMaybe(PDFName.of('ViewerPreferences'), PDFDict);
    if (viewerPrefs) {
      const ddt = viewerPrefs.lookup(PDFName.of('DisplayDocTitle'));
      if (ddt instanceof PDFBool) {
        displayDocTitle = ddt.asBoolean();
      }
    }

    // Build pageRef -> 1-based page number map
    const pageRefToNumber = new Map<string, number>();
    const pagesArray = doc.getPages();
    for (let i = 0; i < pagesArray.length; i++) {
      pageRefToNumber.set(pagesArray[i].ref.toString(), i + 1);
    }

    // 2. Structure Tree Inspection
    const structInfo = inspectStructTree(doc, pageRefToNumber);

    // 3. AcroForm & XFA Inspection
    const acroForm = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
    const hasAcroForm = Boolean(acroForm);
    const hasXfaForm = Boolean(acroForm && acroForm.get(PDFName.of('XFA')));
    const acroFormFieldsList: Array<{
      name: string;
      tu: string | null;
      ft: string;
      pageNumber: number | null;
      bbox?: { x: number; y: number; width: number; height: number };
      hasStructParent: boolean;
    }> = [];

    if (acroForm) {
      const fieldsArr = acroForm.lookupMaybe(PDFName.of('Fields'), PDFArray);
      const seenFieldRefs = new Set<string>();
      const walkField = (fRef: unknown, inheritedName = '', inheritedTu: string | null = null, inheritedFt = '') => {
        if (fRef instanceof PDFRef) {
          const rStr = fRef.toString();
          if (seenFieldRefs.has(rStr)) return;
          seenFieldRefs.add(rStr);
        }
        const dict = fRef instanceof PDFRef ? doc.context.lookup(fRef) : fRef;
        if (!(dict instanceof PDFDict)) return;

        const partialT = decodePdfTextObj(dict.get(PDFName.of('T')), doc);
        const fullName = partialT
          ? inheritedName
            ? `${inheritedName}.${partialT}`
            : partialT
          : inheritedName;
        const tu = decodePdfTextObj(dict.get(PDFName.of('TU')), doc) ?? inheritedTu;
        const ftObj = dict.lookup(PDFName.of('FT'));
        const ft = ftObj instanceof PDFName ? ftObj.decodeText().replace(/^\//, '') : inheritedFt;

        const kids = dict.lookupMaybe(PDFName.of('Kids'), PDFArray);
        const subtype = dict.lookup(PDFName.of('Subtype'));
        const isWidget = subtype instanceof PDFName && subtype.decodeText() === '/Widget';

        if (!kids || kids.size() === 0 || isWidget) {
          const pRef = dict.get(PDFName.of('P'));
          const pageNum = pRef instanceof PDFRef ? pageRefToNumber.get(pRef.toString()) ?? null : null;
          const bbox = readRectFromDict(dict, doc);
          const hasStructParent = Boolean(dict.get(PDFName.of('StructParent')));
          acroFormFieldsList.push({
            name: fullName || '(unnamed field)',
            tu,
            ft: ft || 'Unknown',
            pageNumber: pageNum,
            bbox,
            hasStructParent,
          });
        }
        if (kids && kids.size() > 0) {
          for (let k = 0; k < kids.size(); k++) {
            walkField(kids.get(k), fullName, tu, ft);
          }
        }
      };

      if (fieldsArr) {
        for (let i = 0; i < fieldsArr.size(); i++) {
          walkField(fieldsArr.get(i));
        }
      }
    }

    // 4. Page-level inspection using @cantoo/pdf-lib + PDF.js
    const pageSummaries: PageResourceSummary[] = [];
    const contrastAgg: ContrastSampleResult = {
      reliableSamplesEvaluated: 0,
      unverifiedPages: [],
      failures: [],
    };
    let outlineItems: unknown[] = [];

    const pdfJsOpts =
      typeof options.password === 'string' && options.password.length > 0
        ? { password: options.password }
        : {};

    await withPdfJsDocument(
      isolatedBytes,
      async (pdfJsDoc) => {
        try {
          const outline = await pdfJsDoc.getOutline();
          if (Array.isArray(outline)) outlineItems = outline;
        } catch {
          outlineItems = [];
        }

        // Hydrate decrypted metadata/viewer preferences from PDF.js (vital for encrypted PDFs)
        try {
          const jsMeta = (await pdfJsDoc.getMetadata()) as {
            info?: Record<string, any>;
            metadata?: { get?: (key: string) => unknown };
          };
          const jsTitle =
            typeof jsMeta?.info?.Title === 'string' && jsMeta.info.Title.trim().length > 0
              ? jsMeta.info.Title.trim()
              : null;
          const jsXmpTitleRaw = jsMeta?.metadata?.get?.('dc:title');
          const jsXmpTitle =
            typeof jsXmpTitleRaw === 'string' && jsXmpTitleRaw.trim().length > 0
              ? jsXmpTitleRaw.trim()
              : null;
          if (jsTitle) {
            infoTitle = jsTitle;
            effectiveTitle = jsTitle;
          } else if (jsXmpTitle && !effectiveTitle) {
            xmpTitle = jsXmpTitle;
            effectiveTitle = jsXmpTitle;
          }

          const jsLang =
            typeof jsMeta?.info?.Language === 'string' && jsMeta.info.Language.trim().length > 0
              ? jsMeta.info.Language.trim()
              : null;
          const jsXmpLangRaw = jsMeta?.metadata?.get?.('dc:language');
          const jsXmpLang =
            typeof jsXmpLangRaw === 'string' && jsXmpLangRaw.trim().length > 0
              ? jsXmpLangRaw.trim()
              : null;
          if (jsLang && (!catalogLang || isEncrypted)) {
            catalogLang = jsLang;
          }
          if (jsXmpLang && (!xmpLang || isEncrypted)) {
            xmpLang = jsXmpLang;
          }
          effectiveLang = catalogLang || xmpLang || effectiveLang;
        } catch {
          // Ignore PDF.js metadata fallback error
        }

        try {
          const jsDocAny = pdfJsDoc as unknown as {
            getViewerPreferences?: () => Promise<{ DisplayDocTitle?: boolean } | null>;
          };
          if (typeof jsDocAny.getViewerPreferences === 'function') {
            const prefs = await jsDocAny.getViewerPreferences();
            if (prefs && typeof prefs.DisplayDocTitle === 'boolean') {
              displayDocTitle = prefs.DisplayDocTitle;
            }
          }
        } catch {
          // Ignore viewer preferences fallback error
        }

        for (let pIdx = 0; pIdx < pageCount; pIdx++) {
          if (signal?.aborted) {
            throw createPdfProcessingError('ERR_OPERATION_ABORTED', 'Accessibility check cancelled.');
          }
          const pageNum = pIdx + 1;
          const libPage = doc.getPage(pIdx);
          const pageDict = libPage.node;

          // Inspect XObjects (images, form XObjects)
          let rasterImageCount = 0;
          let formXObjectCount = 0;
          const res = pageDict.Resources();
          if (res) {
            const xobj = res.lookupMaybe(PDFName.of('XObject'), PDFDict);
            if (xobj) {
              for (const [, v] of xobj.entries()) {
                const resolved = v instanceof PDFRef ? doc.context.lookup(v) : v;
                if (resolved instanceof PDFRawStream) {
                  const sub = resolved.dict.lookup(PDFName.of('Subtype'));
                  if (sub instanceof PDFName) {
                    if (sub.asString() === '/Image') rasterImageCount++;
                    else if (sub.asString() === '/Form') formXObjectCount++;
                  }
                }
              }
            }
          }

          const streamText = getPageCombinedContentStreamText(pageDict, doc);
          const inlineImageCount = (streamText.match(/\bBI\b/g) || []).length;
          const totalPageImages = rasterImageCount + inlineImageCount;

          // Vector grid-like heuristic (lines/rects)
          const rectOpCount = (streamText.match(/\bre\b/g) || []).length;
          const lineOpCount = (streamText.match(/\bl\b/g) || []).length;
          const vectorGridLikeScore = rectOpCount + Math.floor(lineOpCount / 2);

          // /Tabs order on page
          const tabsObj = pageDict.lookup(PDFName.of('Tabs'));
          const tabsValue = tabsObj instanceof PDFName ? tabsObj.decodeText().replace(/^\//, '') : null;
          const hasTabsStructure = tabsValue === 'S';

          // /Annots inspection
          const annotations: PageResourceSummary['annotations'] = [];
          const annotsArr = pageDict.lookupMaybe(PDFName.of('Annots'), PDFArray);
          if (annotsArr) {
            for (let aIdx = 0; aIdx < annotsArr.size(); aIdx++) {
              const aObj = annotsArr.get(aIdx);
              const aDict = aObj instanceof PDFRef ? doc.context.lookup(aObj) : aObj;
              if (!(aDict instanceof PDFDict)) continue;
              const subObj = aDict.lookup(PDFName.of('Subtype'));
              const subtype = subObj instanceof PDFName ? subObj.decodeText().replace(/^\//, '') : 'Unknown';
              const contents = decodePdfTextObj(aDict.get(PDFName.of('Contents')), doc) || '';
              const hasActionOrDest = Boolean(aDict.get(PDFName.of('A')) || aDict.get(PDFName.of('Dest')));
              const hasStructParent = Boolean(aDict.get(PDFName.of('StructParent')));
              const bbox = readRectFromDict(aDict, doc);
              annotations.push({
                subtype,
                contents,
                hasActionOrDest,
                hasStructParent,
                bbox,
              });
            }
          }

          // Contrast analysis on page stream
          const contrastPageRes = analyzePageContentStreamContrast(
            streamText,
            pageNum,
            totalPageImages > 0 || formXObjectCount > 0
          );
          contrastAgg.reliableSamplesEvaluated += contrastPageRes.evaluatedCount;
          if (contrastPageRes.unverifiableReason) {
            contrastAgg.unverifiedPages.push(pageNum);
          }
          contrastAgg.failures.push(...contrastPageRes.failures);

          // PDF.js text extraction + reading order + link anchor matching
          let extractedTextCharCount = 0;
          let extractedTextSnippet = '';
          const bareUrlsInText: string[] = [];
          let backwardJumpCount = 0;
          const textItems: Array<{ str: string; x: number; y: number; w: number; h: number }> = [];

          const pdfJsPage = await pdfJsDoc.getPage(pageNum);
          try {
            const tc = await pdfJsPage.getTextContent();
            let prevY: number | null = null;
            let prevX: number | null = null;
            const joinedParts: string[] = [];

            for (const item of tc.items || []) {
              const str = typeof item.str === 'string' ? item.str : '';
              const trimmed = str.trim();
              if (!trimmed) continue;
              joinedParts.push(trimmed);
              const tr = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
              const x = Number(tr[4]) || 0;
              const y = Number(tr[5]) || 0;
              const w = Math.max(2, Number(item.width) || trimmed.length * 4);
              const h = Math.max(6, Number(item.height) || Math.hypot(tr[2] || 0, tr[3] || 0) || 10);
              textItems.push({ str: trimmed, x, y, w, h });

              // Detect large upward Y jump within similar horizontal band (non-column reverse flow)
              if (prevY !== null && prevX !== null) {
                if (y - prevY > 45 && Math.abs(x - prevX) < 120) {
                  backwardJumpCount++;
                }
              }
              prevY = y;
              prevX = x;
            }

            const fullText = joinedParts.join(' ');
            extractedTextCharCount = fullText.length;
            extractedTextSnippet = fullText.slice(0, 120);
            const urlMatches = fullText.match(/https?:\/\/[^\s)]+/gi) || [];
            bareUrlsInText.push(...urlMatches);
          } finally {
            await cleanupPdfPage(pdfJsPage);
          }

          // Match Link rects against extracted text
          const linkRectTexts: PageResourceSummary['linkRectTexts'] = [];
          for (const ann of annotations) {
            if (ann.subtype === 'Link' && ann.bbox) {
              const r = ann.bbox;
              const overlapping = textItems
                .filter(
                  (ti) =>
                    ti.x + ti.w >= r.x - 4 &&
                    ti.x <= r.x + r.width + 4 &&
                    ti.y + ti.h >= r.y - 4 &&
                    ti.y <= r.y + r.height + 6
                )
                .map((ti) => ti.str)
                .join(' ')
                .trim();
              linkRectTexts.push({ rect: r, text: overlapping });
            }
          }

          pageSummaries.push({
            pageNumber: pageNum,
            rasterImageCount,
            inlineImageCount,
            formXObjectCount,
            vectorGridLikeScore,
            hasTabsStructure,
            tabsValue,
            annotations,
            extractedTextCharCount,
            extractedTextSnippet,
            bareUrlsInText,
            hasReadingOrderBackwardJump: backwardJumpCount > 0,
            backwardJumpCount,
            linkRectTexts,
          });
        }
      },
      pdfJsOpts
    );

    const pagesWithTaggedAltFigures = new Set(
      structInfo.figures
        .filter((f) => f.pageNumber !== null && Boolean(f.altText && f.altText.trim().length > 0))
        .map((f) => f.pageNumber as number)
    );
    const scannedPages = pageSummaries
      .filter(
        (p) =>
          p.extractedTextCharCount === 0 &&
          (p.rasterImageCount > 0 || p.inlineImageCount > 0) &&
          !pagesWithTaggedAltFigures.has(p.pageNumber)
      )
      .map((p) => p.pageNumber);
    const isScannedLikely = pageCount > 0 && scannedPages.length === pageCount;

    const totalImagesAcrossPages = pageSummaries.reduce(
      (sum, p) => sum + p.rasterImageCount + p.inlineImageCount,
      0
    );

    // ------------------------------------------------------------------------
    // Evaluate All 12 Required Accessibility Checks
    // ------------------------------------------------------------------------
    const checks: PdfAccessibilityCheckResult[] = [];

    // 1. Document title availability
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      const looksLikeFilename =
        effectiveTitle !== null &&
        (/\.(pdf|docx?|xlsx?|pptx?|txt)$/i.test(effectiveTitle) ||
          effectiveTitle.toLowerCase() === 'untitled');

      if (!effectiveTitle) {
        status = 'FAIL';
        severity = 'serious';
        summary = 'Document title is missing from both PDF /Info (/Title) and XMP (dc:title) metadata.';
        findings.push({
          id: 'doc-title-missing',
          checkId: 'doc-title',
          checkNumber: 1,
          checkName: 'Document Title Availability',
          severity: 'error',
          pageNumber: null,
          location: 'Document Catalog /Info & XMP Metadata',
          message: 'No descriptive document title is defined; screen readers and browser tabs will read the raw filename instead.',
          remediation: 'Set a meaningful document title in PDF metadata (/Title and dc:title) and enable ViewerPreferences /DisplayDocTitle.',
        });
      } else if (looksLikeFilename) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Document title ("${effectiveTitle}") appears to be a filename or generic placeholder rather than a human-readable title.`;
        findings.push({
          id: 'doc-title-generic',
          checkId: 'doc-title',
          checkNumber: 1,
          checkName: 'Document Title Availability',
          severity: 'warning',
          pageNumber: null,
          location: 'Document Metadata (/Title)',
          message: `Title "${effectiveTitle}" looks like a file name or placeholder.`,
          remediation: 'Replace the title with a descriptive human-readable document title and enable /DisplayDocTitle.',
        });
      } else if (displayDocTitle !== true) {
        status = 'WARNING';
        severity = 'minor';
        summary = `Document title ("${effectiveTitle}") is present, but /ViewerPreferences/DisplayDocTitle is not enabled.`;
        findings.push({
          id: 'doc-title-display-flag',
          checkId: 'doc-title',
          checkNumber: 1,
          checkName: 'Document Title Availability',
          severity: 'warning',
          pageNumber: null,
          location: 'Catalog /ViewerPreferences/DisplayDocTitle',
          message: 'PDF readers may display the filename in the window title bar because DisplayDocTitle is not set to true.',
          remediation: 'Enable "Display Document Title" in initial view preferences (/ViewerPreferences << /DisplayDocTitle true >>).',
        });
      } else {
        summary = `Descriptive document title ("${effectiveTitle}") is present and /DisplayDocTitle is enabled.`;
      }

      checks.push({
        id: 'doc-title',
        checkNumber: 1,
        name: 'Document Title Availability',
        category: 'Metadata & Document',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          status === 'PASS'
            ? 'No action required.'
            : 'Define a descriptive Title in PDF Properties and enable Initial View -> Show Document Title.',
        humanReviewRequired: false,
        metrics: { title: effectiveTitle || '[MISSING]', displayDocTitle: displayDocTitle === true },
        findings,
      });
    }

    // 2. Document language metadata
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';
      const validBcp47 = effectiveLang ? /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(effectiveLang) : false;

      if (!catalogLang && !xmpLang) {
        status = 'FAIL';
        severity = 'serious';
        summary = 'Primary document language (/Catalog /Lang) is missing.';
        findings.push({
          id: 'doc-lang-missing',
          checkId: 'doc-lang',
          checkNumber: 2,
          checkName: 'Document Language Metadata',
          severity: 'error',
          pageNumber: null,
          location: 'Document Catalog /Lang',
          message: 'No primary language tag is set; screen readers cannot select the proper pronunciation rules.',
          remediation: 'Set a valid BCP 47 language code on the document catalog (e.g., "en-US", "en", "es").',
        });
      } else if (!catalogLang && xmpLang) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `XMP dc:language ("${xmpLang}") is present, but PDF /Catalog /Lang is missing.`;
        findings.push({
          id: 'doc-lang-xmp-only',
          checkId: 'doc-lang',
          checkNumber: 2,
          checkName: 'Document Language Metadata',
          severity: 'warning',
          pageNumber: null,
          location: 'Document Catalog /Lang',
          message: `Assistive technology primarily reads /Catalog /Lang, which is missing even though XMP has "${xmpLang}".`,
          remediation: `Add /Lang (${xmpLang}) directly to the PDF Root Catalog dictionary.`,
        });
      } else if (!validBcp47) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Document /Lang ("${effectiveLang}") does not match standard BCP 47 language tag syntax.`;
        findings.push({
          id: 'doc-lang-format',
          checkId: 'doc-lang',
          checkNumber: 2,
          checkName: 'Document Language Metadata',
          severity: 'warning',
          pageNumber: null,
          location: 'Document Catalog /Lang',
          message: `Language tag "${effectiveLang}" may not be recognized by screen readers.`,
          remediation: 'Use a standard ISO 639 / BCP 47 tag such as "en", "en-US", "es", or "fr".',
        });
      } else {
        summary = `Primary document language is defined as "${catalogLang}".`;
      }

      checks.push({
        id: 'doc-lang',
        checkNumber: 2,
        name: 'Document Language Metadata',
        category: 'Metadata & Document',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          status === 'PASS'
            ? 'Manually verify mixed-language passages have localized /Lang attributes if applicable.'
            : 'Specify the primary document language (e.g. "en-US") in the PDF Root Catalog /Lang entry.',
        humanReviewRequired: false,
        metrics: { catalogLang: catalogLang || '[MISSING]', xmpLang: xmpLang || '[MISSING]' },
        findings,
      });
    }

    // 3. Tagged PDF structure
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      if (isScannedLikely) {
        status = 'FAIL';
        severity = 'critical';
        summary = `Scanned / image-only PDF detected (${scannedPages.length}/${pageCount} pages have no selectable text layer) and lacks usable accessible text.`;
        findings.push({
          id: 'tagged-scanned',
          checkId: 'tagged-structure',
          checkNumber: 3,
          checkName: 'Tagged PDF Structure',
          severity: 'error',
          pageNumber: scannedPages[0] ?? 1,
          location: `Pages ${scannedPages.join(', ')}`,
          message: 'Document appears to be a flat scanned image without an accessible text layer or semantic tag tree.',
          remediation: 'Run OCR to generate a real text layer, then create semantic structure tags (headings, paragraphs, figures, tables).',
        });
      } else if (!structInfo.hasStructTreeRoot) {
        status = 'FAIL';
        severity = 'critical';
        summary = 'PDF is untagged (/StructTreeRoot is missing).';
        findings.push({
          id: 'tagged-missing-root',
          checkId: 'tagged-structure',
          checkNumber: 3,
          checkName: 'Tagged PDF Structure',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /StructTreeRoot',
          message: 'No structure tree exists. Screen readers cannot reliably determine headings, lists, tables, figures, or reading order.',
          remediation: 'Re-export from source with "Create Tagged PDF" enabled or auto-tag and remediate tags in a PDF accessibility editor.',
        });
      } else if (!structInfo.hasMarkInfoMarkedTrue) {
        status = 'FAIL';
        severity = 'serious';
        summary = '/StructTreeRoot exists, but /Catalog/MarkInfo/Marked is not set to true.';
        findings.push({
          id: 'tagged-markinfo-false',
          checkId: 'tagged-structure',
          checkNumber: 3,
          checkName: 'Tagged PDF Structure',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /MarkInfo/Marked',
          message: 'PDF specification requires /MarkInfo << /Marked true >> to declare a Tagged PDF.',
          remediation: 'Set /MarkInfo << /Marked true >> in the document catalog and verify complete page tagging.',
        });
      } else if (structInfo.totalElements < 2) {
        status = 'WARNING';
        severity = 'serious';
        summary = `PDF declares /Marked true, but /StructTreeRoot contains only ${structInfo.totalElements} structural element(s).`;
        findings.push({
          id: 'tagged-sparse',
          checkId: 'tagged-structure',
          checkNumber: 3,
          checkName: 'Tagged PDF Structure',
          severity: 'warning',
          pageNumber: null,
          location: 'Catalog /StructTreeRoot',
          message: 'Structure tree is nearly empty and may not wrap actual page content.',
          remediation: 'Ensure all meaningful text, headings, images, and tables are tagged inside /StructTreeRoot.',
        });
      } else {
        if (scannedPages.length > 0) {
          status = 'WARNING';
          severity = 'serious';
          summary = `PDF is tagged (${structInfo.totalElements} elements), but page(s) ${scannedPages.join(', ')} contain image-only scanned content without selectable text.`;
          for (const sp of scannedPages) {
            findings.push({
              id: `tagged-partial-scan-p${sp}`,
              checkId: 'tagged-structure',
              checkNumber: 3,
              checkName: 'Tagged PDF Structure',
              severity: 'warning',
              pageNumber: sp,
              location: `Page ${sp}`,
              message: `Page ${sp} contains raster images with 0 extractable text characters.`,
              remediation: 'Run OCR on scanned pages or provide descriptive /Figure /Alt text.',
            });
          }
        } else {
          summary = `PDF is properly marked (/MarkInfo/Marked = true) with ${structInfo.totalElements}${structInfo.truncatedAtLimit ? '+' : ''} structural tag elements.`;
        }
      }

      checks.push({
        id: 'tagged-structure',
        checkNumber: 3,
        name: 'Tagged PDF Structure',
        category: 'Tagging & Structure',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          status === 'PASS'
            ? 'Manually spot-check the tag tree to confirm decorative elements are marked as Artifacts.'
            : 'Ensure the PDF is tagged with /MarkInfo/Marked = true and a complete /StructTreeRoot hierarchy.',
        humanReviewRequired: status === 'PASS',
        humanReviewNote:
          status === 'PASS'
            ? 'Automated check verifies tag presence; verify semantically accurate tag types.'
            : undefined,
        metrics: {
          hasStructTreeRoot: structInfo.hasStructTreeRoot,
          markInfoMarked: structInfo.hasMarkInfoMarkedTrue,
          structureElements: structInfo.totalElements,
        },
        findings,
      });
    }

    // 4. Logical heading structure
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'NOT_CHECKED';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      if (!structInfo.hasStructTreeRoot) {
        status = 'NOT_CHECKED';
        severity = 'serious';
        summary =
          'Cannot verify logical heading hierarchy because the PDF has no /StructTreeRoot tag tree.';
        findings.push({
          id: 'headings-untagged',
          checkId: 'heading-hierarchy',
          checkNumber: 4,
          checkName: 'Logical Heading Structure',
          severity: 'info',
          pageNumber: null,
          location: 'Structure Tree',
          message: 'Heading levels (H1–H6) cannot be evaluated in an untagged PDF.',
          remediation: 'Add PDF structure tags with logical H1–H6 headings first, then re-run this check.',
        });
      } else if (structInfo.headings.length === 0) {
        const totalChars = pageSummaries.reduce((s, p) => s + p.extractedTextCharCount, 0);
        if (pageCount > 1 || totalChars > 180) {
          status = 'WARNING';
          severity = 'moderate';
          summary = `Tagged PDF has 0 heading elements (H/H1–H6) across ${pageCount} page(s) and ${totalChars} characters of text.`;
          findings.push({
            id: 'headings-none-found',
            checkId: 'heading-hierarchy',
            checkNumber: 4,
            checkName: 'Logical Heading Structure',
            severity: 'warning',
            pageNumber: 1,
            location: 'Structure Tree',
            message: 'No heading tags (H1–H6) were detected; screen-reader users rely on headings to skim document sections.',
            remediation: 'Tag major section titles using nested H1 -> H2 -> H3 heading elements.',
          });
        } else {
          status = 'NOT_CHECKED';
          severity = 'info';
          summary = 'Short tagged document contains no heading elements; verify manually whether headings are needed.';
        }
      } else {
        let skippedLevel = false;
        let genericHeadings = 0;
        let prevLevel: number | null = null;
        let startsAboveH1 = false;

        for (let i = 0; i < structInfo.headings.length; i++) {
          const h = structInfo.headings[i];
          if (h.level === null) {
            genericHeadings++;
            continue;
          }
          if (i === 0 && h.level > 1) {
            startsAboveH1 = true;
            findings.push({
              id: `heading-start-${i}`,
              checkId: 'heading-hierarchy',
              checkNumber: 4,
              checkName: 'Logical Heading Structure',
              severity: 'warning',
              pageNumber: h.pageNumber,
              location: `Structure Tree · <${h.role}>${h.pageNumber ? ` (Page ${h.pageNumber})` : ''}`,
              message: `Document begins with <${h.role}> instead of <H1>.`,
              remediation: 'Start the document heading hierarchy at <H1>.',
            });
          }
          if (prevLevel !== null && h.level > prevLevel + 1) {
            skippedLevel = true;
            findings.push({
              id: `heading-skip-${i}`,
              checkId: 'heading-hierarchy',
              checkNumber: 4,
              checkName: 'Logical Heading Structure',
              severity: 'error',
              pageNumber: h.pageNumber,
              location: `Structure Tree · <H${prevLevel}> → <${h.role}>${h.pageNumber ? ` (Page ${h.pageNumber})` : ''}`,
              message: `Heading level skipped from <H${prevLevel}> directly to <${h.role}>.`,
              remediation: `Use <H${prevLevel + 1}> instead of skipping heading levels.`,
            });
          }
          prevLevel = h.level;
        }

        if (genericHeadings > 0) {
          findings.push({
            id: 'heading-generic',
            checkId: 'heading-hierarchy',
            checkNumber: 4,
            checkName: 'Logical Heading Structure',
            severity: 'warning',
            pageNumber: null,
            location: 'Structure Tree (<H>)',
            message: `${genericHeadings} generic <H> heading tag(s) used instead of numbered <H1>–<H6>.`,
            remediation: 'Prefer explicit numbered heading levels (<H1>–<H6>) for clear outline nesting.',
          });
        }

        if (skippedLevel) {
          status = 'FAIL';
          severity = 'moderate';
          summary = `Found ${structInfo.headings.length} heading(s), but heading hierarchy skips level(s).`;
        } else if (startsAboveH1 || genericHeadings > 0) {
          status = 'WARNING';
          severity = 'minor';
          summary = `Found ${structInfo.headings.length} heading(s) with minor nesting/tag warnings.`;
        } else {
          status = 'PASS';
          severity = 'info';
          summary = `Logical heading hierarchy verified across ${structInfo.headings.length} heading tag(s) with no skipped levels.`;
        }
      }

      checks.push({
        id: 'heading-hierarchy',
        checkNumber: 4,
        name: 'Logical Heading Structure',
        category: 'Tagging & Structure',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Ensure visual headings match semantic <H1>–<H6> tags without skipping levels.',
        humanReviewRequired: true,
        humanReviewNote:
          'Automated check inspects tag hierarchy; human review should confirm all visual headings are tagged.',
        metrics: { headingCount: structInfo.headings.length },
        findings,
      });
    }

    // 5. Missing alternative text for images
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      const figuresMissingAlt = structInfo.figures.filter(
        (f) => (!f.altText || f.altText.trim().length === 0) && (!f.actualText || f.actualText.trim().length === 0)
      );
      const figuresWithAlt = structInfo.figures.length - figuresMissingAlt.length;

      if (totalImagesAcrossPages === 0 && structInfo.figures.length === 0) {
        status = 'PASS';
        severity = 'info';
        summary = 'No raster image XObjects or <Figure> tags detected in the document.';
      } else if (!structInfo.hasStructTreeRoot && totalImagesAcrossPages > 0) {
        status = 'FAIL';
        severity = 'critical';
        summary = `Detected ${totalImagesAcrossPages} embedded/inline image(s) in an untagged PDF — alternative text cannot be attached without <Figure> tags.`;
        for (const p of pageSummaries) {
          const pImgs = p.rasterImageCount + p.inlineImageCount;
          if (pImgs > 0) {
            findings.push({
              id: `img-untagged-p${p.pageNumber}`,
              checkId: 'image-alt-text',
              checkNumber: 5,
              checkName: 'Image Alternative Text',
              severity: 'error',
              pageNumber: p.pageNumber,
              location: `Page ${p.pageNumber} (${pImgs} image object(s))`,
              message: `${pImgs} image(s) on Page ${p.pageNumber} lack <Figure> tags and /Alt text because the document is untagged.`,
              remediation: 'Tag meaningful images as <Figure> with descriptive /Alt text, and mark decorative images as /Artifact.',
            });
          }
        }
      } else {
        for (let idx = 0; idx < figuresMissingAlt.length; idx++) {
          const fig = figuresMissingAlt[idx];
          findings.push({
            id: `fig-no-alt-${idx}`,
            checkId: 'image-alt-text',
            checkNumber: 5,
            checkName: 'Image Alternative Text',
            severity: 'error',
            pageNumber: fig.pageNumber,
            location: fig.pageNumber ? `Page ${fig.pageNumber} · <Figure>` : 'Structure Tree · <Figure>',
            message: '<Figure> element is missing alternative text (/Alt or /ActualText).',
            remediation: 'Add concise, descriptive /Alt text to the <Figure> tag or re-tag decorative graphics as /Artifact.',
          });
        }

        if (totalImagesAcrossPages > structInfo.figures.length) {
          const diff = totalImagesAcrossPages - structInfo.figures.length;
          findings.push({
            id: 'img-unmatched-figures',
            checkId: 'image-alt-text',
            checkNumber: 5,
            checkName: 'Image Alternative Text',
            severity: 'warning',
            pageNumber: null,
            location: 'Page Image XObjects vs <Figure> Tags',
            message: `Found ${totalImagesAcrossPages} image object(s) across pages but only ${structInfo.figures.length} <Figure> tag(s) (${diff} may be untagged or marked as Artifacts).`,
            remediation: 'Confirm any un-tagged images are intentionally marked as /Artifact decorative elements.',
          });
        }

        if (figuresMissingAlt.length > 0) {
          status = 'FAIL';
          severity = 'critical';
          summary = `${figuresMissingAlt.length} of ${structInfo.figures.length} <Figure> element(s) are missing alternative text (/Alt).`;
        } else if (totalImagesAcrossPages > structInfo.figures.length) {
          status = 'WARNING';
          severity = 'moderate';
          summary = `All ${structInfo.figures.length} <Figure> tag(s) have /Alt text, but ${totalImagesAcrossPages} total image objects exist — confirm untagged images are Artifacts.`;
        } else {
          status = 'PASS';
          severity = 'info';
          summary = `All ${structInfo.figures.length} <Figure> element(s) include non-empty /Alt text (${totalImagesAcrossPages} page image(s)).`;
        }
      }

      checks.push({
        id: 'image-alt-text',
        checkNumber: 5,
        name: 'Image Alternative Text',
        category: 'Non-Text Content',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Provide meaningful /Alt descriptions on every informative <Figure> and mark decorative graphics as Artifacts.',
        humanReviewRequired: totalImagesAcrossPages > 0 || structInfo.figures.length > 0,
        humanReviewNote:
          totalImagesAcrossPages > 0
            ? 'Human review required to verify /Alt text accurately conveys image meaning and vector graphics are properly tagged.'
            : undefined,
        metrics: {
          pageImages: totalImagesAcrossPages,
          figureTags: structInfo.figures.length,
          figuresWithAlt,
          figuresMissingAlt: figuresMissingAlt.length,
        },
        findings,
      });
    }

    // 6. Document reading order where detectable
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'WARNING';
      let severity: PdfAccessibilitySeverity = 'moderate';
      let summary = '';

      const jumpPages = pageSummaries.filter((p) => p.hasReadingOrderBackwardJump);
      let structPageRegressions = 0;
      for (let i = 1; i < structInfo.pagesReferencedOrder.length; i++) {
        if (structInfo.pagesReferencedOrder[i] < structInfo.pagesReferencedOrder[i - 1]) {
          structPageRegressions++;
        }
      }

      if (isScannedLikely) {
        status = 'FAIL';
        severity = 'critical';
        summary = 'No machine-readable text stream or structure reading order exists because pages are scanned images.';
        findings.push({
          id: 'reading-order-scan',
          checkId: 'reading-order',
          checkNumber: 6,
          checkName: 'Document Reading Order',
          severity: 'error',
          pageNumber: scannedPages[0] ?? 1,
          location: `Pages ${scannedPages.join(', ')}`,
          message: 'Scanned image pages contain no text order for assistive technology.',
          remediation: 'Perform OCR and establish logical structure reading order.',
        });
      } else if (!structInfo.hasStructTreeRoot) {
        status = 'WARNING';
        severity = 'serious';
        summary =
          'Untagged PDF has no logical structure reading order; assistive tools rely on raw content stream order, which cannot be guaranteed.';
        findings.push({
          id: 'reading-order-untagged',
          checkId: 'reading-order',
          checkNumber: 6,
          checkName: 'Document Reading Order',
          severity: 'warning',
          pageNumber: null,
          location: 'Document Structure Tree',
          message: 'No /StructTreeRoot exists to define explicit reading order.',
          remediation: 'Tag the PDF and verify the Reading Order panel matches visual reading sequence.',
        });
      } else if (structPageRegressions > 0 || jumpPages.length > 0) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Tagged PDF detected, but potential reading-order anomalies were spotted (${structPageRegressions} cross-page tag jump(s), ${jumpPages.length} page stream Y-jump(s)).`;
        for (const jp of jumpPages) {
          findings.push({
            id: `reading-order-jump-p${jp.pageNumber}`,
            checkId: 'reading-order',
            checkNumber: 6,
            checkName: 'Document Reading Order',
            severity: 'warning',
            pageNumber: jp.pageNumber,
            location: `Page ${jp.pageNumber}`,
            message: `Detected ${jp.backwardJumpCount} upward vertical jump(s) in extracted content stream order (common in multi-column or repositioned layouts).`,
            remediation: `Verify logical tag order on Page ${jp.pageNumber} matches intended visual reading sequence.`,
          });
        }
      } else {
        // Tagged with monotonic page refs and no backward single-column jumps, still requires human review!
        status = 'PASS';
        severity = 'info';
        summary =
          'Structure tree page progression and content stream flow appear monotonic; manual verification of visual reading order is still recommended.';
      }

      checks.push({
        id: 'reading-order',
        checkNumber: 6,
        name: 'Document Reading Order',
        category: 'Tagging & Structure',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Verify tag tree order against visual layout (columns, sidebars, callouts, footnotes) using a screen reader or reading-order tool.',
        humanReviewRequired: true,
        humanReviewNote:
          'Automated heuristics detect structural regressions and Y-jumps, but true reading order accuracy requires human inspection.',
        metrics: {
          structPageRegressions,
          pagesWithStreamJumps: jumpPages.length,
        },
        findings,
      });
    }

    // 7. Empty or improperly structured annotations
    {
      const findings: PdfAccessibilityFinding[] = [];
      let totalMarkupAnnots = 0;
      let totalAllAnnots = 0;
      let emptyMarkupCount = 0;
      let untaggedAnnotCount = 0;
      const pagesMissingTabsS = new Set<number>();

      for (const p of pageSummaries) {
        if (p.annotations.length > 0 && structInfo.hasStructTreeRoot && !p.hasTabsStructure) {
          pagesMissingTabsS.add(p.pageNumber);
        }
        for (const a of p.annotations) {
          totalAllAnnots++;
          if (a.subtype !== 'Link' && a.subtype !== 'Widget') {
            totalMarkupAnnots++;
            if (!a.contents.trim() && a.subtype !== 'Popup') {
              emptyMarkupCount++;
              findings.push({
                id: `annot-empty-p${p.pageNumber}-${totalAllAnnots}`,
                checkId: 'annotations',
                checkNumber: 7,
                checkName: 'Annotations Accessibility',
                severity: 'error',
                pageNumber: p.pageNumber,
                location: `Page ${p.pageNumber} · /${a.subtype}${formatRectShort(a.bbox)}`,
                bboxPt: a.bbox,
                message: `Annotation (/${a.subtype}) has empty /Contents text.`,
                remediation: 'Add descriptive /Contents text or remove empty annotations.',
              });
            }
            if (structInfo.hasStructTreeRoot && !a.hasStructParent && a.subtype !== 'Popup') {
              untaggedAnnotCount++;
              findings.push({
                id: `annot-untagged-p${p.pageNumber}-${totalAllAnnots}`,
                checkId: 'annotations',
                checkNumber: 7,
                checkName: 'Annotations Accessibility',
                severity: 'warning',
                pageNumber: p.pageNumber,
                location: `Page ${p.pageNumber} · /${a.subtype}${formatRectShort(a.bbox)}`,
                bboxPt: a.bbox,
                message: `Annotation (/${a.subtype}) is missing /StructParent in a tagged PDF.`,
                remediation: 'Include annotations inside /StructTreeRoot (/Annot) with valid /StructParent.',
              });
            }
          }
        }
      }

      for (const pNum of pagesMissingTabsS) {
        findings.push({
          id: `annot-tabs-p${pNum}`,
          checkId: 'annotations',
          checkNumber: 7,
          checkName: 'Annotations Accessibility',
          severity: 'warning',
          pageNumber: pNum,
          location: `Page ${pNum} · /Tabs`,
          message: `Page ${pNum} contains annotations/links/widgets but does not set /Tabs /S (use Document Structure order).`,
          remediation: `Set page tab order to Document Structure (/Tabs /S) on Page ${pNum}.`,
        });
      }

      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      if (totalAllAnnots === 0) {
        status = 'PASS';
        summary = 'No empty or improperly structured annotations detected (0 annotations in document).';
      } else if (emptyMarkupCount > 0) {
        status = 'FAIL';
        severity = 'moderate';
        summary = `Found ${emptyMarkupCount} annotation(s) with empty /Contents text across ${totalAllAnnots} total annotation(s).`;
      } else if (untaggedAnnotCount > 0 || pagesMissingTabsS.size > 0) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Found structural annotation warnings (${untaggedAnnotCount} without /StructParent, ${pagesMissingTabsS.size} page(s) missing /Tabs /S).`;
      } else {
        status = 'PASS';
        summary = `Verified ${totalAllAnnots} annotation(s) (${totalMarkupAnnots} markup) with valid /Contents and structure properties.`;
      }

      checks.push({
        id: 'annotations',
        checkNumber: 7,
        name: 'Annotations Accessibility',
        category: 'Navigation & Forms',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          status === 'PASS'
            ? 'No action required.'
            : 'Ensure all markup annotations have descriptive /Contents, are tagged in /StructTreeRoot, and pages use /Tabs /S.',
        humanReviewRequired: false,
        metrics: {
          totalAnnotations: totalAllAnnots,
          markupAnnotations: totalMarkupAnnots,
          emptyMarkupCount,
        },
        findings,
      });
    }

    // 8. Link accessibility and link descriptions
    {
      const findings: PdfAccessibilityFinding[] = [];
      let totalLinks = 0;
      let brokenLinks = 0;
      let untaggedLinks = 0;
      let nonDescriptiveLinks = 0;
      let totalBareUrls = 0;

      const genericLinkTexts = new Set([
        'click here',
        'here',
        'more',
        'read more',
        'learn more',
        'link',
        'url',
        'details',
      ]);

      for (const p of pageSummaries) {
        totalBareUrls += p.bareUrlsInText.length;
        let linkIdxOnPage = 0;
        for (const a of p.annotations) {
          if (a.subtype !== 'Link') continue;
          totalLinks++;
          const matchedText = p.linkRectTexts[linkIdxOnPage]?.text || '';
          linkIdxOnPage++;

          if (!a.hasActionOrDest) {
            brokenLinks++;
            findings.push({
              id: `link-no-dest-p${p.pageNumber}-${totalLinks}`,
              checkId: 'links',
              checkNumber: 8,
              checkName: 'Link Accessibility & Descriptions',
              severity: 'error',
              pageNumber: p.pageNumber,
              location: `Page ${p.pageNumber} · Link${formatRectShort(a.bbox)}`,
              bboxPt: a.bbox,
              message: 'Link annotation has no /A action or /Dest target.',
              remediation: 'Provide a valid URI or internal destination, or remove the empty Link annotation.',
            });
          }

          if (structInfo.hasStructTreeRoot && !a.hasStructParent) {
            untaggedLinks++;
            findings.push({
              id: `link-untagged-p${p.pageNumber}-${totalLinks}`,
              checkId: 'links',
              checkNumber: 8,
              checkName: 'Link Accessibility & Descriptions',
              severity: 'error',
              pageNumber: p.pageNumber,
              location: `Page ${p.pageNumber} · Link${formatRectShort(a.bbox)}`,
              bboxPt: a.bbox,
              message: 'Link annotation lacks /StructParent inside tagged PDF.',
              remediation: 'Wrap the Link annotation in a <Link> structure element with /OBJR and /StructParent.',
            });
          }

          const effectiveDesc = a.contents.trim() || matchedText.trim();
          const lowerDesc = effectiveDesc.toLowerCase();
          if (
            !effectiveDesc ||
            genericLinkTexts.has(lowerDesc) ||
            /^https?:\/\/\S+$/i.test(effectiveDesc)
          ) {
            nonDescriptiveLinks++;
            findings.push({
              id: `link-desc-p${p.pageNumber}-${totalLinks}`,
              checkId: 'links',
              checkNumber: 8,
              checkName: 'Link Accessibility & Descriptions',
              severity: 'warning',
              pageNumber: p.pageNumber,
              location: `Page ${p.pageNumber} · Link${formatRectShort(a.bbox)}`,
              bboxPt: a.bbox,
              message: !effectiveDesc
                ? 'Link has neither visible anchor text nor /Contents alternate description.'
                : `Link text/description ("${effectiveDesc.slice(0, 50)}") is generic or a raw URL.`,
              remediation: 'Use descriptive link anchor text and/or add an informative /Contents description on the Link annotation.',
            });
          }
        }
      }

      let status: PdfAccessibilityCheckStatus = 'NOT_CHECKED';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      if (totalLinks === 0 && totalBareUrls === 0) {
        status = 'NOT_CHECKED';
        severity = 'info';
        summary = 'No interactive /Link annotations or bare URLs detected in this document.';
      } else if (totalLinks === 0 && totalBareUrls > 0) {
        status = 'WARNING';
        severity = 'minor';
        summary = `Detected ${totalBareUrls} plain-text URL string(s) with 0 interactive /Link annotations.`;
        findings.push({
          id: 'links-bare-urls',
          checkId: 'links',
          checkNumber: 8,
          checkName: 'Link Accessibility & Descriptions',
          severity: 'warning',
          pageNumber: null,
          location: 'Document Text',
          message: `Found ${totalBareUrls} URL(s) in plain text without interactive /Link annotations.`,
          remediation: 'Convert active URLs to properly tagged /Link annotations with descriptive text.',
        });
      } else if (brokenLinks > 0 || untaggedLinks > 0) {
        status = 'FAIL';
        severity = 'serious';
        summary = `Evaluated ${totalLinks} link(s): ${brokenLinks} missing target, ${untaggedLinks} missing structure parent, ${nonDescriptiveLinks} non-descriptive.`;
      } else if (nonDescriptiveLinks > 0) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Evaluated ${totalLinks} link(s): ${nonDescriptiveLinks} have missing, generic, or raw-URL descriptions.`;
      } else {
        status = 'PASS';
        severity = 'info';
        summary = `All ${totalLinks} link annotation(s) have valid destinations, structure links, and descriptive text.`;
      }

      checks.push({
        id: 'links',
        checkNumber: 8,
        name: 'Link Accessibility & Descriptions',
        category: 'Navigation & Forms',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Ensure every link is tagged as <Link>, resolves cleanly, and provides clear context out of isolation.',
        humanReviewRequired: totalLinks > 0,
        humanReviewNote:
          totalLinks > 0 ? 'Verify link wording clearly explains link purpose in context.' : undefined,
        metrics: { totalLinks, brokenLinks, untaggedLinks, nonDescriptiveLinks, bareUrls: totalBareUrls },
        findings,
      });
    }

    // 9. Table structure and header identification
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'NOT_CHECKED';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      const gridPages = pageSummaries.filter((p) => p.vectorGridLikeScore >= 8);

      if (structInfo.tables.length > 0) {
        let missingHeadersTables = 0;
        let missingScopeCount = 0;
        for (let idx = 0; idx < structInfo.tables.length; idx++) {
          const tbl = structInfo.tables[idx];
          if (tbl.thCount === 0 && tbl.tdCount > 0) {
            missingHeadersTables++;
            findings.push({
              id: `table-no-th-${idx}`,
              checkId: 'tables',
              checkNumber: 9,
              checkName: 'Table Structure & Headers',
              severity: 'error',
              pageNumber: tbl.pageNumber,
              location: tbl.pageNumber ? `Page ${tbl.pageNumber} · <Table>` : `Structure Tree · Table #${idx + 1}`,
              message: `<Table> contains ${tbl.tdCount} <TD> data cell(s) across ${tbl.rowCount} row(s), but 0 <TH> header cells.`,
              remediation: 'Identify column and/or row headers using <TH> elements with /Scope (/Column or /Row).',
            });
          } else if (tbl.thWithoutScope > 0) {
            missingScopeCount += tbl.thWithoutScope;
            findings.push({
              id: `table-no-scope-${idx}`,
              checkId: 'tables',
              checkNumber: 9,
              checkName: 'Table Structure & Headers',
              severity: 'warning',
              pageNumber: tbl.pageNumber,
              location: tbl.pageNumber ? `Page ${tbl.pageNumber} · <Table>` : `Structure Tree · Table #${idx + 1}`,
              message: `${tbl.thWithoutScope} <TH> header cell(s) lack explicit /Scope (/Row, /Column) or /Headers attributes.`,
              remediation: 'Add /Scope attribute (/Column or /Row) to all <TH> header cells.',
            });
          }
        }

        if (missingHeadersTables > 0) {
          status = 'FAIL';
          severity = 'serious';
          summary = `${missingHeadersTables} of ${structInfo.tables.length} tagged <Table> element(s) lack <TH> header cells.`;
        } else if (missingScopeCount > 0) {
          status = 'WARNING';
          severity = 'moderate';
          summary = `Found ${structInfo.tables.length} <Table> element(s) with <TH> headers, but ${missingScopeCount} <TH> cell(s) lack /Scope attributes.`;
        } else {
          status = 'PASS';
          severity = 'info';
          summary = `Verified ${structInfo.tables.length} <Table> element(s) with <TR> rows and scoped <TH> header cells.`;
        }
      } else if (!structInfo.hasStructTreeRoot && gridPages.length > 0) {
        status = 'WARNING';
        severity = 'serious';
        summary = `No <Table> tags exist (untagged PDF), while Page(s) ${gridPages.map((p) => p.pageNumber).join(', ')} contain grid/box drawing patterns that may represent untagged tables.`;
        for (const gp of gridPages) {
          findings.push({
            id: `table-grid-untagged-p${gp.pageNumber}`,
            checkId: 'tables',
            checkNumber: 9,
            checkName: 'Table Structure & Headers',
            severity: 'warning',
            pageNumber: gp.pageNumber,
            location: `Page ${gp.pageNumber}`,
            message: `Detected grid/rectangle vector strokes (${gp.vectorGridLikeScore} geometric grid hints) without <Table>/<TH> tags.`,
            remediation: 'If Page contains a data table, tag it as <Table> -> <TR> -> <TH> + <TD>.',
          });
        }
      } else {
        status = 'NOT_CHECKED';
        severity = 'info';
        summary = structInfo.hasStructTreeRoot
          ? 'No <Table> tags found in the structure tree; manually confirm no visual tables were tagged as plain paragraphs or images.'
          : 'Cannot verify table headers because the document is untagged; inspect manually for visual data tables.';
      }

      checks.push({
        id: 'tables',
        checkNumber: 9,
        name: 'Table Structure & Headers',
        category: 'Tagging & Structure',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Tag data tables with <Table>, <TR>, <TH> (with /Scope), and <TD>; avoid tables purely for visual layout.',
        humanReviewRequired: true,
        humanReviewNote:
          'Verify manually that visual tables are tagged properly and merged cells use ColSpan/RowSpan/Headers IDs.',
        metrics: { tableTagCount: structInfo.tables.length, gridHintPages: gridPages.length },
        findings,
      });
    }

    // 10. Form field labels and accessible names
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'NOT_CHECKED';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      if (hasXfaForm) {
        status = 'FAIL';
        severity = 'critical';
        summary = 'Document contains an Adobe XFA dynamic form (/AcroForm/XFA), which has poor assistive technology support.';
        findings.push({
          id: 'form-xfa-detected',
          checkId: 'form-labels',
          checkNumber: 10,
          checkName: 'Form Field Labels & Accessible Names',
          severity: 'error',
          pageNumber: null,
          location: 'Catalog /AcroForm/XFA',
          message: 'Dynamic XFA forms frequently fail in standard PDF/UA screen readers and browser viewers.',
          remediation: 'Convert the form to standard static AcroForm fields with /TU accessible tooltips and <Form> tags.',
        });
      } else if (acroFormFieldsList.length === 0) {
        status = 'NOT_CHECKED';
        severity = 'info';
        summary = 'No interactive /AcroForm fields detected in this document.';
      } else {
        let missingTuCount = 0;
        let genericTuCount = 0;
        let untaggedFormWidgets = 0;

        for (let idx = 0; idx < acroFormFieldsList.length; idx++) {
          const fld = acroFormFieldsList[idx];
          const tuClean = fld.tu?.trim() || '';
          if (!tuClean) {
            missingTuCount++;
            findings.push({
              id: `form-missing-tu-${idx}`,
              checkId: 'form-labels',
              checkNumber: 10,
              checkName: 'Form Field Labels & Accessible Names',
              severity: 'error',
              pageNumber: fld.pageNumber,
              location: `${fld.pageNumber ? `Page ${fld.pageNumber} · ` : ''}Field "${fld.name}" (${fld.ft})${formatRectShort(fld.bbox)}`,
              bboxPt: fld.bbox,
              message: `Interactive form field "${fld.name}" is missing an accessible tooltip/label (/TU).`,
              remediation: `Set the /TU (Tooltip / Alternate Field Name) property on "${fld.name}" to a clear human-readable label.`,
            });
          } else if (/^(text|field|checkbox|check box|radio|button|dropdown)\s*\d*$/i.test(tuClean)) {
            genericTuCount++;
            findings.push({
              id: `form-generic-tu-${idx}`,
              checkId: 'form-labels',
              checkNumber: 10,
              checkName: 'Form Field Labels & Accessible Names',
              severity: 'warning',
              pageNumber: fld.pageNumber,
              location: `${fld.pageNumber ? `Page ${fld.pageNumber} · ` : ''}Field "${fld.name}"`,
              bboxPt: fld.bbox,
              message: `Form field /TU tooltip ("${tuClean}") appears generic and may not explain what input is expected.`,
              remediation: 'Replace the generic /TU value with a descriptive prompt matching the visible field label.',
            });
          }

          if (structInfo.hasStructTreeRoot && !fld.hasStructParent) {
            untaggedFormWidgets++;
            findings.push({
              id: `form-untagged-${idx}`,
              checkId: 'form-labels',
              checkNumber: 10,
              checkName: 'Form Field Labels & Accessible Names',
              severity: 'warning',
              pageNumber: fld.pageNumber,
              location: `${fld.pageNumber ? `Page ${fld.pageNumber} · ` : ''}Field "${fld.name}"`,
              bboxPt: fld.bbox,
              message: `Form widget "${fld.name}" is missing /StructParent in a tagged PDF.`,
              remediation: 'Associate form field widgets with <Form> structure elements via /OBJR and /StructParent.',
            });
          }
        }

        if (missingTuCount > 0) {
          status = 'FAIL';
          severity = 'critical';
          summary = `${missingTuCount} of ${acroFormFieldsList.length} interactive form field(s) lack accessible /TU names (tooltips).`;
        } else if (genericTuCount > 0 || untaggedFormWidgets > 0) {
          status = 'WARNING';
          severity = 'moderate';
          summary = `All ${acroFormFieldsList.length} form field(s) have /TU labels, with ${genericTuCount} generic tooltip(s) and ${untaggedFormWidgets} untagged widget(s).`;
        } else {
          status = 'PASS';
          severity = 'info';
          summary = `All ${acroFormFieldsList.length} interactive form field(s) define descriptive accessible /TU labels.`;
        }
      }

      checks.push({
        id: 'form-labels',
        checkNumber: 10,
        name: 'Form Field Labels & Accessible Names',
        category: 'Navigation & Forms',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          'Every interactive form field must define a clear /TU tooltip and be reachable in logical tab order (/Tabs /S).',
        humanReviewRequired: acroFormFieldsList.length > 0,
        humanReviewNote:
          acroFormFieldsList.length > 0
            ? 'Verify /TU tooltip text matches visible on-page labels and test keyboard tab order.'
            : undefined,
        metrics: {
          fieldCount: acroFormFieldsList.length,
          hasAcroForm,
          hasXfaForm,
        },
        findings,
      });
    }

    // 11. Bookmark / navigation structure
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'PASS';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      const countOutlineNodes = (nodes: unknown[]): { total: number; missingDest: number } => {
        let total = 0;
        let missingDest = 0;
        for (const n of nodes) {
          if (!n || typeof n !== 'object') continue;
          const item = n as { dest?: unknown; url?: unknown; items?: unknown[] };
          total++;
          if (!item.dest && !item.url) missingDest++;
          if (Array.isArray(item.items) && item.items.length > 0) {
            const sub = countOutlineNodes(item.items);
            total += sub.total;
            missingDest += sub.missingDest;
          }
        }
        return { total, missingDest };
      };

      const outlineStats = countOutlineNodes(outlineItems);

      if (outlineStats.total === 0) {
        if (pageCount >= 4) {
          status = 'FAIL';
          severity = 'serious';
          summary = `Document has ${pageCount} pages and 0 PDF bookmarks (/Outlines).`;
          findings.push({
            id: 'bookmarks-missing-long',
            checkId: 'bookmarks',
            checkNumber: 11,
            checkName: 'Bookmarks & Document Navigation',
            severity: 'error',
            pageNumber: null,
            location: 'Catalog /Outlines',
            message: `Multi-page documents (${pageCount} pages) without bookmarks make navigation difficult for assistive technology and keyboard users.`,
            remediation: 'Generate PDF bookmarks (/Outlines) linked to major section headings.',
          });
        } else if (pageCount >= 2) {
          status = 'WARNING';
          severity = 'minor';
          summary = `Multi-page document (${pageCount} pages) has 0 PDF bookmarks (/Outlines).`;
          findings.push({
            id: 'bookmarks-missing-short-multi',
            checkId: 'bookmarks',
            checkNumber: 11,
            checkName: 'Bookmarks & Document Navigation',
            severity: 'warning',
            pageNumber: null,
            location: 'Catalog /Outlines',
            message: `Adding bookmarks is recommended for multi-page PDFs (${pageCount} pages).`,
            remediation: 'Add section bookmarks in the PDF Outline panel.',
          });
        } else {
          status = 'PASS';
          summary = 'Single-page document (1 page) does not require section bookmarks.';
        }
      } else if (outlineStats.missingDest > 0) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `Found ${outlineStats.total} bookmark(s), but ${outlineStats.missingDest} lack a valid page destination or URL.`;
        findings.push({
          id: 'bookmarks-broken-dest',
          checkId: 'bookmarks',
          checkNumber: 11,
          checkName: 'Bookmarks & Document Navigation',
          severity: 'warning',
          pageNumber: null,
          location: 'Catalog /Outlines',
          message: `${outlineStats.missingDest} outline item(s) have empty destinations.`,
          remediation: 'Update broken bookmark targets to point to valid section destinations.',
        });
      } else {
        status = 'PASS';
        summary = `Document provides ${outlineStats.total} navigable bookmark(s) (/Outlines) with valid destinations.`;
      }

      checks.push({
        id: 'bookmarks',
        checkNumber: 11,
        name: 'Bookmarks & Document Navigation',
        category: 'Navigation & Forms',
        automationType: 'automated',
        status,
        severity,
        summary,
        recommendation:
          status === 'PASS'
            ? 'No action required.'
            : 'Add nested PDF bookmarks matching your heading hierarchy on multi-page documents.',
        humanReviewRequired: false,
        metrics: { outlineCount: outlineStats.total, brokenDestinations: outlineStats.missingDest },
        findings,
      });
    }

    // 12. Color contrast where reliable foreground & background information can be extracted
    {
      const findings: PdfAccessibilityFinding[] = [];
      let status: PdfAccessibilityCheckStatus = 'NOT_CHECKED';
      let severity: PdfAccessibilitySeverity = 'info';
      let summary = '';

      for (let i = 0; i < contrastAgg.failures.length; i++) {
        const cf = contrastAgg.failures[i];
        findings.push({
          id: `contrast-fail-${i}`,
          checkId: 'color-contrast',
          checkNumber: 12,
          checkName: 'Color Contrast (WCAG AA)',
          severity: 'error',
          pageNumber: cf.pageNumber,
          location: `Page ${cf.pageNumber} · Text "${cf.snippet}" (${cf.fgHex} on ${cf.bgHex})`,
          message: `Measured contrast ratio ${cf.ratio}:1 is below the WCAG AA minimum (${cf.threshold}:1 for ${cf.isLargeText ? 'large' : 'normal'} text).`,
          remediation: `Darken text color (${cf.fgHex}) or adjust background (${cf.bgHex}) to achieve at least ${cf.threshold}:1 contrast.`,
        });
      }

      if (contrastAgg.failures.length > 0) {
        status = 'FAIL';
        severity = 'serious';
        summary = `Detected ${contrastAgg.failures.length} low-contrast RGB/Gray text span(s) failing WCAG AA across ${contrastAgg.reliableSamplesEvaluated} verifiable text operator(s).`;
      } else if (contrastAgg.reliableSamplesEvaluated === 0) {
        status = 'NOT_CHECKED';
        severity = 'info';
        summary = isScannedLikely
          ? 'Cannot verify color contrast automatically on scanned/image-only pages — manual visual contrast inspection is required.'
          : 'Foreground/background colors could not be reliably verified programmatically (pages use raster layers, Form XObjects, or non-RGB color spaces).';
        findings.push({
          id: 'contrast-not-verifiable',
          checkId: 'color-contrast',
          checkNumber: 12,
          checkName: 'Color Contrast (WCAG AA)',
          severity: 'info',
          pageNumber: contrastAgg.unverifiedPages[0] ?? null,
          location:
            contrastAgg.unverifiedPages.length > 0
              ? `Pages ${contrastAgg.unverifiedPages.join(', ')}`
              : 'Document Content Streams',
          message: 'Automated contrast calculation only certifies explicit sRGB/Gray text on solid vector/white backgrounds.',
          remediation: 'Inspect text over images, gradients, or CMYK/spot colors with an eyedropper contrast checker (>= 4.5:1 normal, >= 3:1 large).',
        });
      } else if (contrastAgg.unverifiedPages.length > 0) {
        status = 'WARNING';
        severity = 'moderate';
        summary = `All ${contrastAgg.reliableSamplesEvaluated} verifiable RGB/Gray text spans met WCAG AA, but page(s) ${contrastAgg.unverifiedPages.join(', ')} contain images/complex colors requiring manual visual review.`;
        findings.push({
          id: 'contrast-partial-unverified',
          checkId: 'color-contrast',
          checkNumber: 12,
          checkName: 'Color Contrast (WCAG AA)',
          severity: 'warning',
          pageNumber: contrastAgg.unverifiedPages[0],
          location: `Pages ${contrastAgg.unverifiedPages.join(', ')}`,
          message: `Page(s) ${contrastAgg.unverifiedPages.join(', ')} include raster layers, Form XObjects, or non-RGB color spaces that cannot be automatically verified.`,
          remediation: 'Manually verify text contrast on those pages using a visual contrast analyzer.',
        });
      } else {
        status = 'PASS';
        severity = 'info';
        summary = `All ${contrastAgg.reliableSamplesEvaluated} extracted RGB/Gray text operator(s) on solid/white backgrounds meet WCAG AA (>= 4.5:1 normal, >= 3.0:1 large).`;
      }

      checks.push({
        id: 'color-contrast',
        checkNumber: 12,
        name: 'Color Contrast (WCAG AA)',
        category: 'Visual Presentation',
        automationType: 'partial-manual',
        status,
        severity,
        summary,
        recommendation:
          'Maintain at least 4.5:1 contrast for regular text and 3.0:1 for large text (18pt+ or 14pt+ bold); verify text over images manually.',
        humanReviewRequired: true,
        humanReviewNote:
          'Automated check covers explicit RGB/Gray text on solid backgrounds only; visually inspect complex graphics, transparency, and images.',
        metrics: {
          verifiableTextSamples: contrastAgg.reliableSamplesEvaluated,
          contrastFailures: contrastAgg.failures.length,
          unverifiedPages: contrastAgg.unverifiedPages.length,
        },
        findings,
      });
    }

    // ------------------------------------------------------------------------
    // Aggregate Score & Report Packaging
    // ------------------------------------------------------------------------
    const passed = checks.filter((c) => c.status === 'PASS').length;
    const failed = checks.filter((c) => c.status === 'FAIL').length;
    const warningsCount = checks.filter((c) => c.status === 'WARNING').length;
    const notChecked = checks.filter((c) => c.status === 'NOT_CHECKED').length;

    const evaluableChecks = checks.filter((c) => c.status !== 'NOT_CHECKED');
    const weightedPoints = evaluableChecks.reduce((acc, c) => {
      if (c.status === 'PASS') return acc + 1;
      if (c.status === 'WARNING') return acc + 0.5;
      return acc;
    }, 0);
    const overallScore =
      evaluableChecks.length > 0 ? Math.round((weightedPoints / evaluableChecks.length) * 100) : 0;

    const pagesWithIssuesSet = new Set<number>();
    let totalFindings = 0;
    for (const chk of checks) {
      for (const f of chk.findings) {
        totalFindings++;
        if (f.pageNumber !== null && f.severity !== 'info') {
          pagesWithIssuesSet.add(f.pageNumber);
        }
      }
    }
    const pagesWithIssues = [...pagesWithIssuesSet].sort((a, b) => a - b);

    const scoreMethodology =
      `Weighted over ${evaluableChecks.length} evaluable check(s) (PASS=1.0, WARNING=0.5, FAIL=0.0; ${notChecked} NOT CHECKED excluded rather than falsely passed).`;
    const disclaimer =
      'Automated Accessibility Check Notice: This browser-local analysis inspects real PDF metadata, structure tags, form fields, annotations, outlines, and explicit RGB/Gray streams. It is NOT a certified PDF/UA (ISO 14289) or full WCAG 2.2 compliance validator — human review is required for alt-text quality, reading order accuracy, table cell relationships, and visual contrast over images.';

    const reportData: PdfAccessibilityReportData = {
      fileName,
      byteLength: inputBytes,
      pageCount,
      pdfVersion,
      isEncrypted,
      isScannedLikely,
      scannedPages,
      isTagged: structInfo.hasStructTreeRoot && structInfo.hasMarkInfoMarkedTrue,
      overallScore,
      scoreMethodology,
      disclaimer,
      counts: {
        totalChecks: checks.length,
        passed,
        failed,
        warnings: warningsCount,
        notChecked,
        automatedChecks: checks.filter((c) => c.automationType === 'automated').length,
        partialManualChecks: checks.filter((c) => c.automationType === 'partial-manual').length,
        totalFindings,
      },
      documentMetadata: {
        title: effectiveTitle,
        language: effectiveLang,
        displayDocTitle,
        hasMarkInfoMarked: structInfo.hasMarkInfoMarkedTrue,
        hasStructTreeRoot: structInfo.hasStructTreeRoot,
        hasOutlines: outlineItems.length > 0,
        outlineCount: outlineItems.length,
        hasAcroForm,
        hasXfaForm,
      },
      checks,
      pagesWithIssues,
      generatedAtIso: new Date().toISOString(),
    };

    const statusLabel = (st: PdfAccessibilityCheckStatus) =>
      st === 'NOT_CHECKED' ? 'NOT CHECKED' : st;

    const textLines: string[] = [
      '========================================================================',
      'GLOVOTOOLS — PDF ACCESSIBILITY CHECKER REPORT',
      '========================================================================',
      `File Name            : ${fileName}`,
      `Page Count           : ${pageCount}`,
      `PDF Version          : ${pdfVersion}`,
      `Tagged PDF           : ${reportData.isTagged ? 'Yes' : 'No'}`,
      `Scanned Image-Only   : ${isScannedLikely ? 'Yes' : scannedPages.length > 0 ? `Partial (Pages ${scannedPages.join(', ')})` : 'No'}`,
      `Overall Score        : ${overallScore}/100`,
      `Score Basis          : ${scoreMethodology}`,
      `Summary Counts       : Passed=${passed} | Failed=${failed} | Warnings=${warningsCount} | Not Checked=${notChecked}`,
      '------------------------------------------------------------------------',
      'IMPORTANT NOTICE:',
      disclaimer,
      '------------------------------------------------------------------------',
      'CHECK BREAKDOWN (12 CHECKS):',
      ...checks.flatMap((chk) => {
        const lines = [
          `[${statusLabel(chk.status)}] ${chk.checkNumber}. ${chk.name} (${chk.automationType === 'automated' ? 'Automated' : 'Automated + Manual Review'})`,
          `   Summary : ${chk.summary}`,
          `   Fix     : ${chk.recommendation}`,
        ];
        for (const f of chk.findings) {
          lines.push(
            `   - [${f.severity.toUpperCase()}] ${f.location}: ${f.message}`
          );
        }
        return lines;
      }),
      '========================================================================',
    ];
    const previewText = textLines.join('\n');

    const stem = stripExt(fileName);
    const txtBytes = new TextEncoder().encode(previewText);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(reportData, null, 2));

    const primaryFile: PdfOutputFile = {
      fileName: `${stem}_accessibility_report.txt`,
      mimeType: 'text/plain',
      bytes: txtBytes,
      byteLength: txtBytes.byteLength,
    };
    const jsonFile: PdfOutputFile = {
      fileName: `${stem}_accessibility_report.json`,
      mimeType: 'application/json',
      bytes: jsonBytes,
      byteLength: jsonBytes.byteLength,
    };

    const inspectionReport: PdfInspectionReport = {
      reportType: 'accessibility-checker',
      summaryMetrics: [
        { label: 'Accessibility Score', value: `${overallScore}/100` },
        { label: 'Passed', value: passed },
        { label: 'Failed', value: failed },
        { label: 'Warnings', value: warningsCount },
        { label: 'Not Checked', value: notChecked },
      ],
      tableHeaders: ['#', 'Check', 'Type', 'Status', 'Severity', 'Summary'],
      tableRows: checks.map((c) => [
        c.checkNumber,
        c.name,
        c.automationType === 'automated' ? 'Automated' : 'Automated + Manual',
        statusLabel(c.status),
        c.severity,
        c.summary,
      ]),
      rawData: { accessibilityReport: reportData } as unknown as Record<string, unknown>,
    };

    if (isScannedLikely) {
      warnings.push(
        'This PDF appears to consist of scanned/image-only pages with no selectable text layer. Structural checks that require tags or text cannot pass until OCR and tagging are applied.'
      );
    }

    const summary = `Accessibility check complete for "${fileName}": Score ${overallScore}/100 — ${passed} passed, ${failed} failed, ${warningsCount} warning(s), ${notChecked} not checked.`;

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles: [primaryFile, jsonFile],
      outputBytes: primaryFile.bytes,
      summary,
      metrics: {
        inputBytes,
        outputBytes: primaryFile.byteLength,
        inputPageCount: pageCount,
        outputPageCount: pageCount,
        durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
      },
      inspectionReport,
      previewText,
      warnings,
      limitations,
      details: {
        accessibilityReport: reportData,
      },
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, { phase: 'execute' });
    return failWithError(procErr);
  } finally {
    wipeInternalBuffer(isolatedBytes);
    await loaded.dispose();
  }
}

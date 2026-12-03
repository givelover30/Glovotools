import {
  PDFArray,
  PDFContentStream,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFPage,
  PDFRawStream,
  PDFRef,
  PDFStream,
  decodePDFRawStream,
} from '@cantoo/pdf-lib';
import {
  cleanupPdfPage,
  clonePdfBytes,
  releaseCanvasMemory,
  withPdfJsDocument,
} from '../pdfRuntime';
import { inspectByteLength } from './pdfByteUtils';
import { extractDocumentMetadataSummary, loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import { serializeAndVerifyPdfV2 } from './pdfOutputIntegrity';
import { resolvePdfPageSelection } from './pdfPageRangeParser';
import {
  PdfDocumentInput,
  PdfDocumentMetadataSummary,
  PdfOperationResult,
  PdfOutputFile,
  PdfPageSelection,
  PdfProcessingError,
} from './pdfTypes';

export interface PdfRedactionBox {
  /** 0-based page index */
  pageIndex: number;
  /** X coordinate in PDF points (default bottom-left origin) */
  x: number;
  /** Y coordinate in PDF points (default bottom-left origin) */
  y: number;
  /** Box width in PDF points (> 0) */
  width: number;
  /** Box height in PDF points (> 0) */
  height: number;
  /** Coordinate origin (default: 'bottom-left') */
  coordinateOrigin?: 'bottom-left' | 'top-left';
  /** Optional label when box was derived from text search */
  matchedText?: string;
}

export type PdfRedactionMode = 'auto' | 'rasterize-pages' | 'vector-stream';

export interface PdfRedactOptions {
  /** Optional page restriction for search strings (boxes always specify pageIndex) */
  selection?: PdfPageSelection | string | number[];
  /** Explicit geometric redaction boxes */
  redactionBoxes?: PdfRedactionBox[];
  /** Optional text strings to search across selected pages and redact */
  redactTextStrings?: string[];
  /** Case-sensitive matching when using `redactTextStrings` (default: false) */
  matchCase?: boolean;
  /** Redaction strategy (default: 'auto') */
  redactionMode?: PdfRedactionMode;
  /** DPI scale factor for rasterized sanitization mode (default: 2.0) */
  rasterScale?: number;
  /** Scrub InfoDict, XMP metadata, Outlines, Names/EmbeddedFiles, AcroForm (default: true) */
  stripMetadata?: boolean;
  /** Strip page /Annots (comments, links, markup, widgets) (default: true) */
  stripAnnotations?: boolean;
  /** Custom output file name */
  outputFileName?: string;
}

export interface PdfRedactionAuditDetails {
  securityVerified: boolean;
  method: 'sanitized-page-rasterization' | 'content-stream-excision' | 'unverified';
  redactedPages: number[];
  totalRegionsApplied: number;
  scannedPagesDetected: number[];
  overlappingRasterPages: number[];
  exposedStructuresBefore: {
    hasMetadata: boolean;
    metadataFields: string[];
    hasXmpMetadata: boolean;
    annotationCount: number;
    hasAcroForm: boolean;
    hasXfa: boolean;
    hasOutlines: boolean;
    hasEmbeddedFiles: boolean;
  };
  scrubbedStructures: {
    metadataCleared: boolean;
    annotationsRemoved: number;
    acroFormRemoved: boolean;
    outlinesRemoved: boolean;
    embeddedFilesRemoved: boolean;
  };
  postVerification: {
    reopenedWithPdfJs: boolean;
    remainingTextInRedactedRegions: number;
    remainingUniqueTargetsInExtractedText: string[];
    remainingUniqueTargetsInRawStreams: string[];
    textItemsRemainingOnRedactedPages: number;
  };
}

interface NormalizedRect {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  matchedText?: string;
}

interface PdfJsTextBoxItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
}

interface PreAuditPageInfo {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  rotationDeg: number;
  textItems: PdfJsTextBoxItem[];
  imageCount: number;
  formXObjectCount: number;
  annotationCount: number;
  isScannedLikely: boolean;
}

type TokenKind =
  | 'comment'
  | 'name'
  | 'literal-string'
  | 'hex-string'
  | 'number'
  | 'array-start'
  | 'array-end'
  | 'dict-start'
  | 'dict-end'
  | 'keyword';

interface StreamToken {
  kind: TokenKind;
  raw: string;
}

type Matrix2D = [number, number, number, number, number, number];

interface GraphicsState {
  ctm: Matrix2D;
}

interface TextState {
  tm: Matrix2D;
  tlm: Matrix2D;
  tl: number;
  fontName: string;
  fontSize: number;
  tc: number;
  tw: number;
  tz: number;
  ts: number;
}

interface ContentOp {
  operands: StreamToken[];
  operator: string;
  rawInlineImage?: string;
}

function buildErrorResult(
  canonicalId: string,
  error: PdfProcessingError,
  startTime: number,
  inputBytes = 0,
  warnings: string[] = [],
  limitations: string[] = [],
  details?: Record<string, unknown>
): PdfOperationResult {
  return {
    status: error.status,
    resolvedCanonicalId: canonicalId,
    outputFiles: [],
    summary: error.message,
    metrics: {
      inputBytes,
      outputBytes: 0,
      durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
    },
    warnings,
    limitations,
    details,
    error,
  };
}

function stripPdfExtension(fileName: string | undefined, fallback = 'document'): string {
  const cleaned = (fileName || fallback).trim();
  if (!cleaned) return fallback;
  return cleaned.replace(/\.pdf$/i, '') || fallback;
}

function rectsIntersect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  tolerance = 0
): boolean {
  const ax1 = a.x - tolerance;
  const ay1 = a.y - tolerance;
  const ax2 = a.x + a.width + tolerance;
  const ay2 = a.y + a.height + tolerance;

  const bx1 = b.x;
  const by1 = b.y;
  const bx2 = b.x + b.width;
  const by2 = b.y + b.height;

  return !(ax2 < bx1 || ax1 > bx2 || ay2 < by1 || ay1 > by2);
}

function normalizeRedactionBoxes(
  rawBoxes: PdfRedactionBox[],
  pageDimensions: Array<{ width: number; height: number }>
): { boxes: NormalizedRect[]; error?: PdfProcessingError } {
  const normalized: NormalizedRect[] = [];
  for (let i = 0; i < rawBoxes.length; i++) {
    const box = rawBoxes[i];
    if (
      !box ||
      typeof box.pageIndex !== 'number' ||
      !Number.isInteger(box.pageIndex) ||
      box.pageIndex < 0 ||
      box.pageIndex >= pageDimensions.length
    ) {
      return {
        boxes: [],
        error: createPdfProcessingError(
          'ERR_INVALID_PAGE_RANGE',
          `Redaction region #${i + 1} references out-of-range page index ${box?.pageIndex}.`
        ),
      };
    }

    const x = Number(box.x);
    const y = Number(box.y);
    const width = Number(box.width);
    const height = Number(box.height);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return {
        boxes: [],
        error: createPdfProcessingError(
          'ERR_INVALID_DIMENSIONS',
          `Redaction region #${i + 1} must have finite positive width and height.`
        ),
      };
    }

    const pageH = pageDimensions[box.pageIndex].height;
    const pdfY = box.coordinateOrigin === 'top-left' ? pageH - y - height : y;

    normalized.push({
      pageIndex: box.pageIndex,
      x,
      y: pdfY,
      width,
      height,
      matchedText: box.matchedText,
    });
  }

  return { boxes: normalized };
}

function multiplyMatrices(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[1] * m2[2],
    m1[0] * m2[1] + m1[1] * m2[3],
    m1[2] * m2[0] + m1[3] * m2[2],
    m1[2] * m2[1] + m1[3] * m2[3],
    m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
    m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
  ];
}

function transformPoint(x: number, y: number, m: Matrix2D): { x: number; y: number } {
  return {
    x: x * m[0] + y * m[2] + m[4],
    y: x * m[1] + y * m[3] + m[5],
  };
}

function decodeWinAnsiByte(byte: number): string {
  const map: Record<number, string> = {
    0x80: '€',
    0x82: '‚',
    0x83: 'ƒ',
    0x84: '„',
    0x85: '…',
    0x86: '†',
    0x87: '‡',
    0x88: 'ˆ',
    0x89: '‰',
    0x8a: 'Š',
    0x8b: '‹',
    0x8c: 'Œ',
    0x8e: 'Ž',
    0x91: '‘',
    0x92: '’',
    0x93: '“',
    0x94: '”',
    0x95: '•',
    0x96: '–',
    0x97: '—',
    0x98: '˜',
    0x99: '™',
    0x9a: 'š',
    0x9b: '›',
    0x9c: 'œ',
    0x9e: 'ž',
    0x9f: 'Ÿ',
  };
  if (byte in map) return map[byte];
  return String.fromCharCode(byte);
}

function unescapeLiteralPdfString(rawToken: string): Uint8Array {
  // Strip outer ( ... )
  const inner = rawToken.slice(1, -1);
  const out: number[] = [];
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch !== '\\') {
      out.push(inner.charCodeAt(i) & 0xff);
      continue;
    }
    i++;
    if (i >= inner.length) break;
    const esc = inner[i];
    if (esc === 'n') out.push(0x0a);
    else if (esc === 'r') out.push(0x0d);
    else if (esc === 't') out.push(0x09);
    else if (esc === 'b') out.push(0x08);
    else if (esc === 'f') out.push(0x0c);
    else if (esc === '(' || esc === ')' || esc === '\\') out.push(esc.charCodeAt(0));
    else if (esc === '\r') {
      if (inner[i + 1] === '\n') i++;
    } else if (esc === '\n') {
      // line continuation
    } else if (esc >= '0' && esc <= '7') {
      let oct = esc;
      if (inner[i + 1] >= '0' && inner[i + 1] <= '7') {
        oct += inner[++i];
        if (inner[i + 1] >= '0' && inner[i + 1] <= '7') {
          oct += inner[++i];
        }
      }
      out.push(parseInt(oct, 8) & 0xff);
    } else {
      out.push(esc.charCodeAt(0) & 0xff);
    }
  }
  return new Uint8Array(out);
}

function decodeHexPdfString(rawToken: string): Uint8Array {
  const hex = rawToken.slice(1, -1).replace(/\s+/g, '');
  const padded = hex.length % 2 === 1 ? `${hex}0` : hex;
  const out = new Uint8Array(padded.length / 2);
  for (let i = 0; i < padded.length; i += 2) {
    out[i / 2] = parseInt(padded.slice(i, i + 2), 16) || 0;
  }
  return out;
}

function encodeBytesAsHexToken(bytes: Uint8Array): string {
  let hex = '<';
  for (let i = 0; i < bytes.byteLength; i++) {
    hex += bytes[i].toString(16).padStart(2, '0').toUpperCase();
  }
  return `${hex}>`;
}

function decodeBytesWithCMap(
  bytes: Uint8Array,
  toUnicode?: Map<number, string>
): { text: string; isBytePerChar: boolean } {
  if (toUnicode && toUnicode.size > 0) {
    // Try 2-byte big-endian codes first if byte length is even and keys > 255 exist
    let hasTwoByte = false;
    for (const k of toUnicode.keys()) {
      if (k > 0xff) {
        hasTwoByte = true;
        break;
      }
    }
    if (hasTwoByte && bytes.byteLength % 2 === 0) {
      let text = '';
      let matchedAny = false;
      for (let i = 0; i < bytes.byteLength; i += 2) {
        const code = (bytes[i] << 8) | bytes[i + 1];
        const mapped = toUnicode.get(code);
        if (mapped !== undefined) {
          text += mapped;
          matchedAny = true;
        } else {
          text += String.fromCharCode(code);
        }
      }
      if (matchedAny) {
        return { text, isBytePerChar: false };
      }
    }

    let text = '';
    let matchedSingle = false;
    for (let i = 0; i < bytes.byteLength; i++) {
      const mapped = toUnicode.get(bytes[i]);
      if (mapped !== undefined) {
        text += mapped;
        matchedSingle = true;
      } else {
        text += decodeWinAnsiByte(bytes[i]);
      }
    }
    if (matchedSingle) {
      return { text, isBytePerChar: true };
    }
  }

  // Fallback: UTF-16BE BOM or WinAnsi single-byte
  if (bytes.byteLength >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let text = '';
    for (let i = 2; i + 1 < bytes.byteLength; i += 2) {
      text += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return { text, isBytePerChar: false };
  }

  let text = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    text += decodeWinAnsiByte(bytes[i]);
  }
  return { text, isBytePerChar: true };
}

function parseToUnicodeCMap(cmapText: string): Map<number, string> {
  const map = new Map<number, string>();

  const bfcharRegex = /beginbfchar\s*([\s\S]*?)\s*endbfchar/g;
  let match: RegExpExecArray | null;
  while ((match = bfcharRegex.exec(cmapText)) !== null) {
    const pairRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let p: RegExpExecArray | null;
    while ((p = pairRegex.exec(match[1])) !== null) {
      const src = parseInt(p[1], 16);
      const dstHex = p[2];
      let dstStr = '';
      for (let i = 0; i + 3 < dstHex.length; i += 4) {
        dstStr += String.fromCharCode(parseInt(dstHex.slice(i, i + 4), 16));
      }
      if (!dstStr && dstHex.length === 2) {
        dstStr = String.fromCharCode(parseInt(dstHex, 16));
      }
      if (dstStr) map.set(src, dstStr);
    }
  }

  const bfrangeRegex = /beginbfrange\s*([\s\S]*?)\s*endbfrange/g;
  while ((match = bfrangeRegex.exec(cmapText)) !== null) {
    const rangeRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let r: RegExpExecArray | null;
    while ((r = rangeRegex.exec(match[1])) !== null) {
      const start = parseInt(r[1], 16);
      const end = parseInt(r[2], 16);
      let dstStart = parseInt(r[3], 16);
      for (let code = start; code <= end && code - start < 2048; code++) {
        map.set(code, String.fromCharCode(dstStart++));
      }
    }
  }

  return map;
}

interface FontResourceInfo {
  toUnicode?: Map<number, string>;
  baseFont?: string;
  isCidComposite: boolean;
  widths?: Map<number, number>; // 1000-unit glyph widths
  defaultWidth: number;
}

function buildFontResourceMap(
  doc: PDFDocument,
  resourcesDict: PDFDict | undefined
): Map<string, FontResourceInfo> {
  const fontMap = new Map<string, FontResourceInfo>();
  if (!resourcesDict) return fontMap;

  const fontsEntry = resourcesDict.get(PDFName.of('Font'));
  const fontsDict = fontsEntry ? doc.context.lookupMaybe(fontsEntry, PDFDict) : undefined;
  if (!fontsDict) return fontMap;

  for (const [key, val] of fontsDict.entries()) {
    const fontName = key instanceof PDFName ? key.asString() : String(key);
    const fDict = doc.context.lookupMaybe(val, PDFDict);
    if (!fDict) continue;

    const subtype = fDict.get(PDFName.of('Subtype'))?.toString();
    const baseFont = fDict.get(PDFName.of('BaseFont'))?.toString();
    const isCidComposite = subtype === '/Type0';

    let toUnicode: Map<number, string> | undefined;
    const toUniRef = fDict.get(PDFName.of('ToUnicode'));
    if (toUniRef) {
      const stream = doc.context.lookup(toUniRef);
      if (stream instanceof PDFRawStream) {
        try {
          const decoded = decodePDFRawStream(stream).decode();
          toUnicode = parseToUnicodeCMap(new TextDecoder('latin1').decode(decoded));
        } catch {
          // Ignore malformed ToUnicode
        }
      }
    }

    let widths: Map<number, number> | undefined;
    const firstCharNode = fDict.get(PDFName.of('FirstChar'));
    const widthsNode = fDict.get(PDFName.of('Widths'));
    if (firstCharNode instanceof PDFNumber && widthsNode) {
      const widthsArr = doc.context.lookupMaybe(widthsNode, PDFArray);
      if (widthsArr) {
        widths = new Map<number, number>();
        const firstChar = firstCharNode.asNumber();
        for (let i = 0; i < widthsArr.size(); i++) {
          const wObj = doc.context.lookup(widthsArr.get(i));
          if (wObj instanceof PDFNumber) {
            widths.set(firstChar + i, wObj.asNumber());
          }
        }
      }
    }

    const keyWithoutSlash = fontName.startsWith('/') ? fontName.slice(1) : fontName;
    fontMap.set(keyWithoutSlash, {
      toUnicode,
      baseFont,
      isCidComposite,
      widths,
      defaultWidth: 550,
    });
  }

  return fontMap;
}

function estimateByteWidthPt(
  byteCode: number,
  fontSize: number,
  fontInfo?: FontResourceInfo
): number {
  const glyphWidthThousandths = fontInfo?.widths?.get(byteCode);
  if (glyphWidthThousandths !== undefined) {
    return (glyphWidthThousandths / 1000) * fontSize;
  }
  // Standard monospace vs proportional rough widths
  if (fontInfo?.baseFont?.toLowerCase().includes('courier')) {
    return 0.6 * fontSize;
  }
  const ch = decodeWinAnsiByte(byteCode);
  if (ch === ' ') return 0.28 * fontSize;
  if ('iljtfrI1.,:;|!'.includes(ch)) return 0.3 * fontSize;
  if ('mwMW@#%&'.includes(ch)) return 0.78 * fontSize;
  if (ch >= 'A' && ch <= 'Z') return 0.65 * fontSize;
  return 0.52 * fontSize;
}

function tokenizePdfContentStream(content: string): StreamToken[] {
  const tokens: StreamToken[] = [];
  const len = content.length;
  let i = 0;

  const isWhitespace = (c: string) =>
    c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === '\f' || c === '\0';
  const isDelimiter = (c: string) =>
    c === '(' || c === ')' || c === '<' || c === '>' || c === '[' || c === ']' || c === '{' || c === '}' || c === '/' || c === '%';

  while (i < len) {
    const ch = content[i];
    if (isWhitespace(ch)) {
      i++;
      continue;
    }

    // Comment
    if (ch === '%') {
      const start = i;
      while (i < len && content[i] !== '\n' && content[i] !== '\r') i++;
      tokens.push({ kind: 'comment', raw: content.slice(start, i) });
      continue;
    }

    // Literal string (...)
    if (ch === '(') {
      const start = i;
      let depth = 1;
      i++;
      while (i < len && depth > 0) {
        if (content[i] === '\\') {
          i += 2;
          continue;
        }
        if (content[i] === '(') depth++;
        else if (content[i] === ')') depth--;
        i++;
      }
      tokens.push({ kind: 'literal-string', raw: content.slice(start, i) });
      continue;
    }

    // Dictionary << >> or hex string <...>
    if (ch === '<') {
      if (content[i + 1] === '<') {
        tokens.push({ kind: 'dict-start', raw: '<<' });
        i += 2;
      } else {
        const start = i;
        i++;
        while (i < len && content[i] !== '>') i++;
        if (i < len) i++;
        tokens.push({ kind: 'hex-string', raw: content.slice(start, i) });
      }
      continue;
    }

    if (ch === '>') {
      if (content[i + 1] === '>') {
        tokens.push({ kind: 'dict-end', raw: '>>' });
        i += 2;
      } else {
        i++;
      }
      continue;
    }

    if (ch === '[') {
      tokens.push({ kind: 'array-start', raw: '[' });
      i++;
      continue;
    }

    if (ch === ']') {
      tokens.push({ kind: 'array-end', raw: ']' });
      i++;
      continue;
    }

    if (ch === '/') {
      const start = i;
      i++;
      while (i < len && !isWhitespace(content[i]) && !isDelimiter(content[i])) i++;
      tokens.push({ kind: 'name', raw: content.slice(start, i) });
      continue;
    }

    // Number or keyword
    const start = i;
    while (i < len && !isWhitespace(content[i]) && !isDelimiter(content[i])) i++;
    const word = content.slice(start, i);
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
      tokens.push({ kind: 'number', raw: word });
    } else {
      tokens.push({ kind: 'keyword', raw: word });
    }
  }

  return tokens;
}

function parseOperationsFromContentStream(content: string): ContentOp[] {
  const tokens = tokenizePdfContentStream(content);
  const ops: ContentOp[] = [];
  const operandStack: StreamToken[] = [];
  let bracketDepth = 0;
  let dictDepth = 0;

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.kind === 'comment') {
      i++;
      continue;
    }

    if (tok.kind === 'array-start') {
      // Collect flat/nested array as a single composite token-sequence? Let's keep individual tokens on operandStack
      // while bracketDepth > 0
      bracketDepth++;
      operandStack.push(tok);
      i++;
      continue;
    }
    if (tok.kind === 'array-end') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      operandStack.push(tok);
      i++;
      continue;
    }
    if (tok.kind === 'dict-start') {
      dictDepth++;
      operandStack.push(tok);
      i++;
      continue;
    }
    if (tok.kind === 'dict-end') {
      dictDepth = Math.max(0, dictDepth - 1);
      operandStack.push(tok);
      i++;
      continue;
    }

    if (
      bracketDepth === 0 &&
      dictDepth === 0 &&
      tok.kind === 'keyword' &&
      tok.raw !== 'true' &&
      tok.raw !== 'false' &&
      tok.raw !== 'null'
    ) {
      if (tok.raw === 'BI') {
        // Inline image: skip until ID ... EI inside raw content isn't clean via token stream;
        // mark as opaque BI op
        ops.push({ operands: [...operandStack], operator: 'BI' });
        operandStack.length = 0;
        i++;
        continue;
      }
      ops.push({
        operands: [...operandStack],
        operator: tok.raw,
      });
      operandStack.length = 0;
    } else {
      operandStack.push(tok);
    }
    i++;
  }

  return ops;
}

function readPageContentStreamsLatin1(doc: PDFDocument, page: PDFPage): string[] {
  const contentsEntry = page.node.get(PDFName.of('Contents'));
  if (!contentsEntry) return [];

  const streams: string[] = [];
  const decodeSingle = (node: unknown) => {
    const resolved = doc.context.lookup(node as any);
    if (resolved instanceof PDFRawStream) {
      const decoded = decodePDFRawStream(resolved).decode();
      streams.push(new TextDecoder('latin1').decode(decoded));
    } else if (resolved instanceof PDFContentStream) {
      streams.push(new TextDecoder('latin1').decode(resolved.getContents()));
    } else if (resolved instanceof PDFStream) {
      streams.push(new TextDecoder('latin1').decode(resolved.getContents()));
    }
  };

  const resolvedTop = doc.context.lookup(contentsEntry);
  if (resolvedTop instanceof PDFArray) {
    for (let i = 0; i < resolvedTop.size(); i++) {
      decodeSingle(resolvedTop.get(i));
    }
  } else {
    decodeSingle(contentsEntry);
  }
  return streams;
}

function inspectXObjectsOnPage(
  doc: PDFDocument,
  resourcesDict: PDFDict | undefined
): {
  imageNames: Set<string>;
  formNames: Map<string, PDFRawStream | PDFStream>;
} {
  const imageNames = new Set<string>();
  const formNames = new Map<string, PDFRawStream | PDFStream>();
  if (!resourcesDict) return { imageNames, formNames };

  const xobjEntry = resourcesDict.get(PDFName.of('XObject'));
  const xobjDict = xobjEntry ? doc.context.lookupMaybe(xobjEntry, PDFDict) : undefined;
  if (!xobjDict) return { imageNames, formNames };

  for (const [key, val] of xobjDict.entries()) {
    const name = (key instanceof PDFName ? key.asString() : String(key)).replace(/^\//, '');
    const obj = doc.context.lookup(val);
    if (obj instanceof PDFRawStream || obj instanceof PDFStream) {
      const subtype = obj.dict.get(PDFName.of('Subtype'))?.toString();
      if (subtype === '/Image') {
        imageNames.add(name);
      } else if (subtype === '/Form') {
        formNames.set(name, obj);
      }
    }
  }

  return { imageNames, formNames };
}

function serializeOp(op: ContentOp): string {
  if (op.operands.length === 0) return op.operator;
  return `${op.operands.map((o) => o.raw).join(' ')} ${op.operator}`;
}

interface VectorExcisionResult {
  rewrittenStream: string;
  removedTextOps: number;
  removedPathOps: number;
  overlappingRasterImage: boolean;
  unredactedFormXObject: boolean;
  undecodableTextHit: boolean;
}

function extractTjArrayInnerTokens(operands: StreamToken[]): StreamToken[] {
  const startIdx = operands.findIndex((t) => t.kind === 'array-start');
  const endIdx = operands.lastIndexOf(
    operands.slice().reverse().find((t) => t.kind === 'array-end') as StreamToken
  );
  if (startIdx >= 0 && endIdx > startIdx) {
    return operands.slice(startIdx + 1, endIdx);
  }
  return [];
}

function extractTokenBytes(tok: StreamToken): Uint8Array {
  if (tok.kind === 'literal-string') return unescapeLiteralPdfString(tok.raw);
  if (tok.kind === 'hex-string') return decodeHexPdfString(tok.raw);
  return new Uint8Array(0);
}

/**
 * Parses and rewrites a PDF content stream in-place, removing text-showing operators
 * (or individual intersecting glyphs/chunks within a Tj/TJ line) and path-painting
 * sequences that overlap any redaction box on the page.
 */
function exciseRedactedContentFromStream(
  streamText: string,
  boxes: NormalizedRect[],
  fontMap: Map<string, FontResourceInfo>,
  imageNames: Set<string>,
  formNames: Map<string, PDFRawStream | PDFStream>,
  pdfJsTextItems: PdfJsTextBoxItem[],
  initialCtm: Matrix2D = [1, 0, 0, 1, 0, 0]
): VectorExcisionResult {
  const ops = parseOperationsFromContentStream(streamText);
  const outLines: string[] = [];

  const gStack: GraphicsState[] = [];
  let ctm: Matrix2D = [...initialCtm];

  let inText = false;
  let ts: TextState = {
    tm: [1, 0, 0, 1, 0, 0],
    tlm: [1, 0, 0, 1, 0, 0],
    tl: 0,
    fontName: '',
    fontSize: 12,
    tc: 0,
    tw: 0,
    tz: 100,
    ts: 0,
  };

  let removedTextOps = 0;
  let removedPathOps = 0;
  let overlappingRasterImage = false;
  let unredactedFormXObject = false;
  let undecodableTextHit = false;

  // Path tracking for vector path excision
  let pathOpsBuffer: ContentOp[] = [];
  let pathBounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  const expandPathPoint = (px: number, py: number) => {
    const pt = transformPoint(px, py, ctm);
    if (!pathBounds) {
      pathBounds = { minX: pt.x, minY: pt.y, maxX: pt.x, maxY: pt.y };
    } else {
      pathBounds.minX = Math.min(pathBounds.minX, pt.x);
      pathBounds.minY = Math.min(pathBounds.minY, pt.y);
      pathBounds.maxX = Math.max(pathBounds.maxX, pt.x);
      pathBounds.maxY = Math.max(pathBounds.maxY, pt.y);
    }
  };

  const num = (tok: StreamToken | undefined, fallback = 0): number => {
    if (!tok) return fallback;
    const n = Number(tok.raw);
    return Number.isFinite(n) ? n : fallback;
  };

  const computeEffectiveTextOriginAndScale = () => {
    const combined = multiplyMatrices(ts.tm, ctm);
    const origin = { x: combined[4], y: combined[5] };
    const scaleX = Math.hypot(combined[0], combined[1]) || 1;
    const scaleY = Math.hypot(combined[2], combined[3]) || 1;
    const effFontSize = Math.max(1, Math.abs(ts.fontSize) * scaleY);
    return { origin, scaleX, scaleY, effFontSize, combined };
  };

  const doesSpanHitRedaction = (
    xStart: number,
    yBaseline: number,
    spanWidthPt: number,
    effFontSize: number,
    decodedText: string
  ): boolean => {
    const rect = {
      x: Math.min(xStart, xStart + spanWidthPt),
      y: yBaseline - effFontSize * 0.25,
      width: Math.max(1, Math.abs(spanWidthPt)),
      height: Math.max(2, effFontSize * 1.15),
    };
    if (boxes.some((b) => rectsIntersect(rect, b, 0.5))) {
      return true;
    }
    // Secondary check: if a box specifies matchedText and the vertical baseline aligns within box Y
    for (const b of boxes) {
      if (
        b.matchedText &&
        decodedText.includes(b.matchedText) &&
        yBaseline >= b.y - effFontSize &&
        yBaseline <= b.y + b.height + effFontSize
      ) {
        return true;
      }
    }
    return false;
  };

  for (const op of ops) {
    const name = op.operator;

    // Graphics state stack
    if (name === 'q') {
      gStack.push({ ctm: [...ctm] });
      outLines.push(serializeOp(op));
      continue;
    }
    if (name === 'Q') {
      const prev = gStack.pop();
      if (prev) ctm = prev.ctm;
      outLines.push(serializeOp(op));
      continue;
    }
    if (name === 'cm' && op.operands.length >= 6) {
      const m: Matrix2D = [
        num(op.operands[0], 1),
        num(op.operands[1], 0),
        num(op.operands[2], 0),
        num(op.operands[3], 1),
        num(op.operands[4], 0),
        num(op.operands[5], 0),
      ];
      ctm = multiplyMatrices(m, ctm);
      outLines.push(serializeOp(op));
      continue;
    }

    // XObject / Inline Image check
    if (name === 'Do' && op.operands.length >= 1) {
      const xobjName = op.operands[0].raw.replace(/^\//, '');
      const p0 = transformPoint(0, 0, ctm);
      const p1 = transformPoint(1, 0, ctm);
      const p2 = transformPoint(0, 1, ctm);
      const p3 = transformPoint(1, 1, ctm);
      const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
      const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
      const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
      const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);
      const xobjRect = {
        x: minX,
        y: minY,
        width: Math.max(1, maxX - minX),
        height: Math.max(1, maxY - minY),
      };

      const hitsBox = boxes.some((b) => rectsIntersect(xobjRect, b, 0.5));
      if (imageNames.has(xobjName) && hitsBox) {
        // Check whether the entire image sits strictly inside one redaction box
        const fullyContained = boxes.some(
          (b) =>
            xobjRect.x >= b.x - 1 &&
            xobjRect.y >= b.y - 1 &&
            xobjRect.x + xobjRect.width <= b.x + b.width + 1 &&
            xobjRect.y + xobjRect.height <= b.y + b.height + 1
        );
        if (fullyContained) {
          // Safe to remove this image XObject invocation completely
          removedPathOps++;
          continue;
        }
        overlappingRasterImage = true;
      } else if (formNames.has(xobjName) && hitsBox) {
        unredactedFormXObject = true;
      }
      outLines.push(serializeOp(op));
      continue;
    }

    if (name === 'BI') {
      overlappingRasterImage = true;
      outLines.push(serializeOp(op));
      continue;
    }

    // Vector path accumulation & painting
    if (name === 'm' || name === 'l') {
      if (op.operands.length >= 2) {
        expandPathPoint(num(op.operands[0]), num(op.operands[1]));
      }
      pathOpsBuffer.push(op);
      continue;
    }
    if (name === 'c' && op.operands.length >= 6) {
      expandPathPoint(num(op.operands[0]), num(op.operands[1]));
      expandPathPoint(num(op.operands[2]), num(op.operands[3]));
      expandPathPoint(num(op.operands[4]), num(op.operands[5]));
      pathOpsBuffer.push(op);
      continue;
    }
    if ((name === 'v' || name === 'y') && op.operands.length >= 4) {
      expandPathPoint(num(op.operands[0]), num(op.operands[1]));
      expandPathPoint(num(op.operands[2]), num(op.operands[3]));
      pathOpsBuffer.push(op);
      continue;
    }
    if (name === 're' && op.operands.length >= 4) {
      const rx = num(op.operands[0]);
      const ry = num(op.operands[1]);
      const rw = num(op.operands[2]);
      const rh = num(op.operands[3]);
      expandPathPoint(rx, ry);
      expandPathPoint(rx + rw, ry + rh);
      pathOpsBuffer.push(op);
      continue;
    }
    if (name === 'h') {
      pathOpsBuffer.push(op);
      continue;
    }
    if (
      name === 'S' ||
      name === 's' ||
      name === 'f' ||
      name === 'F' ||
      name === 'f*' ||
      name === 'B' ||
      name === 'B*' ||
      name === 'b' ||
      name === 'b*' ||
      name === 'n'
    ) {
      const currentPathBounds = pathBounds as {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
      } | null;
      if (name !== 'n' && currentPathBounds) {
        const pw = currentPathBounds.maxX - currentPathBounds.minX;
        const ph = currentPathBounds.maxY - currentPathBounds.minY;
        const pathRect = { x: currentPathBounds.minX, y: currentPathBounds.minY, width: pw, height: ph };
        // Only drop vector paths strictly contained inside (or tiny lines matching) a redaction box,
        // never dropping full-page backgrounds
        const containedInRedaction = boxes.some(
          (b) =>
            pathRect.x >= b.x - 1 &&
            pathRect.y >= b.y - 1 &&
            pathRect.x + pathRect.width <= b.x + b.width + 1 &&
            pathRect.y + pathRect.height <= b.y + b.height + 1
        );
        if (containedInRedaction) {
          removedPathOps++;
          pathOpsBuffer = [];
          pathBounds = null;
          continue;
        }
      }
      for (const pOp of pathOpsBuffer) {
        outLines.push(serializeOp(pOp));
      }
      outLines.push(serializeOp(op));
      pathOpsBuffer = [];
      pathBounds = null;
      continue;
    }

    // Flush any pending path ops before non-path operator (safety)
    if (pathOpsBuffer.length > 0 && name !== 'W' && name !== 'W*') {
      for (const pOp of pathOpsBuffer) {
        outLines.push(serializeOp(pOp));
      }
      pathOpsBuffer = [];
      pathBounds = null;
    }

    // Text object tracking
    if (name === 'BT') {
      inText = true;
      ts = {
        ...ts,
        tm: [1, 0, 0, 1, 0, 0],
        tlm: [1, 0, 0, 1, 0, 0],
      };
      outLines.push(serializeOp(op));
      continue;
    }
    if (name === 'ET') {
      inText = false;
      outLines.push(serializeOp(op));
      continue;
    }

    if (inText) {
      if (name === 'Tf' && op.operands.length >= 2) {
        ts.fontName = op.operands[0].raw.replace(/^\//, '');
        ts.fontSize = num(op.operands[1], 12);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'TL' && op.operands.length >= 1) {
        ts.tl = num(op.operands[0], 0);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Tc' && op.operands.length >= 1) {
        ts.tc = num(op.operands[0], 0);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Tw' && op.operands.length >= 1) {
        ts.tw = num(op.operands[0], 0);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Tz' && op.operands.length >= 1) {
        ts.tz = num(op.operands[0], 100);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Ts' && op.operands.length >= 1) {
        ts.ts = num(op.operands[0], 0);
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Tm' && op.operands.length >= 6) {
        const m: Matrix2D = [
          num(op.operands[0], 1),
          num(op.operands[1], 0),
          num(op.operands[2], 0),
          num(op.operands[3], 1),
          num(op.operands[4], 0),
          num(op.operands[5], 0),
        ];
        ts.tm = [...m];
        ts.tlm = [...m];
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'Td' && op.operands.length >= 2) {
        const tx = num(op.operands[0], 0);
        const ty = num(op.operands[1], 0);
        ts.tlm = multiplyMatrices([1, 0, 0, 1, tx, ty], ts.tlm);
        ts.tm = [...ts.tlm];
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'TD' && op.operands.length >= 2) {
        const tx = num(op.operands[0], 0);
        const ty = num(op.operands[1], 0);
        ts.tl = -ty;
        ts.tlm = multiplyMatrices([1, 0, 0, 1, tx, ty], ts.tlm);
        ts.tm = [...ts.tlm];
        outLines.push(serializeOp(op));
        continue;
      }
      if (name === 'T*') {
        ts.tlm = multiplyMatrices([1, 0, 0, 1, 0, -ts.tl], ts.tlm);
        ts.tm = [...ts.tlm];
        outLines.push(serializeOp(op));
        continue;
      }

      // Text showing operators: Tj, ', ", TJ
      if (name === 'Tj' || name === '\'' || name === '"') {
        if (name === '\'') {
          ts.tlm = multiplyMatrices([1, 0, 0, 1, 0, -ts.tl], ts.tlm);
          ts.tm = [...ts.tlm];
        } else if (name === '"' && op.operands.length >= 3) {
          ts.tw = num(op.operands[0], ts.tw);
          ts.tc = num(op.operands[1], ts.tc);
          ts.tlm = multiplyMatrices([1, 0, 0, 1, 0, -ts.tl], ts.tlm);
          ts.tm = [...ts.tlm];
        }

        const strToken = op.operands[op.operands.length - 1];
        const rawBytes = strToken ? extractTokenBytes(strToken) : new Uint8Array(0);
        const fontInfo = fontMap.get(ts.fontName);
        const decoded = decodeBytesWithCMap(rawBytes, fontInfo?.toUnicode);
        const { origin, scaleX, effFontSize } = computeEffectiveTextOriginAndScale();

        // Check if PDF.js knows a more accurate line width at this origin
        const matchedPdfJs = pdfJsTextItems.find(
          (it) =>
            Math.abs(it.x - origin.x) < 12 &&
            Math.abs(it.y - origin.y) < Math.max(4, effFontSize * 0.6) &&
            (it.str === decoded.text || decoded.text.includes(it.str))
        );

        let totalWidthUser = 0;
        const charWidthsUser: number[] = [];
        if (decoded.isBytePerChar && rawBytes.byteLength > 0) {
          for (let i = 0; i < rawBytes.byteLength; i++) {
            const w = estimateByteWidthPt(rawBytes[i], Math.abs(ts.fontSize), fontInfo) * (ts.tz / 100);
            charWidthsUser.push(w);
            totalWidthUser += w;
          }
          if (matchedPdfJs && matchedPdfJs.width > 0 && totalWidthUser > 0) {
            const ratio = matchedPdfJs.width / (totalWidthUser * scaleX);
            if (ratio > 0.4 && ratio < 2.2) {
              for (let i = 0; i < charWidthsUser.length; i++) {
                charWidthsUser[i] *= ratio;
              }
              totalWidthUser *= ratio;
            }
          }
        } else {
          totalWidthUser = matchedPdfJs ? matchedPdfJs.width / scaleX : rawBytes.byteLength * Math.abs(ts.fontSize) * 0.3;
        }

        const totalWidthPage = totalWidthUser * scaleX;
        const hitsAny = doesSpanHitRedaction(
          origin.x,
          origin.y,
          totalWidthPage,
          effFontSize,
          decoded.text
        );

        if (!hitsAny) {
          ts.tm = multiplyMatrices([1, 0, 0, 1, totalWidthUser, 0], ts.tm);
          outLines.push(serializeOp(op));
          continue;
        }

        // If substring splitting is safe (1-byte WinAnsi/Standard font)
        if (decoded.isBytePerChar && !fontInfo?.isCidComposite && rawBytes.byteLength > 1) {
          // Also check matchedText substring positions if matchedText is inside decoded.text
          const charHits = new Array<boolean>(rawBytes.byteLength).fill(false);
          let cursorPageX = origin.x;
          for (let c = 0; c < rawBytes.byteLength; c++) {
            const cwPage = charWidthsUser[c] * scaleX;
            const cRect = {
              x: cursorPageX,
              y: origin.y - effFontSize * 0.25,
              width: Math.max(0.5, cwPage),
              height: Math.max(2, effFontSize * 1.15),
            };
            if (boxes.some((b) => rectsIntersect(cRect, b, 0.25))) {
              charHits[c] = true;
            }
            cursorPageX += cwPage;
          }

          // Ensure any explicit matchedText substring on this line is marked hit
          for (const b of boxes) {
            if (
              b.matchedText &&
              decoded.text.includes(b.matchedText) &&
              origin.y >= b.y - effFontSize &&
              origin.y <= b.y + b.height + effFontSize
            ) {
              let searchFrom = 0;
              while (true) {
                const idx = decoded.text.indexOf(b.matchedText, searchFrom);
                if (idx < 0) break;
                for (let k = idx; k < idx + b.matchedText.length && k < charHits.length; k++) {
                  charHits[k] = true;
                }
                searchFrom = idx + b.matchedText.length;
              }
            }
          }

          if (charHits.every(Boolean)) {
            removedTextOps++;
            if (name === '\'' || name === '"') {
              outLines.push('T*');
            }
            ts.tm = multiplyMatrices([1, 0, 0, 1, totalWidthUser, 0], ts.tm);
            continue;
          }

          if (charHits.some(Boolean)) {
            removedTextOps++;
            if (name === '\'' || name === '"') {
              outLines.push('T*');
            }
            // Emit non-redacted runs using TJ with negative/positive kern advance
            // In PDF TJ, positive number moves left, negative number moves right in thousandths of text space unit
            const tjParts: string[] = [];
            let idx = 0;
            while (idx < rawBytes.byteLength) {
              if (!charHits[idx]) {
                const start = idx;
                while (idx < rawBytes.byteLength && !charHits[idx]) idx++;
                tjParts.push(encodeBytesAsHexToken(rawBytes.slice(start, idx)));
              } else {
                let skipWidthUser = 0;
                while (idx < rawBytes.byteLength && charHits[idx]) {
                  skipWidthUser += charWidthsUser[idx];
                  idx++;
                }
                const kernThousandths =
                  ts.fontSize !== 0
                    ? Math.round((-skipWidthUser / (Math.abs(ts.fontSize) * (ts.tz / 100))) * 1000)
                    : 0;
                if (kernThousandths !== 0) {
                  tjParts.push(String(kernThousandths));
                }
              }
            }
            if (tjParts.length > 0) {
              outLines.push(`[${tjParts.join(' ')}] TJ`);
            }
            ts.tm = multiplyMatrices([1, 0, 0, 1, totalWidthUser, 0], ts.tm);
            continue;
          }
        }

        // Non-splittable or full hit -> drop operator cleanly
        removedTextOps++;
        if (name === '\'' || name === '"') {
          outLines.push('T*');
        }
        ts.tm = multiplyMatrices([1, 0, 0, 1, totalWidthUser, 0], ts.tm);
        continue;
      }

      if (name === 'TJ') {
        const innerTokens = extractTjArrayInnerTokens(op.operands);
        const fontInfo = fontMap.get(ts.fontName);
        const { origin, scaleX, effFontSize } = computeEffectiveTextOriginAndScale();

        // Compute horizontal placement for every element in the TJ array
        let cursorUser = 0;
        const keptParts: string[] = [];
        let anyRemoved = false;
        let allTextTokens = true;
        let accumulatedText = '';

        for (const el of innerTokens) {
          if (el.kind === 'number') {
            const kern = num(el, 0);
            const deltaUser = (-kern / 1000) * Math.abs(ts.fontSize) * (ts.tz / 100);
            cursorUser += deltaUser;
            keptParts.push(el.raw);
          } else if (el.kind === 'literal-string' || el.kind === 'hex-string') {
            const rawBytes = extractTokenBytes(el);
            const decoded = decodeBytesWithCMap(rawBytes, fontInfo?.toUnicode);
            accumulatedText += decoded.text;

            let segWidthUser = 0;
            const charWidthsUser: number[] = [];
            if (decoded.isBytePerChar && rawBytes.byteLength > 0) {
              for (let c = 0; c < rawBytes.byteLength; c++) {
                const cw =
                  estimateByteWidthPt(rawBytes[c], Math.abs(ts.fontSize), fontInfo) * (ts.tz / 100);
                charWidthsUser.push(cw);
                segWidthUser += cw;
              }
            } else {
              segWidthUser = rawBytes.byteLength * Math.abs(ts.fontSize) * 0.3;
            }

            const segPageX = origin.x + cursorUser * scaleX;
            const segWidthPage = segWidthUser * scaleX;
            const segHits = doesSpanHitRedaction(
              segPageX,
              origin.y,
              segWidthPage,
              effFontSize,
              decoded.text
            );

            if (!segHits) {
              keptParts.push(el.raw);
              allTextTokens = false;
            } else if (decoded.isBytePerChar && !fontInfo?.isCidComposite && rawBytes.byteLength > 1) {
              const charHits = new Array<boolean>(rawBytes.byteLength).fill(false);
              let cxPage = segPageX;
              for (let c = 0; c < rawBytes.byteLength; c++) {
                const cwPage = charWidthsUser[c] * scaleX;
                if (
                  boxes.some((b) =>
                    rectsIntersect(
                      {
                        x: cxPage,
                        y: origin.y - effFontSize * 0.25,
                        width: Math.max(0.5, cwPage),
                        height: Math.max(2, effFontSize * 1.15),
                      },
                      b,
                      0.25
                    )
                  )
                ) {
                  charHits[c] = true;
                }
                cxPage += cwPage;
              }
              if (charHits.every(Boolean)) {
                anyRemoved = true;
                const kernThousandths =
                  ts.fontSize !== 0
                    ? Math.round((-segWidthUser / (Math.abs(ts.fontSize) * (ts.tz / 100))) * 1000)
                    : 0;
                if (kernThousandths !== 0) keptParts.push(String(kernThousandths));
              } else if (charHits.some(Boolean)) {
                anyRemoved = true;
                let idx = 0;
                while (idx < rawBytes.byteLength) {
                  if (!charHits[idx]) {
                    const start = idx;
                    while (idx < rawBytes.byteLength && !charHits[idx]) idx++;
                    keptParts.push(encodeBytesAsHexToken(rawBytes.slice(start, idx)));
                    allTextTokens = false;
                  } else {
                    let skipUser = 0;
                    while (idx < rawBytes.byteLength && charHits[idx]) {
                      skipUser += charWidthsUser[idx];
                      idx++;
                    }
                    const kern =
                      ts.fontSize !== 0
                        ? Math.round((-skipUser / (Math.abs(ts.fontSize) * (ts.tz / 100))) * 1000)
                        : 0;
                    if (kern !== 0) keptParts.push(String(kern));
                  }
                }
              } else {
                // Fallback: matched whole segment via matchedText
                anyRemoved = true;
                const kernThousandths =
                  ts.fontSize !== 0
                    ? Math.round((-segWidthUser / (Math.abs(ts.fontSize) * (ts.tz / 100))) * 1000)
                    : 0;
                if (kernThousandths !== 0) keptParts.push(String(kernThousandths));
              }
            } else {
              anyRemoved = true;
              const kernThousandths =
                ts.fontSize !== 0
                  ? Math.round((-segWidthUser / (Math.abs(ts.fontSize) * (ts.tz / 100))) * 1000)
                  : 0;
              if (kernThousandths !== 0) keptParts.push(String(kernThousandths));
            }

            cursorUser += segWidthUser;
          }
        }

        // Check whole-line fallback if no individual chunk hit (e.g., CID font without byte widths)
        if (!anyRemoved && accumulatedText.trim().length > 0) {
          if (doesSpanHitRedaction(origin.x, origin.y, cursorUser * scaleX, effFontSize, accumulatedText)) {
            anyRemoved = true;
            removedTextOps++;
            if (fontInfo?.isCidComposite) undecodableTextHit = true;
            ts.tm = multiplyMatrices([1, 0, 0, 1, cursorUser, 0], ts.tm);
            continue;
          }
        }

        ts.tm = multiplyMatrices([1, 0, 0, 1, cursorUser, 0], ts.tm);

        if (anyRemoved) {
          removedTextOps++;
          if (!allTextTokens && keptParts.some((p) => p.startsWith('<') || p.startsWith('('))) {
            outLines.push(`[${keptParts.join(' ')}] TJ`);
          }
        } else {
          outLines.push(serializeOp(op));
        }
        continue;
      }
    }

    outLines.push(serializeOp(op));
  }

  for (const pOp of pathOpsBuffer) {
    outLines.push(serializeOp(pOp));
  }

  return {
    rewrittenStream: outLines.join('\n'),
    removedTextOps,
    removedPathOps,
    overlappingRasterImage,
    unredactedFormXObject,
    undecodableTextHit,
  };
}

/**
 * Inspects a PDF via PDF.js + @cantoo/pdf-lib for text items, images, scanned likelihood,
 * and exposed metadata / hidden structures.
 */
async function performPreRedactionAudit(
  isolatedBytes: Uint8Array,
  srcDoc: PDFDocument,
  password?: string
): Promise<{
  pages: PreAuditPageInfo[];
  exposedStructures: PdfRedactionAuditDetails['exposedStructuresBefore'];
  beforeMetadata: PdfDocumentMetadataSummary;
}> {
  const beforeMetadata = extractDocumentMetadataSummary(srcDoc);
  const metadataFields: string[] = [];
  if (beforeMetadata.title) metadataFields.push('Title');
  if (beforeMetadata.author) metadataFields.push('Author');
  if (beforeMetadata.subject) metadataFields.push('Subject');
  if (beforeMetadata.keywords) metadataFields.push('Keywords');
  if (beforeMetadata.creator) metadataFields.push('Creator');
  if (beforeMetadata.producer) metadataFields.push('Producer');

  const catalog = srcDoc.catalog;
  const hasXmpMetadata = catalog.has(PDFName.of('Metadata'));
  const hasAcroForm = catalog.has(PDFName.of('AcroForm'));
  let hasXfa = false;
  if (hasAcroForm) {
    const acroDict = srcDoc.context.lookupMaybe(catalog.get(PDFName.of('AcroForm')), PDFDict);
    if (acroDict?.has(PDFName.of('XFA'))) {
      hasXfa = true;
    }
  }
  const hasOutlines = catalog.has(PDFName.of('Outlines'));

  let hasEmbeddedFiles = false;
  const namesDict = catalog.has(PDFName.of('Names'))
    ? srcDoc.context.lookupMaybe(catalog.get(PDFName.of('Names')), PDFDict)
    : undefined;
  if (namesDict?.has(PDFName.of('EmbeddedFiles'))) {
    hasEmbeddedFiles = true;
  }

  let totalAnnots = 0;
  const pageCount = srcDoc.getPageCount();
  const pageMetrics = Array.from({ length: pageCount }, (_, i) => {
    const p = srcDoc.getPage(i);
    const { width, height } = p.getSize();
    const rot = p.getRotation().angle;
    const resources = p.node.get(PDFName.of('Resources'))
      ? srcDoc.context.lookupMaybe(p.node.get(PDFName.of('Resources')), PDFDict)
      : undefined;
    const { imageNames, formNames } = inspectXObjectsOnPage(srcDoc, resources);
    let annotCount = 0;
    const annotsEntry = p.node.get(PDFName.of('Annots'));
    if (annotsEntry) {
      const annotsArr = srcDoc.context.lookupMaybe(annotsEntry, PDFArray);
      annotCount = annotsArr ? annotsArr.size() : 1;
    }
    totalAnnots += annotCount;
    return {
      widthPt: width,
      heightPt: height,
      rotationDeg: rot,
      imageCount: imageNames.size,
      formXObjectCount: formNames.size,
      annotationCount: annotCount,
    };
  });

  const pages: PreAuditPageInfo[] = await withPdfJsDocument(
    isolatedBytes,
    async (pdfJsDoc) => {
    const list: PreAuditPageInfo[] = [];
    for (let i = 0; i < pageCount; i++) {
      const pdfJsPage = await pdfJsDoc.getPage(i + 1);
      try {
        const tc = await pdfJsPage.getTextContent();
        const textItems: PdfJsTextBoxItem[] = (tc.items || [])
          .filter((it: any) => typeof it?.str === 'string' && it.str.length > 0 && Array.isArray(it.transform))
          .map((it: any) => {
            const tx = it.transform as number[];
            const fontSize = Math.max(4, Math.hypot(tx[0] || 0, tx[1] || 0) || Math.abs(tx[3] || 12));
            const w = Math.max(1, Number(it.width) || it.str.length * fontSize * 0.5);
            const h = Math.max(fontSize, Number(it.height) || fontSize);
            return {
              str: String(it.str),
              x: Number(tx[4]) || 0,
              y: Number(tx[5]) || 0,
              width: w,
              height: h,
              fontSize,
            };
          });

        const nonBlankItems = textItems.filter((it) => it.str.trim().length > 0);
        const pm = pageMetrics[i];
        list.push({
          pageIndex: i,
          widthPt: pm.widthPt,
          heightPt: pm.heightPt,
          rotationDeg: pm.rotationDeg,
          textItems: nonBlankItems,
          imageCount: pm.imageCount,
          formXObjectCount: pm.formXObjectCount,
          annotationCount: pm.annotationCount,
          isScannedLikely: nonBlankItems.length === 0 && pm.imageCount > 0,
        });
      } finally {
        await cleanupPdfPage(pdfJsPage);
      }
    }
    return list;
  },
  password ? { password } : {}
  );

  return {
    pages,
    beforeMetadata,
    exposedStructures: {
      hasMetadata: metadataFields.length > 0 || hasXmpMetadata,
      metadataFields,
      hasXmpMetadata,
      annotationCount: totalAnnots,
      hasAcroForm,
      hasXfa,
      hasOutlines,
      hasEmbeddedFiles,
    },
  };
}

/**
 * Finds bounding boxes in PDF page space for requested text strings across selected pages.
 */
function findTextBoxesForQueries(
  pages: PreAuditPageInfo[],
  targetPageIndices: number[],
  queries: string[],
  matchCase: boolean
): NormalizedRect[] {
  const results: NormalizedRect[] = [];
  const cleanedQueries = queries.map((q) => q.trim()).filter((q) => q.length > 0);
  if (cleanedQueries.length === 0) return results;

  for (const pageIdx of targetPageIndices) {
    const pageInfo = pages[pageIdx];
    if (!pageInfo) continue;

    for (const item of pageInfo.textItems) {
      const haystack = matchCase ? item.str : item.str.toLowerCase();
      for (const rawQuery of cleanedQueries) {
        const needle = matchCase ? rawQuery : rawQuery.toLowerCase();
        let searchFrom = 0;
        while (true) {
          const idx = haystack.indexOf(needle, searchFrom);
          if (idx < 0) break;

          const totalChars = Math.max(1, item.str.length);
          const startFrac = idx / totalChars;
          const spanFrac = rawQuery.length / totalChars;

          const boxX = item.x + item.width * startFrac - 1;
          const boxW = Math.max(4, item.width * spanFrac + 2);
          const boxY = item.y - item.fontSize * 0.25;
          const boxH = Math.max(6, item.fontSize * 1.2);

          results.push({
            pageIndex: pageIdx,
            x: boxX,
            y: boxY,
            width: boxW,
            height: boxH,
            matchedText: item.str.slice(idx, idx + rawQuery.length),
          });

          searchFrom = idx + rawQuery.length;
        }
      }
    }
  }

  return results;
}

function scrubDocumentMetadataAndCatalog(doc: PDFDocument, stripMetadata: boolean): void {
  if (!stripMetadata) return;
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
  doc.catalog.delete(PDFName.of('Metadata'));
  doc.catalog.delete(PDFName.of('Outlines'));
  doc.catalog.delete(PDFName.of('Names'));
  doc.catalog.delete(PDFName.of('AcroForm'));
  doc.catalog.delete(PDFName.of('StructTreeRoot'));
}

function scrubPageAnnotationsAndMetadata(page: PDFPage, stripAnnots: boolean, stripMeta: boolean): number {
  let removed = 0;
  if (stripAnnots && page.node.has(PDFName.of('Annots'))) {
    const annots = page.node.get(PDFName.of('Annots'));
    if (annots instanceof PDFArray) {
      removed = annots.size();
    } else {
      removed = 1;
    }
    page.node.delete(PDFName.of('Annots'));
  }
  if (stripMeta) {
    page.node.delete(PDFName.of('Metadata'));
    page.node.delete(PDFName.of('StructTreeRoot'));
  }
  return removed;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

/**
 * Performs browser-canvas sanitized page rasterization for pages with redaction boxes.
 * Copies unredacted pages cleanly into a brand-new PDFDocument, leaving zero vector text/graphics
 * on redacted pages and overwriting pixels inside redaction boxes with solid black (#000000).
 */
async function executeRasterizedRedactionRebuild(
  isolatedBytes: Uint8Array,
  srcDoc: PDFDocument,
  boxesByPage: Map<number, NormalizedRect[]>,
  options: {
    rasterScale: number;
    stripMetadata: boolean;
    stripAnnotations: boolean;
    password?: string;
  }
): Promise<{
  outDoc: PDFDocument;
  annotationsRemoved: number;
}> {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    throw new Error('DOM Canvas is unavailable for sanitized page rasterization.');
  }

  const outDoc = await PDFDocument.create();
  const totalPages = srcDoc.getPageCount();
  let annotationsRemoved = 0;

  await withPdfJsDocument(
    isolatedBytes,
    async (pdfJsDoc) => {
    for (let i = 0; i < totalPages; i++) {
      const pageBoxes = boxesByPage.get(i);
      if (pageBoxes && pageBoxes.length > 0) {
        const pdfJsPage = await pdfJsDoc.getPage(i + 1);
        const vp1 = pdfJsPage.getViewport({ scale: 1.0 });
        const vpRender = pdfJsPage.getViewport({ scale: options.rasterScale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(vpRender.width));
        canvas.height = Math.max(1, Math.ceil(vpRender.height));

        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Failed to acquire 2D canvas context for sanitized page rendering.');
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await pdfJsPage.render({
            canvasContext: ctx,
            canvas,
            viewport: vpRender,
          }).promise;

          // Permanently overwrite pixel values inside each redaction region
          ctx.fillStyle = '#000000';
          for (const box of pageBoxes) {
            const [vx1, vy1] = vpRender.convertToViewportPoint(box.x, box.y);
            const [vx2, vy2] = vpRender.convertToViewportPoint(
              box.x + box.width,
              box.y + box.height
            );
            const px = Math.floor(Math.min(vx1, vx2)) - 2;
            const py = Math.floor(Math.min(vy1, vy2)) - 2;
            const pw = Math.ceil(Math.abs(vx2 - vx1)) + 4;
            const ph = Math.ceil(Math.abs(vy2 - vy1)) + 4;
            ctx.fillRect(px, py, pw, ph);
          }

          const pngDataUrl = canvas.toDataURL('image/png');
          const pngBytes = dataUrlToUint8Array(pngDataUrl);
          const embeddedPng = await outDoc.embedPng(pngBytes);

          const outPage = outDoc.addPage([vp1.width, vp1.height]);
          outPage.drawImage(embeddedPng, {
            x: 0,
            y: 0,
            width: vp1.width,
            height: vp1.height,
          });

          // Count annotations that existed on the original redacted page (now omitted)
          const srcPageNode = srcDoc.getPage(i).node;
          if (srcPageNode.has(PDFName.of('Annots'))) {
            const ann = srcPageNode.get(PDFName.of('Annots'));
            annotationsRemoved += ann instanceof PDFArray ? ann.size() : 1;
          }
        } finally {
          releaseCanvasMemory(canvas);
          await cleanupPdfPage(pdfJsPage);
        }
      } else {
        const [copiedPage] = await outDoc.copyPages(srcDoc, [i]);
        annotationsRemoved += scrubPageAnnotationsAndMetadata(
          copiedPage,
          options.stripAnnotations,
          options.stripMetadata
        );
        outDoc.addPage(copiedPage);
      }
    }
  },
  options.password ? { password: options.password } : {}
  );

  scrubDocumentMetadataAndCatalog(outDoc, options.stripMetadata);
  return { outDoc, annotationsRemoved };
}

/**
 * Performs vector content-stream excision on affected pages and rebuilds a clean PDFDocument.
 */
async function executeVectorStreamRedactionRebuild(
  srcDoc: PDFDocument,
  boxesByPage: Map<number, NormalizedRect[]>,
  preAuditPages: PreAuditPageInfo[],
  options: {
    stripMetadata: boolean;
    stripAnnotations: boolean;
  }
): Promise<{
  outDoc: PDFDocument;
  annotationsRemoved: number;
  overlappingRasterPages: number[];
  unredactedFormXObjectPages: number[];
  undecodableTextHitPages: number[];
}> {
  const totalPages = srcDoc.getPageCount();
  const overlappingRasterPages: number[] = [];
  const unredactedFormXObjectPages: number[] = [];
  const undecodableTextHitPages: number[] = [];
  let annotationsRemoved = 0;

  for (const [pageIdx, pageBoxes] of boxesByPage.entries()) {
    const page = srcDoc.getPage(pageIdx);
    const resourcesEntry = page.node.get(PDFName.of('Resources'));
    const resourcesDict = resourcesEntry
      ? srcDoc.context.lookupMaybe(resourcesEntry, PDFDict)
      : undefined;
    const fontMap = buildFontResourceMap(srcDoc, resourcesDict);
    const { imageNames, formNames } = inspectXObjectsOnPage(srcDoc, resourcesDict);
    const streams = readPageContentStreamsLatin1(srcDoc, page);
    const pdfJsItems = preAuditPages[pageIdx]?.textItems || [];

    const combinedStream = streams.join('\n');
    const excision = exciseRedactedContentFromStream(
      combinedStream,
      pageBoxes,
      fontMap,
      imageNames,
      formNames,
      pdfJsItems
    );

    if (excision.overlappingRasterImage) overlappingRasterPages.push(pageIdx);
    if (excision.unredactedFormXObject) unredactedFormXObjectPages.push(pageIdx);
    if (excision.undecodableTextHit) undecodableTextHitPages.push(pageIdx);

    // Draw solid black visual indicator bar AFTER excising underlying content
    const maskCommands = pageBoxes
      .map(
        (b) =>
          `q\n0 0 0 rg\n${b.x.toFixed(3)} ${b.y.toFixed(3)} ${b.width.toFixed(3)} ${b.height.toFixed(3)} re f\nQ`
      )
      .join('\n');

    const finalStreamText = `${excision.rewrittenStream}\n${maskCommands}\n`;

    // Delete old content stream references from source context and assign fresh compressed stream
    const oldContents = page.node.get(PDFName.of('Contents'));
    if (oldContents instanceof PDFArray) {
      for (let i = 0; i < oldContents.size(); i++) {
        const r = oldContents.get(i);
        if (r instanceof PDFRef) srcDoc.context.delete(r);
      }
    } else if (oldContents instanceof PDFRef) {
      srcDoc.context.delete(oldContents);
    }

    const newStream = srcDoc.context.flateStream(finalStreamText);
    const newStreamRef = srcDoc.context.register(newStream);
    page.node.set(PDFName.of('Contents'), newStreamRef);

    annotationsRemoved += scrubPageAnnotationsAndMetadata(
      page,
      options.stripAnnotations,
      options.stripMetadata
    );
  }

  // Copy all pages into a brand-new PDFDocument so no unreferenced old streams or catalog secrets survive
  const outDoc = await PDFDocument.create();
  for (let i = 0; i < totalPages; i++) {
    const [copiedPage] = await outDoc.copyPages(srcDoc, [i]);
    if (!boxesByPage.has(i)) {
      annotationsRemoved += scrubPageAnnotationsAndMetadata(
        copiedPage,
        options.stripAnnotations,
        options.stripMetadata
      );
    }
    outDoc.addPage(copiedPage);
  }

  scrubDocumentMetadataAndCatalog(outDoc, options.stripMetadata);

  return {
    outDoc,
    annotationsRemoved,
    overlappingRasterPages,
    unredactedFormXObjectPages,
    undecodableTextHitPages,
  };
}

/**
 * Independently verifies the exported PDF via PDF.js text extraction AND raw stream inspection.
 */
async function verifyRedactedOutputSecurity(
  outBytes: Uint8Array,
  boxesByPage: Map<number, NormalizedRect[]>,
  preAuditPages: PreAuditPageInfo[],
  password?: string
): Promise<PdfRedactionAuditDetails['postVerification']> {
  // 1. Collect sensitive strings that existed ONLY inside redaction boxes on each page
  // (so we can assert 100% absence across both PDF.js text and raw decoded content streams)
  const uniqueTargetStringsByPage = new Map<number, Set<string>>();
  for (const [pageIdx, pageBoxes] of boxesByPage.entries()) {
    const preItems = preAuditPages[pageIdx]?.textItems || [];
    const insideSet = new Set<string>();
    const outsideTexts: string[] = [];

    for (const item of preItems) {
      const trimmed = item.str.trim();
      if (!trimmed) continue;
      const itemRect = {
        x: item.x,
        y: item.y - item.fontSize * 0.25,
        width: item.width,
        height: Math.max(2, item.fontSize * 1.15),
      };
      if (pageBoxes.some((b) => rectsIntersect(itemRect, b, 0.5))) {
        if (trimmed.length >= 2) insideSet.add(trimmed);
      } else {
        outsideTexts.push(trimmed);
      }
    }

    for (const b of pageBoxes) {
      if (b.matchedText && b.matchedText.trim().length >= 2) {
        insideSet.add(b.matchedText.trim());
      }
    }

    const uniqueOnly = new Set<string>();
    for (const s of insideSet) {
      if (!outsideTexts.some((outStr) => outStr.includes(s))) {
        uniqueOnly.add(s);
      }
    }
    uniqueTargetStringsByPage.set(pageIdx, uniqueOnly);
  }

  // 2. Reopen output with PDF.js and verify extracted text
  let remainingTextInRedactedRegions = 0;
  let textItemsRemainingOnRedactedPages = 0;
  const remainingUniqueTargetsInExtractedText: string[] = [];
  let reopenedWithPdfJs = false;

  await withPdfJsDocument(
    outBytes,
    async (pdfJsDoc) => {
      reopenedWithPdfJs = true;
      for (const [pageIdx, pageBoxes] of boxesByPage.entries()) {
        const pdfJsPage = await pdfJsDoc.getPage(pageIdx + 1);
        try {
          const tc = await pdfJsPage.getTextContent();
          const items = (tc.items || [])
            .filter((it: any) => typeof it?.str === 'string' && it.str.trim().length > 0)
            .map((it: any) => {
              const tx = Array.isArray(it.transform) ? it.transform : [1, 0, 0, 1, 0, 0];
              const fontSize = Math.max(4, Math.hypot(tx[0] || 0, tx[1] || 0) || Math.abs(tx[3] || 12));
              return {
                str: String(it.str),
                x: Number(tx[4]) || 0,
                y: Number(tx[5]) || 0,
                width: Math.max(1, Number(it.width) || it.str.length * fontSize * 0.5),
                fontSize,
              };
            });

          textItemsRemainingOnRedactedPages += items.length;

          for (const it of items) {
            const rect = {
              x: it.x,
              y: it.y - it.fontSize * 0.25,
              width: it.width,
              height: Math.max(2, it.fontSize * 1.15),
            };
            if (pageBoxes.some((b) => rectsIntersect(rect, b, 0.25))) {
              remainingTextInRedactedRegions++;
            }
          }

          const pageJoinedText = items.map((it: PdfJsTextBoxItem) => it.str).join(' ');
          const uniqueTargets = uniqueTargetStringsByPage.get(pageIdx) || new Set<string>();
          for (const target of uniqueTargets) {
            if (pageJoinedText.includes(target)) {
              remainingUniqueTargetsInExtractedText.push(target);
            }
          }
        } finally {
          await cleanupPdfPage(pdfJsPage);
        }
      }
    },
    password ? { password } : {}
  );

  // 3. Reload output in @cantoo/pdf-lib and inspect decoded raw content streams
  const remainingUniqueTargetsInRawStreams: string[] = [];
  const reloadedOut = await PDFDocument.load(outBytes, { updateMetadata: false });
  for (const [pageIdx] of boxesByPage.entries()) {
    const outPage = reloadedOut.getPage(pageIdx);
    const streams = readPageContentStreamsLatin1(reloadedOut, outPage);
    const joinedStreams = streams.join('\n');
    const uniqueTargets = uniqueTargetStringsByPage.get(pageIdx) || new Set<string>();
    for (const target of uniqueTargets) {
      if (joinedStreams.includes(target)) {
        remainingUniqueTargetsInRawStreams.push(target);
      } else {
        // Also check hex-encoded representation of WinAnsi bytes (e.g. <534543...>)
        let hexUpper = '';
        for (let i = 0; i < target.length; i++) {
          hexUpper += (target.charCodeAt(i) & 0xff).toString(16).padStart(2, '0').toUpperCase();
        }
        if (hexUpper.length >= 4 && joinedStreams.toUpperCase().includes(hexUpper)) {
          remainingUniqueTargetsInRawStreams.push(target);
        }
      }
    }
  }

  return {
    reopenedWithPdfJs,
    remainingTextInRedactedRegions,
    remainingUniqueTargetsInExtractedText,
    remainingUniqueTargetsInRawStreams,
    textItemsRemainingOnRedactedPages,
  };
}

/**
 * Genuine PDF Redaction Engine (`pdf-redact`).
 *
 * Unlike visual overlay masking, this engine permanently removes underlying text,
 * graphics, annotations, and metadata using:
 *   1. Sanitized Page Rasterization + Clean PDF Rebuild (in browser canvas environments), OR
 *   2. PDF Content-Stream Excision + Clean PDF Rebuild (for vector text streams),
 * followed by independent PDF.js + decoded stream verification.
 *
 * Refuses to label unverified or unsupported structures (e.g., XFA forms, or raster/scanned
 * overlays when canvas rasterization is unavailable) as securely redacted.
 */
export async function redactPdfV2(
  input: PdfDocumentInput,
  options: PdfRedactOptions = {}
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-redact';
  const inputBytes = inspectByteLength(input?.bytes);

  const loaded = await loadPdfDocumentV2(input, { password: input.password });
  if (!loaded.success || !loaded.document || !loaded.isolatedBytes) {
    if (loaded.dispose) await loaded.dispose();
    return buildErrorResult(
      canonicalId,
      loaded.error || createPdfProcessingError('ERR_INVALID_PDF'),
      startTime,
      inputBytes,
      loaded.warnings || []
    );
  }

  const warnings: string[] = [...(loaded.warnings || [])];
  const limitations: string[] = [];

  try {
    const srcDoc = loaded.document;
    const totalPages = srcDoc.getPageCount();
    const isolatedBytes = clonePdfBytes(loaded.isolatedBytes);

    // 1. Pre-redaction audit (text items, images, XFA, metadata, annotations)
    const preAudit = await performPreRedactionAudit(isolatedBytes, srcDoc, input.password);

    if (preAudit.exposedStructures.hasXfa) {
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError(
          'ERR_XFA_UNSUPPORTED',
          'This PDF contains a dynamic Adobe XFA XML form. Static page redaction cannot guarantee removal of sensitive data embedded inside XFA XML payloads.'
        ),
        startTime,
        inputBytes,
        warnings,
        [
          'Dynamic Adobe XFA forms store XML data outside standard PDF page streams and are unsupported for guaranteed redaction.',
        ],
        {
          securityVerified: false,
          exposedStructuresBefore: preAudit.exposedStructures,
        }
      );
    }

    // 2. Resolve page selection for text search (if provided)
    let searchPageIndices = Array.from({ length: totalPages }, (_, i) => i);
    if (options.selection !== undefined) {
      const sel = resolvePdfPageSelection(options.selection, totalPages);
      if (!sel.isValid || sel.error) {
        return buildErrorResult(
          canonicalId,
          sel.error || createPdfProcessingError('ERR_INVALID_PAGE_RANGE'),
          startTime,
          inputBytes,
          warnings
        );
      }
      searchPageIndices = sel.pageIndices;
    }

    const pageDimensions = preAudit.pages.map((p) => ({
      width: p.widthPt,
      height: p.heightPt,
    }));

    // 3. Collect and validate redaction boxes (explicit + text-search derived)
    const explicitNorm = normalizeRedactionBoxes(options.redactionBoxes || [], pageDimensions);
    if (explicitNorm.error) {
      return buildErrorResult(canonicalId, explicitNorm.error, startTime, inputBytes, warnings);
    }

    const searchQueries = (options.redactTextStrings || [])
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const searchBoxes =
      searchQueries.length > 0
        ? findTextBoxesForQueries(
            preAudit.pages,
            searchPageIndices,
            searchQueries,
            Boolean(options.matchCase)
          )
        : [];

    const allBoxes: NormalizedRect[] = [...explicitNorm.boxes, ...searchBoxes];

    const scannedPagesDetected = preAudit.pages
      .filter((p) => p.isScannedLikely)
      .map((p) => p.pageIndex);

    if (allBoxes.length === 0) {
      const scannedNote =
        scannedPagesDetected.length > 0 && searchQueries.length > 0
          ? ' This PDF appears to contain scanned/image-only pages with no selectable text layer. Draw visual redaction boxes over sensitive regions in the preview instead of relying on text search.'
          : '';
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError(
          'ERR_EMPTY_WATERMARK_CONTENT',
          searchQueries.length > 0
            ? `No matching text occurrences found for the requested redaction string(s).${scannedNote}`
            : 'No redaction regions or matching text strings were specified. Draw at least one region on a page or search for text to redact.'
        ),
        startTime,
        inputBytes,
        warnings,
        scannedPagesDetected.length > 0
          ? ['Scanned image-only PDFs have no selectable text layer; visual region selection is required.']
          : []
      );
    }

    if (searchQueries.length > 0 && searchBoxes.length === 0 && scannedPagesDetected.length > 0) {
      warnings.push(
        'No selectable text matched your search query because one or more pages are scanned image-only pages. Only manually drawn boxes will be redacted.'
      );
    }

    const boxesByPage = new Map<number, NormalizedRect[]>();
    for (const b of allBoxes) {
      const list = boxesByPage.get(b.pageIndex) || [];
      list.push(b);
      boxesByPage.set(b.pageIndex, list);
    }
    const redactedPages = Array.from(boxesByPage.keys()).sort((a, b) => a - b);

    const stripMetadata = options.stripMetadata !== false;
    const stripAnnotations = options.stripAnnotations !== false;
    const requestedMode: PdfRedactionMode = options.redactionMode || 'auto';
    const hasDomCanvas =
      typeof document !== 'undefined' && typeof document.createElement === 'function';
    const rasterScale = Math.max(1.0, Math.min(3.0, Number(options.rasterScale ?? 2.0) || 2.0));

    if (requestedMode === 'rasterize-pages' && !hasDomCanvas) {
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError(
          'ERR_UNSUPPORTED_OPERATION',
          'Sanitized page rasterization requires a browser DOM canvas environment and cannot run in headless mode without canvas support.'
        ),
        startTime,
        inputBytes,
        warnings,
        [
          'Cannot guarantee removal of arbitrary graphics or scanned image content without browser canvas rasterization.',
        ],
        { securityVerified: false }
      );
    }

    // Choose execution path:
    // - In browser ('auto' or 'rasterize-pages'): sanitized page rasterization on affected pages.
    // - In Node or 'vector-stream': genuine PDF content-stream excision + clean rebuild.
    let activeMethod: 'sanitized-page-rasterization' | 'content-stream-excision' =
      requestedMode === 'vector-stream'
        ? 'content-stream-excision'
        : hasDomCanvas
          ? 'sanitized-page-rasterization'
          : 'content-stream-excision';

    let outDoc: PDFDocument;
    let annotationsRemoved = 0;
    let overlappingRasterPages: number[] = [];
    let unredactedFormXObjectPages: number[] = [];
    let undecodableTextHitPages: number[] = [];

    if (activeMethod === 'sanitized-page-rasterization') {
      const rebuilt = await executeRasterizedRedactionRebuild(isolatedBytes, srcDoc, boxesByPage, {
        rasterScale,
        stripMetadata,
        stripAnnotations,
        password: input.password,
      });
      outDoc = rebuilt.outDoc;
      annotationsRemoved = rebuilt.annotationsRemoved;
    } else {
      const rebuilt = await executeVectorStreamRedactionRebuild(
        srcDoc,
        boxesByPage,
        preAudit.pages,
        {
          stripMetadata,
          stripAnnotations,
        }
      );
      outDoc = rebuilt.outDoc;
      annotationsRemoved = rebuilt.annotationsRemoved;
      overlappingRasterPages = rebuilt.overlappingRasterPages;
      unredactedFormXObjectPages = rebuilt.unredactedFormXObjectPages;
      undecodableTextHitPages = rebuilt.undecodableTextHitPages;
    }

    // Also check if any scanned page was targeted in vector-stream mode
    for (const pIdx of redactedPages) {
      if (preAudit.pages[pIdx]?.isScannedLikely && activeMethod === 'content-stream-excision') {
        if (!overlappingRasterPages.includes(pIdx)) {
          overlappingRasterPages.push(pIdx);
        }
      }
    }

    // Serialize & run module F output integrity check (PDF.js open + page count check)
    let { bytes: verifiedBytes, integrity } = await serializeAndVerifyPdfV2(
      outDoc,
      { useObjectStreams: false },
      { expectedPageCount: totalPages, verifyWithPdfJs: true }
    );

    if (!integrity.isValid || integrity.error) {
      return buildErrorResult(
        canonicalId,
        integrity.error || createPdfProcessingError('ERR_OUTPUT_INTEGRITY'),
        startTime,
        inputBytes,
        warnings
      );
    }

    // 4. Independent Post-Redaction Security Verification
    let postVerification = await verifyRedactedOutputSecurity(
      verifiedBytes,
      boxesByPage,
      preAudit.pages
    );

    let securityIssues: string[] = [];
    if (!postVerification.reopenedWithPdfJs) {
      securityIssues.push('Output could not be reopened with PDF.js for post-redaction inspection.');
    }
    if (postVerification.remainingTextInRedactedRegions > 0) {
      securityIssues.push(
        `${postVerification.remainingTextInRedactedRegions} text item(s) still intersect redaction regions in extracted PDF text.`
      );
    }
    if (postVerification.remainingUniqueTargetsInExtractedText.length > 0) {
      securityIssues.push(
        `Targeted sensitive text still recoverable via text extraction: ${postVerification.remainingUniqueTargetsInExtractedText.join(', ')}.`
      );
    }
    if (postVerification.remainingUniqueTargetsInRawStreams.length > 0) {
      securityIssues.push(
        `Targeted sensitive text bytes still present in decoded content streams: ${postVerification.remainingUniqueTargetsInRawStreams.join(', ')}.`
      );
    }
    if (overlappingRasterPages.length > 0 && activeMethod === 'content-stream-excision') {
      securityIssues.push(
        `Page(s) ${overlappingRasterPages.map((p) => p + 1).join(', ')} contain raster/scanned images overlapping the redaction region; vector stream editing cannot erase pixels inside embedded raster images.`
      );
    }
    if (unredactedFormXObjectPages.length > 0 && activeMethod === 'content-stream-excision') {
      securityIssues.push(
        `Page(s) ${unredactedFormXObjectPages.map((p) => p + 1).join(', ')} contain nested Form XObjects overlapping redaction regions that require sanitized page rasterization.`
      );
    }
    if (undecodableTextHitPages.length > 0 && activeMethod === 'content-stream-excision') {
      securityIssues.push(
        `Page(s) ${undecodableTextHitPages.map((p) => p + 1).join(', ')} use complex CID/custom font encodings overlapping redaction regions.`
      );
    }

    // If 'auto' mode tried vector-stream in browser and hit any unverified case, upgrade to rasterization
    if (securityIssues.length > 0 && requestedMode === 'auto' && hasDomCanvas && activeMethod === 'content-stream-excision') {
      const fallbackRebuild = await executeRasterizedRedactionRebuild(
        isolatedBytes,
        srcDoc,
        boxesByPage,
        {
          rasterScale,
          stripMetadata,
          stripAnnotations,
          password: input.password,
        }
      );
      const resaved = await serializeAndVerifyPdfV2(
        fallbackRebuild.outDoc,
        { useObjectStreams: false },
        { expectedPageCount: totalPages, verifyWithPdfJs: true }
      );
      if (resaved.integrity.isValid) {
        activeMethod = 'sanitized-page-rasterization';
        verifiedBytes = resaved.bytes;
        annotationsRemoved = fallbackRebuild.annotationsRemoved;
        overlappingRasterPages = [];
        unredactedFormXObjectPages = [];
        undecodableTextHitPages = [];
        postVerification = await verifyRedactedOutputSecurity(
          verifiedBytes,
          boxesByPage,
          preAudit.pages
        );
        securityIssues = [];
        if (postVerification.textItemsRemainingOnRedactedPages > 0) {
          securityIssues.push('Unexpected text items found on rasterized redacted page.');
        }
      }
    }

    // Never claim secure redaction if any recoverability issue remains!
    if (securityIssues.length > 0) {
      const reasonText = securityIssues.join(' ');
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError(
          'ERR_UNSUPPORTED_OPERATION',
          `Secure redaction could not be guaranteed for this PDF structure: ${reasonText}`,
          {
            securityVerified: false,
            securityIssues,
            overlappingRasterPages,
            unredactedFormXObjectPages,
            undecodableTextHitPages,
            postVerification,
          }
        ),
        startTime,
        inputBytes,
        [...warnings, ...securityIssues],
        [
          'Underlying content inside scanned raster images, nested Form XObjects, or unsupported font streams cannot be safely erased without browser canvas page rasterization.',
          'Visual black rectangles are never treated as secure redaction.',
        ],
        {
          securityVerified: false,
          method: 'unverified',
          redactedPages,
          scannedPagesDetected,
          overlappingRasterPages,
          exposedStructuresBefore: preAudit.exposedStructures,
          postVerification,
        }
      );
    }

    // Honest warnings & limitations for verified outputs
    if (loaded.metadata?.isEncrypted) {
      warnings.push(
        'The unlocked source PDF was rebuilt as an unencrypted sanitized PDF. Re-apply password encryption with "Protect PDF with Password" if required.'
      );
    }
    if (scannedPagesDetected.some((p) => boxesByPage.has(p))) {
      warnings.push(
        `Scanned image-only content detected on page(s) ${scannedPagesDetected
          .filter((p) => boxesByPage.has(p))
          .map((p) => p + 1)
          .join(', ')}. Pixels inside your drawn redaction regions were permanently overwritten via sanitized page rasterization; inspect the output preview to confirm all sensitive text is covered.`
      );
    }

    if (preAudit.exposedStructures.hasMetadata && !stripMetadata) {
      warnings.push(
        `Document metadata (${preAudit.exposedStructures.metadataFields.join(', ') || 'XMP'}) was preserved as requested and may still contain author/title details.`
      );
    }
    if (preAudit.exposedStructures.annotationCount > 0 && !stripAnnotations) {
      warnings.push(
        `${preAudit.exposedStructures.annotationCount} annotation(s)/comment(s) were preserved as requested and may still contain sensitive text.`
      );
    }

    if (activeMethod === 'sanitized-page-rasterization') {
      limitations.push(
        `Redacted page(s) (${redactedPages.map((p) => p + 1).join(', ')}) were converted to sanitized raster PNG images at ${rasterScale}x scale (~${Math.round(
          72 * rasterScale
        )} DPI) to guarantee permanent removal of all underlying text, vector graphics, and raster pixels. Text on redacted pages is no longer selectable or searchable.`
      );
      limitations.push(
        'Unredacted pages preserve original vector quality, with document metadata, bookmarks, attachments, form fields, and annotations scrubbed when enabled.'
      );
    } else {
      limitations.push(
        'Content-stream excision permanently removed intersecting text and vector path operators from page content streams and rebuilt clean streams without leaving original text bytes.'
      );
      limitations.push(
        'Vector-stream redaction only certifies pages free of overlapping raster images or nested Form XObjects; use browser sanitized page rasterization for scanned PDFs or complex artwork.'
      );
    }

    const auditDetails: PdfRedactionAuditDetails = {
      securityVerified: true,
      method: activeMethod,
      redactedPages,
      totalRegionsApplied: allBoxes.length,
      scannedPagesDetected,
      overlappingRasterPages,
      exposedStructuresBefore: preAudit.exposedStructures,
      scrubbedStructures: {
        metadataCleared: stripMetadata,
        annotationsRemoved,
        acroFormRemoved: stripMetadata && preAudit.exposedStructures.hasAcroForm,
        outlinesRemoved: stripMetadata && preAudit.exposedStructures.hasOutlines,
        embeddedFilesRemoved: stripMetadata && preAudit.exposedStructures.hasEmbeddedFiles,
      },
      postVerification,
    };

    const baseName = stripPdfExtension(input.fileName, 'document');
    const outputFileName = options.outputFileName || `${baseName}_redacted.pdf`;

    const primaryFile: PdfOutputFile = {
      fileName: outputFileName,
      mimeType: 'application/pdf',
      bytes: verifiedBytes,
      byteLength: verifiedBytes.byteLength,
      pageCount: totalPages,
    };

    const scrubNotes: string[] = [];
    if (stripMetadata && preAudit.exposedStructures.hasMetadata) scrubNotes.push('metadata scrubbed');
    if (annotationsRemoved > 0) scrubNotes.push(`${annotationsRemoved} annotation(s) removed`);
    if (stripMetadata && preAudit.exposedStructures.hasAcroForm) scrubNotes.push('form fields stripped');
    if (stripMetadata && preAudit.exposedStructures.hasEmbeddedFiles) scrubNotes.push('attachments stripped');

    const methodDesc =
      activeMethod === 'sanitized-page-rasterization'
        ? 'sanitized page rasterization (pixels overwritten & original text/vector streams eliminated)'
        : 'PDF content-stream excision (underlying text/path operators permanently removed)';

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles: [primaryFile],
      outputBytes: verifiedBytes,
      summary: `Verified permanent redaction applied to ${allBoxes.length} region(s) across ${redactedPages.length} page(s) via ${methodDesc}${
        scrubNotes.length > 0 ? ` (${scrubNotes.join(', ')})` : ''
      }. Independent post-redaction verification confirmed zero targeted text remains recoverable.`,
      metrics: {
        inputBytes,
        outputBytes: verifiedBytes.byteLength,
        inputPageCount: totalPages,
        outputPageCount: totalPages,
        durationMs: Math.max(0, Math.round((performance.now() - startTime) * 100) / 100),
      },
      warnings,
      limitations,
      details: auditDetails as unknown as Record<string, unknown>,
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, { phase: 'execute' });
    return buildErrorResult(canonicalId, procErr, startTime, inputBytes, warnings, limitations, {
      securityVerified: false,
    });
  } finally {
    if (loaded.dispose) await loaded.dispose();
  }
}

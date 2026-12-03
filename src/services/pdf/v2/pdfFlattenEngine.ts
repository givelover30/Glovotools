import {
  PDFArray,
  PDFBool,
  PDFButton,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFOptionList,
  PDFPage,
  PDFRadioGroup,
  PDFRef,
  PDFSignature,
  PDFStream,
  PDFString,
  PDFTextField,
  PDFWidgetAnnotation,
  StandardFonts,
  drawObject,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  scale,
  translate,
} from '@cantoo/pdf-lib';
import { openManagedPdfDocument } from '../pdfRuntime';
import { inspectByteLength } from './pdfByteUtils';
import { loadPdfDocumentV2 } from './pdfDocumentLoader';
import { createPdfProcessingError, normalizeCaughtPdfError } from './pdfErrors';
import { serializeAndVerifyPdfV2 } from './pdfOutputIntegrity';
import {
  PdfDocumentInput,
  PdfOperationResult,
  PdfOutputFile,
  PdfProcessingError,
} from './pdfTypes';

export type PdfFlattenCategory =
  | 'textFields'
  | 'checkboxesAndRadios'
  | 'dropdownsAndLists'
  | 'annotations'
  | 'signatureAppearances';

export interface PdfFlattenOptions {
  /** Convenience switch: when true (default if no granular flag is passed), flattens all supported categories */
  flattenAll?: boolean;
  /** Flatten interactive AcroForm text fields (/FT /Tx) */
  flattenTextFields?: boolean;
  /** Flatten checkboxes and radio button groups (/FT /Btn without /Ff push-button flag) */
  flattenCheckboxesAndRadios?: boolean;
  /** Flatten dropdown combo boxes and list boxes (/FT /Ch) */
  flattenDropdownsAndLists?: boolean;
  /** Flatten supported visual PDF annotations & markups (Highlight, FreeText, Square, Circle, etc.) */
  flattenAnnotations?: boolean;
  /** Flatten digital signature visual appearances (/FT /Sig) with invalidation warning */
  flattenSignatureAppearances?: boolean;
  /** Preserve hybrid XFA PDF's AcroForm layer while reporting XFA limitation (default: true) */
  allowHybridXfaFallback?: boolean;
  /** Optional custom output file name */
  outputFileName?: string;
}

export interface PdfFlattenedElementRecord {
  category: PdfFlattenCategory | 'pushButton';
  kind: string;
  name?: string;
  subtype?: string;
  pageNumber: number;
  method: 'appearance-stream' | 'generated-appearance' | 'fallback-vector';
}

export interface PdfFlattenUnsupportedElementRecord {
  category: string;
  name?: string;
  subtype: string;
  pageNumber?: number;
  reason: string;
}

export interface PdfFlattenDetails {
  canonicalId: 'pdf-flatten';
  inputPageCount: number;
  outputPageCount: number;
  selectedCategories: Record<PdfFlattenCategory, boolean>;
  xfa: {
    detected: boolean;
    mode: 'none' | 'pure-dynamic-xfa' | 'hybrid-acroform-xfa';
    notice?: string;
  };
  signatures: {
    detectedCount: number;
    flattenedCount: number;
    preservedCount: number;
    cryptographicValidityWarningIssued: boolean;
  };
  counts: {
    totalAcroFormFields: number;
    flattenedTextFields: number;
    flattenedCheckboxes: number;
    flattenedRadioGroups: number;
    flattenedDropdowns: number;
    flattenedOptionLists: number;
    flattenedPushButtons: number;
    flattenedSignatureAppearances: number;
    flattenedOrphanWidgets: number;
    flattenedAnnotations: number;
    preservedFieldsCount: number;
    preservedAnnotationsCount: number;
    unsupportedElementsCount: number;
  };
  flattenedElements: PdfFlattenedElementRecord[];
  unsupportedElements: PdfFlattenUnsupportedElementRecord[];
  reopenVerification: {
    verifiedWithPdfLib: boolean;
    verifiedWithPdfJs: boolean;
    remainingInteractiveFieldsCount: number;
    remainingAnnotationsCount: number;
    preservedTextPageCount: number;
    extractedTextSampleLength: number;
    dimensionsPreserved: boolean;
  };
  securityNote: string;
}

const SUPPORTED_NON_WIDGET_ANNOTATION_SUBTYPES = new Set([
  'Text',
  'FreeText',
  'Highlight',
  'Underline',
  'StrikeOut',
  'Squiggly',
  'Square',
  'Circle',
  'Line',
  'Ink',
  'Stamp',
  'Polygon',
  'PolyLine',
  'Caret',
]);

const UNSUPPORTED_ANNOTATION_REASONS: Record<string, string> = {
  Link: 'Interactive hyperlink annotations (/Link) carry navigation actions and are preserved rather than flattened.',
  FileAttachment: 'Embedded file attachment annotations (/FileAttachment) are non-flat payload carriers and were preserved.',
  Sound: 'Embedded audio annotations (/Sound) are unsupported multimedia annotations and were preserved.',
  Movie: 'Embedded video annotations (/Movie) are unsupported multimedia annotations and were preserved.',
  Screen: 'Screen action annotations (/Screen) are interactive media triggers and were preserved.',
  '3D': '3D artwork annotations (/3D) cannot be flattened into 2D vector page streams in-browser and were preserved.',
  RichMedia: 'RichMedia annotations (/RichMedia) are interactive multimedia containers and were preserved.',
  PrinterMark: 'Prepress printer mark annotations (/PrinterMark) were preserved untouched.',
  TrapNet: 'Prepress trapping network annotations (/TrapNet) were preserved untouched.',
};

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
  limitations: string[] = [],
  details?: Record<string, unknown>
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
    details,
  };
}

function sanitizeWinAnsiText(value: string): string {
  return value
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r]/g, '?');
}

function decodePdfTextObject(obj: unknown): string {
  if (obj instanceof PDFString) {
    return obj.decodeText();
  }
  if (obj instanceof PDFHexString) {
    return obj.decodeText();
  }
  return '';
}

function resolveCategorySelection(options: PdfFlattenOptions): Record<PdfFlattenCategory, boolean> {
  const hasExplicitGranular =
    options.flattenTextFields !== undefined ||
    options.flattenCheckboxesAndRadios !== undefined ||
    options.flattenDropdownsAndLists !== undefined ||
    options.flattenAnnotations !== undefined ||
    options.flattenSignatureAppearances !== undefined;

  if (options.flattenAll === true) {
    return {
      textFields: options.flattenTextFields ?? true,
      checkboxesAndRadios: options.flattenCheckboxesAndRadios ?? true,
      dropdownsAndLists: options.flattenDropdownsAndLists ?? true,
      annotations: options.flattenAnnotations ?? true,
      signatureAppearances: options.flattenSignatureAppearances ?? true,
    };
  }

  if (options.flattenAll === false && !hasExplicitGranular) {
    return {
      textFields: false,
      checkboxesAndRadios: false,
      dropdownsAndLists: false,
      annotations: false,
      signatureAppearances: false,
    };
  }

  if (hasExplicitGranular) {
    return {
      textFields: options.flattenTextFields ?? false,
      checkboxesAndRadios: options.flattenCheckboxesAndRadios ?? false,
      dropdownsAndLists: options.flattenDropdownsAndLists ?? false,
      annotations: options.flattenAnnotations ?? false,
      signatureAppearances: options.flattenSignatureAppearances ?? false,
    };
  }

  // Default behavior: flatten all supported elements
  return {
    textFields: true,
    checkboxesAndRadios: true,
    dropdownsAndLists: true,
    annotations: true,
    signatureAppearances: true,
  };
}

function parseRectFromPdfArray(arr: PDFArray | undefined): { x: number; y: number; width: number; height: number } | undefined {
  if (!arr || arr.size() < 4) return undefined;
  const nums: number[] = [];
  for (let i = 0; i < 4; i++) {
    const obj = arr.get(i);
    if (obj instanceof PDFNumber) {
      nums.push(obj.asNumber());
    } else {
      return undefined;
    }
  }
  const minX = Math.min(nums[0], nums[2]);
  const minY = Math.min(nums[1], nums[3]);
  const maxX = Math.max(nums[0], nums[2]);
  const maxY = Math.max(nums[1], nums[3]);
  return {
    x: minX,
    y: minY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

function parseColorFromPdfArray(
  arr: PDFArray | undefined,
  fallback: [number, number, number] = [0.2, 0.25, 0.35]
): [number, number, number] {
  if (!arr || arr.size() === 0) return fallback;
  const vals: number[] = [];
  for (let i = 0; i < arr.size(); i++) {
    const item = arr.get(i);
    if (item instanceof PDFNumber) {
      vals.push(Math.min(1, Math.max(0, item.asNumber())));
    }
  }
  if (vals.length >= 3) return [vals[0], vals[1], vals[2]];
  if (vals.length === 1) return [vals[0], vals[0], vals[0]];
  if (vals.length === 4) {
    // Simple CMYK -> RGB conversion
    const [c, m, y, k] = vals;
    return [
      (1 - c) * (1 - k),
      (1 - m) * (1 - k),
      (1 - y) * (1 - k),
    ];
  }
  return fallback;
}

function resolveAppearanceStreamRef(
  doc: PDFDocument,
  apHolderDict: PDFDict,
  preferredState?: PDFName
): PDFRef | undefined {
  const apObj = apHolderDict.lookupMaybe(PDFName.of('AP'), PDFDict);
  if (!apObj) return undefined;

  const rawNormal = apObj.get(PDFName.of('N'));
  if (!rawNormal) return undefined;

  if (rawNormal instanceof PDFRef) {
    const resolved = doc.context.lookup(rawNormal);
    if (resolved instanceof PDFStream) {
      return rawNormal;
    }
    if (resolved instanceof PDFDict) {
      return pickStateRefFromAppearanceDict(doc, resolved, preferredState);
    }
  } else if (rawNormal instanceof PDFStream) {
    return doc.context.register(rawNormal);
  } else if (rawNormal instanceof PDFDict) {
    return pickStateRefFromAppearanceDict(doc, rawNormal, preferredState);
  }

  return undefined;
}

function pickStateRefFromAppearanceDict(
  doc: PDFDocument,
  stateDict: PDFDict,
  preferredState?: PDFName
): PDFRef | undefined {
  const candidates: PDFName[] = [];
  if (preferredState) candidates.push(preferredState);
  candidates.push(PDFName.of('Yes'), PDFName.of('On'), PDFName.of('Off'));

  for (const key of candidates) {
    const entry = stateDict.get(key);
    if (entry instanceof PDFRef) {
      const target = doc.context.lookup(entry);
      if (target instanceof PDFStream) return entry;
    } else if (entry instanceof PDFStream) {
      return doc.context.register(entry);
    }
  }

  // Fallback to first stream in state dict
  for (const [, value] of stateDict.entries()) {
    if (value instanceof PDFRef) {
      const target = doc.context.lookup(value);
      if (target instanceof PDFStream) return value;
    } else if (value instanceof PDFStream) {
      return doc.context.register(value);
    }
  }

  return undefined;
}

function stampAppearanceXObjectOntoPage(
  doc: PDFDocument,
  page: PDFPage,
  rect: { x: number; y: number; width: number; height: number },
  appearanceRef: PDFRef
): boolean {
  const stream = doc.context.lookup(appearanceRef);
  if (!(stream instanceof PDFStream)) return false;
  if (rect.width <= 0 || rect.height <= 0) return false;

  const dict = stream.dict;
  const bboxArr = dict.lookupMaybe(PDFName.of('BBox'), PDFArray);
  const matrixArr = dict.lookupMaybe(PDFName.of('Matrix'), PDFArray);

  let bx1 = 0;
  let by1 = 0;
  let bw = rect.width;
  let bh = rect.height;

  if (bboxArr && bboxArr.size() >= 4) {
    const n0 = bboxArr.get(0);
    const n1 = bboxArr.get(1);
    const n2 = bboxArr.get(2);
    const n3 = bboxArr.get(3);
    if (
      n0 instanceof PDFNumber &&
      n1 instanceof PDFNumber &&
      n2 instanceof PDFNumber &&
      n3 instanceof PDFNumber
    ) {
      const minX = Math.min(n0.asNumber(), n2.asNumber());
      const minY = Math.min(n1.asNumber(), n3.asNumber());
      const maxX = Math.max(n0.asNumber(), n2.asNumber());
      const maxY = Math.max(n1.asNumber(), n3.asNumber());

      // Apply /Matrix if present to determine rendered Form XObject bounds
      let a = 1;
      let b = 0;
      let c = 0;
      let d = 1;
      let e = 0;
      let f = 0;
      if (matrixArr && matrixArr.size() >= 6) {
        const mVals: number[] = [];
        for (let i = 0; i < 6; i++) {
          const item = matrixArr.get(i);
          if (item instanceof PDFNumber) mVals.push(item.asNumber());
        }
        if (mVals.length === 6) {
          [a, b, c, d, e, f] = mVals;
        }
      }

      const corners = [
        [a * minX + c * minY + e, b * minX + d * minY + f],
        [a * maxX + c * minY + e, b * maxX + d * minY + f],
        [a * minX + c * maxY + e, b * minX + d * maxY + f],
        [a * maxX + c * maxY + e, b * maxX + d * maxY + f],
      ];
      const xs = corners.map((p) => p[0]);
      const ys = corners.map((p) => p[1]);
      const tMinX = Math.min(...xs);
      const tMinY = Math.min(...ys);
      const tMaxX = Math.max(...xs);
      const tMaxY = Math.max(...ys);

      if (tMaxX - tMinX > 0.01 && tMaxY - tMinY > 0.01) {
        bx1 = tMinX;
        by1 = tMinY;
        bw = tMaxX - tMinX;
        bh = tMaxY - tMinY;
      }
    }
  }

  const sx = rect.width / bw;
  const sy = rect.height / bh;
  const xObjectKey = page.node.newXObject('FlatItem', appearanceRef);

  const ops = [
    pushGraphicsState(),
    translate(rect.x, rect.y),
  ];

  if (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4) {
    ops.push(scale(sx, sy));
  }
  if (Math.abs(bx1) > 1e-4 || Math.abs(by1) > 1e-4) {
    ops.push(translate(-bx1, -by1));
  }

  ops.push(drawObject(xObjectKey), popGraphicsState());
  page.pushOperators(...ops);
  return true;
}

function findWidgetPageFallback(
  doc: PDFDocument,
  widget: PDFWidgetAnnotation,
  annotRef?: PDFRef
): { page: PDFPage; pageNumber: number } | undefined {
  const pages = doc.getPages();
  const pageRef = widget.P();
  if (pageRef) {
    const idx = pages.findIndex((p) => p.ref === pageRef);
    if (idx >= 0) return { page: pages[idx], pageNumber: idx + 1 };
  }

  const targetRef = annotRef || doc.context.getObjectRef(widget.dict);
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let j = 0; j < annots.size(); j++) {
      const entry = annots.get(j);
      if (targetRef && entry === targetRef) {
        return { page, pageNumber: i + 1 };
      }
      if (doc.context.lookup(entry) === widget.dict) {
        return { page, pageNumber: i + 1 };
      }
    }
  }
  return undefined;
}

function drawFallbackTextBox(
  page: PDFPage,
  font: PDFFont,
  rect: { x: number; y: number; width: number; height: number },
  text: string,
  opts: {
    borderColor?: [number, number, number];
    fillColor?: [number, number, number];
    fillOpacity?: number;
    fontSize?: number;
  } = {}
): void {
  const border = opts.borderColor ?? [0.45, 0.48, 0.54];
  const fill = opts.fillColor ?? [0.98, 0.99, 1.0];
  page.drawRectangle({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    color: rgb(fill[0], fill[1], fill[2]),
    opacity: opts.fillOpacity ?? 0.9,
    borderColor: rgb(border[0], border[1], border[2]),
    borderWidth: 0.75,
  });

  const cleaned = sanitizeWinAnsiText(text).trim();
  if (cleaned.length > 0 && rect.width > 6 && rect.height > 6) {
    const size = Math.min(opts.fontSize ?? 10, Math.max(6, rect.height * 0.55));
    const maxChars = Math.max(4, Math.floor((rect.width - 8) / (size * 0.52)));
    const clipped = cleaned.length > maxChars ? `${cleaned.slice(0, maxChars - 1)}...` : cleaned;
    page.drawText(clipped, {
      x: rect.x + 4,
      y: rect.y + Math.max(3, (rect.height - size) / 2),
      size,
      font,
      color: rgb(0.08, 0.1, 0.14),
    });
  }
}

function drawFallbackCheckBox(
  page: PDFPage,
  rect: { x: number; y: number; width: number; height: number },
  checked: boolean
): void {
  page.drawRectangle({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.25, 0.28, 0.32),
    borderWidth: 1,
  });

  if (checked) {
    const padX = Math.max(2, rect.width * 0.2);
    const padY = Math.max(2, rect.height * 0.2);
    page.drawLine({
      start: { x: rect.x + padX, y: rect.y + rect.height * 0.48 },
      end: { x: rect.x + rect.width * 0.44, y: rect.y + padY },
      thickness: Math.max(1.2, rect.width * 0.1),
      color: rgb(0.08, 0.12, 0.2),
    });
    page.drawLine({
      start: { x: rect.x + rect.width * 0.44, y: rect.y + padY },
      end: { x: rect.x + rect.width - padX, y: rect.y + rect.height - padY },
      thickness: Math.max(1.2, rect.width * 0.1),
      color: rgb(0.08, 0.12, 0.2),
    });
  }
}

function drawFallbackRadioButton(
  page: PDFPage,
  rect: { x: number; y: number; width: number; height: number },
  selected: boolean
): void {
  const r = Math.min(rect.width, rect.height) / 2;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  page.drawCircle({
    x: cx,
    y: cy,
    size: r,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.25, 0.28, 0.32),
    borderWidth: 1,
  });
  if (selected) {
    page.drawCircle({
      x: cx,
      y: cy,
      size: Math.max(1.5, r * 0.48),
      color: rgb(0.08, 0.12, 0.2),
    });
  }
}

function drawFallbackSignatureBox(
  page: PDFPage,
  font: PDFFont,
  rect: { x: number; y: number; width: number; height: number },
  signerName: string,
  reason: string
): void {
  const parts = [signerName ? `Signed by: ${signerName}` : 'Signature Appearance'];
  if (reason) parts.push(`(${reason})`);
  drawFallbackTextBox(page, font, rect, parts.join(' '), {
    borderColor: [0.35, 0.42, 0.58],
    fillColor: [0.95, 0.97, 1.0],
    fillOpacity: 0.92,
    fontSize: 9,
  });
}

function drawFallbackNonWidgetAnnotation(
  page: PDFPage,
  font: PDFFont,
  subtype: string,
  annotDict: PDFDict,
  rect: { x: number; y: number; width: number; height: number }
): void {
  const cArr = annotDict.lookupMaybe(PDFName.of('C'), PDFArray);
  const icArr = annotDict.lookupMaybe(PDFName.of('IC'), PDFArray);
  const caObj = annotDict.lookupMaybe(PDFName.of('CA'), PDFNumber);
  const opacity = caObj ? Math.min(1, Math.max(0.1, caObj.asNumber())) : undefined;
  const stroke = parseColorFromPdfArray(cArr, subtype === 'Highlight' ? [1, 0.92, 0.2] : [0.82, 0.22, 0.22]);
  const contents = decodePdfTextObject(annotDict.get(PDFName.of('Contents')));

  switch (subtype) {
    case 'Highlight': {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        color: rgb(stroke[0], stroke[1], stroke[2]),
        opacity: opacity ?? 0.35,
      });
      break;
    }

    case 'Underline':
    case 'Squiggly': {
      page.drawLine({
        start: { x: rect.x, y: rect.y + 1.5 },
        end: { x: rect.x + rect.width, y: rect.y + 1.5 },
        thickness: 1.5,
        color: rgb(stroke[0], stroke[1], stroke[2]),
        opacity: opacity ?? 0.95,
      });
      break;
    }

    case 'StrikeOut': {
      page.drawLine({
        start: { x: rect.x, y: rect.y + rect.height / 2 },
        end: { x: rect.x + rect.width, y: rect.y + rect.height / 2 },
        thickness: 1.5,
        color: rgb(stroke[0], stroke[1], stroke[2]),
        opacity: opacity ?? 0.95,
      });
      break;
    }

    case 'Square': {
      const fill = icArr ? parseColorFromPdfArray(icArr) : undefined;
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        borderColor: rgb(stroke[0], stroke[1], stroke[2]),
        borderWidth: 1.5,
        ...(fill ? { color: rgb(fill[0], fill[1], fill[2]), opacity: opacity ?? 0.25 } : {}),
      });
      break;
    }

    case 'Circle': {
      const fill = icArr ? parseColorFromPdfArray(icArr) : undefined;
      page.drawEllipse({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        xScale: rect.width / 2,
        yScale: rect.height / 2,
        borderColor: rgb(stroke[0], stroke[1], stroke[2]),
        borderWidth: 1.5,
        ...(fill ? { color: rgb(fill[0], fill[1], fill[2]), opacity: opacity ?? 0.25 } : {}),
      });
      break;
    }

    case 'Line': {
      const lineArr = annotDict.lookupMaybe(PDFName.of('L'), PDFArray);
      let x1 = rect.x;
      let y1 = rect.y;
      let x2 = rect.x + rect.width;
      let y2 = rect.y + rect.height;
      if (lineArr && lineArr.size() >= 4) {
        const nums = [0, 1, 2, 3].map((idx) => {
          const n = lineArr.get(idx);
          return n instanceof PDFNumber ? n.asNumber() : 0;
        });
        [x1, y1, x2, y2] = nums;
      }
      page.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        thickness: 1.75,
        color: rgb(stroke[0], stroke[1], stroke[2]),
        opacity: opacity ?? 1,
      });
      break;
    }

    case 'Ink': {
      const inkList = annotDict.lookupMaybe(PDFName.of('InkList'), PDFArray);
      let drewAny = false;
      if (inkList) {
        for (let i = 0; i < inkList.size(); i++) {
          const strokeArr = inkList.lookupMaybe(i, PDFArray);
          if (!strokeArr || strokeArr.size() < 4) continue;
          for (let j = 0; j + 3 < strokeArr.size(); j += 2) {
            const x1 = strokeArr.get(j);
            const y1 = strokeArr.get(j + 1);
            const x2 = strokeArr.get(j + 2);
            const y2 = strokeArr.get(j + 3);
            if (
              x1 instanceof PDFNumber &&
              y1 instanceof PDFNumber &&
              x2 instanceof PDFNumber &&
              y2 instanceof PDFNumber
            ) {
              page.drawLine({
                start: { x: x1.asNumber(), y: y1.asNumber() },
                end: { x: x2.asNumber(), y: y2.asNumber() },
                thickness: 1.75,
                color: rgb(stroke[0], stroke[1], stroke[2]),
                opacity: opacity ?? 1,
              });
              drewAny = true;
            }
          }
        }
      }
      if (!drewAny) {
        page.drawRectangle({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          borderColor: rgb(stroke[0], stroke[1], stroke[2]),
          borderWidth: 1,
        });
      }
      break;
    }

    case 'Stamp': {
      const stampName = annotDict.lookupMaybe(PDFName.of('Name'), PDFName)?.decodeText() || 'STAMP';
      const label = contents || stampName.replace(/^\//, '');
      drawFallbackTextBox(page, font, rect, label, {
        borderColor: stroke,
        fillColor: [1, 0.96, 0.96],
        fillOpacity: opacity ?? 0.85,
        fontSize: 10,
      });
      break;
    }

    case 'Text': {
      // Sticky note badge
      const badgeW = Math.max(16, Math.min(24, rect.width || 18));
      const badgeH = Math.max(16, Math.min(24, rect.height || 18));
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: badgeW,
        height: badgeH,
        color: rgb(1, 0.93, 0.55),
        borderColor: rgb(0.65, 0.5, 0.1),
        borderWidth: 1,
      });
      if (contents && rect.width > 40) {
        drawFallbackTextBox(
          page,
          font,
          { x: rect.x + badgeW + 2, y: rect.y, width: Math.max(40, rect.width - badgeW - 2), height: Math.max(badgeH, rect.height) },
          contents,
          {
            borderColor: [0.7, 0.55, 0.15],
            fillColor: [1, 0.98, 0.86],
            fontSize: 8.5,
          }
        );
      }
      break;
    }

    case 'FreeText':
    default: {
      drawFallbackTextBox(page, font, rect, contents || subtype, {
        borderColor: stroke,
        fillColor: icArr ? parseColorFromPdfArray(icArr) : [1, 1, 0.96],
        fillOpacity: opacity ?? 0.92,
        fontSize: 10,
      });
      break;
    }
  }
}

export async function flattenPdfV2(
  input: PdfDocumentInput,
  options: PdfFlattenOptions = {}
): Promise<PdfOperationResult> {
  const startTime = performance.now();
  const canonicalId = 'pdf-flatten';
  const inputByteLen = inspectByteLength(input?.bytes);
  const warnings: string[] = [];
  const limitations: string[] = [
    'Flattening bakes interactive form values and supported annotations into static page content; it does NOT sanitize or permanently redact underlying text or hidden metadata.',
  ];

  if (!input || !input.bytes || inputByteLen === 0) {
    return buildErrorResult(
      canonicalId,
      createPdfProcessingError('ERR_EMPTY_FILE', 'No PDF file was uploaded for flattening.'),
      startTime,
      inputByteLen
    );
  }

  const selected = resolveCategorySelection(options);
  const anyCategoryEnabled =
    selected.textFields ||
    selected.checkboxesAndRadios ||
    selected.dropdownsAndLists ||
    selected.annotations ||
    selected.signatureAppearances;

  if (!anyCategoryEnabled) {
    return buildErrorResult(
      canonicalId,
      createPdfProcessingError(
        'ERR_UNSUPPORTED_OPERATION',
        'Select at least one interactive element category (text fields, checkboxes/radios, dropdowns, annotations, or signature appearances) to flatten.'
      ),
      startTime,
      inputByteLen
    );
  }

  const loaded = await loadPdfDocumentV2(input, {
    password: input.password,
    preserveXFA: true,
  });

  if (!loaded.success || !loaded.document) {
    if (loaded.dispose) await loaded.dispose();
    return buildErrorResult(
      canonicalId,
      loaded.error || createPdfProcessingError('ERR_PDF_LOAD_FAILED'),
      startTime,
      inputByteLen,
      loaded.warnings || []
    );
  }

  const doc = loaded.document;
  if (loaded.warnings?.length) warnings.push(...loaded.warnings);

  try {
    const pages = doc.getPages();
    const inputPageCount = pages.length;
    const originalDims = pages.map((p) => p.getSize());
    const form = doc.getForm();
    const acroFormDict = doc.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict);
    const hasXfaFlag = form.hasXFA() || Boolean(acroFormDict?.has(PDFName.of('XFA')));
    const fields = form.getFields();

    if (hasXfaFlag && fields.length === 0) {
      return buildErrorResult(
        canonicalId,
        createPdfProcessingError(
          'ERR_XFA_UNSUPPORTED',
          'Adobe XFA dynamic XML forms were detected (/AcroForm /XFA) with no static AcroForm fields. Dynamic XFA templates and scripts cannot be flattened in browser-native PDF engines.',
          { xfaDetected: true, xfaMode: 'pure-dynamic-xfa', acroFormFieldsCount: 0 }
        ),
        startTime,
        inputByteLen,
        [
          'XFA Form Detected: This PDF relies on legacy Adobe XML Forms Architecture (XFA), which is unsupported for browser flattening.',
        ],
        [
          ...limitations,
          'Convert XFA forms to standard AcroForm or static PDF using desktop authoring software before flattening.',
        ]
      );
    }

    const unsupportedElements: PdfFlattenUnsupportedElementRecord[] = [];
    const flattenedElements: PdfFlattenedElementRecord[] = [];

    let xfaMode: 'none' | 'pure-dynamic-xfa' | 'hybrid-acroform-xfa' = 'none';
    let xfaNotice: string | undefined;
    if (hasXfaFlag) {
      xfaMode = 'hybrid-acroform-xfa';
      xfaNotice =
        'Hybrid XFA + AcroForm detected: Dynamic XFA XML scripts and layout rules cannot be executed locally and were NOT flattened; only standard static AcroForm fields and annotations were processed.';
      warnings.push(xfaNotice);
      unsupportedElements.push({
        category: 'XFA Form Template',
        subtype: 'XFA',
        reason: xfaNotice,
      });
    }

    const fallbackFont = await doc.embedFont(StandardFonts.Helvetica);

    const generatedAppearanceFields = new Set<(typeof fields)[number]>();

    // Prepare updated field appearances safely per-field without letting one Unicode field abort others
    for (const field of fields) {
      if (field instanceof PDFSignature) continue;
      try {
        if (field.needsAppearancesUpdate()) {
          field.defaultUpdateAppearances(fallbackFont);
          generatedAppearanceFields.add(field);
        }
      } catch {
        // Fallback rendering below handles fields whose text/fonts fail default WinAnsi updates
      }
    }

    let flattenedTextFields = 0;
    let flattenedCheckboxes = 0;
    let flattenedRadioGroups = 0;
    let flattenedDropdowns = 0;
    let flattenedOptionLists = 0;
    let flattenedPushButtons = 0;
    let flattenedSignatureAppearances = 0;
    let flattenedOrphanWidgets = 0;
    let flattenedAnnotations = 0;
    let preservedFieldsCount = 0;
    let detectedSignatures = 0;
    let preservedSignatures = 0;

    // 1. Process AcroForm fields selectively
    for (const field of [...fields]) {
      const fieldName = field.getName();
      let category: PdfFlattenCategory | 'pushButton' | 'unknown' = 'unknown';
      let kindLabel = 'UnknownField';

      if (field instanceof PDFTextField) {
        category = 'textFields';
        kindLabel = 'TextField';
      } else if (field instanceof PDFCheckBox) {
        category = 'checkboxesAndRadios';
        kindLabel = 'CheckBox';
      } else if (field instanceof PDFRadioGroup) {
        category = 'checkboxesAndRadios';
        kindLabel = 'RadioGroup';
      } else if (field instanceof PDFDropdown) {
        category = 'dropdownsAndLists';
        kindLabel = 'Dropdown';
      } else if (field instanceof PDFOptionList) {
        category = 'dropdownsAndLists';
        kindLabel = 'OptionList';
      } else if (field instanceof PDFSignature) {
        category = 'signatureAppearances';
        kindLabel = 'Signature';
        detectedSignatures++;
      } else if (field instanceof PDFButton) {
        category = 'pushButton';
        kindLabel = 'PushButton';
      }

      const shouldFlatten =
        category === 'textFields'
          ? selected.textFields
          : category === 'checkboxesAndRadios'
            ? selected.checkboxesAndRadios
            : category === 'dropdownsAndLists'
              ? selected.dropdownsAndLists
              : category === 'signatureAppearances'
                ? selected.signatureAppearances
                : category === 'pushButton'
                  ? selected.annotations ||
                    (selected.textFields && selected.checkboxesAndRadios && selected.dropdownsAndLists)
                  : false;

      if (!shouldFlatten || category === 'unknown') {
        preservedFieldsCount++;
        if (category === 'signatureAppearances') {
          preservedSignatures++;
        }
        if (category === 'unknown') {
          unsupportedElements.push({
            category: 'AcroForm Field',
            name: fieldName,
            subtype: kindLabel,
            reason: `Unsupported or unrecognized AcroForm field type (${kindLabel}) was preserved.`,
          });
        }
        continue;
      }

      const widgets = field.acroField.getWidgets();
      let preferredRadioOrCheckState: PDFName | undefined;
      if (field instanceof PDFCheckBox || field instanceof PDFRadioGroup) {
        const val = field.acroField.getValue();
        if (val instanceof PDFName) {
          preferredRadioOrCheckState = val;
        }
      }

      let anyWidgetHandled = false;
      for (const widget of widgets) {
        const pageInfo = findWidgetPageFallback(doc, widget);
        if (!pageInfo) continue;

        const rect = widget.getRectangle();
        const widgetState = widget.getAppearanceState() || preferredRadioOrCheckState;
        const apRef = resolveAppearanceStreamRef(doc, widget.dict, widgetState);

        let method: PdfFlattenedElementRecord['method'] = 'appearance-stream';
        let rendered = false;

        if (apRef) {
          rendered = stampAppearanceXObjectOntoPage(doc, pageInfo.page, rect, apRef);
          if (rendered && generatedAppearanceFields.has(field)) {
            method = 'generated-appearance';
          }
        }

        if (!rendered) {
          method = 'fallback-vector';
          if (field instanceof PDFTextField) {
            drawFallbackTextBox(pageInfo.page, fallbackFont, rect, field.getText() || '');
            rendered = true;
          } else if (field instanceof PDFCheckBox) {
            drawFallbackCheckBox(pageInfo.page, rect, field.isChecked());
            rendered = true;
          } else if (field instanceof PDFRadioGroup) {
            const onVal = widget.getOnValue();
            const selName = field.acroField.getValue();
            const isSelected = Boolean(onVal && selName && onVal === selName);
            drawFallbackRadioButton(pageInfo.page, rect, isSelected);
            rendered = true;
          } else if (field instanceof PDFDropdown) {
            const selectedOpts = field.getSelected();
            drawFallbackTextBox(pageInfo.page, fallbackFont, rect, selectedOpts.join(', '));
            rendered = true;
          } else if (field instanceof PDFOptionList) {
            const selectedOpts = field.getSelected();
            drawFallbackTextBox(pageInfo.page, fallbackFont, rect, selectedOpts.join(', '));
            rendered = true;
          } else if (field instanceof PDFSignature) {
            const vDict = field.acroField.dict.lookupMaybe(PDFName.of('V'), PDFDict);
            const signerName = vDict ? decodePdfTextObject(vDict.get(PDFName.of('Name'))) : '';
            const reason = vDict ? decodePdfTextObject(vDict.get(PDFName.of('Reason'))) : '';
            drawFallbackSignatureBox(pageInfo.page, fallbackFont, rect, signerName, reason);
            rendered = true;
          } else if (field instanceof PDFButton) {
            const mk = widget.dict.lookupMaybe(PDFName.of('MK'), PDFDict);
            const caption = mk ? decodePdfTextObject(mk.get(PDFName.of('CA'))) : fieldName;
            drawFallbackTextBox(pageInfo.page, fallbackFont, rect, caption || fieldName, {
              fillColor: [0.92, 0.94, 0.97],
              borderColor: [0.4, 0.45, 0.52],
            });
            rendered = true;
          }
        }

        if (rendered) {
          anyWidgetHandled = true;
          flattenedElements.push({
            category,
            kind: kindLabel,
            name: fieldName,
            subtype: 'Widget',
            pageNumber: pageInfo.pageNumber,
            method,
          });
        }
      }

      if (anyWidgetHandled || widgets.length === 0) {
        form.removeField(field);
        if (field instanceof PDFTextField) flattenedTextFields++;
        else if (field instanceof PDFCheckBox) flattenedCheckboxes++;
        else if (field instanceof PDFRadioGroup) flattenedRadioGroups++;
        else if (field instanceof PDFDropdown) flattenedDropdowns++;
        else if (field instanceof PDFOptionList) flattenedOptionLists++;
        else if (field instanceof PDFSignature) flattenedSignatureAppearances++;
        else if (field instanceof PDFButton) flattenedPushButtons++;
      } else {
        preservedFieldsCount++;
      }
    }

    // 2. Scan remaining page annotations for orphan Widgets AND non-widget annotations
    let preservedAnnotationsCount = 0;
    const popupRefsToRemovePerPage = new Map<number, Set<PDFRef>>();

    for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
      const page = pages[pageIdx];
      const pageNumber = pageIdx + 1;
      const annots = page.node.Annots();
      if (!annots) continue;

      const refsToRemove: PDFRef[] = [];
      const popupSet = new Set<PDFRef>();
      popupRefsToRemovePerPage.set(pageIdx, popupSet);

      for (let i = 0; i < annots.size(); i++) {
        const annotEntry = annots.get(i);
        const annotDict = doc.context.lookup(annotEntry);
        if (!(annotDict instanceof PDFDict)) continue;

        const subtypeName = annotDict.lookupMaybe(PDFName.of('Subtype'), PDFName);
        const subtype = subtypeName ? subtypeName.decodeText().replace(/^\//, '') : 'Unknown';
        const annotRef = annotEntry instanceof PDFRef ? annotEntry : doc.context.getObjectRef(annotDict);

        if (subtype === 'Popup') {
          // Will be removed automatically if its parent markup annotation was flattened
          continue;
        }

        if (subtype === 'Widget') {
          // Orphan widget not in AcroForm.Fields
          const ftName = annotDict.lookupMaybe(PDFName.of('FT'), PDFName);
          const ft = ftName ? ftName.decodeText().replace(/^\//, '') : '';
          let orphanCategory: PdfFlattenCategory | 'unknown' = 'unknown';
          if (ft === 'Tx') orphanCategory = 'textFields';
          else if (ft === 'Btn') orphanCategory = 'checkboxesAndRadios';
          else if (ft === 'Ch') orphanCategory = 'dropdownsAndLists';
          else if (ft === 'Sig') {
            orphanCategory = 'signatureAppearances';
            detectedSignatures++;
          } else if (selected.annotations) {
            orphanCategory = 'annotations';
          }

          const shouldFlattenOrphan =
            orphanCategory !== 'unknown' ? selected[orphanCategory] : selected.annotations;

          if (!shouldFlattenOrphan) {
            preservedAnnotationsCount++;
            if (ft === 'Sig') preservedSignatures++;
            continue;
          }

          const widget = PDFWidgetAnnotation.fromDict(annotDict);
          const rect = widget.getRectangle();
          const state = widget.getAppearanceState();
          const apRef = resolveAppearanceStreamRef(doc, annotDict, state);

          let rendered = false;
          let method: PdfFlattenedElementRecord['method'] = 'appearance-stream';
          if (apRef) {
            rendered = stampAppearanceXObjectOntoPage(doc, page, rect, apRef);
          }
          if (!rendered) {
            method = 'fallback-vector';
            if (ft === 'Sig') {
              const vDict = annotDict.lookupMaybe(PDFName.of('V'), PDFDict);
              const signerName = vDict ? decodePdfTextObject(vDict.get(PDFName.of('Name'))) : '';
              const reason = vDict ? decodePdfTextObject(vDict.get(PDFName.of('Reason'))) : '';
              drawFallbackSignatureBox(page, fallbackFont, rect, signerName, reason);
              rendered = true;
            } else {
              const val = decodePdfTextObject(annotDict.get(PDFName.of('V')));
              drawFallbackTextBox(page, fallbackFont, rect, val);
              rendered = true;
            }
          }

          if (rendered && annotRef) {
            refsToRemove.push(annotRef);
            flattenedOrphanWidgets++;
            if (ft === 'Sig') flattenedSignatureAppearances++;
            flattenedElements.push({
              category: orphanCategory === 'unknown' ? 'annotations' : orphanCategory,
              kind: ft === 'Sig' ? 'OrphanSignatureWidget' : 'OrphanWidget',
              subtype: 'Widget',
              pageNumber,
              method,
            });
          } else {
            preservedAnnotationsCount++;
          }
          continue;
        }

        // Non-widget annotations
        if (!SUPPORTED_NON_WIDGET_ANNOTATION_SUBTYPES.has(subtype)) {
          preservedAnnotationsCount++;
          unsupportedElements.push({
            category: 'Annotation',
            name: decodePdfTextObject(annotDict.get(PDFName.of('T'))) || undefined,
            subtype,
            pageNumber,
            reason:
              UNSUPPORTED_ANNOTATION_REASONS[subtype] ||
              `Annotation subtype /${subtype} is not supported for flattening and was preserved.`,
          });
          continue;
        }

        if (!selected.annotations) {
          preservedAnnotationsCount++;
          continue;
        }

        const rectArr = annotDict.lookupMaybe(PDFName.of('Rect'), PDFArray);
        const rect = parseRectFromPdfArray(rectArr);
        if (!rect || rect.width <= 0 || rect.height <= 0) {
          preservedAnnotationsCount++;
          unsupportedElements.push({
            category: 'Annotation',
            subtype,
            pageNumber,
            reason: `Annotation /${subtype} has invalid or zero-area bounding rectangle and was preserved.`,
          });
          continue;
        }

        const apRef = resolveAppearanceStreamRef(doc, annotDict);
        let rendered = false;
        let method: PdfFlattenedElementRecord['method'] = 'appearance-stream';

        if (apRef) {
          rendered = stampAppearanceXObjectOntoPage(doc, page, rect, apRef);
        }
        if (!rendered) {
          method = 'fallback-vector';
          drawFallbackNonWidgetAnnotation(page, fallbackFont, subtype, annotDict, rect);
          rendered = true;
        }

        if (rendered && annotRef) {
          refsToRemove.push(annotRef);
          const popupRef = annotDict.get(PDFName.of('Popup'));
          if (popupRef instanceof PDFRef) {
            popupSet.add(popupRef);
          }
          flattenedAnnotations++;
          flattenedElements.push({
            category: 'annotations',
            kind: subtype,
            name: decodePdfTextObject(annotDict.get(PDFName.of('T'))) || undefined,
            subtype,
            pageNumber,
            method,
          });
        } else {
          preservedAnnotationsCount++;
        }
      }

      for (const ref of refsToRemove) {
        page.node.removeAnnot(ref);
      }
      for (const popupRef of popupSet) {
        page.node.removeAnnot(popupRef);
      }

      // Clean empty /Annots array to avoid dangling empty entries
      const remainingAnnots = page.node.Annots();
      if (remainingAnnots && remainingAnnots.size() === 0) {
        page.node.delete(PDFName.of('Annots'));
      }
    }

    // 3. Clean up AcroForm metadata when fields are flattened
    const remainingFieldsAfter = form.getFields();
    if (acroFormDict) {
      if (flattenedSignatureAppearances > 0 && preservedSignatures === 0) {
        acroFormDict.delete(PDFName.of('SigFlags'));
      }
      if (remainingFieldsAfter.length === 0) {
        acroFormDict.delete(PDFName.of('NeedAppearances'));
        if (!hasXfaFlag) {
          doc.catalog.delete(PDFName.of('AcroForm'));
        }
      } else {
        acroFormDict.set(PDFName.of('NeedAppearances'), PDFBool.False);
      }
    }

    // Warnings for digital signatures & non-redaction
    let signatureWarningIssued = false;
    if (detectedSignatures > 0) {
      signatureWarningIssued = true;
      if (flattenedSignatureAppearances > 0) {
        warnings.push(
          `DIGITAL SIGNATURE INVALIDATION WARNING: ${flattenedSignatureAppearances} digital signature appearance(s) were flattened into static visual graphics. Cryptographic signature dictionaries were removed and signature validity is NOT preserved.`
        );
      } else {
        warnings.push(
          `Digital Signature Notice: ${detectedSignatures} signature field(s) were detected and left unflattened. Note that modifying other PDF structures or saving a new copy can still affect document-wide cryptographic signatures.`
        );
      }
    }

    if (unsupportedElements.length > 0) {
      warnings.push(
        `${unsupportedElements.length} unsupported or non-visual interactive element(s) were preserved instead of being silently discarded.`
      );
    }

    limitations.push(
      'Cryptographic digital signatures cannot remain valid after converting signature widgets into static graphics.'
    );
    if (unsupportedElements.some((u) => u.subtype === 'Link')) {
      limitations.push(
        'Hyperlink (/Link) and multimedia/file-attachment annotations are preserved rather than flattened.'
      );
    }

    // 4. Serialize & run PDF.js integrity check
    const { bytes: outputBytes, integrity } = await serializeAndVerifyPdfV2(
      doc,
      { useObjectStreams: false },
      { expectedPageCount: inputPageCount, verifyWithPdfJs: true }
    );

    if (!integrity.isValid || integrity.error) {
      return buildErrorResult(
        canonicalId,
        integrity.error ||
          createPdfProcessingError('ERR_OUTPUT_INTEGRITY', 'Flattened PDF failed output integrity checks.'),
        startTime,
        inputByteLen,
        warnings,
        limitations
      );
    }

    // 5. Dual Reopen Verification (@cantoo/pdf-lib + PDF.js text/annotations/dimensions)
    let remainingInteractiveFieldsCount = remainingFieldsAfter.length;
    let verifiedWithPdfLib = false;
    let dimensionsPreserved = true;

    try {
      const reopenedLib = await PDFDocument.load(outputBytes, {
        ignoreEncryption: true,
        preserveXFA: true,
      });
      const reopenedForm = reopenedLib.getForm();
      remainingInteractiveFieldsCount = reopenedForm.getFields().length;
      const reopenedPages = reopenedLib.getPages();
      if (reopenedPages.length !== inputPageCount) {
        dimensionsPreserved = false;
      } else {
        for (let i = 0; i < reopenedPages.length; i++) {
          const s = reopenedPages[i].getSize();
          if (
            Math.abs(s.width - originalDims[i].width) > 0.5 ||
            Math.abs(s.height - originalDims[i].height) > 0.5
          ) {
            dimensionsPreserved = false;
            break;
          }
        }
      }
      verifiedWithPdfLib = true;
    } catch {
      verifiedWithPdfLib = false;
    }

    let remainingAnnotationsCount = 0;
    let preservedTextPageCount = 0;
    let extractedTextSampleLength = 0;
    let verifiedWithPdfJs = false;

    try {
      const pdfJsSession = await openManagedPdfDocument(outputBytes);
      try {
        for (let p = 1; p <= pdfJsSession.pdfDoc.numPages; p++) {
          const pdfJsPage = await pdfJsSession.pdfDoc.getPage(p);
          const textContent = await pdfJsPage.getTextContent();
          const pageText = (textContent.items as Array<{ str?: string }>)
            .map((it) => it.str || '')
            .join(' ')
            .trim();
          if (pageText.length > 0) {
            preservedTextPageCount++;
            extractedTextSampleLength += pageText.length;
          }
          const annots = await pdfJsPage.getAnnotations();
          remainingAnnotationsCount += annots.length;
          if (typeof pdfJsPage.cleanup === 'function') {
            await pdfJsPage.cleanup();
          }
        }
        verifiedWithPdfJs = true;
      } finally {
        await pdfJsSession.dispose();
      }
    } catch {
      verifiedWithPdfJs = false;
    }

    const totalFlattened = flattenedElements.length;
    const baseName = stripPdfExtension(input.fileName, 'document');
    const outFileName = options.outputFileName || `${baseName}_flattened.pdf`;

    const primaryFile: PdfOutputFile = {
      fileName: outFileName,
      bytes: outputBytes,
      byteLength: outputBytes.byteLength,
      mimeType: 'application/pdf',
    };

    const details: PdfFlattenDetails = {
      canonicalId: 'pdf-flatten',
      inputPageCount,
      outputPageCount: inputPageCount,
      selectedCategories: selected,
      xfa: {
        detected: hasXfaFlag,
        mode: xfaMode,
        notice: xfaNotice,
      },
      signatures: {
        detectedCount: detectedSignatures,
        flattenedCount: flattenedSignatureAppearances,
        preservedCount: preservedSignatures,
        cryptographicValidityWarningIssued: signatureWarningIssued,
      },
      counts: {
        totalAcroFormFields: fields.length,
        flattenedTextFields,
        flattenedCheckboxes,
        flattenedRadioGroups,
        flattenedDropdowns,
        flattenedOptionLists,
        flattenedPushButtons,
        flattenedSignatureAppearances,
        flattenedOrphanWidgets,
        flattenedAnnotations,
        preservedFieldsCount,
        preservedAnnotationsCount,
        unsupportedElementsCount: unsupportedElements.length,
      },
      flattenedElements,
      unsupportedElements,
      reopenVerification: {
        verifiedWithPdfLib,
        verifiedWithPdfJs,
        remainingInteractiveFieldsCount,
        remainingAnnotationsCount,
        preservedTextPageCount,
        extractedTextSampleLength,
        dimensionsPreserved,
      },
      securityNote:
        'PDF Flatten is NOT secure redaction. It converts selected interactive fields and annotations into static page graphics while leaving original document text, streams, and metadata intact.',
    };

    const summary =
      totalFlattened > 0
        ? `Flattened ${totalFlattened} interactive element(s) across ${inputPageCount} page(s) into permanent page content. Remaining interactive AcroForm fields: ${remainingInteractiveFieldsCount}.`
        : `Inspected ${inputPageCount} page(s): no matching interactive elements required flattening (remaining AcroForm fields: ${remainingInteractiveFieldsCount}).`;

    return {
      status: 'SUCCESS',
      resolvedCanonicalId: canonicalId,
      primaryFile,
      outputFiles: [primaryFile],
      outputBytes,
      summary,
      metrics: {
        inputBytes: inputByteLen,
        outputBytes: outputBytes.byteLength,
        inputPageCount,
        outputPageCount: inputPageCount,
        durationMs: Math.round((performance.now() - startTime) * 100) / 100,
      },
      warnings,
      limitations,
      details: {
        flatten: details,
      },
    };
  } catch (err: unknown) {
    const procErr = normalizeCaughtPdfError(err, {
      hadPassword: Boolean(input.password),
      phase: 'execute',
    });
    return buildErrorResult(canonicalId, procErr, startTime, inputByteLen, warnings, limitations);
  } finally {
    if (loaded.dispose) await loaded.dispose();
  }
}

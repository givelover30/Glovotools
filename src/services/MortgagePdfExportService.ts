import type { jsPDF as JsPdfInstance } from 'jspdf';
import type { Language } from '../i18n/translations.ts';
import type {
  DownloadPdfResult,
  PrintableReportData
} from './DownloadPdfService.ts';

const UNICODE_REPLACEMENTS: Record<string, string> = {
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
  '\u00D7': 'x',
  '\u00F7': '/',
  '\u2022': '-',
  '\u00B7': ' | ',
  '\u2026': '...',
  '\u2018': "'",
  '\u2019': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u00A0': ' ',
  '\u2009': ' ',
  '\u202F': ' ',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u2260': '!=',
  '\u2248': '~=',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2194': '<->',
  '\u2713': '[OK]',
  '\u2714': '[OK]',
  '\u221E': 'inf',
  '\u221A': 'sqrt',
  '\u03C0': 'pi',
  '\u03C1': 'rho',
  '\u03BC': 'u',
  '\u0394': 'Delta',
  '\u03A3': 'Sum',
  '\u03B8': 'theta',
  '\u03A9': 'Ohm',
  '\u20B9': 'INR ',
  '\u20A9': 'KRW ',
  '\u20BD': 'RUB ',
  '\u20BA': 'TRY ',
  '\u20B1': 'PHP ',
  '\u0E3F': 'THB ',
  '\u20AB': 'VND ',
  '\u00B2': '^2',
  '\u00B3': '^3',
  '\u2070': '^0',
  '\u00B9': '^1'
};

export function sanitizePdfText(raw: string): string {
  if (!raw) return '';
  let out = raw.replace(/\r\n/g, '\n').replace(/\t/g, '  ');
  for (const [key, replacement] of Object.entries(UNICODE_REPLACEMENTS)) {
    if (out.includes(key)) {
      out = out.split(key).join(replacement);
    }
  }
  let safe = '';
  for (let i = 0; i < out.length; i++) {
    const code = out.charCodeAt(i);
    if (
      code === 10 ||
      (code >= 32 && code <= 126) ||
      (code >= 160 && code <= 255) ||
      code === 0x20ac
    ) {
      safe += out[i];
    } else if (code >= 0x0100) {
      const decomposed = out[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (decomposed === 'ł') safe += 'l';
      else if (decomposed === 'Ł') safe += 'L';
      else if (
        decomposed &&
        decomposed.charCodeAt(0) >= 32 &&
        decomposed.charCodeAt(0) <= 126
      ) {
        safe += decomposed[0];
      }
    }
  }
  return safe.replace(/[ ]{2,}/g, ' ').trim();
}

interface RasterizedChartResult {
  dataUrl: string;
  width: number;
  height: number;
}

function parsePngDimensionsFromDataUrl(dataUrl: string): { width: number; height: number } | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const base64 = dataUrl.slice(commaIdx + 1);
    const binary = atob(base64.slice(0, 64));
    if (binary.length < 24) return null;
    // PNG signature check (89 50 4E 47) + IHDR width/height at bytes 16..23
    if (
      binary.charCodeAt(0) === 0x89 &&
      binary.charCodeAt(1) === 0x50 &&
      binary.charCodeAt(2) === 0x4e &&
      binary.charCodeAt(3) === 0x47
    ) {
      const w =
        (binary.charCodeAt(16) << 24) |
        (binary.charCodeAt(17) << 16) |
        (binary.charCodeAt(18) << 8) |
        binary.charCodeAt(19);
      const h =
        (binary.charCodeAt(20) << 24) |
        (binary.charCodeAt(21) << 16) |
        (binary.charCodeAt(22) << 8) |
        binary.charCodeAt(23);
      if (w > 0 && h > 0) return { width: w, height: h };
    }
    return null;
  } catch {
    return null;
  }
}

async function rasterizeSvgToPngDataUrl(
  svgMarkup: string,
  width: number,
  height: number
): Promise<RasterizedChartResult | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const targetW = Math.max(240, Math.min(900, Math.round(width || 540)));
  const targetH = Math.max(120, Math.min(540, Math.round(height || 240)));
  const scale = 2;

  let preparedSvg = svgMarkup.trim();
  if (!preparedSvg.includes('xmlns=')) {
    preparedSvg = preparedSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  preparedSvg = preparedSvg.replace(/currentColor/g, '#334155');

  return new Promise((resolve) => {
    const svgBlob = new Blob([preparedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    const finish = (result: RasterizedChartResult | null) => {
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeout = window.setTimeout(() => finish(null), 2500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW * scale;
        canvas.height = targetH * scale;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        finish({
          dataUrl: canvas.toDataURL('image/png'),
          width: targetW,
          height: targetH
        });
      } catch {
        finish(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      finish(null);
    };

    img.src = url;
  });
}

function isMostlyNumericColumn(rows: string[][], colIdx: number): boolean {
  let numericHits = 0;
  let total = 0;
  const sampleLimit = Math.min(rows.length, 12);
  for (let i = 0; i < sampleLimit; i++) {
    const cell = (rows[i]?.[colIdx] || '').trim();
    if (!cell) continue;
    total++;
    if (/^[\s$€£¥₹+\-.,0-9%()/A-Za-z]{0,4}[\s$€£¥₹+\-.,0-9%()/]+$/.test(cell) && /\d/.test(cell)) {
      numericHits++;
    }
  }
  return total > 0 && numericHits / total >= 0.7;
}

type RgbTuple = readonly [number, number, number];

const PALETTE = {
  white: [255, 255, 255] as RgbTuple,
  inkPrimary: [15, 23, 42] as RgbTuple,
  inkSecondary: [51, 65, 85] as RgbTuple,
  inkMuted: [100, 116, 139] as RgbTuple,
  borderMain: [203, 213, 225] as RgbTuple,
  borderSubtle: [226, 232, 240] as RgbTuple,
  borderStrong: [148, 163, 184] as RgbTuple,
  surfaceSubtle: [248, 250, 252] as RgbTuple,
  tableHeaderBg: [241, 245, 249] as RgbTuple,
  brandGreen: [21, 155, 105] as RgbTuple,
  resultBg: [240, 253, 244] as RgbTuple,
  resultBorder: [134, 239, 172] as RgbTuple,
  resultText: [6, 78, 59] as RgbTuple,
  resultSubtext: [6, 95, 70] as RgbTuple,
  resultAccent: [4, 120, 87] as RgbTuple,
  resultBadgeBg: [220, 252, 231] as RgbTuple
};

type FontKind = 'regular' | 'bold' | 'mono' | 'monoBold';

function applyFont(doc: JsPdfInstance, kind: FontKind, size: number) {
  switch (kind) {
    case 'bold':
      doc.setFont('helvetica', 'bold');
      break;
    case 'mono':
      doc.setFont('courier', 'normal');
      break;
    case 'monoBold':
      doc.setFont('courier', 'bold');
      break;
    default:
      doc.setFont('helvetica', 'normal');
      break;
  }
  doc.setFontSize(size);
}

function measureTextWidth(
  doc: JsPdfInstance,
  text: string,
  kind: FontKind,
  size: number
): number {
  applyFont(doc, kind, size);
  return doc.getTextWidth(text);
}

function wrapTextLines(
  doc: JsPdfInstance,
  text: string,
  kind: FontKind,
  size: number,
  maxWidth: number
): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];

  applyFont(doc, kind, size);
  const paragraphs = clean.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const split = doc.splitTextToSize(trimmed, maxWidth);
    if (Array.isArray(split)) {
      for (const line of split) {
        result.push(String(line));
      }
    } else {
      result.push(String(split));
    }
  }

  return result;
}

function truncateText(
  doc: JsPdfInstance,
  raw: string,
  kind: FontKind,
  size: number,
  maxWidth: number,
  ellipsis = '...'
): string {
  let clean = sanitizePdfText(raw);
  if (!clean) return '';
  if (measureTextWidth(doc, clean, kind, size) <= maxWidth) return clean;
  while (
    clean.length > 2 &&
    measureTextWidth(doc, clean + ellipsis, kind, size) > maxWidth
  ) {
    clean = clean.slice(0, -1);
  }
  return clean + ellipsis;
}

function isMortgageOrFinancialReport(data: PrintableReportData): boolean {
  const haystack = `${data.calculatorName} ${data.categoryLine} ${data.subtitle}`.toLowerCase();
  return /mortgage|loan|refinance|heloc|amortization|apr|emi|debt|home|borrow|payment|hipoteca|pr[eé]stamo|empr[eé]stimo/.test(
    haystack
  );
}

const DISCLAIMER_BY_LANGUAGE: Partial<Record<Language, { title: string; body: string }>> = {
  es: {
    title: 'Aviso Financiero',
    body: 'Solo para fines informativos y de planificación. Los cálculos y tablas de amortización son estimaciones basadas en los datos ingresados y no constituyen una oferta de préstamo ni asesoramiento financiero.'
  },
  pt: {
    title: 'Aviso Financeiro',
    body: 'Apenas para fins informativos e de planejamento. Os cálculos e tabelas de amortização são estimativas baseadas nos valores informados e não constituem oferta de crédito ou aconselhamento financeiro.'
  },
  'pt-BR': {
    title: 'Aviso Financeiro',
    body: 'Apenas para fins informativos e de planejamento. Os cálculos e tabelas de amortização são estimativas baseadas nos valores informados e não constituem oferta de crédito ou aconselhamento financeiro.'
  },
  fr: {
    title: 'Avertissement Financier',
    body: 'À titre informatif uniquement. Les calculs et tableaux d\'amortissement sont des estimations basées sur vos paramètres et ne constituent pas une offre de prêt ni un conseil financier.'
  },
  de: {
    title: 'Finanzhinweis',
    body: 'Nur zu Informations- und Planungszwecken. Berechnungen und Tilgungspläne sind Schätzungen auf Basis Ihrer Eingaben und stellen kein Kreditangebot oder eine Finanzberatung dar.'
  },
  it: {
    title: 'Avviso Finanziario',
    body: 'Solo a scopo informativo e di pianificazione. I calcoli e i piani di ammortamento sono stime basate sui dati inseriti e non costituiscono un\'offerta di mutuo o consulenza finanziaria.'
  },
  pl: {
    title: 'Nota Finansowa',
    body: 'Wyłącznie do celów informacyjnych i planistycznych. Obliczenia oraz harmonogramy spłat są szacunkami opartymi na wprowadzonych danych i nie stanowią oferty kredytowej ani porady finansowej.'
  }
};

function getDisclaimerText(language: Language): { title: string; body: string } {
  return (
    DISCLAIMER_BY_LANGUAGE[language] || {
      title: 'Financial Estimate Notice',
      body: 'For informational and planning purposes only. Calculations and amortization schedules are estimates based on your entered assumptions and do not constitute a loan offer, APR commitment, or financial advice.'
    }
  );
}

/**
 * Glovotools MortgagePdfExportService
 *
 * Uses `jsPDF` to render a branded, multi-page PDF calculation report featuring
 * Glovotools emblem & wordmark, structured inputs, highlighted primary result KPI,
 * secondary metric cards, breakdown table, HiDPI embedded charts, full multi-page
 * amortization schedules with repeating column headers, and Page X of Y footers.
 */
export const MortgagePdfExportService = {
  /**
   * Builds a clean, standardized PDF filename:
   * Glovotools_Loan_Mortgage_Calculator_2026-11-28.pdf
   */
  buildFileName(calculatorName: string, date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStamp = `${year}-${month}-${day}`;

    const cleanName = calculatorName
      .replace(/&/g, ' ')
      .replace(/[^a-zA-Z0-9\s]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join('_')
      .slice(0, 64);

    return `Glovotools_${cleanName || 'Calculation_Report'}_${dateStamp}.pdf`;
  },

  /**
   * Generates a multi-page branded PDF document using `jsPDF`.
   */
  async generatePdfBytes(data: PrintableReportData): Promise<Uint8Array> {
    const { jsPDF } = await import('jspdf');

    const isWideReport = data.tables.some((t) => {
      const colCount = Math.max(
        t.headers.length,
        t.rows.reduce((max, r) => Math.max(max, r.length), 0)
      );
      return (
        colCount >= 7 ||
        /mbs|mortgage-backed|cpr|psa|amortization schedule|scenario comparison/i.test(
          data.calculatorName + ' ' + (t.title || '')
        )
      );
    });

    const orientation = isWideReport ? 'landscape' : 'portrait';
    const PAGE_W = orientation === 'landscape' ? 792 : 612;
    const PAGE_H = orientation === 'landscape' ? 612 : 792;
    const MARGIN_X = 44;
    const MARGIN_TOP = 42;
    const MARGIN_BOTTOM = 54;
    const CONTENT_W = PAGE_W - MARGIN_X * 2;

    const doc = new jsPDF({
      orientation,
      unit: 'pt',
      format: 'letter',
      compress: true
    });

    doc.setProperties({
      title: `${sanitizePdfText(data.calculatorName)} - Glovotools`,
      author: 'Glovotools',
      creator: 'Glovotools MortgagePdfExportService (jsPDF)',
      subject: sanitizePdfText(data.categoryLine || 'Mortgage & Financial Calculation Report')
    });

    let cursorY = MARGIN_TOP;

    const drawTopPageStripe = (thickness: number) => {
      doc.setFillColor(...PALETTE.brandGreen);
      doc.rect(0, 0, PAGE_W, thickness, 'F');
    };

    const startNewPage = () => {
      doc.addPage('letter', orientation);
      drawTopPageStripe(3);
      cursorY = MARGIN_TOP;
    };

    const ensureSpace = (neededHeight: number) => {
      if (cursorY + neededHeight > PAGE_H - MARGIN_BOTTOM) {
        startNewPage();
      }
    };

    const drawText = (
      text: string,
      x: number,
      y: number,
      opts: {
        kind?: FontKind;
        size?: number;
        color?: RgbTuple;
        align?: 'left' | 'right' | 'center';
      } = {}
    ) => {
      const clean = sanitizePdfText(text);
      if (!clean) return;
      const kind = opts.kind ?? 'regular';
      const size = opts.size ?? 10;
      const color = opts.color ?? PALETTE.inkPrimary;
      applyFont(doc, kind, size);
      doc.setTextColor(...color);
      doc.text(clean, x, y, opts.align ? { align: opts.align } : undefined);
    };

    // 1. Branded Glovotools Header
    drawTopPageStripe(5);

    const logoSize = 26;
    const logoX = MARGIN_X;
    const logoY = cursorY - 6;

    doc.setFillColor(...PALETTE.brandGreen);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 5, 5, 'F');

    // White calculation bars + indicator dot inside emblem
    doc.setDrawColor(...PALETTE.white);
    doc.setLineWidth(2);
    doc.line(logoX + 6.5, logoY + 8.5, logoX + 19.5, logoY + 8.5);
    doc.line(logoX + 6.5, logoY + 13.5, logoX + 14.5, logoY + 13.5);
    doc.line(logoX + 6.5, logoY + 18.5, logoX + 12, logoY + 18.5);
    doc.setFillColor(...PALETTE.white);
    doc.circle(logoX + 17.5, logoY + 17.5, 2.2, 'F');

    drawText('Glovotools', logoX + logoSize + 10, logoY + 12, {
      kind: 'bold',
      size: 14.5,
      color: PALETTE.inkPrimary
    });

    if (data.categoryLine) {
      drawText(data.categoryLine, logoX + logoSize + 10, logoY + 23.5, {
        kind: 'regular',
        size: 8.5,
        color: PALETTE.inkMuted
      });
    }

    drawText(
      sanitizePdfText(data.generatedOnLabel || 'Calculated on').toUpperCase(),
      PAGE_W - MARGIN_X,
      logoY + 10,
      { kind: 'bold', size: 7.5, color: PALETTE.inkMuted, align: 'right' }
    );
    drawText(data.timestamp, PAGE_W - MARGIN_X, logoY + 22.5, {
      kind: 'bold',
      size: 9,
      color: PALETTE.inkPrimary,
      align: 'right'
    });

    cursorY = logoY + logoSize + 18;

    const titleLines = wrapTextLines(doc, data.calculatorName, 'bold', 17, CONTENT_W);
    for (const line of titleLines) {
      drawText(line, MARGIN_X, cursorY, {
        kind: 'bold',
        size: 17,
        color: PALETTE.inkPrimary
      });
      cursorY += 21;
    }

    if (data.subtitle) {
      const subLines = wrapTextLines(doc, data.subtitle, 'regular', 9, CONTENT_W);
      for (const line of subLines) {
        drawText(line, MARGIN_X, cursorY - 2, {
          kind: 'regular',
          size: 9,
          color: PALETTE.inkMuted
        });
        cursorY += 12.5;
      }
    }

    cursorY += 3;
    doc.setDrawColor(...PALETTE.inkPrimary);
    doc.setLineWidth(1.4);
    doc.line(MARGIN_X, cursorY, PAGE_W - MARGIN_X, cursorY);
    cursorY += 16;

    // 2. Input Values Summary Card (2-column grid)
    if (data.inputs.length > 0) {
      const rowPairs = Math.ceil(data.inputs.length / 2);
      const rowH = 20;
      const boxPadY = 12;
      const headerH = 20;
      const boxH = boxPadY * 2 + headerH + rowPairs * rowH;

      ensureSpace(boxH + 10);

      const boxTop = cursorY;
      doc.setFillColor(...PALETTE.surfaceSubtle);
      doc.setDrawColor(...PALETTE.borderMain);
      doc.setLineWidth(0.85);
      doc.roundedRect(MARGIN_X, boxTop, CONTENT_W, boxH, 6, 6, 'FD');

      const innerX = MARGIN_X + 13;
      const innerW = CONTENT_W - 26;
      let innerY = boxTop + boxPadY + 8;

      drawText(
        sanitizePdfText(data.inputsHeading || 'Input Values').toUpperCase(),
        innerX,
        innerY,
        { kind: 'bold', size: 8.5, color: PALETTE.inkSecondary }
      );
      innerY += 6;

      doc.setDrawColor(...PALETTE.borderSubtle);
      doc.setLineWidth(0.6);
      doc.line(innerX, innerY, innerX + innerW, innerY);
      innerY += 15;

      const colGap = 20;
      const colW = (innerW - colGap) / 2;

      for (let i = 0; i < data.inputs.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cellX = innerX + col * (colW + colGap);
        const cellY = innerY + row * rowH;
        const item = data.inputs[i];

        const truncVal = truncateText(doc, item.value, 'monoBold', 8.8, colW * 0.56);
        const valW = measureTextWidth(doc, truncVal, 'monoBold', 8.8);
        const maxLabelW = Math.max(40, colW - valW - 10);
        const truncLbl = truncateText(doc, item.label, 'regular', 8.8, maxLabelW);

        drawText(truncLbl, cellX, cellY, {
          kind: 'regular',
          size: 8.8,
          color: PALETTE.inkSecondary
        });
        drawText(truncVal, cellX + colW, cellY, {
          kind: 'monoBold',
          size: 8.8,
          color: PALETTE.inkPrimary,
          align: 'right'
        });

        doc.setDrawColor(...PALETTE.borderSubtle);
        doc.setLineWidth(0.45);
        doc.line(cellX, cellY + 5, cellX + colW, cellY + 5);
      }

      cursorY = boxTop + boxH + 14;
    }

    // 3. Main Calculation Result Card (Emerald Branded Accent)
    if (data.primaryCard && data.primaryCard.value) {
      const pc = data.primaryCard;
      const valueText = sanitizePdfText(pc.unit ? `${pc.value} ${pc.unit}` : pc.value);
      const valFontSize =
        measureTextWidth(doc, valueText, 'monoBold', 21) > CONTENT_W - 34 ? 15.5 : 21;
      const valueLines = wrapTextLines(doc, valueText, 'monoBold', valFontSize, CONTENT_W - 32);
      const subLines = pc.subtext
        ? wrapTextLines(doc, pc.subtext, 'regular', 8.8, CONTENT_W - 32)
        : [];

      const cardH =
        22 +
        (pc.label || pc.statusBadge ? 18 : 0) +
        valueLines.length * (valFontSize + 5) +
        subLines.length * 12 +
        (subLines.length > 0 ? 4 : 0);

      ensureSpace(cardH + 10);

      const cardTop = cursorY;

      doc.setFillColor(...PALETTE.resultBg);
      doc.setDrawColor(...PALETTE.resultBorder);
      doc.setLineWidth(1.25);
      doc.roundedRect(MARGIN_X, cardTop, CONTENT_W, cardH, 7, 7, 'FD');

      // Left emerald accent bar
      doc.setFillColor(...PALETTE.brandGreen);
      doc.roundedRect(MARGIN_X, cardTop, 4, cardH, 2, 2, 'F');

      let yPos = cardTop + 18;
      if (pc.label) {
        drawText(pc.label, MARGIN_X + 16, yPos, {
          kind: 'bold',
          size: 9,
          color: PALETTE.resultSubtext
        });
      }

      if (pc.statusBadge) {
        const badgeText = sanitizePdfText(pc.statusBadge);
        const badgeW = measureTextWidth(doc, badgeText, 'bold', 8) + 14;
        const badgeX = PAGE_W - MARGIN_X - 14 - badgeW;
        doc.setFillColor(...PALETTE.resultBadgeBg);
        doc.setDrawColor(...PALETTE.resultBorder);
        doc.setLineWidth(0.6);
        doc.roundedRect(badgeX, yPos - 10.5, badgeW, 14.5, 4, 4, 'FD');
        drawText(badgeText, badgeX + 7, yPos - 0.5, {
          kind: 'bold',
          size: 8,
          color: PALETTE.resultText
        });
      }

      yPos += pc.label || pc.statusBadge ? 23 : 8;

      for (const vLine of valueLines) {
        drawText(vLine, MARGIN_X + 16, yPos, {
          kind: 'monoBold',
          size: valFontSize,
          color: PALETTE.resultText
        });
        yPos += valFontSize + 4;
      }

      if (subLines.length > 0) {
        yPos += 1;
        for (const sLine of subLines) {
          drawText(sLine, MARGIN_X + 16, yPos, {
            kind: 'regular',
            size: 8.8,
            color: PALETTE.resultSubtext
          });
          yPos += 12;
        }
      }

      cursorY = cardTop + cardH + 14;
    }

    // 4. Secondary KPI Metric Cards Grid
    if (data.metrics.length > 0) {
      const cols = data.metrics.length >= 6 ? 3 : 2;
      const gap = 10;
      const tileW = (CONTENT_W - gap * (cols - 1)) / cols;
      const rowsCount = Math.ceil(data.metrics.length / cols);

      for (let r = 0; r < rowsCount; r++) {
        const rowTiles = data.metrics.slice(r * cols, r * cols + cols);
        const hasHint = rowTiles.some((t) => Boolean(t.hint));
        const tileH = hasHint ? 54 : 44;

        ensureSpace(tileH + 8);
        const rowTop = cursorY;

        rowTiles.forEach((tile, c) => {
          const x = MARGIN_X + c * (tileW + gap);
          doc.setFillColor(...PALETTE.surfaceSubtle);
          doc.setDrawColor(...PALETTE.borderSubtle);
          doc.setLineWidth(0.8);
          doc.roundedRect(x, rowTop, tileW, tileH, 5, 5, 'FD');

          const lbl = truncateText(doc, tile.label, 'regular', 8, tileW - 18);
          drawText(lbl, x + 9, rowTop + 14, {
            kind: 'regular',
            size: 8,
            color: PALETTE.inkMuted
          });

          const rawVal = sanitizePdfText(tile.value);
          const valSize =
            measureTextWidth(doc, rawVal, 'monoBold', 11.5) > tileW - 18 ? 9.5 : 11.5;
          const val = truncateText(doc, rawVal, 'monoBold', valSize, tileW - 18);
          drawText(val, x + 9, rowTop + 30, {
            kind: 'monoBold',
            size: valSize,
            color: PALETTE.inkPrimary
          });

          if (tile.hint) {
            const hint = truncateText(doc, tile.hint, 'regular', 7.5, tileW - 18);
            drawText(hint, x + 9, rowTop + 44, {
              kind: 'regular',
              size: 7.5,
              color: PALETTE.inkMuted
            });
          }
        });

        cursorY = rowTop + tileH + 8;
      }

      cursorY += 6;
    }

    // 5. Calculation Breakdown Rows
    if (data.breakdowns.length > 0) {
      ensureSpace(34);
      drawText('CALCULATION BREAKDOWN', MARGIN_X, cursorY, {
        kind: 'bold',
        size: 8.5,
        color: PALETTE.inkSecondary
      });
      cursorY += 6;
      doc.setDrawColor(...PALETTE.borderMain);
      doc.setLineWidth(0.9);
      doc.line(MARGIN_X, cursorY, PAGE_W - MARGIN_X, cursorY);
      cursorY += 15;

      for (const item of data.breakdowns) {
        ensureSpace(20);
        const isHighlight = Boolean(item.highlight);
        const valText = truncateText(doc, item.value, 'monoBold', 9.2, CONTENT_W * 0.45);
        const valW = measureTextWidth(doc, valText, 'monoBold', 9.2);
        const lblText = truncateText(
          doc,
          item.label,
          isHighlight ? 'bold' : 'regular',
          9.2,
          CONTENT_W - valW - 16
        );

        drawText(lblText, MARGIN_X + 2, cursorY, {
          kind: isHighlight ? 'bold' : 'regular',
          size: 9.2,
          color: isHighlight ? PALETTE.inkPrimary : PALETTE.inkSecondary
        });
        drawText(valText, PAGE_W - MARGIN_X - 2, cursorY, {
          kind: 'monoBold',
          size: 9.2,
          color: isHighlight ? PALETTE.resultAccent : PALETTE.inkPrimary,
          align: 'right'
        });

        cursorY += 6;
        doc.setDrawColor(...(isHighlight ? PALETTE.borderMain : PALETTE.borderSubtle));
        doc.setLineWidth(isHighlight ? 0.8 : 0.45);
        doc.line(MARGIN_X, cursorY, PAGE_W - MARGIN_X, cursorY);
        cursorY += 13;
      }

      cursorY += 6;
    }

    // 6. Embedded Charts & Graphs (PNG & Rasterized 2x HiDPI SVG)
    for (const chart of data.charts) {
      let imageDataUrl: string | null = null;
      let naturalW = chart.width || 540;
      let naturalH = chart.height || 240;

      if (chart.pngDataUrl) {
        imageDataUrl = chart.pngDataUrl;
        const parsedDims = parsePngDimensionsFromDataUrl(chart.pngDataUrl);
        if (parsedDims) {
          naturalW = parsedDims.width;
          naturalH = parsedDims.height;
        }
      } else if (chart.svgMarkup) {
        const rasterized = await rasterizeSvgToPngDataUrl(
          chart.svgMarkup,
          chart.width,
          chart.height
        );
        if (rasterized) {
          imageDataUrl = rasterized.dataUrl;
          naturalW = rasterized.width;
          naturalH = rasterized.height;
        }
      }

      if (!imageDataUrl) continue;

      try {
        const maxImgW = CONTENT_W - 20;
        const maxImgH = 220;
        const ratio = Math.min(maxImgW / naturalW, maxImgH / naturalH, 1);
        const drawW = naturalW * ratio;
        const drawH = naturalH * ratio;
        const blockH = drawH + (chart.title ? 30 : 18);

        ensureSpace(blockH + 10);

        if (chart.title) {
          drawText(sanitizePdfText(chart.title).toUpperCase(), MARGIN_X, cursorY, {
            kind: 'bold',
            size: 8.5,
            color: PALETTE.inkSecondary
          });
          cursorY += 10;
        }

        const frameTop = cursorY;
        const frameH = drawH + 16;

        doc.setFillColor(...PALETTE.white);
        doc.setDrawColor(...PALETTE.borderMain);
        doc.setLineWidth(0.75);
        doc.roundedRect(MARGIN_X, frameTop, CONTENT_W, frameH, 6, 6, 'FD');

        doc.addImage(
          imageDataUrl,
          'PNG',
          MARGIN_X + (CONTENT_W - drawW) / 2,
          frameTop + 8,
          drawW,
          drawH
        );

        cursorY = frameTop + frameH + 14;
      } catch {
        // Ignore malformed image data without aborting PDF export
      }
    }

    // 7. Complete Amortization Schedules & Data Tables (Multi-page + Repeating Headers)
    for (const table of data.tables) {
      if (table.headers.length === 0 && table.rows.length === 0) continue;

      const colCount = Math.max(
        table.headers.length,
        table.rows.reduce((max, r) => Math.max(max, r.length), 0)
      );
      if (colCount === 0) continue;

      const weights: number[] = Array(colCount).fill(1);
      const allRows = table.rows;
      for (let c = 0; c < colCount; c++) {
        const hdrW = measureTextWidth(
          doc,
          sanitizePdfText(table.headers[c] || ''),
          'bold',
          8.2
        );
        let maxCellW = hdrW;
        for (const row of allRows) {
          const cw = measureTextWidth(
            doc,
            sanitizePdfText(row[c] || ''),
            'mono',
            7.9
          );
          if (cw > maxCellW) maxCellW = cw;
        }
        weights[c] = Math.max(60, Math.min(360, maxCellW + 26));
      }

      const weightSum = weights.reduce((a, b) => a + b, 0);
      const colWidths = weights.map((w) => (w / weightSum) * CONTENT_W);
      const numericCols = Array.from({ length: colCount }, (_, c) =>
        isMostlyNumericColumn(table.rows, c)
      );

      const headerRowH = 21;
      const dataRowH = 17.5;

      ensureSpace((table.title ? 20 : 0) + headerRowH + dataRowH * 2);

      if (table.title) {
        drawText(table.title, MARGIN_X, cursorY, {
          kind: 'bold',
          size: 10.5,
          color: PALETTE.inkPrimary
        });
        if (table.subtitle) {
          drawText(table.subtitle, PAGE_W - MARGIN_X, cursorY, {
            kind: 'mono',
            size: 8.2,
            color: PALETTE.inkMuted,
            align: 'right'
          });
        }
        cursorY += 10;
      }

      const drawTableHeader = () => {
        const top = cursorY;
        doc.setFillColor(...PALETTE.tableHeaderBg);
        doc.setDrawColor(...PALETTE.borderMain);
        doc.setLineWidth(0.6);
        doc.rect(MARGIN_X, top, CONTENT_W, headerRowH, 'FD');

        doc.setDrawColor(...PALETTE.borderStrong);
        doc.setLineWidth(1.1);
        doc.line(MARGIN_X, top + headerRowH, PAGE_W - MARGIN_X, top + headerRowH);

        let x = MARGIN_X;
        for (let c = 0; c < colCount; c++) {
          const w = colWidths[c];
          const text = truncateText(doc, table.headers[c] || '', 'bold', 8, w - 8, '..');
          if (numericCols[c] && c > 0) {
            drawText(text, x + w - 6, top + 13.5, {
              kind: 'bold',
              size: 8,
              color: PALETTE.inkPrimary,
              align: 'right'
            });
          } else {
            drawText(text, x + 6, top + 13.5, {
              kind: 'bold',
              size: 8,
              color: PALETTE.inkPrimary
            });
          }
          x += w;
        }

        cursorY = top + headerRowH;
      };

      drawTableHeader();

      for (let rIdx = 0; rIdx < table.rows.length; rIdx++) {
        if (cursorY + dataRowH > PAGE_H - MARGIN_BOTTOM) {
          startNewPage();
          if (table.title) {
            drawText(`${sanitizePdfText(table.title)} (continued)`, MARGIN_X, cursorY, {
              kind: 'bold',
              size: 9.2,
              color: PALETTE.inkSecondary
            });
            cursorY += 10;
          }
          drawTableHeader();
        }

        const rowTop = cursorY;

        if (rIdx % 2 === 1) {
          doc.setFillColor(...PALETTE.surfaceSubtle);
          doc.rect(MARGIN_X, rowTop, CONTENT_W, dataRowH, 'F');
        }

        doc.setDrawColor(...PALETTE.borderSubtle);
        doc.setLineWidth(0.45);
        doc.line(MARGIN_X, rowTop + dataRowH, PAGE_W - MARGIN_X, rowTop + dataRowH);

        const row = table.rows[rIdx];
        let x = MARGIN_X;
        for (let c = 0; c < colCount; c++) {
          const w = colWidths[c];
          const useMono = numericCols[c] && c > 0;
          const cellKind: FontKind = useMono ? 'mono' : c === 0 ? 'bold' : 'regular';
          const rawText = sanitizePdfText(row[c] || '');
          const text = useMono ? rawText : truncateText(doc, rawText, cellKind, 7.9, w - 8, '..');

          if (useMono) {
            drawText(text, x + w - 6, rowTop + 11.8, {
              kind: 'mono',
              size: 7.9,
              color: c === colCount - 1 ? PALETTE.inkPrimary : PALETTE.inkSecondary,
              align: 'right'
            });
          } else {
            drawText(text, x + 6, rowTop + 11.8, {
              kind: cellKind,
              size: 7.9,
              color: PALETTE.inkPrimary
            });
          }
          x += w;
        }

        cursorY = rowTop + dataRowH;
      }

      cursorY += 16;
    }

    // 8. Notes, Formulas & Reference Blocks
    for (const note of data.notes) {
      const kind: FontKind = note.mono ? 'mono' : 'regular';
      const fSize = note.mono ? 8.5 : 8.8;
      const lines = wrapTextLines(doc, note.text, kind, fSize, CONTENT_W - 22);
      if (lines.length === 0) continue;

      if (note.title) {
        ensureSpace(34);
        drawText(sanitizePdfText(note.title).toUpperCase(), MARGIN_X, cursorY, {
          kind: 'bold',
          size: 8.2,
          color: PALETTE.inkSecondary
        });
        cursorY += 8;
      }

      let lineIdx = 0;
      while (lineIdx < lines.length) {
        const availLines = Math.max(1, Math.floor((PAGE_H - MARGIN_BOTTOM - cursorY - 16) / 12.5));
        const chunk = lines.slice(lineIdx, lineIdx + availLines);
        const blockH = chunk.length * 12.5 + 14;

        if (cursorY + blockH > PAGE_H - MARGIN_BOTTOM) {
          startNewPage();
          continue;
        }

        const top = cursorY;
        doc.setFillColor(...PALETTE.surfaceSubtle);
        doc.setDrawColor(...PALETTE.borderSubtle);
        doc.setLineWidth(0.7);
        doc.roundedRect(MARGIN_X, top, CONTENT_W, blockH, 5, 5, 'FD');

        let y = top + 14;
        for (const ln of chunk) {
          drawText(ln, MARGIN_X + 10, y, {
            kind,
            size: fSize,
            color: note.mono ? PALETTE.resultAccent : PALETTE.inkSecondary
          });
          y += 12.5;
        }

        cursorY = top + blockH + 10;
        lineIdx += chunk.length;
      }
    }

    // 9. Fallback Paragraphs for Unstructured Specialized Tools
    if (
      !data.primaryCard &&
      data.metrics.length === 0 &&
      data.tables.length === 0 &&
      data.fallbackParagraphs.length > 0
    ) {
      for (const para of data.fallbackParagraphs) {
        const lines = wrapTextLines(doc, para, 'regular', 9.5, CONTENT_W);
        for (const line of lines) {
          ensureSpace(15);
          drawText(line, MARGIN_X, cursorY, {
            kind: 'regular',
            size: 9.5,
            color: PALETTE.inkPrimary
          });
          cursorY += 13.5;
        }
        cursorY += 4;
      }
    }

    // 10. Financial Estimate Disclaimer Box (Mortgage / Financial Calculators)
    if (isMortgageOrFinancialReport(data)) {
      const disclaimer = getDisclaimerText(data.language);
      const discLines = wrapTextLines(doc, disclaimer.body, 'regular', 7.8, CONTENT_W - 22);
      if (discLines.length > 0) {
        const discH = discLines.length * 10.8 + 24;
        ensureSpace(discH + 8);
        const discTop = cursorY;

        doc.setFillColor(...PALETTE.surfaceSubtle);
        doc.setDrawColor(...PALETTE.borderSubtle);
        doc.setLineWidth(0.65);
        doc.roundedRect(MARGIN_X, discTop, CONTENT_W, discH, 5, 5, 'FD');

        drawText(disclaimer.title.toUpperCase(), MARGIN_X + 11, discTop + 13, {
          kind: 'bold',
          size: 7.4,
          color: PALETTE.inkSecondary
        });

        let dy = discTop + 24;
        for (const line of discLines) {
          drawText(line, MARGIN_X + 11, dy, {
            kind: 'regular',
            size: 7.8,
            color: PALETTE.inkMuted
          });
          dy += 10.8;
        }

        cursorY = discTop + discH + 10;
      }
    }

    // 11. Running Branded Footer + Page Numbers Across All Pages
    const totalPages = doc.getNumberOfPages();
    const footerLeft = sanitizePdfText(
      `${data.footerText || 'Generated with Glovotools'} | glovotools.com`
    );

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      doc.setPage(pageNum);
      const footerLineY = PAGE_H - 36;

      doc.setDrawColor(...PALETTE.borderMain);
      doc.setLineWidth(0.6);
      doc.line(MARGIN_X, footerLineY, PAGE_W - MARGIN_X, footerLineY);

      drawText(footerLeft, MARGIN_X, PAGE_H - 22, {
        kind: 'regular',
        size: 7.8,
        color: PALETTE.inkMuted
      });

      drawText(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 22, {
        kind: 'bold',
        size: 7.8,
        color: PALETTE.inkSecondary,
        align: 'right'
      });
    }

    const buffer = doc.output('arraybuffer');
    return new Uint8Array(buffer);
  },

  /**
   * Generates a valid `application/pdf` Blob and standardized filename.
   */
  async createPdfBlob(data: PrintableReportData): Promise<{
    blob: Blob;
    filename: string;
    byteLength: number;
  }> {
    const pdfBytes = await MortgagePdfExportService.generatePdfBytes(data);
    const filename = MortgagePdfExportService.buildFileName(data.calculatorName);
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    return { blob, filename, byteLength: pdfBytes.byteLength };
  },

  /**
   * Generates and downloads a branded `.pdf` report directly to the user's device,
   * revoking the temporary object URL after download initiation.
   */
  async downloadReport(data: PrintableReportData): Promise<DownloadPdfResult> {
    const { blob, filename, byteLength } = await MortgagePdfExportService.createPdfBlob(data);

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 5000);
    }

    return {
      filename,
      byteLength,
      mimeType: 'application/pdf'
    };
  },

  /**
   * Captures the live calculator result state directly from the active workspace DOM
   * and immediately downloads the multi-page PDF report.
   */
  async downloadFromWorkspace(
    workspace?: HTMLElement | null,
    options: {
      scope?: 'workspace' | 'result-only';
      language?: Language;
      documentTitle?: string;
    } = {}
  ): Promise<DownloadPdfResult> {
    if (typeof document === 'undefined') {
      throw new Error('MortgagePdfExportService requires a browser DOM environment.');
    }

    const targetWorkspace =
      workspace ||
      document.querySelector<HTMLElement>('[data-print-workspace="true"]');

    if (!targetWorkspace) {
      throw new Error('No active calculator result workspace found.');
    }

    const { buildPrintablePayload } = await import('../utils/printResult.ts');
    const payload = buildPrintablePayload(targetWorkspace, {
      scope: options.scope ?? 'workspace',
      language: options.language ?? 'en',
      documentTitle: options.documentTitle
    });

    return MortgagePdfExportService.downloadReport(payload.reportData);
  }
};

import { jsPDF } from 'jspdf';
import type { BmiFamilyPdfOptions, GeneratedBmiFamilyPdf } from './bmiFamilyPdfTypes.ts';

type RgbTuple = readonly [number, number, number];

const PALETTE = {
  white: [255, 255, 255] as RgbTuple,
  inkPrimary: [15, 23, 42] as RgbTuple,
  inkSecondary: [51, 65, 85] as RgbTuple,
  inkMuted: [100, 116, 139] as RgbTuple,
  borderMain: [203, 213, 225] as RgbTuple,
  borderSubtle: [226, 232, 240] as RgbTuple,
  surfaceSubtle: [248, 250, 252] as RgbTuple,
  surfaceSoft: [241, 245, 249] as RgbTuple,
  brandGreen: [21, 155, 105] as RgbTuple,
  brandGreenDark: [6, 95, 70] as RgbTuple,
  brandGreenBg: [240, 253, 244] as RgbTuple,
  brandGreenBorder: [134, 239, 172] as RgbTuple,
  amberAccent: [217, 119, 6] as RgbTuple,
  amberDark: [146, 64, 14] as RgbTuple,
  amberBg: [255, 251, 235] as RgbTuple,
  amberBorder: [252, 211, 77] as RgbTuple,
  amberBadgeBg: [254, 243, 199] as RgbTuple,
  indigoAccent: [79, 70, 229] as RgbTuple,
  indigoDark: [55, 48, 163] as RgbTuple,
  indigoBg: [238, 242, 255] as RgbTuple,
  indigoBorder: [165, 180, 252] as RgbTuple,
  indigoBadgeBg: [224, 231, 255] as RgbTuple,
  roseAccent: [225, 29, 72] as RgbTuple,
  roseDark: [159, 18, 57] as RgbTuple,
  roseBg: [255, 241, 242] as RgbTuple,
  roseBorder: [253, 164, 175] as RgbTuple,
  roseBadgeBg: [255, 228, 230] as RgbTuple
};

function getTonePalette(tone?: 'success' | 'warning' | 'error') {
  switch (tone) {
    case 'warning':
      return {
        bg: PALETTE.amberBg,
        border: PALETTE.amberBorder,
        accent: PALETTE.amberAccent,
        badgeBg: PALETTE.amberBadgeBg,
        text: PALETTE.amberDark
      };
    case 'error':
      return {
        bg: PALETTE.roseBg,
        border: PALETTE.roseBorder,
        accent: PALETTE.roseAccent,
        badgeBg: PALETTE.roseBadgeBg,
        text: PALETTE.roseDark
      };
    case 'success':
    default:
      return {
        bg: PALETTE.brandGreenBg,
        border: PALETTE.brandGreenBorder,
        accent: PALETTE.brandGreen,
        badgeBg: [220, 252, 231] as RgbTuple,
        text: PALETTE.brandGreenDark
      };
  }
}

function formatGenerationDate(date: Date): string {
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function generateBmiFamilyPdf(opts: BmiFamilyPdfOptions): GeneratedBmiFamilyPdf {
  const {
    calculatorName,
    categorySubtitle,
    generatedAt = new Date(),
    primaryValue,
    primaryUnit,
    primaryLabel,
    statusBadge,
    statusInterpretation,
    healthyWeightRangeStr,
    profileRows,
    referenceRows = [],
    optionalMetrics = [],
    referenceBands = [],
    contextParagraphs,
    disclaimerText,
    statusTone
  } = opts;

  const PAGE_W = 612;
  const PAGE_H = 792;
  const MARGIN_X = 42;
  const CONTENT_W = PAGE_W - MARGIN_X * 2; // 528 pt
  const FOOTER_LINE_Y = PAGE_H - 42;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
    compress: true
  });

  doc.setProperties({
    title: `${calculatorName} - Glovotools`,
    author: 'Glovotools',
    creator: 'Glovotools BmiFamilyPdfService (jsPDF)',
    subject: `Glovotools BMI Family - ${calculatorName}`
  });

  const drawText = (
    text: string,
    x: number,
    y: number,
    textOpts: {
      bold?: boolean;
      mono?: boolean;
      size?: number;
      color?: RgbTuple;
      align?: 'left' | 'right' | 'center';
      maxWidth?: number;
    } = {}
  ) => {
    const family = textOpts.mono ? 'courier' : 'helvetica';
    const style = textOpts.bold ? 'bold' : 'normal';
    doc.setFont(family, style);
    doc.setFontSize(textOpts.size ?? 10);
    doc.setTextColor(...(textOpts.color ?? PALETTE.inkPrimary));
    const renderOpts: { align?: 'left' | 'right' | 'center'; maxWidth?: number } = {};
    if (textOpts.align) renderOpts.align = textOpts.align;
    if (textOpts.maxWidth) renderOpts.maxWidth = textOpts.maxWidth;
    doc.text(text, x, y, Object.keys(renderOpts).length > 0 ? renderOpts : undefined);
  };

  const wrapLines = (text: string, size: number, maxWidth: number, bold = false): string[] => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, maxWidth);
    return Array.isArray(lines) ? lines.map(String) : [String(lines)];
  };

  // =========================================================================
  // 1. BRANDED HEADER
  // =========================================================================
  doc.setFillColor(...PALETTE.brandGreen);
  doc.rect(0, 0, PAGE_W, 5, 'F');

  const logoSize = 28;
  const logoX = MARGIN_X;
  const logoY = 26;

  doc.setFillColor(...PALETTE.brandGreen);
  doc.roundedRect(logoX, logoY, logoSize, logoSize, 6, 6, 'F');

  doc.setDrawColor(...PALETTE.white);
  doc.setLineWidth(2);
  doc.line(logoX + 7, logoY + 9, logoX + 21, logoY + 9);
  doc.line(logoX + 7, logoY + 14.5, logoX + 15.5, logoY + 14.5);
  doc.line(logoX + 7, logoY + 20, logoX + 13, logoY + 20);
  doc.setFillColor(...PALETTE.white);
  doc.circle(logoX + 19, logoY + 19, 2.3, 'F');

  drawText('Glovotools', logoX + logoSize + 10, logoY + 13, {
    bold: true,
    size: 15.5,
    color: PALETTE.inkPrimary
  });
  drawText('GLOVOTOOLS BMI FAMILY  |  CLINICAL & HEALTH SCREENING', logoX + logoSize + 10, logoY + 24.5, {
    bold: true,
    size: 7.5,
    color: PALETTE.inkMuted
  });

  drawText('GENERATED ON', PAGE_W - MARGIN_X, logoY + 10, {
    bold: true,
    size: 7.5,
    color: PALETTE.inkMuted,
    align: 'right'
  });
  drawText(formatGenerationDate(generatedAt), PAGE_W - MARGIN_X, logoY + 23, {
    bold: true,
    size: 9,
    color: PALETTE.inkPrimary,
    align: 'right'
  });

  let cursorY = 78;
  drawText(calculatorName, MARGIN_X, cursorY, {
    bold: true,
    size: 19,
    color: PALETTE.inkPrimary
  });
  cursorY += 15;
  drawText(categorySubtitle, MARGIN_X, cursorY, { size: 9.2, color: PALETTE.inkMuted });
  cursorY += 11;

  doc.setDrawColor(...PALETTE.inkPrimary);
  doc.setLineWidth(1.3);
  doc.line(MARGIN_X, cursorY, PAGE_W - MARGIN_X, cursorY);
  cursorY += 14;

  const hasOptionalMetrics = optionalMetrics.length > 0;
  const sectionGap = hasOptionalMetrics ? 10 : 14;

  // =========================================================================
  // 2. PROMINENT PRIMARY RESULT CARD
  // =========================================================================
  const toneStyle = getTonePalette(statusTone);
  const expLines = statusInterpretation ? wrapLines(statusInterpretation, 8.8, CONTENT_W - 34) : [];
  const primaryCardH = 84 + expLines.length * 12;
  const primaryCardTop = cursorY;

  doc.setFillColor(...toneStyle.bg);
  doc.setDrawColor(...toneStyle.border);
  doc.setLineWidth(1.2);
  doc.roundedRect(MARGIN_X, primaryCardTop, CONTENT_W, primaryCardH, 7, 7, 'FD');

  doc.setFillColor(...toneStyle.accent);
  doc.roundedRect(MARGIN_X, primaryCardTop, 4.5, primaryCardH, 2.5, 2.5, 'F');

  drawText(primaryLabel.toUpperCase(), MARGIN_X + 16, primaryCardTop + 18, {
    bold: true,
    size: 8.5,
    color: toneStyle.text
  });

  if (statusBadge) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const badgeW = doc.getTextWidth(statusBadge) + 18;
    const badgeX = PAGE_W - MARGIN_X - 14 - badgeW;
    doc.setFillColor(...toneStyle.badgeBg);
    doc.setDrawColor(...toneStyle.border);
    doc.setLineWidth(0.8);
    doc.roundedRect(badgeX, primaryCardTop + 8, badgeW, 17, 4, 4, 'FD');
    drawText(statusBadge, badgeX + badgeW / 2, primaryCardTop + 19.5, {
      bold: true,
      size: 9,
      color: toneStyle.text,
      align: 'center'
    });
  }

  drawText(primaryValue, MARGIN_X + 16, primaryCardTop + 51, {
    bold: true,
    mono: true,
    size: 27,
    color: PALETTE.inkPrimary
  });

  if (primaryUnit) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(27);
    const valWidth = doc.getTextWidth(primaryValue);
    drawText(primaryUnit, MARGIN_X + 22 + valWidth, primaryCardTop + 51, {
      bold: true,
      size: 10.5,
      color: toneStyle.text
    });
  }

  const innerLineY = primaryCardTop + 63;
  doc.setDrawColor(...toneStyle.border);
  doc.setLineWidth(0.7);
  doc.line(MARGIN_X + 16, innerLineY, PAGE_W - MARGIN_X - 16, innerLineY);

  let expY = innerLineY + 14;
  for (const line of expLines) {
    drawText(line, MARGIN_X + 16, expY, {
      size: 8.8,
      color: toneStyle.text
    });
    expY += 12;
  }

  cursorY = primaryCardTop + primaryCardH + sectionGap;

  // =========================================================================
  // 3. TWO-COLUMN STRUCTURED GRID: PROFILE & REFERENCE
  // =========================================================================
  const colGap = 14;
  const colW = (CONTENT_W - colGap) / 2;
  const leftX = MARGIN_X;
  const rightX = MARGIN_X + colW + colGap;

  const rowH = hasOptionalMetrics ? 19.5 : 21;
  const maxRowsCount = Math.max(profileRows.length, referenceRows.length || 1);
  const gridCardH = 36 + maxRowsCount * rowH;
  const gridTop = cursorY;

  // Left Card: Profile & Inputs
  doc.setFillColor(...PALETTE.surfaceSubtle);
  doc.setDrawColor(...PALETTE.borderMain);
  doc.setLineWidth(0.9);
  doc.roundedRect(leftX, gridTop, colW, gridCardH, 6, 6, 'FD');

  drawText('PATIENT / MEASUREMENT PROFILE', leftX + 14, gridTop + 18, {
    bold: true,
    size: 8.5,
    color: PALETTE.inkSecondary
  });
  doc.setDrawColor(...PALETTE.borderSubtle);
  doc.setLineWidth(0.7);
  doc.line(leftX + 14, gridTop + 25, leftX + colW - 14, gridTop + 25);

  profileRows.forEach((row, idx) => {
    const ry = gridTop + 42 + idx * rowH;
    drawText(row.label, leftX + 14, ry, {
      size: 9,
      color: PALETTE.inkMuted
    });
    drawText(row.value, leftX + colW - 14, ry, {
      bold: true,
      size: 9.2,
      color: PALETTE.inkPrimary,
      align: 'right'
    });
    if (idx < profileRows.length - 1) {
      doc.setDrawColor(...PALETTE.borderSubtle);
      doc.setLineWidth(0.5);
      doc.line(leftX + 14, ry + 5.5, leftX + colW - 14, ry + 5.5);
    }
  });

  // Right Card: Healthy-Weight Reference & Benchmarks
  doc.setFillColor(...PALETTE.surfaceSubtle);
  doc.setDrawColor(...PALETTE.borderMain);
  doc.setLineWidth(0.9);
  doc.roundedRect(rightX, gridTop, colW, gridCardH, 6, 6, 'FD');

  drawText('REFERENCE & BENCHMARKS', rightX + 14, gridTop + 18, {
    bold: true,
    size: 8.5,
    color: PALETTE.inkSecondary
  });
  doc.setDrawColor(...PALETTE.borderSubtle);
  doc.setLineWidth(0.7);
  doc.line(rightX + 14, gridTop + 25, rightX + colW - 14, gridTop + 25);

  if (healthyWeightRangeStr) {
    drawText(healthyWeightRangeStr, rightX + 14, gridTop + 50, {
      bold: true,
      mono: true,
      size: 15.5,
      color: PALETTE.inkPrimary
    });
    drawText('Healthy Weight Reference Range', rightX + 14, gridTop + 66, {
      bold: true,
      size: 8.8,
      color: PALETTE.brandGreenDark
    });
    doc.setDrawColor(...PALETTE.borderSubtle);
    doc.setLineWidth(0.6);
    doc.line(rightX + 14, gridTop + 76, rightX + colW - 14, gridTop + 76);
  }

  const refRowStart = gridTop + (healthyWeightRangeStr ? 92 : 42);
  const refRowStep = 16;

  referenceRows.forEach((row, idx) => {
    const ry = refRowStart + idx * refRowStep;
    drawText(row.label, rightX + 14, ry, {
      size: 8.8,
      color: PALETTE.inkMuted
    });
    drawText(row.value, rightX + colW - 14, ry, {
      bold: true,
      size: 8.8,
      color: PALETTE.inkPrimary,
      align: 'right'
    });
  });

  cursorY = gridTop + gridCardH + sectionGap;

  // =========================================================================
  // 4. OPTIONAL METRICS & REFERENCE BANDS SCALE
  // =========================================================================
  if (hasOptionalMetrics) {
    const cardCount = optionalMetrics.length;
    const gap = 10;
    const tileW = (CONTENT_W - gap * (cardCount - 1)) / cardCount;
    const preparedSubLines = optionalMetrics.map((c) => wrapLines(c.subtitle, 7.5, tileW - 20).slice(0, 2));
    const maxSubLines = Math.max(1, ...preparedSubLines.map((l) => l.length));
    const tileH = 48 + maxSubLines * 10;
    const rowTop = cursorY;

    optionalMetrics.forEach((card, idx) => {
      const tx = MARGIN_X + idx * (tileW + gap);
      doc.setFillColor(...PALETTE.surfaceSubtle);
      doc.setDrawColor(...PALETTE.borderMain);
      doc.setLineWidth(0.8);
      doc.roundedRect(tx, rowTop, tileW, tileH, 5, 5, 'FD');

      drawText(card.title, tx + 10, rowTop + 14, {
        bold: true,
        size: 7.4,
        color: PALETTE.inkMuted
      });
      drawText(card.value, tx + 10, rowTop + 31, {
        bold: true,
        mono: true,
        size: cardCount === 3 ? 11.2 : 12.8,
        color: PALETTE.inkPrimary
      });
      preparedSubLines[idx].forEach((subLine, sIdx) => {
        drawText(subLine, tx + 10, rowTop + 44 + sIdx * 9.5, {
          size: 7.5,
          color: PALETTE.inkSecondary
        });
      });
    });

    cursorY = rowTop + tileH + sectionGap;
  }

  if (referenceBands.length > 0) {
    const scaleTop = cursorY;
    const scaleH = hasOptionalMetrics ? 64 : 74;
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.85);
    doc.roundedRect(MARGIN_X, scaleTop, CONTENT_W, scaleH, 6, 6, 'FD');

    drawText('BMI CLASSIFICATION THRESHOLDS & SCALE', MARGIN_X + 14, scaleTop + 17, {
      bold: true,
      size: 8.2,
      color: PALETTE.inkSecondary
    });

    const bandGap = 8;
    const bandCount = referenceBands.length;
    const bandW = (CONTENT_W - 28 - bandGap * (bandCount - 1)) / bandCount;
    const bandY = scaleTop + 24;
    const bandH = hasOptionalMetrics ? 32 : 38;

    referenceBands.forEach((b, idx) => {
      const bx = MARGIN_X + 14 + idx * (bandW + bandGap);
      const isActive = Boolean(b.active);
      doc.setFillColor(...(isActive ? PALETTE.brandGreenBg : PALETTE.surfaceSubtle));
      doc.setDrawColor(...(isActive ? PALETTE.brandGreen : PALETTE.borderSubtle));
      doc.setLineWidth(isActive ? 1.4 : 0.65);
      doc.roundedRect(bx, bandY, bandW, bandH, 4, 4, 'FD');

      drawText(b.name, bx + bandW / 2, bandY + (hasOptionalMetrics ? 13 : 15), {
        bold: isActive,
        size: 8.2,
        color: isActive ? PALETTE.brandGreenDark : PALETTE.inkSecondary,
        align: 'center'
      });
      drawText(b.range, bx + bandW / 2, bandY + (hasOptionalMetrics ? 25 : 29), {
        bold: isActive,
        mono: true,
        size: 8.1,
        color: isActive ? PALETTE.inkPrimary : PALETTE.inkMuted,
        align: 'center'
      });
    });

    cursorY = scaleTop + scaleH + sectionGap;
  }

  // =========================================================================
  // 5. EDUCATIONAL CONTEXT SECTION
  // =========================================================================
  const ctxFontSize = hasOptionalMetrics ? 8.1 : 8.6;
  const ctxLineH = hasOptionalMetrics ? 10.2 : 11.5;
  const ctxItemGap = hasOptionalMetrics ? 4.5 : 7;
  const ctxHeadStep = hasOptionalMetrics ? 11 : 12.5;

  const preparedContext = contextParagraphs.map((item) => ({
    heading: item.heading,
    lines: wrapLines(item.body, ctxFontSize, CONTENT_W - 38)
  }));

  const contextBodyHeight = preparedContext.reduce(
    (sum, item, idx) => sum + ctxHeadStep + item.lines.length * ctxLineH + (idx < preparedContext.length - 1 ? ctxItemGap : 0),
    0
  );
  const contextBoxH = 30 + contextBodyHeight + 8;
  const contextTop = cursorY;

  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.borderMain);
  doc.setLineWidth(0.9);
  doc.roundedRect(MARGIN_X, contextTop, CONTENT_W, contextBoxH, 6, 6, 'FD');

  doc.setFillColor(...toneStyle.accent);
  doc.roundedRect(MARGIN_X, contextTop, 4, contextBoxH, 2, 2, 'F');

  drawText('CLINICAL & METHODOLOGICAL CONTEXT', MARGIN_X + 14, contextTop + 17, {
    bold: true,
    size: 8.6,
    color: PALETTE.inkPrimary
  });
  doc.setDrawColor(...PALETTE.borderSubtle);
  doc.setLineWidth(0.65);
  doc.line(MARGIN_X + 14, contextTop + 23, PAGE_W - MARGIN_X - 14, contextTop + 23);

  let cy = contextTop + 36;
  preparedContext.forEach((item, idx) => {
    doc.setFillColor(...toneStyle.accent);
    doc.circle(MARGIN_X + 17, cy - 3, 2, 'F');

    drawText(item.heading, MARGIN_X + 24, cy, {
      bold: true,
      size: hasOptionalMetrics ? 8.4 : 8.9,
      color: PALETTE.inkPrimary
    });
    cy += ctxHeadStep;

    for (const line of item.lines) {
      drawText(line, MARGIN_X + 24, cy, {
        size: ctxFontSize,
        color: PALETTE.inkSecondary
      });
      cy += ctxLineH;
    }

    if (idx < preparedContext.length - 1) {
      cy += ctxItemGap;
    }
  });

  cursorY = contextTop + contextBoxH + sectionGap;

  // =========================================================================
  // 6. EDUCATIONAL DISCLAIMER BOX
  // =========================================================================
  const discLines = wrapLines(disclaimerText, 8.1, CONTENT_W - 28);
  const discBoxH = 24 + discLines.length * 10.8;

  if (cursorY + discBoxH > FOOTER_LINE_Y - 8) {
    doc.addPage('letter', 'portrait');
    doc.setFillColor(...PALETTE.brandGreen);
    doc.rect(0, 0, PAGE_W, 3, 'F');
    cursorY = 36;
  }

  const discTop = cursorY;

  doc.setFillColor(...PALETTE.surfaceSoft);
  doc.setDrawColor(...PALETTE.borderMain);
  doc.setLineWidth(0.8);
  doc.roundedRect(MARGIN_X, discTop, CONTENT_W, discBoxH, 5, 5, 'FD');

  drawText('DISCLAIMER', MARGIN_X + 14, discTop + 15, {
    bold: true,
    size: 7.8,
    color: PALETTE.inkSecondary
  });

  let dy = discTop + 26.5;
  for (const line of discLines) {
    drawText(line, MARGIN_X + 14, dy, {
      size: 8.1,
      color: PALETTE.inkMuted
    });
    dy += 10.8;
  }

  // =========================================================================
  // 7. RUNNING FOOTER
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.7);
    doc.line(MARGIN_X, FOOTER_LINE_Y, PAGE_W - MARGIN_X, FOOTER_LINE_Y);

    drawText('Glovotools', MARGIN_X, FOOTER_LINE_Y + 16, {
      bold: true,
      size: 8.2,
      color: PALETTE.inkPrimary
    });
    drawText(`  |  ${calculatorName}  |  https://glovotools.com`, MARGIN_X + 46, FOOTER_LINE_Y + 16, {
      size: 8,
      color: PALETTE.inkMuted
    });

    drawText(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_LINE_Y + 16, {
      bold: true,
      size: 8,
      color: PALETTE.inkSecondary,
      align: 'right'
    });
  }

  const buffer = doc.output('arraybuffer');
  return {
    bytes: new Uint8Array(buffer),
    filename: '',
    pageCount: totalPages
  };
}

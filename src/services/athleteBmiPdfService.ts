import { jsPDF } from 'jspdf';
import type {
  AthleteBmiResult,
  BmiCategory,
  MeasurementSystem,
  SportType,
  TrainingLevel
} from '../engine/athleteBmiEngine.ts';

export interface AthleteBmiPdfInput {
  result: AthleteBmiResult;
  system: MeasurementSystem;
  inputHeight: number;
  inputWeight: number;
  inputWaist?: number;
  inputPrevWeight?: number;
  sportType: SportType;
  trainingLevel: TrainingLevel;
  generatedAt?: Date;
}

export interface GeneratedAthleteBmiPdf {
  bytes: Uint8Array;
  filename: string;
  pageCount: number;
}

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

const SPORT_LABELS: Record<SportType, string> = {
  strength: 'Strength',
  powerlifting: 'Powerlifting',
  weightlifting: 'Weightlifting',
  football: 'Football / Soccer',
  basketball: 'Basketball',
  running: 'Running / Endurance',
  cycling: 'Cycling',
  swimming: 'Swimming',
  combat: 'Combat Sports',
  tennis: 'Tennis / Racquet',
  crossfit: 'CrossFit / Functional',
  other: 'Other Sport'
};

const TRAINING_LABELS: Record<TrainingLevel, string> = {
  recreational: 'Recreational',
  amateur: 'Amateur',
  competitive: 'Competitive',
  professional: 'Professional'
};

function getCategoryStyle(category: BmiCategory): {
  bg: RgbTuple;
  border: RgbTuple;
  accent: RgbTuple;
  badgeBg: RgbTuple;
  text: RgbTuple;
  bandRange: string;
} {
  switch (category) {
    case 'Underweight':
      return {
        bg: PALETTE.indigoBg,
        border: PALETTE.indigoBorder,
        accent: PALETTE.indigoAccent,
        badgeBg: PALETTE.indigoBadgeBg,
        text: PALETTE.indigoDark,
        bandRange: 'below 18.5 kg/m2'
      };
    case 'Healthy weight':
      return {
        bg: PALETTE.brandGreenBg,
        border: PALETTE.brandGreenBorder,
        accent: PALETTE.brandGreen,
        badgeBg: [220, 252, 231],
        text: PALETTE.brandGreenDark,
        bandRange: '18.5 to 24.99 kg/m2'
      };
    case 'Overweight':
      return {
        bg: PALETTE.amberBg,
        border: PALETTE.amberBorder,
        accent: PALETTE.amberAccent,
        badgeBg: PALETTE.amberBadgeBg,
        text: PALETTE.amberDark,
        bandRange: '25.0 to 29.99 kg/m2'
      };
    case 'Obesity':
      return {
        bg: PALETTE.roseBg,
        border: PALETTE.roseBorder,
        accent: PALETTE.roseAccent,
        badgeBg: PALETTE.roseBadgeBg,
        text: PALETTE.roseDark,
        bandRange: '30.0 kg/m2 and above'
      };
  }
}

export function buildAthleteBmiPdfFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Athlete_BMI_Assessment_Report_${year}-${month}-${day}.pdf`;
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

function formatNumberTrimmed(val: number, maxDecimals = 1): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val) ? String(val) : val.toFixed(maxDecimals);
}

export function generateAthleteBmiPdf(input: AthleteBmiPdfInput): GeneratedAthleteBmiPdf {
  try {
    const {
      result,
      system,
      inputHeight,
      inputWeight,
      inputWaist,
      inputPrevWeight,
      sportType,
      trainingLevel,
      generatedAt = new Date()
    } = input;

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
      title: 'Athlete BMI Assessment Report - Glovotools',
      author: 'Glovotools',
      creator: 'Glovotools AthleteBmiPdfService (jsPDF)',
      subject: 'Glovotools BMI Family - Phase 5 Athlete BMI Assessment Report'
    });

    const drawText = (
      text: string,
      x: number,
      y: number,
      opts: {
        bold?: boolean;
        mono?: boolean;
        size?: number;
        color?: RgbTuple;
        align?: 'left' | 'right' | 'center';
        maxWidth?: number;
      } = {}
    ) => {
      const family = opts.mono ? 'courier' : 'helvetica';
      const style = opts.bold ? 'bold' : 'normal';
      doc.setFont(family, style);
      doc.setFontSize(opts.size ?? 10);
      doc.setTextColor(...(opts.color ?? PALETTE.inkPrimary));
      const textOpts: { align?: 'left' | 'right' | 'center'; maxWidth?: number } = {};
      if (opts.align) textOpts.align = opts.align;
      if (opts.maxWidth) textOpts.maxWidth = opts.maxWidth;
      doc.text(text, x, y, Object.keys(textOpts).length > 0 ? textOpts : undefined);
    };

    const wrapLines = (text: string, size: number, maxWidth: number, bold = false): string[] => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(text, maxWidth);
      return Array.isArray(lines) ? lines.map(String) : [String(lines)];
    };

    // =========================================================================
    // 1. BRANDED HEADER (Top stripe + Logo + Report Title + Generation Date)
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
    drawText('GLOVOTOOLS BMI FAMILY  |  PHASE 5 ATHLETE SCREENING', logoX + logoSize + 10, logoY + 24.5, {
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
    drawText('Athlete BMI Assessment Report', MARGIN_X, cursorY, {
      bold: true,
      size: 19,
      color: PALETTE.inkPrimary
    });
    cursorY += 15;
    drawText(
      'Adult athletic body-mass screening, healthy-weight reference range, and body composition context.',
      MARGIN_X,
      cursorY,
      { size: 9.2, color: PALETTE.inkMuted }
    );
    cursorY += 11;

    doc.setDrawColor(...PALETTE.inkPrimary);
    doc.setLineWidth(1.3);
    doc.line(MARGIN_X, cursorY, PAGE_W - MARGIN_X, cursorY);
    cursorY += 14;

    const hasOptionalMetrics =
      (result.waistSupplied && result.whtr !== undefined) ||
      (result.bodyFatSupplied && result.bodyFatPercentage !== undefined) ||
      (result.prevWeightSupplied && result.weightChangeKg !== undefined);

    const sectionGap = hasOptionalMetrics ? 10 : 14;

    // =========================================================================
    // 2. PROMINENT PRIMARY RESULT CARD
    // =========================================================================
    const catStyle = getCategoryStyle(result.bmiCategory);
    const bmiStr = result.bmi.toFixed(2);
    const refExplanation = `Standard adult BMI classifies ${bmiStr} kg/m2 as ${result.bmiCategory} (${catStyle.bandRange}). Standard BMI does not adjust for lean muscle density or athletic conditioning.`;
    const expLines = wrapLines(refExplanation, 8.8, CONTENT_W - 34);
    const primaryCardH = 84 + expLines.length * 12;
    const primaryCardTop = cursorY;

    doc.setFillColor(...catStyle.bg);
    doc.setDrawColor(...catStyle.border);
    doc.setLineWidth(1.2);
    doc.roundedRect(MARGIN_X, primaryCardTop, CONTENT_W, primaryCardH, 7, 7, 'FD');

    // Left accent bar
    doc.setFillColor(...catStyle.accent);
    doc.roundedRect(MARGIN_X, primaryCardTop, 4.5, primaryCardH, 2.5, 2.5, 'F');

    // Card header row
    drawText('PRIMARY ASSESSMENT RESULT', MARGIN_X + 16, primaryCardTop + 18, {
      bold: true,
      size: 8.5,
      color: catStyle.text
    });

    // Classification badge pill
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const badgeLabel = result.bmiCategory;
    const badgeW = doc.getTextWidth(badgeLabel) + 18;
    const badgeX = PAGE_W - MARGIN_X - 14 - badgeW;
    doc.setFillColor(...catStyle.badgeBg);
    doc.setDrawColor(...catStyle.border);
    doc.setLineWidth(0.8);
    doc.roundedRect(badgeX, primaryCardTop + 8, badgeW, 17, 4, 4, 'FD');
    drawText(badgeLabel, badgeX + badgeW / 2, primaryCardTop + 19.5, {
      bold: true,
      size: 9,
      color: catStyle.text,
      align: 'center'
    });

    // Large BMI value + unit
    drawText(bmiStr, MARGIN_X + 16, primaryCardTop + 51, {
      bold: true,
      mono: true,
      size: 27,
      color: PALETTE.inkPrimary
    });
    doc.setFont('courier', 'bold');
    doc.setFontSize(27);
    const bmiValueWidth = doc.getTextWidth(bmiStr);
    drawText('kg/m2', MARGIN_X + 22 + bmiValueWidth, primaryCardTop + 51, {
      bold: true,
      size: 10.5,
      color: catStyle.text
    });

    // Right-side summary callout inside primary card
    const sportLabel = SPORT_LABELS[sportType] || sportType;
    const trainLabel = TRAINING_LABELS[trainingLevel] || trainingLevel;
    drawText('ATHLETE CATEGORY', PAGE_W - MARGIN_X - 16, primaryCardTop + 39, {
      bold: true,
      size: 7.2,
      color: catStyle.text,
      align: 'right'
    });
    drawText(`${sportLabel}  |  ${trainLabel}`, PAGE_W - MARGIN_X - 16, primaryCardTop + 52, {
      bold: true,
      size: 9.8,
      color: PALETTE.inkPrimary,
      align: 'right'
    });

    // Hairline divider inside primary card
    const innerLineY = primaryCardTop + 63;
    doc.setDrawColor(...catStyle.border);
    doc.setLineWidth(0.7);
    doc.line(MARGIN_X + 16, innerLineY, PAGE_W - MARGIN_X - 16, innerLineY);

    let expY = innerLineY + 14;
    for (const line of expLines) {
      drawText(line, MARGIN_X + 16, expY, {
        size: 8.8,
        color: catStyle.text
      });
      expY += 12;
    }

    cursorY = primaryCardTop + primaryCardH + sectionGap;

    // =========================================================================
    // 3. TWO-COLUMN STRUCTURED GRID: ATHLETE PROFILE & HEALTHY-WEIGHT REFERENCE
    // =========================================================================
    const colGap = 14;
    const colW = (CONTENT_W - colGap) / 2; // 257 pt each
    const leftX = MARGIN_X;
    const rightX = MARGIN_X + colW + colGap;

    const heightDisplay =
      system === 'metric'
        ? `${formatNumberTrimmed(inputHeight, 1)} cm`
        : `${formatNumberTrimmed(inputHeight, 1)} in (${result.heightCm.toFixed(1)} cm)`;
    const weightDisplay =
      system === 'metric'
        ? `${formatNumberTrimmed(inputWeight, 1)} kg`
        : `${formatNumberTrimmed(inputWeight, 1)} lbs (${result.weightKg.toFixed(1)} kg)`;

    const profileRows: Array<{ label: string; value: string }> = [
      { label: 'Age', value: `${result.age} years` },
      { label: 'Sport', value: sportLabel },
      { label: 'Training', value: trainLabel },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ];

    const rowH = hasOptionalMetrics ? 19.5 : 21;
    const gridCardH = 36 + profileRows.length * rowH;
    const gridTop = cursorY;

    // Left Card: Athlete Profile
    doc.setFillColor(...PALETTE.surfaceSubtle);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.9);
    doc.roundedRect(leftX, gridTop, colW, gridCardH, 6, 6, 'FD');

    drawText('ATHLETE PROFILE', leftX + 14, gridTop + 18, {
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

    // Right Card: Healthy-Weight Reference
    doc.setFillColor(...PALETTE.surfaceSubtle);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.9);
    doc.roundedRect(rightX, gridTop, colW, gridCardH, 6, 6, 'FD');

    drawText('HEALTHY-WEIGHT REFERENCE', rightX + 14, gridTop + 18, {
      bold: true,
      size: 8.5,
      color: PALETTE.inkSecondary
    });
    doc.setDrawColor(...PALETTE.borderSubtle);
    doc.setLineWidth(0.7);
    doc.line(rightX + 14, gridTop + 25, rightX + colW - 14, gridTop + 25);

    const healthyRangeStr =
      system === 'metric'
        ? `${result.healthyWeightMinKg.toFixed(1)}–${result.healthyWeightMaxKg.toFixed(1)} kg`
        : `${result.healthyWeightMinLbs.toFixed(1)}–${result.healthyWeightMaxLbs.toFixed(1)} lbs`;

    drawText(healthyRangeStr, rightX + 14, gridTop + 50, {
      bold: true,
      mono: true,
      size: 16.5,
      color: PALETTE.inkPrimary
    });

    drawText('Reference BMI: 18.5 to below 25', rightX + 14, gridTop + 66, {
      bold: true,
      size: 8.8,
      color: PALETTE.brandGreenDark
    });

    doc.setDrawColor(...PALETTE.borderSubtle);
    doc.setLineWidth(0.6);
    doc.line(rightX + 14, gridTop + 76, rightX + colW - 14, gridTop + 76);

    const diffFromMaxKg = Math.round((result.weightKg - result.healthyWeightMaxKg) * 10) / 10;
    const diffFromMinKg = Math.round((result.weightKg - result.healthyWeightMinKg) * 10) / 10;
    const diffFromMaxLbs = Math.round((result.weightLbs - result.healthyWeightMaxLbs) * 10) / 10;
    const diffFromMinLbs = Math.round((result.weightLbs - result.healthyWeightMinLbs) * 10) / 10;

    let statusLabel = 'Position vs. reference';
    let statusValue = 'Within range';
    if (result.weightKg > result.healthyWeightMaxKg) {
      statusLabel = 'Above BMI 25 threshold';
      statusValue =
        system === 'metric'
          ? `+${diffFromMaxKg.toFixed(1)} kg`
          : `+${diffFromMaxLbs.toFixed(1)} lbs`;
    } else if (result.weightKg < result.healthyWeightMinKg) {
      statusLabel = 'Below BMI 18.5 threshold';
      statusValue =
        system === 'metric'
          ? `${diffFromMinKg.toFixed(1)} kg`
          : `${diffFromMinLbs.toFixed(1)} lbs`;
    }

    const refRowStep = hasOptionalMetrics ? 16 : 17;
    const refRowStart = gridTop + 92;

    drawText('Lower Ref (BMI 18.5)', rightX + 14, refRowStart, {
      size: 8.8,
      color: PALETTE.inkMuted
    });
    drawText(
      system === 'metric'
        ? `${result.healthyWeightMinKg.toFixed(1)} kg`
        : `${result.healthyWeightMinLbs.toFixed(1)} lbs`,
      rightX + colW - 14,
      refRowStart,
      { bold: true, size: 8.8, color: PALETTE.inkPrimary, align: 'right' }
    );

    drawText('Upper Ref (BMI < 25)', rightX + 14, refRowStart + refRowStep, {
      size: 8.8,
      color: PALETTE.inkMuted
    });
    drawText(
      system === 'metric'
        ? `${result.healthyWeightMaxKg.toFixed(1)} kg`
        : `${result.healthyWeightMaxLbs.toFixed(1)} lbs`,
      rightX + colW - 14,
      refRowStart + refRowStep,
      { bold: true, size: 8.8, color: PALETTE.inkPrimary, align: 'right' }
    );

    drawText(statusLabel, rightX + 14, refRowStart + refRowStep * 2, {
      size: 8.8,
      color: PALETTE.inkMuted
    });
    drawText(statusValue, rightX + colW - 14, refRowStart + refRowStep * 2, {
      bold: true,
      size: 8.8,
      color: result.weightKg > result.healthyWeightMaxKg ? PALETTE.amberDark : PALETTE.brandGreenDark,
      align: 'right'
    });

    cursorY = gridTop + gridCardH + sectionGap;

    // =========================================================================
    // 4. SUPPLEMENTARY BODY COMPOSITION METRICS & ADULT BMI CLASSIFICATION SCALE
    // =========================================================================
    if (hasOptionalMetrics) {
      const optionalCards: Array<{ title: string; value: string; subtitle: string }> = [];
      if (result.waistSupplied && result.whtr !== undefined) {
        optionalCards.push({
          title: 'WAIST-TO-HEIGHT RATIO',
          value: `${result.whtr}`,
          subtitle: `Waist: ${formatNumberTrimmed(inputWaist ?? 0, 1)} ${system === 'metric' ? 'cm' : 'in'} | ${result.whtrInterpretation ?? ''}`
        });
      }
      if (result.bodyFatSupplied && result.bodyFatPercentage !== undefined) {
        optionalCards.push({
          title: 'MANUAL BODY FAT %',
          value: `${result.bodyFatPercentage}%`,
          subtitle: 'User-entered measurement'
        });
      }
      if (result.prevWeightSupplied && result.weightChangeKg !== undefined) {
        const sign = result.weightChangeKg >= 0 ? '+' : '';
        const deltaStr =
          system === 'metric'
            ? `${sign}${result.weightChangeKg} kg`
            : `${sign}${result.weightChangeLbs?.toFixed(1)} lbs`;
        const prevStr =
          system === 'metric'
            ? `${formatNumberTrimmed(inputPrevWeight ?? 0, 1)} kg`
            : `${formatNumberTrimmed(inputPrevWeight ?? 0, 1)} lbs`;
        optionalCards.push({
          title: 'WEIGHT TREND VS. PREVIOUS',
          value: `${deltaStr} (${result.weightChangePercent}%)`,
          subtitle: `Previous recorded: ${prevStr}`
        });
      }

      const cardCount = optionalCards.length;
      const gap = 10;
      const tileW = (CONTENT_W - gap * (cardCount - 1)) / cardCount;
      const preparedSubLines = optionalCards.map((c) => wrapLines(c.subtitle, 7.5, tileW - 20).slice(0, 2));
      const maxSubLines = Math.max(1, ...preparedSubLines.map((l) => l.length));
      const tileH = 48 + maxSubLines * 10;
      const rowTop = cursorY;

      optionalCards.forEach((card, idx) => {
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

    // Standard Adult BMI Classification Reference Band (visual scale with active marker)
    const scaleTop = cursorY;
    const scaleH = hasOptionalMetrics ? 64 : 74;
    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.85);
    doc.roundedRect(MARGIN_X, scaleTop, CONTENT_W, scaleH, 6, 6, 'FD');

    drawText('STANDARD ADULT BMI REFERENCE THRESHOLDS (AGES 20+)', MARGIN_X + 14, scaleTop + 17, {
      bold: true,
      size: 8.2,
      color: PALETTE.inkSecondary
    });

    const bands: Array<{
      name: BmiCategory;
      range: string;
      fill: RgbTuple;
      activeBorder: RgbTuple;
      text: RgbTuple;
    }> = [
      {
        name: 'Underweight',
        range: '< 18.5',
        fill: PALETTE.indigoBg,
        activeBorder: PALETTE.indigoAccent,
        text: PALETTE.indigoDark
      },
      {
        name: 'Healthy weight',
        range: '18.5 - 24.99',
        fill: PALETTE.brandGreenBg,
        activeBorder: PALETTE.brandGreen,
        text: PALETTE.brandGreenDark
      },
      {
        name: 'Overweight',
        range: '25.0 - 29.99',
        fill: PALETTE.amberBg,
        activeBorder: PALETTE.amberAccent,
        text: PALETTE.amberDark
      },
      {
        name: 'Obesity',
        range: '>= 30.0',
        fill: PALETTE.roseBg,
        activeBorder: PALETTE.roseAccent,
        text: PALETTE.roseDark
      }
    ];

    const bandGap = 8;
    const bandW = (CONTENT_W - 28 - bandGap * 3) / 4;
    const bandY = scaleTop + 24;
    const bandH = hasOptionalMetrics ? 32 : 38;

    bands.forEach((b, idx) => {
      const bx = MARGIN_X + 14 + idx * (bandW + bandGap);
      const isActive = b.name === result.bmiCategory;
      doc.setFillColor(...(isActive ? b.fill : PALETTE.surfaceSubtle));
      doc.setDrawColor(...(isActive ? b.activeBorder : PALETTE.borderSubtle));
      doc.setLineWidth(isActive ? 1.4 : 0.65);
      doc.roundedRect(bx, bandY, bandW, bandH, 4, 4, 'FD');

      drawText(b.name, bx + bandW / 2, bandY + (hasOptionalMetrics ? 13 : 15), {
        bold: isActive,
        size: 8.2,
        color: isActive ? b.text : PALETTE.inkSecondary,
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

    // =========================================================================
    // 5. ATHLETE BODY COMPOSITION CONTEXT SECTION
    // =========================================================================
    const contextItems = [
      {
        heading: 'Why BMI Does Not Measure Body Fat Directly',
        body: 'Body Mass Index evaluates total body weight relative to height squared without separating lean muscle tissue, skeletal density, and adipose (fat) mass.'
      },
      {
        heading: 'Why Muscular Athletes Can Have Elevated BMI Values',
        body: 'Skeletal muscle is substantially denser than fat tissue. Strength, power, and competitive athletes frequently register in the Overweight (25.0-29.99) or Obesity (>=30.0) BMI categories despite having athletic or low body-fat levels.'
      },
      {
        heading: 'Complementary Athletic Screening Practice',
        body: 'Interpret BMI alongside Waist-to-Height Ratio (WHtR < 0.50 reference), validated body-fat testing (DEXA, skinfolds, or multi-frequency BIA), and sport-specific conditioning benchmarks.'
      }
    ];

    const contextPadding = 14;
    const contextTextW = CONTENT_W - contextPadding * 2 - 10;
    const ctxFontSize = hasOptionalMetrics ? 8.1 : 8.6;
    const ctxLineH = hasOptionalMetrics ? 10.2 : 11.5;
    const ctxItemGap = hasOptionalMetrics ? 4.5 : 7;
    const ctxHeadStep = hasOptionalMetrics ? 11 : 12.5;

    const preparedItems = contextItems.map((item) => ({
      heading: item.heading,
      lines: wrapLines(item.body, ctxFontSize, contextTextW)
    }));

    const contextBodyHeight = preparedItems.reduce(
      (sum, item, idx) => sum + ctxHeadStep + item.lines.length * ctxLineH + (idx < preparedItems.length - 1 ? ctxItemGap : 0),
      0
    );
    const contextBoxH = 30 + contextBodyHeight + 8;
    const contextTop = cursorY;

    doc.setFillColor(...PALETTE.white);
    doc.setDrawColor(...PALETTE.borderMain);
    doc.setLineWidth(0.9);
    doc.roundedRect(MARGIN_X, contextTop, CONTENT_W, contextBoxH, 6, 6, 'FD');

    doc.setFillColor(...PALETTE.amberAccent);
    doc.roundedRect(MARGIN_X, contextTop, 4, contextBoxH, 2, 2, 'F');

    drawText('ATHLETE BODY COMPOSITION CONTEXT', MARGIN_X + 14, contextTop + 17, {
      bold: true,
      size: 8.6,
      color: PALETTE.inkPrimary
    });
    doc.setDrawColor(...PALETTE.borderSubtle);
    doc.setLineWidth(0.65);
    doc.line(MARGIN_X + 14, contextTop + 23, PAGE_W - MARGIN_X - 14, contextTop + 23);

    let cy = contextTop + 36;
    preparedItems.forEach((item, idx) => {
      doc.setFillColor(...PALETTE.amberAccent);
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

      if (idx < preparedItems.length - 1) {
        cy += ctxItemGap;
      }
    });

    cursorY = contextTop + contextBoxH + sectionGap;

    // =========================================================================
    // 6. EDUCATIONAL DISCLAIMER BOX
    // =========================================================================
    const disclaimerBody =
      'Educational screening only. Not a medical diagnosis. Calculations are based on standard adult BMI formulas and user-provided measurements and do not replace individualized sports medicine, nutrition, or clinical body composition evaluation.';
    const discLines = wrapLines(disclaimerBody, 8.1, CONTENT_W - 28);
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
    // 7. PROFESSIONAL BRANDED FOOTER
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
      drawText('  |  Athlete BMI Assessment Report  |  https://glovotools.com', MARGIN_X + 46, FOOTER_LINE_Y + 16, {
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
      filename: buildAthleteBmiPdfFileName(generatedAt),
      pageCount: totalPages
    };
  } catch (error) {
    console.error('[AthleteBmiPdfService] Failed to generate PDF report:', error);
    throw error;
  }
}

export function downloadAthleteBmiPdf(input: AthleteBmiPdfInput): {
  filename: string;
  byteLength: number;
  pageCount: number;
} {
  try {
    const { bytes, filename, pageCount } = generateAthleteBmiPdf(input);

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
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
      byteLength: bytes.byteLength,
      pageCount
    };
  } catch (error) {
    console.error('[AthleteBmiPdfService] Failed to download PDF report:', error);
    throw error;
  }
}

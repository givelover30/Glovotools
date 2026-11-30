import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';
import type { PregnancyResult, PregnancyType, MeasurementSystem } from '../../../engine/pregnancyWeightGainEngine';

export interface PregnancyWeightGainPdfInput {
  result: PregnancyResult;
  system: MeasurementSystem;
  pregnancyType: PregnancyType;
  inputHeight: number;
  inputPreWeight: number;
  inputCurrWeight: number;
  generatedAt?: Date;
}

export function buildPregnancyWeightGainFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Pregnancy_Weight_Gain_Report_${y}-${m}-${d}.pdf`;
}

export function generatePregnancyWeightGainPdf(input: PregnancyWeightGainPdfInput): GeneratedBmiFamilyPdf {
  const {
    result,
    system,
    pregnancyType,
    inputHeight,
    inputPreWeight,
    inputCurrWeight,
    generatedAt = new Date()
  } = input;

  const weightUnit = system === 'metric' ? 'kg' : 'lbs';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${result.heightCm.toFixed(1)} cm)`;
  const preWeightDisplay = system === 'metric' ? `${inputPreWeight} kg` : `${inputPreWeight} lbs (${result.preWeightKg.toFixed(1)} kg)`;
  const currWeightDisplay = system === 'metric' ? `${inputCurrWeight} kg` : `${inputCurrWeight} lbs (${result.currentWeightKg.toFixed(1)} kg)`;

  const gainStr =
    system === 'metric'
      ? `${result.actualGainKg} kg (${result.actualGainLbs} lbs)`
      : `${result.actualGainLbs} lbs (${result.actualGainKg} kg)`;

  const targetRangeStr =
    system === 'metric'
      ? `${result.minGainKg} – ${result.maxGainKg} kg`
      : `${result.minGainLbs} – ${result.maxGainLbs} lbs`;

  const pdf = generateBmiFamilyPdf({
    calculatorId: 'bmi-pregnancy-weight-gain-calculator',
    calculatorName: 'Pregnancy Weight Gain Report',
    categorySubtitle: 'Gestational weight gain standards based on 2009 IOM / National Academies guidelines',
    generatedAt,
    system,
    heightInput: inputHeight,
    weightInput: inputCurrWeight,
    bmi: result.prePregnancyBmi,
    bmiCategory: result.bmiCategory,
    statusTone: 'success',
    primaryValue: gainStr,
    primaryLabel: 'Actual Gestational Weight Gained',
    statusBadge: result.status,
    statusInterpretation: `Gestational age: ${result.gestationalFormatted}. Pre-pregnancy BMI ${result.prePregnancyBmi} (${result.bmiCategory}). Recommended total gain range: ${targetRangeStr}. Status: ${result.status}.`,
    healthyWeightRangeStr: targetRangeStr,
    profileRows: [
      { label: 'Pregnancy Type', value: pregnancyType.charAt(0).toUpperCase() + pregnancyType.slice(1) },
      { label: 'Gestational Age', value: result.gestationalFormatted },
      { label: 'Pre-Pregnancy Height', value: heightDisplay },
      { label: 'Pre-Pregnancy Weight', value: preWeightDisplay },
      { label: 'Current Weight', value: currWeightDisplay }
    ],
    referenceRows: [
      { label: 'Pre-Pregnancy BMI', value: `${result.prePregnancyBmi} (${result.bmiCategory})` },
      { label: 'Minimum Recommended Gain', value: system === 'metric' ? `${result.minGainKg} kg` : `${result.minGainLbs} lbs` },
      { label: 'Maximum Recommended Gain', value: system === 'metric' ? `${result.maxGainKg} kg` : `${result.maxGainLbs} lbs` }
    ],
    optionalMetrics: result.weeklyRate && pregnancyType === 'singleton' ? [
      {
        title: 'WEEKLY RATE (2ND/3RD TRIMESTER)',
        value: system === 'metric' ? `${result.weeklyRate.meanKg} kg/wk` : `${result.weeklyRate.meanLbs} lbs/wk`,
        subtitle: `Range: ${system === 'metric' ? `${result.weeklyRate.minKg}–${result.weeklyRate.maxKg}` : `${result.weeklyRate.minLbs}–${result.weeklyRate.maxLbs}`} ${weightUnit}/wk`
      }
    ] : [],
    contextParagraphs: [
      {
        heading: 'Institute of Medicine (IOM) Guidelines',
        body: 'Optimal gestational weight gain ranges are established by pre-pregnancy BMI category to support healthy fetal development while reducing risks of pregnancy complications.'
      },
      {
        heading: 'Individualized Obstetric Care',
        body: 'Weight gain varies across trimesters and individual circumstances. Regular monitoring by an obstetrician or midwife ensures healthy pregnancy progression.'
      }
    ],
    disclaimerText: 'Educational gestational weight gain report based on IOM guidelines. Not medical advice. Consult your obstetric healthcare professional for individualized pregnancy care.'
  });

  pdf.filename = buildPregnancyWeightGainFileName(generatedAt);
  return pdf;
}

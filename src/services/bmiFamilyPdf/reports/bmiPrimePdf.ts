import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';
import type { BmiPrimeResult, MeasurementSystem } from '../../../engine/bmiPrimeEngine.ts';

export interface BmiPrimePdfInput {
  result: BmiPrimeResult;
  system: MeasurementSystem;
  inputHeight: number;
  inputWeight: number;
  generatedAt?: Date;
}

export function buildBmiPrimeFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_BMI_Prime_Report_${y}-${m}-${d}.pdf`;
}

export function generateBmiPrimePdf(input: BmiPrimePdfInput): GeneratedBmiFamilyPdf {
  const {
    result,
    system,
    inputHeight,
    inputWeight,
    generatedAt = new Date()
  } = input;

  const weightUnit = system === 'metric' ? 'kg' : 'lbs';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${result.heightCm.toFixed(1)} cm)`;
  const weightDisplay = system === 'metric' ? `${inputWeight} kg` : `${inputWeight} lbs (${result.weightKg.toFixed(1)} kg)`;

  const healthyRangeStr =
    system === 'metric'
      ? `${result.healthyWeightMinKg} – ${result.healthyWeightMaxKg} kg`
      : `${result.healthyWeightMinLbs.toFixed(1)} – ${result.healthyWeightMaxLbs.toFixed(1)} lbs`;

  let tone: 'success' | 'warning' | 'error' = 'success';
  if (result.bmiPrime < 0.74) tone = 'warning';
  else if (result.bmiPrime >= 1.0 && result.bmiPrime < 1.2) tone = 'warning';
  else if (result.bmiPrime >= 1.2) tone = 'error';

  const diffStr = result.percentageDifference > 0 ? `+${result.percentageDifference}%` : `${result.percentageDifference}%`;

  const pdf = generateBmiFamilyPdf({
    calculatorId: 'bmi-prime-calculator',
    calculatorName: 'BMI Prime Assessment Report',
    categorySubtitle: 'Proportional BMI ratio relative to the standard adult reference threshold of 25',
    generatedAt,
    system,
    heightInput: inputHeight,
    weightInput: inputWeight,
    bmi: result.bmi,
    bmiCategory: result.bmiCategory,
    statusTone: tone,
    primaryValue: result.bmiPrime.toFixed(2),
    primaryUnit: 'ratio',
    primaryLabel: 'BMI Prime Score',
    statusBadge: result.interpretation,
    statusInterpretation: `BMI Prime is the ratio of calculated BMI (${result.bmi}) to the reference threshold of 25. Your BMI Prime score is ${result.bmiPrime} (${diffStr} relative to threshold).`,
    healthyWeightRangeStr: healthyRangeStr,
    profileRows: [
      { label: 'System', value: system === 'metric' ? 'Metric (cm, kg)' : 'Imperial (in, lbs)' },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ],
    referenceRows: [
      { label: 'Standard BMI', value: `${result.bmi} kg/m²` },
      { label: 'Percentage vs. Threshold 25', value: diffStr },
      { label: 'Reference Threshold', value: '25.0 kg/m² (BMI Prime = 1.0)' },
      { label: 'Healthy Min (BMI 18.5)', value: system === 'metric' ? `${result.healthyWeightMinKg} kg` : `${result.healthyWeightMinLbs.toFixed(1)} lbs` }
    ],
    referenceBands: [
      { name: 'Underweight', range: '< 0.74', active: result.bmiPrime < 0.74 },
      { name: 'Normal', range: '0.74–0.99', active: result.bmiPrime >= 0.74 && result.bmiPrime < 1.0 },
      { name: 'Overweight', range: '1.0–1.19', active: result.bmiPrime >= 1.0 && result.bmiPrime < 1.2 },
      { name: 'Obese', range: '1.2 and above', active: result.bmiPrime >= 1.2 }
    ],
    contextParagraphs: [
      {
        heading: 'Understanding BMI Prime',
        body: 'BMI Prime provides a direct proportion: a BMI Prime of 1.0 means you are exactly at the upper limit of the WHO healthy weight range (BMI 25). Values below 1.0 are below the threshold, while values above 1.0 exceed it.'
      },
      {
        heading: 'Clinical Screening Use',
        body: 'Like standard BMI, BMI Prime is a body-mass screening tool and does not independently measure body fat or muscular composition.'
      }
    ],
    disclaimerText: 'Educational BMI Prime screening report. Not a medical diagnosis. Consult a qualified healthcare professional for professional health evaluation.'
  });

  pdf.filename = buildBmiPrimeFileName(generatedAt);
  return pdf;
}

import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';

export interface AdultBmiPdfInput {
  age: number;
  heightCm: number;
  weightKg: number;
  system: 'metric' | 'imperial';
  inputHeight: number;
  inputWeight: number;
  bmi: number;
  bmiCategory: string;
  minIdealWeight: number;
  maxIdealWeight: number;
  bmiPrime: number;
  ponderalIndex: number;
  generatedAt?: Date;
}

export function buildAdultBmiFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Adult_BMI_Report_${y}-${m}-${d}.pdf`;
}

export function generateAdultBmiPdf(input: AdultBmiPdfInput): GeneratedBmiFamilyPdf {
  const {
    age,
    heightCm,
    weightKg,
    system,
    inputHeight,
    inputWeight,
    bmi,
    bmiCategory,
    minIdealWeight,
    maxIdealWeight,
    bmiPrime,
    ponderalIndex,
    generatedAt = new Date()
  } = input;

  const weightUnit = system === 'metric' ? 'kg' : 'lbs';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${heightCm.toFixed(1)} cm)`;
  const weightDisplay = system === 'metric' ? `${inputWeight} kg` : `${inputWeight} lbs (${weightKg.toFixed(1)} kg)`;

  let tone: 'success' | 'warning' | 'error' = 'success';
  if (bmi < 18.5) tone = 'warning';
  else if (bmi >= 25.0 && bmi < 30) tone = 'warning';
  else if (bmi >= 30) tone = 'error';

  const healthyRangeStr =
    system === 'metric'
      ? `${minIdealWeight} – <${maxIdealWeight} kg`
      : `${minIdealWeight} – <${maxIdealWeight} lbs`;

  const pdf = generateBmiFamilyPdf({
    calculatorId: 'bmi',
    calculatorName: 'Adult BMI Assessment Report',
    categorySubtitle: 'WHO / CDC standard adult Body Mass Index assessment (Ages 20+)',
    generatedAt,
    system,
    age,
    heightInput: inputHeight,
    weightInput: inputWeight,
    bmi,
    bmiCategory,
    statusTone: tone,
    primaryValue: bmi.toFixed(1),
    primaryUnit: 'kg/m²',
    primaryLabel: 'Body Mass Index (BMI)',
    statusBadge: bmiCategory,
    statusInterpretation: `Standard adult WHO BMI classifies ${bmi.toFixed(1)} kg/m² as ${bmiCategory}. Healthy weight range corresponds to BMI 18.5 to <25.0 (exclusive upper limit).`,
    healthyWeightRangeStr: healthyRangeStr,
    profileRows: [
      { label: 'Age', value: `${age} years` },
      { label: 'System', value: system === 'metric' ? 'Metric (cm, kg)' : 'Imperial (in, lbs)' },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ],
    referenceRows: [
      { label: 'BMI Prime', value: bmiPrime.toFixed(2) },
      { label: 'Ponderal Index', value: `${ponderalIndex.toFixed(1)} kg/m³` },
      { label: 'Lower Ref (BMI 18.5)', value: `${minIdealWeight} ${weightUnit}` },
      { label: 'Upper Ref (BMI 25.0)', value: `${maxIdealWeight} ${weightUnit}` }
    ],
    referenceBands: [
      { name: 'Underweight', range: '< 18.5', active: bmi < 18.5 },
      { name: 'Normal', range: '18.5–<25.0', active: bmi >= 18.5 && bmi < 25.0 },
      { name: 'Overweight', range: '25.0–29.9', active: bmi >= 25.0 && bmi < 30.0 },
      { name: 'Obese', range: '30.0 and above', active: bmi >= 30.0 }
    ],
    contextParagraphs: [
      {
        heading: 'WHO Body Mass Index Criteria',
        body: 'Body Mass Index (BMI) is a standardized screening tool relating body weight to height. It is used internationally by the World Health Organization (WHO) to categorize adult weight status.'
      },
      {
        heading: 'Interpretation & Limitations',
        body: 'BMI does not differentiate between fat mass, bone density, and muscle mass. Athletic or muscular individuals may register elevated BMI values despite having low body fat.'
      }
    ],
    disclaimerText: 'Educational screening report only. Not a medical diagnosis. Consult a qualified healthcare professional for clinical health evaluation and nutrition guidance.'
  });

  pdf.filename = buildAdultBmiFileName(generatedAt);
  return pdf;
}

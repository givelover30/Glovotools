import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';
import type { SeniorBmiResult } from '../../../engine/seniorBmiEngine';

export interface SeniorBmiPdfInput {
  result: SeniorBmiResult;
  system: 'metric' | 'imperial';
  sex: string;
  inputHeight: number;
  inputWeight: number;
  inputWaist?: number;
  inputPrevWeight?: number;
  generatedAt?: Date;
}

export function buildSeniorBmiFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Senior_BMI_Report_${y}-${m}-${d}.pdf`;
}

export function generateSeniorBmiPdf(input: SeniorBmiPdfInput): GeneratedBmiFamilyPdf {
  const {
    result,
    system,
    sex,
    inputHeight,
    inputWeight,
    inputWaist,
    inputPrevWeight,
    generatedAt = new Date()
  } = input;

  const weightUnit = system === 'metric' ? 'kg' : 'lbs';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${result.heightCm.toFixed(1)} cm)`;
  const weightDisplay = system === 'metric' ? `${inputWeight} kg` : `${inputWeight} lbs (${result.weightKg.toFixed(1)} kg)`;

  const healthyRangeStr =
    system === 'metric'
      ? `${result.healthyWeightMinKg}–${result.healthyWeightMaxKg} kg`
      : `${result.healthyWeightMinLbs.toFixed(1)}–${result.healthyWeightMaxLbs.toFixed(1)} lbs`;

  let tone: 'success' | 'warning' | 'error' = 'success';
  if (result.bmi < 18.5) tone = 'warning';
  else if (result.bmi >= 25.0 && result.bmi < 30) tone = 'warning';
  else if (result.bmi >= 30) tone = 'error';

  const optionalMetrics = [];
  if (result.waistSupplied && result.whtr !== undefined) {
    optionalMetrics.push({
      title: 'WAIST-TO-HEIGHT RATIO',
      value: `${result.whtr}`,
      subtitle: `Waist: ${inputWaist} ${system === 'metric' ? 'cm' : 'in'} | ${result.whtrInterpretation ?? ''}`
    });
  }
  if (result.prevWeightSupplied && result.weightChangeKg !== undefined) {
    const sign = result.weightChangeKg >= 0 ? '+' : '';
    const deltaStr =
      system === 'metric'
        ? `${sign}${result.weightChangeKg} kg`
        : `${sign}${result.weightChangeLbs?.toFixed(1)} lbs`;
    optionalMetrics.push({
      title: 'WEIGHT TREND VS. PREVIOUS',
      value: `${deltaStr} (${result.weightChangePercent}%)`,
      subtitle: `Previous: ${inputPrevWeight} ${weightUnit}`
    });
  }

  const pdf = generateBmiFamilyPdf({
    calculatorId: 'bmi-senior-assessment-calculator',
    calculatorName: 'Senior BMI Assessment Report',
    categorySubtitle: 'Specialized screening and health context for adults aged 65 and older',
    generatedAt,
    system,
    age: result.age,
    sex,
    heightInput: inputHeight,
    weightInput: inputWeight,
    bmi: result.bmi,
    bmiCategory: result.bmiCategory,
    statusTone: tone,
    primaryValue: result.bmi.toFixed(1),
    primaryUnit: 'kg/m²',
    primaryLabel: 'Senior Body Mass Index (BMI)',
    statusBadge: result.bmiCategory,
    statusInterpretation: `Senior assessment for age ${result.age}. BMI score ${result.bmi.toFixed(1)} is categorized as ${result.bmiCategory}. In older adults, physiological changes in body composition and height require careful clinical interpretation.`,
    healthyWeightRangeStr: healthyRangeStr,
    profileRows: [
      { label: 'Age', value: `${result.age} years` },
      { label: 'Sex', value: sex.charAt(0).toUpperCase() + sex.slice(1) },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ],
    referenceRows: [
      { label: 'Healthy Min (BMI 18.5)', value: system === 'metric' ? `${result.healthyWeightMinKg} kg` : `${result.healthyWeightMinLbs.toFixed(1)} lbs` },
      { label: 'Healthy Max (BMI 24.99)', value: system === 'metric' ? `${result.healthyWeightMaxKg} kg` : `${result.healthyWeightMaxLbs.toFixed(1)} lbs` },
      { label: 'Screening Standard', value: 'NICE / WHO Senior Guidelines' }
    ],
    optionalMetrics,
    referenceBands: [
      { name: 'Underweight', range: '< 18.5', active: result.bmi < 18.5 },
      { name: 'Healthy', range: '18.5–24.99', active: result.bmi >= 18.5 && result.bmi < 25.0 },
      { name: 'Overweight', range: '25.0–29.9', active: result.bmi >= 25.0 && result.bmi < 30.0 },
      { name: 'Obesity', range: '30.0 and above', active: result.bmi >= 30.0 }
    ],
    contextParagraphs: [
      {
        heading: 'Senior Body Composition Shifts',
        body: 'As adults age, muscle mass and bone density naturally decrease while visceral fat may increase. Height loss over time can also influence BMI values.'
      },
      {
        heading: 'Clinical Interpretation',
        body: 'BMI in older adults should be evaluated alongside functional mobility, nutritional status, and waist circumference rather than in isolation.'
      }
    ],
    disclaimerText: 'Educational senior screening report. Not a medical diagnosis. Consult a geriatrician or healthcare professional for individualized health and functional evaluation.'
  });

  pdf.filename = buildSeniorBmiFileName(generatedAt);
  return pdf;
}

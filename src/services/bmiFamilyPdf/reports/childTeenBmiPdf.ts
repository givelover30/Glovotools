import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';

export interface ChildTeenBmiPdfInput {
  sex: 'male' | 'female';
  ageYears: number;
  ageMonths: number;
  heightCm: number;
  weightKg: number;
  system: 'metric' | 'imperial';
  inputHeight: number;
  inputWeight: number;
  bmi: number;
  percentile: number;
  bmiCategory: string;
  isSevereObesity: boolean;
  p95Val: number;
  sigmaVal: number;
  generatedAt?: Date;
}

export function buildChildTeenBmiFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Child_Teen_BMI_Report_${y}-${m}-${d}.pdf`;
}

export function generateChildTeenBmiPdf(input: ChildTeenBmiPdfInput): GeneratedBmiFamilyPdf {
  const {
    sex,
    ageYears,
    ageMonths,
    heightCm,
    weightKg,
    system,
    inputHeight,
    inputWeight,
    bmi,
    percentile,
    bmiCategory,
    isSevereObesity,
    p95Val,
    sigmaVal,
    generatedAt = new Date()
  } = input;

  const sexLabel = sex === 'male' ? 'Male (Boys Growth Curve)' : 'Female (Girls Growth Curve)';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${heightCm.toFixed(1)} cm)`;
  const weightDisplay = system === 'metric' ? `${inputWeight} kg` : `${inputWeight} lbs (${weightKg.toFixed(1)} kg)`;

  let tone: 'success' | 'warning' | 'error' = 'success';
  if (percentile < 5) tone = 'warning';
  else if (percentile >= 85 && percentile < 95) tone = 'warning';
  else if (percentile >= 95) tone = 'error';

  const pdf = generateBmiFamilyPdf({
    calculatorId: 'bmi-percentile-growth-chart-child-adolescent',
    calculatorName: 'Child & Teen BMI Growth Chart Report',
    categorySubtitle: 'CDC Extended BMI-for-Age pediatric growth reference (Ages 2–19)',
    generatedAt,
    system,
    age: ageYears,
    sex: sexLabel,
    heightInput: inputHeight,
    weightInput: inputWeight,
    bmi,
    bmiCategory,
    statusTone: tone,
    primaryValue: `${percentile.toFixed(1)}th`,
    primaryUnit: 'percentile',
    primaryLabel: 'BMI-for-Age Percentile',
    statusBadge: bmiCategory,
    statusInterpretation: `CDC growth charts evaluate pediatric weight status relative to age and sex. A BMI-for-age of ${percentile.toFixed(1)}th percentile is classified as ${bmiCategory}.${isSevereObesity ? ' Severe obesity criteria (>=120% of P95) met.' : ''}`,
    healthyWeightRangeStr: '5th to <85th percentile',
    profileRows: [
      { label: 'Age', value: `${ageYears}y ${ageMonths}m` },
      { label: 'Biological Sex', value: sexLabel },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ],
    referenceRows: [
      { label: 'Calculated BMI', value: `${bmi.toFixed(1)} kg/m²` },
      { label: 'CDC 95th Percentile (P95)', value: `${p95Val.toFixed(2)} kg/m²` },
      { label: 'Tail Dispersion (Sigma)', value: `${sigmaVal.toFixed(2)}` },
      { label: 'Reference Standard', value: 'CDC Extended Half-Normal' }
    ],
    referenceBands: [
      { name: 'Underweight', range: '< 5th', active: percentile < 5 },
      { name: 'Healthy', range: '5th–85th', active: percentile >= 5 && percentile < 85 },
      { name: 'Overweight', range: '85th–95th', active: percentile >= 85 && percentile < 95 },
      { name: 'Obesity', range: '95th percentile and above', active: percentile >= 95 }
    ],
    contextParagraphs: [
      {
        heading: 'Pediatric BMI-for-Age Percentiles',
        body: 'Unlike adult BMI thresholds, child and teen BMI is age- and sex-specific because body composition changes during growth and development. Percentiles compare the child to the 2000 CDC growth reference curves.'
      },
      {
        heading: 'Clinical Evaluation',
        body: 'Pediatric screening percentiles help identify potential nutritional or growth risks. They should be interpreted by a pediatrician in the context of overall growth velocity and family medical history.'
      }
    ],
    disclaimerText: 'Pediatric screening report based on CDC growth reference standards. Not a medical diagnosis. Consult a pediatrician or pediatric healthcare specialist for clinical assessment.'
  });

  pdf.filename = buildChildTeenBmiFileName(generatedAt);
  return pdf;
}

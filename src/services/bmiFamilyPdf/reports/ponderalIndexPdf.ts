import { generateBmiFamilyPdf } from '../bmiFamilyPdfLayout.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';
import type { PonderalIndexResult, MeasurementSystem } from '../../../engine/ponderalIndexEngine.ts';

export interface PonderalIndexPdfInput {
  result: PonderalIndexResult;
  system: MeasurementSystem;
  inputHeight: number;
  inputWeight: number;
  inputPrevWeight?: number;
  generatedAt?: Date;
}

export function buildPonderalIndexFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Ponderal_Index_Report_${y}-${m}-${d}.pdf`;
}

export function generatePonderalIndexPdf(input: PonderalIndexPdfInput): GeneratedBmiFamilyPdf {
  const {
    result,
    system,
    inputHeight,
    inputWeight,
    inputPrevWeight,
    generatedAt = new Date()
  } = input;

  const weightUnit = system === 'metric' ? 'kg' : 'lbs';
  const heightDisplay = system === 'metric' ? `${inputHeight} cm` : `${inputHeight} in (${result.heightCm.toFixed(1)} cm)`;
  const weightDisplay = system === 'metric' ? `${inputWeight} kg` : `${inputWeight} lbs (${result.weightKg.toFixed(1)} kg)`;

  const optionalMetrics = [];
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
    calculatorId: 'ponderal-index-calculator',
    calculatorName: 'Ponderal Index (Rohrer Index) Report',
    categorySubtitle: 'Volumetric body-size proportion metric (weight in kg / height in m³)',
    generatedAt,
    system,
    age: result.age,
    heightInput: inputHeight,
    weightInput: inputWeight,
    bmi: result.bmi,
    bmiCategory: 'Standard BMI Comparison',
    statusTone: 'success',
    primaryValue: `${result.ponderalIndex}`,
    primaryUnit: 'kg/m³',
    primaryLabel: 'Ponderal Index (Rohrer Index)',
    statusBadge: 'Volumetric Stature',
    statusInterpretation: `Ponderal Index evaluates volumetric mass density by dividing weight by height cubed (${result.ponderalIndex} kg/m³). Compared to BMI (height squared), Ponderal Index scales mass more consistently across varying statures.`,
    profileRows: [
      { label: 'Age', value: `${result.age} years` },
      { label: 'Height', value: heightDisplay },
      { label: 'Weight', value: weightDisplay }
    ],
    referenceRows: [
      { label: 'Standard BMI Comparison', value: `${result.bmi} kg/m²` },
      { label: 'Calculation Formula', value: 'Weight (kg) / Height (m)³' },
      { label: 'Screening Standard', value: 'Rohrer Anthropometric Index' }
    ],
    optionalMetrics,
    contextParagraphs: [
      {
        heading: 'Ponderal Index vs. Body Mass Index',
        body: 'While Body Mass Index (BMI) divides weight by height squared, Ponderal Index divides weight by height cubed. Because height is cubed, Ponderal Index accounts more accurately for differences in body build across taller and shorter individuals.'
      },
      {
        heading: 'Anthropometric Use Cases',
        body: 'Ponderal Index is widely used in neonatal screening, pediatrics, and specialized anthropometric evaluations to assess body proportionality.'
      }
    ],
    disclaimerText: 'Educational Ponderal Index screening report. Not a medical diagnosis. Consult a qualified healthcare professional for professional health interpretation.'
  });

  pdf.filename = buildPonderalIndexFileName(generatedAt);
  return pdf;
}

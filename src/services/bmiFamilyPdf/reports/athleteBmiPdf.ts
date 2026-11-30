import { generateAthleteBmiPdf, type AthleteBmiPdfInput } from '../../athleteBmiPdfService.ts';
import type { GeneratedBmiFamilyPdf } from '../bmiFamilyPdfTypes.ts';

export function buildAthleteBmiFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `Glovotools_Athlete_BMI_Assessment_Report_${y}-${m}-${d}.pdf`;
}

export function generateSharedAthleteBmiPdf(input: AthleteBmiPdfInput): GeneratedBmiFamilyPdf {
  const generated = generateAthleteBmiPdf(input);
  const date = input.generatedAt || new Date();
  const filename = buildAthleteBmiFileName(date);
  return {
    bytes: generated.bytes,
    filename,
    pageCount: generated.pageCount
  };
}

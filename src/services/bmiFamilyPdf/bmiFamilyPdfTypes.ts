import type { BmiCategory } from '../../engine/athleteBmiEngine.ts';

export type BmiFamilyToolId =
  | 'bmi'
  | 'bmi-percentile-growth-chart-child-adolescent'
  | 'bmi-pregnancy-weight-gain-calculator'
  | 'bmi-senior-assessment-calculator'
  | 'bmi-athlete-assessment-calculator'
  | 'bmi-prime-calculator'
  | 'ponderal-index-calculator';

export interface BmiFamilyPdfOptions {
  calculatorId: BmiFamilyToolId;
  calculatorName: string;
  categorySubtitle: string;
  generatedAt?: Date;
  system: 'metric' | 'imperial';
  // Common result & input payload fields across BMI family
  age?: number;
  sex?: string;
  heightInput: number;
  weightInput: number;
  bmi?: number;
  bmiCategory?: string;
  statusTone?: 'success' | 'warning' | 'error';
  primaryValue: string;
  primaryUnit?: string;
  primaryLabel: string;
  statusBadge?: string;
  statusInterpretation?: string;
  healthyWeightRangeStr?: string;
  profileRows: Array<{ label: string; value: string }>;
  referenceRows?: Array<{ label: string; value: string }>;
  optionalMetrics?: Array<{ title: string; value: string; subtitle: string }>;
  referenceBands?: Array<{ name: string; range: string; active?: boolean }>;
  contextParagraphs: Array<{ heading: string; body: string }>;
  disclaimerText: string;
}

export interface GeneratedBmiFamilyPdf {
  bytes: Uint8Array;
  filename: string;
  pageCount: number;
}

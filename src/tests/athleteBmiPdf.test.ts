import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { calculateAthleteBmi } from '../engine/athleteBmiEngine.ts';
import {
  buildAthleteBmiPdfFileName,
  generateAthleteBmiPdf
} from '../services/athleteBmiPdfService.ts';

describe('AthleteBmiPdfService (Phase 5)', () => {
  it('builds standardized Glovotools Athlete BMI PDF filename', () => {
    const fixedDate = new Date(2026, 10, 29);
    expect(buildAthleteBmiPdfFileName(fixedDate)).toBe(
      'Glovotools_Athlete_BMI_Assessment_Report_2026-11-29.pdf'
    );
  });

  it('generates a valid single-page branded PDF for default metric athlete profile', async () => {
    const result = calculateAthleteBmi({
      age: 28,
      height: 180,
      weight: 85,
      system: 'metric',
      sportType: 'strength',
      trainingLevel: 'competitive'
    });

    const generated = generateAthleteBmiPdf({
      result,
      system: 'metric',
      inputHeight: 180,
      inputWeight: 85,
      sportType: 'strength',
      trainingLevel: 'competitive',
      generatedAt: new Date(2026, 10, 29, 16, 0)
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.pageCount).toBe(1);
    expect(generated.filename).toBe('Glovotools_Athlete_BMI_Assessment_Report_2026-11-29.pdf');

    const header = new TextDecoder('ascii').decode(generated.bytes.slice(0, 8));
    expect(header.startsWith('%PDF-1.')).toBe(true);

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(parsed.getTitle()).toBe('Athlete BMI Assessment Report - Glovotools');
    expect(parsed.getAuthor()).toBe('Glovotools');
    expect(parsed.getCreator()).toContain('jsPDF');
  });

  it('generates a clean single-page PDF when optional WHtR, body fat, and weight trend are supplied in imperial units', async () => {
    const result = calculateAthleteBmi({
      age: 31,
      height: 71,
      weight: 198,
      system: 'imperial',
      sportType: 'powerlifting',
      trainingLevel: 'professional',
      waist: 32.5,
      bodyFat: 11.8,
      prevWeight: 192
    });

    const generated = generateAthleteBmiPdf({
      result,
      system: 'imperial',
      inputHeight: 71,
      inputWeight: 198,
      inputWaist: 32.5,
      inputPrevWeight: 192,
      sportType: 'powerlifting',
      trainingLevel: 'professional',
      generatedAt: new Date(2026, 10, 29, 16, 5)
    });

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(generated.bytes.byteLength).toBeGreaterThan(2000);
  });
});

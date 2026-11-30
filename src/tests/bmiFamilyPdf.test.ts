import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { BmiFamilyPdfService } from '../services/bmiFamilyPdf/bmiFamilyPdfService.ts';
import { calculateAthleteBmi } from '../engine/athleteBmiEngine.ts';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine.ts';
import { calculateSeniorBmi } from '../engine/seniorBmiEngine.ts';
import { calculateBmiPrime } from '../engine/bmiPrimeEngine.ts';
import { calculatePonderalIndex } from '../engine/ponderalIndexEngine.ts';

describe('BmiFamilyPdfService (Shared Architecture)', () => {
  it('generates Adult BMI PDF report', async () => {
    const generated = BmiFamilyPdfService.generateAdultBmi({
      age: 30,
      heightCm: 175,
      weightKg: 70,
      system: 'metric',
      inputHeight: 175,
      inputWeight: 70,
      bmi: 22.86,
      bmiCategory: 'Healthy weight',
      minIdealWeight: 56.7,
      maxIdealWeight: 76.5,
      bmiPrime: 0.91,
      ponderalIndex: 13.06
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Adult_BMI_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(parsed.getTitle()).toContain('Adult BMI Assessment Report');
  });

  it('generates Child & Teen BMI PDF report', async () => {
    const generated = BmiFamilyPdfService.generateChildTeenBmi({
      sex: 'male',
      ageYears: 10,
      ageMonths: 6,
      heightCm: 138,
      weightKg: 32,
      system: 'metric',
      inputHeight: 138,
      inputWeight: 32,
      bmi: 16.8,
      percentile: 65,
      bmiCategory: 'Healthy weight',
      isSevereObesity: false,
      p95Val: 19.8,
      sigmaVal: 1.4
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Child_Teen_BMI_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('generates Pregnancy Weight Gain PDF report', async () => {
    const result = calculatePregnancyWeightGain({
      height: 165,
      prePregnancyWeight: 60,
      currentWeight: 68,
      gestationalWeeks: 24,
      gestationalDays: 0,
      pregnancyType: 'singleton',
      system: 'metric'
    });

    const generated = BmiFamilyPdfService.generatePregnancyWeightGain({
      result,
      system: 'metric',
      pregnancyType: 'singleton',
      inputHeight: 165,
      inputPreWeight: 60,
      inputCurrWeight: 68
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Pregnancy_Weight_Gain_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('generates Senior BMI Assessment PDF report', async () => {
    const result = calculateSeniorBmi({
      age: 72,
      height: 168,
      weight: 65,
      system: 'metric',
      sex: 'female',
      waist: 86,
      prevWeight: 67.5
    });

    const generated = BmiFamilyPdfService.generateSeniorBmi({
      result,
      system: 'metric',
      sex: 'female',
      inputHeight: 168,
      inputWeight: 65,
      inputWaist: 86,
      inputPrevWeight: 67.5
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Senior_BMI_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('generates Athlete BMI Assessment PDF report', async () => {
    const result = calculateAthleteBmi({
      age: 27,
      height: 182,
      weight: 88,
      system: 'metric',
      sportType: 'strength',
      trainingLevel: 'competitive'
    });

    const generated = BmiFamilyPdfService.generateAthleteBmi({
      result,
      system: 'metric',
      sportType: 'strength',
      trainingLevel: 'competitive',
      inputHeight: 182,
      inputWeight: 88
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Athlete_BMI_Assessment_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('generates BMI Prime PDF report', async () => {
    const result = calculateBmiPrime({
      height: 175,
      weight: 73.5,
      system: 'metric',
      age: 30
    });

    const generated = BmiFamilyPdfService.generateBmiPrime({
      result,
      system: 'metric',
      inputHeight: 175,
      inputWeight: 73.5
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('BMI_Prime_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('generates Ponderal Index PDF report', async () => {
    const result = calculatePonderalIndex({
      height: 175,
      weight: 70,
      system: 'metric',
      age: 35
    });

    const generated = BmiFamilyPdfService.generatePonderalIndex({
      result,
      system: 'metric',
      inputHeight: 175,
      inputWeight: 70
    });

    expect(generated.bytes).toBeInstanceOf(Uint8Array);
    expect(generated.bytes.byteLength).toBeGreaterThan(1500);
    expect(generated.filename).toContain('Ponderal_Index_Report');

    const parsed = await PDFDocument.load(generated.bytes);
    expect(parsed.getPageCount()).toBe(1);
  });
});

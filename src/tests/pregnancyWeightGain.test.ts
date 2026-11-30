import { describe, it, expect } from 'vitest';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine';

describe('Pregnancy Weight Gain Calculation Engine (Phase 3)', () => {
  it('classifies pre-pregnancy BMI boundaries correctly', () => {
    // Underweight: < 18.5 (e.g. BMI 18.47)
    const r1 = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 50.2, currentWeight: 55, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(r1.bmiCategory).toBe('Underweight');

    // Normal weight: 18.5 - 24.99
    const r2 = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 55, currentWeight: 60, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(r2.bmiCategory).toBe('Normal weight');

    const r2Upper = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 68, currentWeight: 72, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(r2Upper.bmiCategory).toBe('Normal weight');

    // Overweight: 25.0 - 29.99
    const r3 = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 68.2, currentWeight: 72, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(r3.bmiCategory).toBe('Overweight');

    // Obese: >= 30.0
    const r4 = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 82, currentWeight: 85, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(r4.bmiCategory).toBe('Obese');
  });

  it('verifies official singleton total weight gain ranges', () => {
    // Underweight: 12.5 - 18 kg (28 - 40 lb)
    const u = calculatePregnancyWeightGain({ height: 160, prePregnancyWeight: 45, currentWeight: 50, gestationalWeeks: 15, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(u.minGainKg).toBe(12.5);
    expect(u.maxGainKg).toBe(18.0);
    expect(u.minGainLbs).toBe(28.0);
    expect(u.maxGainLbs).toBe(40.0);

    // Normal weight: 11.5 - 16 kg (25 - 35 lb)
    const n = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 65, gestationalWeeks: 15, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(n.minGainKg).toBe(11.5);
    expect(n.maxGainKg).toBe(16.0);
    expect(n.minGainLbs).toBe(25.0);
    expect(n.maxGainLbs).toBe(35.0);

    // Overweight: 7 - 11.5 kg (15 - 25 lb)
    const o = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 72, currentWeight: 78, gestationalWeeks: 15, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(o.minGainKg).toBe(7.0);
    expect(o.maxGainKg).toBe(11.5);
    expect(o.minGainLbs).toBe(15.0);
    expect(o.maxGainLbs).toBe(25.0);

    // Obese: 5 - 9 kg (11 - 20 lb)
    const b = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 85, currentWeight: 90, gestationalWeeks: 15, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(b.minGainKg).toBe(5.0);
    expect(b.maxGainKg).toBe(9.0);
    expect(b.minGainLbs).toBe(11.0);
    expect(b.maxGainLbs).toBe(20.0);
  });

  it('verifies official twin pregnancy weight gain ranges', () => {
    // Underweight twin: 50 - 62 lb
    const tu = calculatePregnancyWeightGain({ height: 160, prePregnancyWeight: 45, currentWeight: 60, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'twins' });
    expect(tu.minGainLbs).toBe(50.0);
    expect(tu.maxGainLbs).toBe(62.0);

    // Normal weight twin: 37 - 54 lb
    const tn = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 75, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'twins' });
    expect(tn.minGainLbs).toBe(37.0);
    expect(tn.maxGainLbs).toBe(54.0);

    // Overweight twin: 31 - 50 lb
    const to = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 72, currentWeight: 85, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'twins' });
    expect(to.minGainLbs).toBe(31.0);
    expect(to.maxGainLbs).toBe(50.0);

    // Obese twin: 25 - 42 lb
    const tb = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 85, currentWeight: 95, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'twins' });
    expect(tb.minGainLbs).toBe(25.0);
    expect(tb.maxGainLbs).toBe(42.0);
  });

  it('verifies metric and imperial unit equivalence', () => {
    const metricRes = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 68, gestationalWeeks: 24, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });

    const imperialRes = calculatePregnancyWeightGain({
      height: 64.9606, prePregnancyWeight: 132.277, currentWeight: 149.914, gestationalWeeks: 24, gestationalDays: 0, system: 'imperial', pregnancyType: 'singleton'
    });

    expect(metricRes.prePregnancyBmi).toBeCloseTo(imperialRes.prePregnancyBmi, 1);
    expect(metricRes.bmiCategory).toBe(imperialRes.bmiCategory);
    expect(metricRes.minGainKg).toBeCloseTo(imperialRes.minGainKg, 0);
    expect(metricRes.actualGainKg).toBeCloseTo(imperialRes.actualGainLbs / 2.20462, 1);
  });

  it('evaluates weight gain progress statuses correctly', () => {
    const below = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 63, gestationalWeeks: 30, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(below.status).toBe('Below recommended range');

    const within = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 69, gestationalWeeks: 30, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(within.status).toBe('Within recommended range');

    const above = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 78, gestationalWeeks: 30, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(above.status).toBe('Above recommended range');

    const negative = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 58, gestationalWeeks: 10, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(negative.actualGainKg).toBe(-2);
    expect(negative.status).toBe('Below recommended range');
  });

  it('handles gestational age edge cases and validation', () => {
    const w0 = calculatePregnancyWeightGain({
      height: 170, prePregnancyWeight: 65, currentWeight: 65, gestationalWeeks: 0, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton'
    });
    expect(w0.isValid).toBe(true);
    expect(w0.gestationalTotalDays).toBe(0);

    const w40 = calculatePregnancyWeightGain({
      height: 170, prePregnancyWeight: 65, currentWeight: 77, gestationalWeeks: 40, gestationalDays: 6, system: 'metric', pregnancyType: 'singleton'
    });
    expect(w40.isValid).toBe(true);
    expect(w40.gestationalTotalDays).toBe(40 * 7 + 6);

    const invalid = calculatePregnancyWeightGain({
      height: 0, prePregnancyWeight: -5, currentWeight: 50, gestationalWeeks: 50, gestationalDays: 10, system: 'metric', pregnancyType: 'singleton'
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('handles triplets and higher order pregnancies with advisory flag', () => {
    const triplets = calculatePregnancyWeightGain({
      height: 165, prePregnancyWeight: 60, currentWeight: 70, gestationalWeeks: 20, gestationalDays: 0, system: 'metric', pregnancyType: 'triplets'
    });
    expect(triplets.isTripletsOrMore).toBe(true);
    expect(triplets.minGainKg).toBe(0);
    expect(triplets.maxGainKg).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import { calculateSeniorBmi } from '../engine/seniorBmiEngine';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine';

describe('Senior BMI Assessment Engine (Phase 4)', () => {
  it('classifies standard adult BMI boundaries correctly for seniors', () => {
    // Underweight: < 18.5 (e.g. 18.47)
    const r1 = calculateSeniorBmi({ age: 70, height: 170, weight: 53.3, system: 'metric' });
    expect(r1.bmiCategory).toBe('Underweight');

    // Healthy weight: 18.5 to 24.99
    const r2 = calculateSeniorBmi({ age: 70, height: 170, weight: 53.6, system: 'metric' });
    expect(r2.bmiCategory).toBe('Healthy weight');

    const r2Upper = calculateSeniorBmi({ age: 75, height: 170, weight: 72.2, system: 'metric' });
    expect(r2Upper.bmiCategory).toBe('Healthy weight');

    // Overweight: 25.0 to 29.99
    const r3 = calculateSeniorBmi({ age: 80, height: 170, weight: 72.3, system: 'metric' });
    expect(r3.bmiCategory).toBe('Overweight');

    // Obesity: >= 30.0
    const r4 = calculateSeniorBmi({ age: 68, height: 170, weight: 86.8, system: 'metric' });
    expect(r4.bmiCategory).toBe('Obesity');
  });

  it('validates age eligibility for seniors (65+)', () => {
    const under65 = calculateSeniorBmi({ age: 64, height: 170, weight: 70, system: 'metric' });
    expect(under65.isEligibleForSenior).toBe(false);

    const exact65 = calculateSeniorBmi({ age: 65, height: 170, weight: 70, system: 'metric' });
    expect(exact65.isEligibleForSenior).toBe(true);

    const senior90 = calculateSeniorBmi({ age: 90, height: 165, weight: 65, system: 'metric' });
    expect(senior90.isEligibleForSenior).toBe(true);
  });

  it('verifies metric and imperial unit equivalence', () => {
    const metricRes = calculateSeniorBmi({ age: 72, height: 170, weight: 75, system: 'metric', waist: 85, prevWeight: 73 });
    const imperialRes = calculateSeniorBmi({ age: 72, height: 66.9291, weight: 165.347, system: 'imperial', waist: 33.46, prevWeight: 160.937 });

    expect(metricRes.bmi).toBeCloseTo(imperialRes.bmi, 1);
    expect(metricRes.bmiCategory).toBe(imperialRes.bmiCategory);
    expect(metricRes.healthyWeightMinKg).toBeCloseTo(imperialRes.healthyWeightMinKg, 0);
  });

  it('evaluates waist-to-height ratio (WHtR) according to NICE guidelines', () => {
    const low = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric', waist: 80 });
    expect(low.whtrInterpretation).toBe('Lower central-adiposity screening range');

    const inc = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric', waist: 90 });
    expect(inc.whtrInterpretation).toBe('Increased central-adiposity screening range');

    const high = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric', waist: 105 });
    expect(high.whtrInterpretation).toBe('Higher central-adiposity screening range');
  });

  it('tracks optional weight change metrics', () => {
    const res = calculateSeniorBmi({ age: 75, height: 170, weight: 72, prevWeight: 70, system: 'metric' });
    expect(res.weightChangeKg).toBe(2);
    expect(res.weightChangePercent).toBeCloseTo(2.86, 1);
  });

  it('validates invalid inputs and boundary conditions', () => {
    const invalid = calculateSeniorBmi({ age: 70, height: 0, weight: -10, system: 'metric' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('maintains regression protection with Phase 3 engine', () => {
    const p3 = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 68, gestationalWeeks: 24, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(p3.bmiCategory).toBe('Normal weight');
  });
});

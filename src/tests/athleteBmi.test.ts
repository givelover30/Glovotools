import { describe, it, expect } from 'vitest';
import { calculateAthleteBmi } from '../engine/athleteBmiEngine';
import { calculateSeniorBmi } from '../engine/seniorBmiEngine';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine';

describe('Athlete BMI Assessment Engine (Phase 5)', () => {
  it('classifies standard adult BMI boundaries correctly for athletes', () => {
    // Underweight: < 18.5 (e.g. 18.47)
    const r1 = calculateAthleteBmi({ age: 25, height: 175, weight: 56.5, system: 'metric' });
    expect(r1.bmiCategory).toBe('Underweight');

    // Healthy weight: 18.5 to 24.99
    const r2 = calculateAthleteBmi({ age: 25, height: 175, weight: 57.0, system: 'metric' });
    expect(r2.bmiCategory).toBe('Healthy weight');

    const r2Upper = calculateAthleteBmi({ age: 28, height: 175, weight: 76.5, system: 'metric' });
    expect(r2Upper.bmiCategory).toBe('Healthy weight');

    // Overweight: 25.0 to 29.99
    const r3 = calculateAthleteBmi({ age: 30, height: 175, weight: 76.6, system: 'metric' });
    expect(r3.bmiCategory).toBe('Overweight');

    // Obesity: >= 30.0
    const r4 = calculateAthleteBmi({ age: 24, height: 175, weight: 92.0, system: 'metric' });
    expect(r4.bmiCategory).toBe('Obesity');
  });

  it('validates age eligibility for adults (20+)', () => {
    const under20 = calculateAthleteBmi({ age: 19, height: 175, weight: 75, system: 'metric' });
    expect(under20.isEligibleForAthlete).toBe(false);

    const exact20 = calculateAthleteBmi({ age: 20, height: 175, weight: 75, system: 'metric' });
    expect(exact20.isEligibleForAthlete).toBe(true);

    const adult40 = calculateAthleteBmi({ age: 40, height: 175, weight: 75, system: 'metric' });
    expect(adult40.isEligibleForAthlete).toBe(true);
  });

  it('verifies metric and imperial unit equivalence', () => {
    const metricRes = calculateAthleteBmi({ age: 26, height: 180, weight: 85, system: 'metric', sportType: 'strength', trainingLevel: 'professional', waist: 82, bodyFat: 12, prevWeight: 83 });
    const imperialRes = calculateAthleteBmi({ age: 26, height: 70.866, weight: 187.39, system: 'imperial', sportType: 'strength', trainingLevel: 'professional', waist: 32.28, bodyFat: 12, prevWeight: 182.98 });

    expect(metricRes.bmi).toBeCloseTo(imperialRes.bmi, 1);
    expect(metricRes.bmiCategory).toBe(imperialRes.bmiCategory);
    expect(metricRes.healthyWeightMinKg).toBeCloseTo(imperialRes.healthyWeightMinKg, 0);
  });

  it('evaluates waist-to-height ratio (WHtR) according to NICE guidelines', () => {
    const low = calculateAthleteBmi({ age: 25, height: 180, weight: 80, system: 'metric', waist: 85 });
    expect(low.whtrInterpretation).toBe('Lower central-adiposity screening range');

    const inc = calculateAthleteBmi({ age: 25, height: 180, weight: 80, system: 'metric', waist: 95 });
    expect(inc.whtrInterpretation).toBe('Increased central-adiposity screening range');

    const high = calculateAthleteBmi({ age: 25, height: 180, weight: 80, system: 'metric', waist: 110 });
    expect(high.whtrInterpretation).toBe('Higher central-adiposity screening range');
  });

  it('validates manual user-entered body-fat percentage rules', () => {
    const validBf = calculateAthleteBmi({ age: 25, height: 180, weight: 85, system: 'metric', bodyFat: 11.5 });
    expect(validBf.isValid).toBe(true);
    expect(validBf.bodyFatSupplied).toBe(true);
    expect(validBf.bodyFatPercentage).toBe(11.5);

    const invalidZero = calculateAthleteBmi({ age: 25, height: 180, weight: 85, system: 'metric', bodyFat: 0 });
    expect(invalidZero.isValid).toBe(false);

    const invalid100 = calculateAthleteBmi({ age: 25, height: 180, weight: 85, system: 'metric', bodyFat: 100 });
    expect(invalid100.isValid).toBe(false);
  });

  it('tracks weight trend changes', () => {
    const res = calculateAthleteBmi({ age: 28, height: 180, weight: 88, prevWeight: 85, system: 'metric' });
    expect(res.weightChangeKg).toBe(3);
    expect(res.weightChangePercent).toBeCloseTo(3.53, 1);
  });

  it('maintains regression protection with Phases 3 and 4 engines', () => {
    const p3 = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 68, gestationalWeeks: 24, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(p3.bmiCategory).toBe('Normal weight');

    const p4 = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric' });
    expect(p4.isEligibleForSenior).toBe(true);
  });
});

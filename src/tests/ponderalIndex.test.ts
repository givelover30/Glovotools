import { describe, it, expect } from 'vitest';
import { calculatePonderalIndex } from '../engine/ponderalIndexEngine';
import { calculateBmiPrime } from '../engine/bmiPrimeEngine';
import { calculateAthleteBmi } from '../engine/athleteBmiEngine';
import { calculateSeniorBmi } from '../engine/seniorBmiEngine';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine';

describe('Ponderal Index (Rohrer Index) Calculation Engine (Phase 7)', () => {
  it('calculates exact Ponderal Index for independent test cases', () => {
    // Case 1: Weight 70 kg, Height 1.75 m -> ~13.0612 kg/m³
    const c1 = calculatePonderalIndex({ age: 30, height: 175, weight: 70, system: 'metric' });
    expect(c1.ponderalIndex).toBeCloseTo(13.0612, 3);

    // Case 2: Weight 80 kg, Height 1.80 m -> ~13.7174 kg/m³
    const c2 = calculatePonderalIndex({ age: 30, height: 180, weight: 80, system: 'metric' });
    expect(c2.ponderalIndex).toBeCloseTo(13.7174, 3);

    // Case 3: Weight 60 kg, Height 1.60 m -> ~14.6484 kg/m³
    const c3 = calculatePonderalIndex({ age: 30, height: 160, weight: 60, system: 'metric' });
    expect(c3.ponderalIndex).toBeCloseTo(14.6484, 3);

    // Case 4: Weight 90 kg, Height 1.90 m -> ~13.1214 kg/m³
    const c4 = calculatePonderalIndex({ age: 30, height: 190, weight: 90, system: 'metric' });
    expect(c4.ponderalIndex).toBeCloseTo(13.1214, 3);
  });

  it('verifies metric and imperial unit equivalence', () => {
    // 70 kg ≈ 154.3235 lbs, 175 cm ≈ 68.8976 inches
    const metricRes = calculatePonderalIndex({ age: 35, height: 175, weight: 70, system: 'metric', prevWeight: 68 });
    const imperialRes = calculatePonderalIndex({ age: 35, height: 68.8976, weight: 154.3235, system: 'imperial', prevWeight: 149.914 });

    expect(metricRes.ponderalIndex).toBeCloseTo(imperialRes.ponderalIndex, 2);
    expect(metricRes.bmi).toBeCloseTo(imperialRes.bmi, 1);
  });

  it('validates age eligibility for adults (20+)', () => {
    const under20 = calculatePonderalIndex({ age: 19, height: 175, weight: 70, system: 'metric' });
    expect(under20.isEligible).toBe(false);

    const adult20 = calculatePonderalIndex({ age: 20, height: 175, weight: 70, system: 'metric' });
    expect(adult20.isEligible).toBe(true);
  });

  it('tracks weight change trends correctly', () => {
    const res = calculatePonderalIndex({ age: 40, height: 175, weight: 75, prevWeight: 73, system: 'metric' });
    expect(res.weightChangeKg).toBe(2);
    expect(res.weightChangePercent).toBeCloseTo(2.74, 1);
  });

  it('validates invalid inputs and boundary conditions', () => {
    const invalid = calculatePonderalIndex({ age: 30, height: 0, weight: -10, system: 'metric' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('maintains regression protection with Phases 3, 4, 5, and 6 engines', () => {
    const p3 = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 68, gestationalWeeks: 24, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(p3.bmiCategory).toBe('Normal weight');

    const p4 = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric' });
    expect(p4.isEligibleForSenior).toBe(true);

    const p5 = calculateAthleteBmi({ age: 25, height: 180, weight: 85, system: 'metric' });
    expect(p5.isEligibleForAthlete).toBe(true);

    const p6 = calculateBmiPrime({ height: 170, weight: 70, system: 'metric' });
    expect(p6.bmiPrime).toBeGreaterThan(0);
  });
});

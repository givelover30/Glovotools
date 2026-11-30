import { describe, it, expect } from 'vitest';
import { calculateBmiPrime } from '../engine/bmiPrimeEngine';
import { calculateAthleteBmi } from '../engine/athleteBmiEngine';
import { calculateSeniorBmi } from '../engine/seniorBmiEngine';
import { calculatePregnancyWeightGain } from '../engine/pregnancyWeightGainEngine';

describe('BMI Prime Calculation Engine (Phase 6)', () => {
  it('calculates exact BMI Prime ratios for standard BMI points', () => {
    // We can test calculateBmiPrime directly or verify formula BMI / 25
    // BMI 25 -> Prime 1.00
    // Height 1.70m -> weight = 25 * 1.7^2 = 72.25 kg
    const r25 = calculateBmiPrime({ height: 170, weight: 72.25, system: 'metric' });
    expect(r25.bmi).toBeCloseTo(25, 0);
    expect(r25.bmiPrime).toBe(1.0);
    expect(r25.percentageDifference).toBe(0);
    expect(r25.interpretation).toBe('At the BMI 25 reference threshold');

    // BMI 20 -> Prime 0.80 (-20%)
    const r20 = calculateBmiPrime({ height: 170, weight: 20 * 1.7 * 1.7, system: 'metric' });
    expect(r20.bmiPrime).toBe(0.8);
    expect(r20.percentageDifference).toBe(-20);
    expect(r20.interpretation).toBe('Below the BMI 25 reference threshold');

    // BMI 30 -> Prime 1.20 (+20%)
    const r30 = calculateBmiPrime({ height: 170, weight: 30 * 1.7 * 1.7, system: 'metric' });
    expect(r30.bmiPrime).toBe(1.2);
    expect(r30.percentageDifference).toBe(20);
    expect(r30.interpretation).toBe('Above the BMI 25 reference threshold');
  });

  it('classifies standard adult BMI categories correctly', () => {
    const rUnder = calculateBmiPrime({ height: 170, weight: 50, system: 'metric' });
    expect(rUnder.bmiCategory).toBe('Underweight'); // ~17.3

    const rHealthy = calculateBmiPrime({ height: 170, weight: 65, system: 'metric' });
    expect(rHealthy.bmiCategory).toBe('Healthy weight'); // ~22.5

    const rOver = calculateBmiPrime({ height: 170, weight: 80, system: 'metric' });
    expect(rOver.bmiCategory).toBe('Overweight'); // ~27.7

    const rObese = calculateBmiPrime({ height: 170, weight: 90, system: 'metric' });
    expect(rObese.bmiCategory).toBe('Obesity'); // ~31.1
  });

  it('verifies metric and imperial unit equivalence', () => {
    const metricRes = calculateBmiPrime({ height: 175, weight: 75, system: 'metric' });
    const imperialRes = calculateBmiPrime({ height: 68.8976, weight: 165.347, system: 'imperial' });

    expect(metricRes.bmi).toBeCloseTo(imperialRes.bmi, 1);
    expect(metricRes.bmiPrime).toBeCloseTo(imperialRes.bmiPrime, 2);
    expect(metricRes.bmiCategory).toBe(imperialRes.bmiCategory);
  });

  it('validates invalid inputs and boundary conditions', () => {
    const invalid = calculateBmiPrime({ height: 0, weight: -5, system: 'metric' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it('maintains regression protection with Phases 3, 4, and 5 engines', () => {
    const p3 = calculatePregnancyWeightGain({ height: 165, prePregnancyWeight: 60, currentWeight: 68, gestationalWeeks: 24, gestationalDays: 0, system: 'metric', pregnancyType: 'singleton' });
    expect(p3.bmiCategory).toBe('Normal weight');

    const p4 = calculateSeniorBmi({ age: 70, height: 170, weight: 70, system: 'metric' });
    expect(p4.isEligibleForSenior).toBe(true);

    const p5 = calculateAthleteBmi({ age: 25, height: 180, weight: 85, system: 'metric' });
    expect(p5.isEligibleForAthlete).toBe(true);
  });
});

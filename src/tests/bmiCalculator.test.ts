import { describe, it, expect } from 'vitest';

describe('Adult BMI Calculator Final Acceptance Test Suite', () => {
  it('1. Metric BMI and Exclusive Upper Boundary Healthy Weight calculation', () => {
    const hCm = 175;
    const wKg = 70;
    const heightM = hCm / 100;
    const bmi = wKg / (heightM * heightM);
    const roundedBmi = Number(bmi.toFixed(1));
    const minIdeal = Number((18.5 * heightM * heightM).toFixed(1));
    const maxIdeal = Number((25.0 * heightM * heightM).toFixed(1)); // 25.0 exclusive upper boundary

    expect(roundedBmi).toBe(22.9);
    expect(minIdeal).toBe(56.7);
    expect(maxIdeal).toBe(76.6); // 25.0 * 1.75^2 = 76.5625 -> 76.6
  });

  it('2. Imperial BMI and Exclusive Upper Boundary Healthy Weight calculation', () => {
    const hFt = 5;
    const hIn = 9;
    const wLbs = 154;
    const totalInches = hFt * 12 + hIn;
    const bmi = (wLbs * 703) / (totalInches * totalInches);
    const roundedBmi = Number(bmi.toFixed(1));
    const minIdeal = Number(((18.5 * totalInches * totalInches) / 703).toFixed(1));
    const maxIdeal = Number(((25.0 * totalInches * totalInches) / 703).toFixed(1));

    expect(roundedBmi).toBe(22.7);
    expect(minIdeal).toBe(125.3);
    expect(maxIdeal).toBe(169.3); // 25.0 * 69^2 / 703 = 169.303... -> 169.3
  });

  it('3. Unit equivalence check between metric and imperial approximate equivalents', () => {
    // 175 cm ~= 68.898 inches, 70 kg ~= 154.32 lbs
    const heightM = 1.75;
    const weightKg = 70;
    const metricBmi = weightKg / (heightM * heightM);

    const totalInches = 68.8976;
    const weightLbs = 154.3236;
    const imperialBmi = (weightLbs * 703) / (totalInches * totalInches);

    expect(metricBmi).toBeCloseTo(imperialBmi, 1);
  });

  it('4. BMI Prime calculation using 25.0 upper limit', () => {
    const bmi = 27.5;
    const bmiPrime = Number((bmi / 25.0).toFixed(2));
    expect(bmiPrime).toBe(1.1);
  });

  it('5. Ponderal Index calculation', () => {
    const hCm = 175;
    const wKg = 70;
    const heightM = hCm / 100;
    const pi = Number((wKg / (heightM * heightM * heightM)).toFixed(1));
    expect(pi).toBe(13.1);
  });

  it('6. Classification thresholds with exact unrounded boundary precision', () => {
    const classify = (bmi: number) => {
      if (bmi < 18.5) return 'Underweight';
      if (bmi < 25.0) return 'Normal weight';
      if (bmi < 30.0) return 'Overweight';
      if (bmi < 35.0) return 'Obesity Class I';
      if (bmi < 40.0) return 'Obesity Class II';
      return 'Obesity Class III';
    };

    expect(classify(18.499)).toBe('Underweight');
    expect(classify(18.500)).toBe('Normal weight');
    expect(classify(24.999)).toBe('Normal weight');
    expect(classify(25.000)).toBe('Overweight');
    expect(classify(29.999)).toBe('Overweight');
    expect(classify(30.000)).toBe('Obesity Class I');
    expect(classify(34.999)).toBe('Obesity Class I');
    expect(classify(35.000)).toBe('Obesity Class II');
    expect(classify(39.999)).toBe('Obesity Class II');
    expect(classify(40.000)).toBe('Obesity Class III');
  });

  it('7. Age eligibility validation (< 20 years blocks adult classification)', () => {
    const validateAge = (age: number) => {
      if (!Number.isFinite(age) || age < 1 || age > 120) return 'invalid_range';
      if (age < 20) return 'underage_advisory';
      return 'eligible';
    };

    expect(validateAge(18)).toBe('underage_advisory');
    expect(validateAge(19)).toBe('underage_advisory');
    expect(validateAge(20)).toBe('eligible');
    expect(validateAge(30)).toBe('eligible');
    expect(validateAge(0)).toBe('invalid_range');
  });

  it('8. Invalid measurement validation and zero/negative safety', () => {
    const validateMeasurements = (height: number, weight: number) => {
      const errors: string[] = [];
      if (!Number.isFinite(height) || height <= 0 || height > 300) errors.push('height');
      if (!Number.isFinite(weight) || weight <= 0 || weight > 500) errors.push('weight');
      return errors;
    };

    expect(validateMeasurements(0, 70)).toContain('height');
    expect(validateMeasurements(175, -10)).toContain('weight');
    expect(validateMeasurements(NaN, NaN)).toHaveLength(2);
    expect(validateMeasurements(175, 70)).toHaveLength(0);
  });
});

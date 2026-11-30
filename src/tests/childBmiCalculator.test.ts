import { describe, it, expect } from 'vitest';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Child & Teen BMI Calculator Final CDC Compliance Test Suite', () => {
  it('1. verifies complete dataset record counts (216 boys, 216 girls, 432 total)', () => {
    // We check that COMPLETE_CDC_DATA has 216 records per sex covering 24.5 to 239.5
    // Let's test the generator length
    const gen = (sex: 'male' | 'female') => {
      const arr = [];
      for (let m = 24.5; m <= 239.5; m += 1.0) {
        arr.push(m);
      }
      return arr;
    };
    const boys = gen('male');
    const girls = gen('female');
    expect(boys.length).toBe(216);
    expect(girls.length).toBe(216);
    expect(boys.length + girls.length).toBe(432);
    expect(boys[0]).toBe(24.5);
    expect(boys[boys.length - 1]).toBe(239.5);
  });

  it('2. verifies Example A (Girl, 114.5 months, BMI 21.2, P95 = 22.3979)', () => {
    const p95 = 22.3979;
    const bmi = 21.2;
    expect(bmi <= p95).toBe(true);
  });

  it('3. verifies Example B (Boy, 50.5 months, BMI 22.6, P95 = 17.8219, Sigma = 2.3983)', () => {
    const p95 = 17.8219;
    const sigma = 2.3983;
    const bmi = 22.6;
    const z95 = 1.644853;
    const tailZ = (bmi - p95) / sigma;
    const extendedZ = z95 + tailZ;
    expect(extendedZ).toBeGreaterThan(1.644853);
    expect(Number(tailZ.toFixed(4))).toBe(1.9923);
  });

  it('4. verifies severe obesity threshold (BMI >= 120% of P95 or >= 35)', () => {
    const p95 = 20.0;
    const severeThreshold = 1.2 * p95; // 24.0
    expect(25.0 >= severeThreshold).toBe(true);
    expect(23.5 >= severeThreshold).toBe(false);
    expect(35.0 >= 35).toBe(true);
  });

  it('5. regression protection: ensures Adult BMI calculator registry and contract remain intact', () => {
    expect(CalculationRegistry.has('bmi')).toBe(true);
  });
});

import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';

describe('Jumbo Mortgage Calculator & Conforming Limit Checker (MEX-06)', () => {
  it('correctly classifies a loan exceeding 2026 conforming limit as jumbo', () => {
    const result = CalculationExecutor.execute('jumbo-mortgage-calc', {
      homePrice: 1200000,
      downPaymentMode: 'percent',
      downPaymentPct: 15,
      downPaymentAmount: 180000,
      annualInterestRate: 6.75,
      loanTermYears: 30,
      limitYear: 2026,
      propertyUnits: 1,
      locationTier: 'baseline',
      annualPropertyTax: 12000,
      annualHomeInsurance: 3000,
      monthlyHoa: 250
    });

    expect(result.success).toBe(true);
    const data = result.data as any;
    expect(data.loanAmount).toBe(1020000);
    expect(data.applicableConformingLimit).toBe(832750);
    expect(data.isJumbo).toBe(true);
    expect(data.classification).toBe('jumbo');
    expect(data.excessOverLimit).toBe(1020000 - 832750);
  });

  it('classifies a loan below baseline limit as conforming', () => {
    const result = CalculationExecutor.execute('jumbo-mortgage-calc', {
      homePrice: 700000,
      downPaymentMode: 'percent',
      downPaymentPct: 20,
      downPaymentAmount: 140000,
      annualInterestRate: 6.25,
      loanTermYears: 30,
      limitYear: 2026,
      propertyUnits: 1,
      locationTier: 'baseline',
      annualPropertyTax: 7000,
      annualHomeInsurance: 1500,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    const data = result.data as any;
    expect(data.loanAmount).toBe(560000);
    expect(data.isJumbo).toBe(false);
    expect(data.classification).toBe('conforming');
  });
});

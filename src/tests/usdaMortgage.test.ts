import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';

describe('USDA Rural Development Mortgage Calculator (MEX-03)', () => {
  it('calculates USDA loan with 1.0% upfront guarantee fee and annual fee schedule', () => {
    const result = CalculationExecutor.execute('usda-mortgage-calc', {
      homePrice: 300000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      upfrontGuaranteeFeePct: 1.0,
      financeGuaranteeFee: 'yes',
      annualFeePct: 0.35,
      annualPropertyTax: 2400,
      annualHomeInsurance: 1000,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    const data = result.data as any;
    expect(data.baseLoanAmount).toBe(300000);
    expect(data.upfrontFeeAmount).toBeGreaterThan(3000);
    expect(data.totalLoanAmount).toBeGreaterThan(300000);
    expect(data.yearlySchedule.length).toBe(30);
    expect(data.totalMonthlyPayment).toBeGreaterThan(2000);
  });
});

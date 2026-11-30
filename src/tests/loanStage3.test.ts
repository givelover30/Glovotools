import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';

describe('Glovotools Stage 3 Loan Calculator Expansion (Student Loan Refinance, Business Loan, Boat Loan)', () => {
  it('1. executes student-loan-refinance-calc contract successfully', () => {
    const result = CalculationExecutor.execute('student-loan-refinance-calc', {
      currentBalance: 50000,
      currentApr: 7.0,
      remainingYears: 10,
      newApr: 4.8,
      newYears: 10,
      refiFees: 300
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.newMonthlyPayment).toBeGreaterThan(0);
      expect(data.monthlySavings).toBeGreaterThan(0);
      expect(data.netSavings).toBeGreaterThan(0);
    }
  });

  it('2. executes business-loan-calc contract successfully', () => {
    const result = CalculationExecutor.execute('business-loan-calc', {
      loanAmount: 200000,
      annualRate: 8.0,
      loanTermYears: 5,
      paymentFrequency: 12,
      originationFee: 2000
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.periodicPayment).toBeGreaterThan(0);
      expect(data.totalInterest).toBeGreaterThan(0);
      expect(data.totalBorrowingCost).toBeGreaterThan(200000);
    }
  });

  it('3. executes boat-loan-calc contract successfully', () => {
    const result = CalculationExecutor.execute('boat-loan-calc', {
      boatPrice: 85000,
      downPayment: 15000,
      tradeIn: 5000,
      salesTaxRate: 6.0,
      docFees: 600,
      annualInterestRate: 7.0,
      loanTermYears: 15
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.amountFinanced).toBeGreaterThan(0);
      expect(data.monthlyPayment).toBeGreaterThan(0);
      expect(data.totalRepayment).toBeGreaterThan(0);
    }
  });
});

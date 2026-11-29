import { describe, it, expect } from 'vitest';
import { MortgageRateChangeEngine } from '../engine/mortgage/mortgageRateChangeEngine.ts';

describe('MortgageRateChangeEngine — Reference & Edge Case Tests', () => {
  const referenceInput = {
    principal: 250000,
    currentRate: 7.0,
    proposedRate: 5.5,
    remainingYears: 25
  };

  it('calculates reference case ($250k, 7% vs 5.5%, 25 yrs) accurately', () => {
    const result = MortgageRateChangeEngine.calculate(referenceInput);

    expect(result.currentMonthlyPayment).toBeCloseTo(1766.95, 2);
    expect(result.proposedMonthlyPayment).toBeCloseTo(1535.22, 2);
    expect(result.monthlyPaymentDifference).toBeCloseTo(231.73, 2);
    expect(result.monthlySavings).toBeCloseTo(231.73, 2);
    expect(result.annualSavings).toBeCloseTo(2780.75, 2);
    expect(result.currentTotalInterest).toBeCloseTo(280084.40, 2);
    expect(result.proposedTotalInterest).toBeCloseTo(210565.62, 2);
    expect(result.interestSavings).toBeCloseTo(69518.78, 2);
    expect(result.remainingMonths).toBe(300);
    expect(result.amortizationCurrent).toHaveLength(300);
    expect(result.amortizationProposed).toHaveLength(300);
  });

  it('handles zero interest rates correctly', () => {
    const result = MortgageRateChangeEngine.calculate({
      principal: 120000,
      currentRate: 0,
      proposedRate: 0,
      remainingYears: 10
    });

    expect(result.currentMonthlyPayment).toBe(1000);
    expect(result.proposedMonthlyPayment).toBe(1000);
    expect(result.monthlyPaymentDifference).toBe(0);
    expect(result.currentTotalInterest).toBe(0);
    expect(result.proposedTotalInterest).toBe(0);
    expect(result.interestSavings).toBe(0);
  });

  it('handles equal current and proposed rates correctly', () => {
    const result = MortgageRateChangeEngine.calculate({
      principal: 200000,
      currentRate: 6.0,
      proposedRate: 6.0,
      remainingYears: 15
    });

    expect(result.currentMonthlyPayment).toBe(result.proposedMonthlyPayment);
    expect(result.monthlyPaymentDifference).toBe(0);
    expect(result.interestSavings).toBe(0);
    expect(result.currentTotalInterest).toBe(result.proposedTotalInterest);
  });

  it('handles higher proposed rates correctly (rate increase)', () => {
    const result = MortgageRateChangeEngine.calculate({
      principal: 200000,
      currentRate: 5.0,
      proposedRate: 7.0,
      remainingYears: 20
    });

    expect(result.currentMonthlyPayment).toBeLessThan(result.proposedMonthlyPayment);
    expect(result.monthlyPaymentDifference).toBeLessThan(0);
    expect(result.monthlySavings).toBe(0);
    expect(result.interestSavings).toBeLessThan(0);
    expect(result.currentTotalInterest).toBeLessThan(result.proposedTotalInterest);
  });

  it('handles small principals and short terms accurately', () => {
    const result = MortgageRateChangeEngine.calculate({
      principal: 20000,
      currentRate: 8.0,
      proposedRate: 5.0,
      remainingYears: 2
    });

    expect(result.currentMonthlyPayment).toBeGreaterThan(0);
    expect(result.proposedMonthlyPayment).toBeGreaterThan(0);
    expect(result.interestSavings).toBeGreaterThan(0);
    expect(result.amortizationCurrent[result.amortizationCurrent.length - 1].balance).toBe(0);
    expect(result.amortizationProposed[result.amortizationProposed.length - 1].balance).toBe(0);
  });

  it('throws errors on invalid inputs', () => {
    expect(() =>
      MortgageRateChangeEngine.calculate({
        principal: -5000,
        currentRate: 6.0,
        proposedRate: 5.0,
        remainingYears: 30
      })
    ).toThrow();

    expect(() =>
      MortgageRateChangeEngine.calculate({
        principal: 200000,
        currentRate: -1,
        proposedRate: 5.0,
        remainingYears: 30
      })
    ).toThrow();

    expect(() =>
      MortgageRateChangeEngine.calculate({
        principal: 200000,
        currentRate: 6.0,
        proposedRate: 5.0,
        remainingYears: 0
      })
    ).toThrow();
  });
});

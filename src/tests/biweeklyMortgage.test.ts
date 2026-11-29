import { describe, it, expect } from 'vitest';
import { BiweeklyMortgageEngine } from '../engine/mortgage/biweeklyMortgageEngine.ts';
import { MortgageMath } from '../engine/mortgage/mortgageMath.ts';

describe('BiweeklyMortgageEngine — Phase 3 Remediation Hardening', () => {
  const referenceInput = {
    principal: 300000,
    annualRate: 6.0,
    remainingYears: 30
  };

  it('matches independently calculated reference-case payments, interest, payoff periods, and savings ($300k, 6% APR, 30 yrs)', () => {
    const result = BiweeklyMortgageEngine.calculate(referenceInput);

    // Independent unrounded periodic payment: M = P * r(1+r)^n / ((1+r)^n - 1)
    const monthlyRate = 0.06 / 12;
    const expectedMonthlyUnrounded =
      (300000 * (monthlyRate * Math.pow(1 + monthlyRate, 360))) /
      (Math.pow(1 + monthlyRate, 360) - 1);
    const expectedBiweeklyUnrounded = expectedMonthlyUnrounded / 2;

    expect(expectedMonthlyUnrounded).toBeCloseTo(1798.651575, 6);
    expect(expectedBiweeklyUnrounded).toBeCloseTo(899.325788, 6);

    // 1 & 2. Exact rounded payment outputs within $0.01 tolerance
    expect(result.standardMonthlyPayment).toBeCloseTo(1798.65, 2);
    expect(result.biweeklyHalfPayment).toBeCloseTo(899.33, 2);

    // 3. Biweekly payoff period count (638 periods) & standard payoff months (360)
    expect(result.standardPayoffMonths).toBe(360);
    expect(result.amortizationMonthly).toHaveLength(360);
    expect(result.amortizationBiweekly).toHaveLength(638);
    expect(result.amortizationBiweekly[result.amortizationBiweekly.length - 1].period).toBe(638);
    expect(result.biweeklyPayoffPeriods).toBe(638);

    // 4. Period-to-month / year conversion & unrounded time saved
    const exactBiweeklyYears = 638 / 26;
    const exactBiweeklyMonths = (638 * 12) / 26;
    expect(exactBiweeklyYears).toBeCloseTo(24.53846, 5);
    expect(exactBiweeklyMonths).toBeCloseTo(294.46154, 5);
    expect(result.biweeklyPayoffMonths).toBe(Math.ceil(exactBiweeklyMonths));
    expect(result.biweeklyPayoffMonths).toBe(295);
    expect(result.biweeklyPayoffYears).toBeCloseTo(24.54, 2);
    expect(result.exactYearsSaved).toBeCloseTo(5.46, 2);
    expect(result.yearsSaved).toBe(5.46);

    // 5 & 6. Total interest and interest savings
    expect(result.standardTotalInterest).toBeCloseTo(347514.57, 2);
    expect(result.biweeklyTotalInterest).toBeCloseTo(273078.55, 2);
    expect(result.interestSaved).toBeCloseTo(74436.02, 2);
    expect(result.interestSaved).toBeCloseTo(
      result.standardTotalInterest - result.biweeklyTotalInterest,
      2
    );
  });

  it('does not reuse displayed rounded payments ($899.33 or $1,798.65/2) as simulation inputs', () => {
    const result = BiweeklyMortgageEngine.calculate(referenceInput);
    const biweeklyRate = 0.06 / 26;

    const simulateWithPayment = (paymentAmount: number) => {
      let balance = 300000;
      let totalInterest = 0;
      let periods = 0;
      while (balance > 0.01 && periods < 1500) {
        periods++;
        const interest = balance * biweeklyRate;
        const principal = Math.min(balance, paymentAmount - interest);
        balance = Math.max(0, balance - principal);
        totalInterest += interest;
      }
      return Number(totalInterest.toFixed(2));
    };

    const interestIfRoundedBiweeklyReused = simulateWithPayment(899.33); // 273075.12
    const interestIfRoundedMonthlyHalved = simulateWithPayment(1798.65 / 2); // 273079.19

    expect(interestIfRoundedBiweeklyReused).toBeCloseTo(273075.12, 2);
    expect(interestIfRoundedMonthlyHalved).toBeCloseTo(273079.19, 2);
    expect(result.biweeklyTotalInterest).toBeCloseTo(273078.55, 2);
    expect(result.biweeklyTotalInterest).not.toBeCloseTo(interestIfRoundedBiweeklyReused, 1);
    expect(result.biweeklyTotalInterest).not.toBeCloseTo(interestIfRoundedMonthlyHalved, 1);
  });

  it('caps the final payment accurately at remaining balance plus final periodic interest', () => {
    const result = BiweeklyMortgageEngine.calculate(referenceInput);
    const penultimate = result.amortizationBiweekly[636];
    const finalPeriod = result.amortizationBiweekly[637];

    expect(penultimate.period).toBe(637);
    expect(penultimate.balance).toBeCloseTo(207.54, 2);
    expect(penultimate.balance).toBeGreaterThan(0);

    expect(finalPeriod.period).toBe(638);
    expect(finalPeriod.interest).toBeCloseTo(0.48, 2);
    expect(finalPeriod.principal).toBeCloseTo(207.54, 2);
    expect(finalPeriod.payment).toBeCloseTo(208.02, 2);
    expect(finalPeriod.payment).toBeLessThan(result.biweeklyHalfPayment);
    expect(finalPeriod.balance).toBe(0);

    const lastMonthly = result.amortizationMonthly[359];
    expect(lastMonthly.period).toBe(360);
    expect(lastMonthly.balance).toBe(0);
    expect(lastMonthly.payment).toBeCloseTo(1798.65, 2);
  });

  it('distinguishes true 26-payment biweekly acceleration from 24-payment semimonthly schedule', () => {
    const result = BiweeklyMortgageEngine.calculate(referenceInput);

    const semiMonthlyRate = MortgageMath.solvePeriodicRate(6.0, 'periodic', 24);
    const exactMonthly = MortgageMath.solvePeriodicPayment(
      300000,
      MortgageMath.solvePeriodicRate(6.0, 'monthly', 12),
      360
    );
    const halfPayment = exactMonthly / 2;

    let balanceSM = 300000;
    let totalInterestSM = 0;
    let periodsSM = 0;
    while (balanceSM > 0.01 && periodsSM < 1500) {
      periodsSM++;
      const interest = balanceSM * semiMonthlyRate;
      const principal = Math.min(balanceSM, halfPayment - interest);
      balanceSM = Math.max(0, balanceSM - principal);
      totalInterestSM += interest;
    }

    expect(periodsSM).toBe(720);
    expect(totalInterestSM).toBeCloseTo(346708.30, 2);
    expect(result.amortizationBiweekly).toHaveLength(638);
    expect(result.biweeklyTotalInterest).toBeCloseTo(273078.55, 2);
    expect(totalInterestSM - result.biweeklyTotalInterest).toBeCloseTo(73629.75, 2);
  });

  it('handles zero interest rate accurately including period and month conversion', () => {
    const result = BiweeklyMortgageEngine.calculate({
      principal: 120000,
      annualRate: 0,
      remainingYears: 10
    });

    expect(result.standardMonthlyPayment).toBe(1000);
    expect(result.biweeklyHalfPayment).toBe(500);
    expect(result.standardTotalInterest).toBe(0);
    expect(result.biweeklyTotalInterest).toBe(0);
    expect(result.interestSaved).toBe(0);
    expect(result.standardPayoffMonths).toBe(120);
    expect(result.amortizationBiweekly).toHaveLength(240);
    expect(result.biweeklyPayoffPeriods).toBe(240);
    expect(result.biweeklyPayoffMonths).toBe(111);
    expect(result.monthsSaved).toBe(9);
    expect(result.yearsSaved).toBe(0.77);
    expect(result.amortizationBiweekly[239]).toEqual({
      period: 240,
      payment: 500,
      principal: 500,
      interest: 0,
      balance: 0
    });
  });

  it('handles small principal and short remaining term with capped final payment', () => {
    const result = BiweeklyMortgageEngine.calculate({
      principal: 25000,
      annualRate: 5.0,
      remainingYears: 1
    });

    expect(result.standardMonthlyPayment).toBeCloseTo(2140.19, 2);
    expect(result.biweeklyHalfPayment).toBeCloseTo(1070.09, 2);
    expect(result.standardTotalInterest).toBeCloseTo(682.24, 2);
    expect(result.biweeklyTotalInterest).toBeCloseTo(603.66, 2);
    expect(result.interestSaved).toBeCloseTo(78.58, 2);
    expect(result.amortizationBiweekly).toHaveLength(24);
    expect(result.amortizationBiweekly[23].payment).toBeCloseTo(991.51, 2);
    expect(result.amortizationBiweekly[23].balance).toBe(0);
  });

  it('throws explicit errors on invalid negative, zero-term, or non-finite inputs', () => {
    expect(() =>
      BiweeklyMortgageEngine.calculate({
        principal: -1000,
        annualRate: 6.0,
        remainingYears: 30
      })
    ).toThrow('Invalid mortgage principal amount');

    expect(() =>
      BiweeklyMortgageEngine.calculate({
        principal: 300000,
        annualRate: -0.5,
        remainingYears: 30
      })
    ).toThrow('Invalid annual interest rate');

    expect(() =>
      BiweeklyMortgageEngine.calculate({
        principal: 300000,
        annualRate: 6.0,
        remainingYears: 0
      })
    ).toThrow('Invalid remaining loan term');

    expect(() =>
      BiweeklyMortgageEngine.calculate({
        principal: Number.NaN,
        annualRate: 6.0,
        remainingYears: 30
      })
    ).toThrow('Invalid mortgage principal amount');
  });
});

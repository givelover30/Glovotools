import { describe, it, expect } from 'vitest';
import { MortgageMath, MortgageMathError } from '../engine/mortgage/mortgageMath.ts';

describe('MortgageMath Core Module', () => {
  describe('solvePeriodicRate', () => {
    it('solves standard monthly periodic rate correctly', () => {
      const rate = MortgageMath.solvePeriodicRate(6.0, 'monthly', 12);
      expect(rate).toBe(0.005);
    });

    it('handles zero or negative annual rate safely', () => {
      expect(MortgageMath.solvePeriodicRate(0, 'monthly', 12)).toBe(0);
      expect(MortgageMath.solvePeriodicRate(-1.5, 'monthly', 12)).toBe(0);
    });

    it('solves Canadian semi-annual compounding rate (Interest Act s. 6)', () => {
      const rate = MortgageMath.solvePeriodicRate(5.0, 'semi-annual', 12);
      const expected = Math.pow(1 + 0.025, 2 / 12) - 1;
      expect(rate).toBeCloseTo(expected, 10);
    });

    it('throws error on invalid annual rate or payments per year', () => {
      expect(() => MortgageMath.solvePeriodicRate(NaN, 'monthly', 12)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solvePeriodicRate(6.0, 'monthly', 0)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solvePeriodicRate(6.0, 'monthly', -5)).toThrow(MortgageMathError);
    });
  });

  describe('solvePeriodicPayment', () => {
    it('calculates standard monthly mortgage payment correctly ($300k at 6% for 30 yrs)', () => {
      const pmt = MortgageMath.solvePeriodicPayment(300000, 0.005, 360);
      expect(pmt).toBeCloseTo(1798.648253, 2);
    });

    it('handles zero interest rate correctly (P / N)', () => {
      const pmt = MortgageMath.solvePeriodicPayment(240000, 0, 240);
      expect(pmt).toBe(1000);
    });

    it('handles zero principal or periods', () => {
      expect(MortgageMath.solvePeriodicPayment(0, 0.005, 360)).toBe(0);
      expect(MortgageMath.solvePeriodicPayment(300000, 0.005, 0)).toBe(0);
    });

    it('throws error on invalid inputs', () => {
      expect(() => MortgageMath.solvePeriodicPayment(-1000, 0.005, 360)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solvePeriodicPayment(300000, -0.01, 360)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solvePeriodicPayment(300000, 0.005, -12)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solvePeriodicPayment(NaN, 0.005, 360)).toThrow(MortgageMathError);
    });
  });

  describe('solveBalanceAfterPeriods', () => {
    it('calculates remaining balance after 12 periods ($300k at 6% / 30yr)', () => {
      const pmt = MortgageMath.solvePeriodicPayment(300000, 0.005, 360);
      const bal = MortgageMath.solveBalanceAfterPeriods(300000, 0.005, pmt, 12);
      // After 1 year (12 months), balance on $300k at 6% for 30yr is ~$296,315.96
      expect(bal).toBeCloseTo(296315.96, 1);
    });

    it('handles elapsed periods = 0', () => {
      const bal = MortgageMath.solveBalanceAfterPeriods(300000, 0.005, 1798.65, 0);
      expect(bal).toBe(300000);
    });

    it('handles zero interest rate balance calculation', () => {
      const pmt = 1000; // $240k / 240 mos
      const bal = MortgageMath.solveBalanceAfterPeriods(240000, 0, pmt, 120);
      expect(bal).toBe(120000);
    });

    it('clamps negative balance to 0 when elapsed periods exceed loan term', () => {
      const bal = MortgageMath.solveBalanceAfterPeriods(300000, 0.005, 1798.65, 400);
      expect(bal).toBe(0);
    });

    it('throws error on invalid inputs', () => {
      expect(() => MortgageMath.solveBalanceAfterPeriods(-300, 0.005, 1000, 12)).toThrow(MortgageMathError);
      expect(() => MortgageMath.solveBalanceAfterPeriods(300000, 0.005, 1000, -1)).toThrow(MortgageMathError);
    });
  });

  describe('computeAverageScheduledBalanceForYear', () => {
    it('computes average scheduled balance for Year 1 accurately', () => {
      const pmt = MortgageMath.solvePeriodicPayment(300000, 0.005, 360);
      const avgBal = MortgageMath.computeAverageScheduledBalanceForYear(300000, 0.005, pmt, 1, 12);
      expect(avgBal).toBeGreaterThan(295000);
      expect(avgBal).toBeLessThan(300000);
    });

    it('returns 0 for zero principal', () => {
      expect(MortgageMath.computeAverageScheduledBalanceForYear(0, 0.005, 1000, 1, 12)).toBe(0);
    });
  });

  describe('generateAmortizationSchedule', () => {
    it('generates complete amortization schedule without floating point artifacts', () => {
      const principal = 100000;
      const rate = 0.005;
      const periods = 60; // 5-year loan
      const schedule = MortgageMath.generateAmortizationSchedule(principal, rate, periods);

      expect(schedule.length).toBe(periods);
      expect(schedule[periods - 1].balance).toBe(0);

      const totalPrincipalPaid = schedule.reduce((sum, row) => sum + row.principal, 0);
      expect(totalPrincipalPaid).toBeCloseTo(principal, 8);
    });

    it('handles zero interest rate schedule correctly', () => {
      const principal = 12000;
      const periods = 12;
      const schedule = MortgageMath.generateAmortizationSchedule(principal, 0, periods);

      expect(schedule.length).toBe(periods);
      expect(schedule[0].payment).toBe(1000);
      expect(schedule[0].principal).toBe(1000);
      expect(schedule[0].interest).toBe(0);
      expect(schedule[periods - 1].balance).toBe(0);
    });

    it('throws error on invalid schedule parameters', () => {
      expect(() => MortgageMath.generateAmortizationSchedule(-100, 0.005, 12)).toThrow(MortgageMathError);
      expect(() => MortgageMath.generateAmortizationSchedule(10000, 0.005, 0)).toThrow(MortgageMathError);
    });
  });
});

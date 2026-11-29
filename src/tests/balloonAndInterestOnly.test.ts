import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';

describe('Balloon and Interest-Only Calculators Stabilization', () => {
  describe('balloon-payment-calc', () => {
    it('calculates standard balloon payment correctly ($250k at 6.5%, 30yr amort, 7yr balloon)', () => {
      const result = CalculationExecutor.execute('balloon-payment-calc', {
        loanAmount: 250000,
        interestRate: 6.5,
        amortYears: 30,
        balloonYear: 7
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (result.data) {
        expect(result.data.pmt).toBeCloseTo(1580.17, 1);
        expect(result.data.balloon).toBeCloseTo(226040.61, 1);
        expect(result.data.regularPaid).toBeCloseTo(1580.17 * 84, 1);
      }
    });

    it('handles 0% interest rate without NaN/Infinity', () => {
      const result = CalculationExecutor.execute('balloon-payment-calc', {
        loanAmount: 240000,
        interestRate: 0,
        amortYears: 30,
        balloonYear: 5
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (result.data) {
        // PMT = 240000 / 360 = 666.67
        expect(result.data.pmt).toBeCloseTo(666.67, 2);
        // Balloon = 240000 - 666.67 * 60 = 200,000
        expect(result.data.balloon).toBeCloseTo(200000, 2);
        expect(result.data.regularPaid).toBeCloseTo(40000, 2);
      }
    });

    it('fails validation when balloon year exceeds amortization years', () => {
      const result = CalculationExecutor.execute('balloon-payment-calc', {
        loanAmount: 250000,
        interestRate: 6.5,
        amortYears: 15,
        balloonYear: 20
      });

      expect(result.success).toBe(false);
      expect(result.errors?.some(e => e.field === 'balloonYear')).toBe(true);
    });
  });

  describe('interest-only-loan-calc', () => {
    it('calculates standard interest-only loan correctly ($400k at 6%, 10yr IO, 30yr total)', () => {
      const result = CalculationExecutor.execute('interest-only-loan-calc', {
        loanAmount: 400000,
        rate: 6.0,
        ioYears: 10,
        totalYears: 30
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (result.data) {
        // IO PMT = 400000 * (0.06 / 12) = 2000
        expect(result.data.ioPMT).toBeCloseTo(2000, 2);
        // Amortizing PMT for remaining 20 years (240 months) on $400k at 6%
        expect(result.data.amortPMT).toBeCloseTo(2865.72, 1);
        expect(result.data.paymentJump).toBeCloseTo(2865.72 - 2000, 1);
      }
    });

    it('handles 0% interest rate without NaN/Infinity', () => {
      const result = CalculationExecutor.execute('interest-only-loan-calc', {
        loanAmount: 300000,
        rate: 0,
        ioYears: 5,
        totalYears: 25
      });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (result.data) {
        // IO PMT = 0
        expect(result.data.ioPMT).toBe(0);
        // Amortizing over remaining 20 years (240 months) at 0% = 300000 / 240 = 1250
        expect(result.data.amortPMT).toBeCloseTo(1250, 2);
        expect(result.data.paymentJump).toBeCloseTo(1250, 2);
      }
    });

    it('fails validation when ioYears >= totalYears', () => {
      const result = CalculationExecutor.execute('interest-only-loan-calc', {
        loanAmount: 400000,
        rate: 6.0,
        ioYears: 30,
        totalYears: 30
      });

      expect(result.success).toBe(false);
      expect(result.errors?.some(e => e.field === 'ioYears')).toBe(true);
    });
  });
});

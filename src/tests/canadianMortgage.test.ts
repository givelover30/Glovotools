import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { MortgageCanadianEngine } from '../engine/mortgage/mortgageCanadianEngine.ts';

describe('Canadian Mortgage Calculator (MEX-05)', () => {
  it('calculates Canadian semi-annual compounding mortgage with CMHC insurance', () => {
    const result = CalculationExecutor.execute('canadian-mortgage-calc', {
      homePrice: 500000,
      downPayment: 25000, // 5% down -> CMHC applies
      nominalAnnualRatePct: 5.5,
      amortizationYears: 25,
      termYears: 5,
      paymentFrequency: 'monthly',
      includeCmhcInsurance: 'yes'
    });

    expect(result.success).toBe(true);
    const data = result.data as any;
    expect(data.downPaymentPct).toBe(5);
    expect(data.cmhcAmount).toBeGreaterThan(0);
    expect(data.totalPrincipal).toBeGreaterThan(475000);
    expect(data.payment).toBeGreaterThan(3000);
  });

  it('looks up correct CMHC insurance rate for 5% down and 25 year amortization', () => {
    const rate = MortgageCanadianEngine.lookupCmhcInsurancePct(5, 25);
    expect(rate).toBe(4.00);
  });
});

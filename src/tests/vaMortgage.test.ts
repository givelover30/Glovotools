import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { MortgageVaEngine } from '../engine/mortgage/mortgageVaEngine.ts';

describe('VA Mortgage Calculator (MEX-02)', () => {
  it('calculates VA purchase loan with first-time funding fee (2.15%)', () => {
    const result = CalculationExecutor.execute('va-mortgage-calc', {
      vaLoanPurpose: 'purchase',
      homePrice: 400000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      downPaymentAmount: 0,
      refiExistingLoanBalance: 0,
      vaUsage: 'first',
      isFundingFeeExempt: 'no',
      financeFundingFee: 'yes',
      annualInterestRate: 6.25,
      loanTermYears: 30,
      annualPropertyTax: 4000,
      annualHomeInsurance: 1200,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    const data = result.data as any;
    expect(data.baseLoanAmount).toBe(400000);
    expect(data.fundingFeeRatePct).toBe(2.15);
    expect(data.fundingFeeAmount).toBe(8600); // 400k * 2.15%
    expect(data.totalLoanAmount).toBe(408600);
    expect(data.monthlyPI).toBeGreaterThan(2500);
    expect(data.totalMonthlyPayment).toBeGreaterThan(2900);
  });

  it('handles funding fee exemption correctly (0% fee)', () => {
    const fee = MortgageVaEngine.lookupFundingFeePct('purchase', 'first', 0, true);
    expect(fee).toBe(0);
  });

  it('handles subsequent use funding fee (3.30% with 0% down)', () => {
    const fee = MortgageVaEngine.lookupFundingFeePct('purchase', 'subsequent', 0, false);
    expect(fee).toBe(3.30);
  });
});

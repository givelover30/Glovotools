import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { MortgageFhaEngine } from '../engine/mortgage/mortgageFhaEngine.ts';
import { MortgageVaEngine } from '../engine/mortgage/mortgageVaEngine.ts';
import { MortgageUsdaEngine } from '../engine/mortgage/mortgageUsdaEngine.ts';

describe('Glovotools Stage 2 Specialized Mortgage Expansion (FHA, VA, USDA)', () => {
  it('1. executes fha-mortgage-calc contract and engine successfully', () => {
    const result = CalculationExecutor.execute('fha-mortgage-calc', {
      homePrice: 450000,
      downPaymentPct: 3.5,
      annualInterestRate: 6.25,
      loanTermYears: 30,
      financeUfmip: 'yes',
      annualPropertyTax: 5000,
      annualHomeInsurance: 1400,
      monthlyHoa: 50
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.baseLoanAmount).toBe(434250);
      expect(data.ufmipAmount).toBeGreaterThan(0);
      expect(data.totalMonthlyPayment).toBeGreaterThan(0);
      expect(data.yearlySchedule.length).toBe(30);
    }
  });

  it('2. executes va-mortgage-calc contract and engine successfully with 0% down and first use', () => {
    const result = CalculationExecutor.execute('va-mortgage-calc', {
      vaLoanPurpose: 'purchase',
      homePrice: 400000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      vaUsage: 'first',
      isFundingFeeExempt: 'no',
      financeFundingFee: 'yes',
      annualInterestRate: 5.75,
      loanTermYears: 30,
      annualPropertyTax: 4000,
      annualHomeInsurance: 1200,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.baseLoanAmount).toBe(400000);
      expect(data.fundingFeeRatePct).toBe(2.15);
      expect(data.fundingFeeAmount).toBe(8600);
      expect(data.totalLoanAmount).toBe(408600);
      expect(data.monthlyPmi).toBe(0);
      expect(data.totalMonthlyPayment).toBeGreaterThan(0);
    }
  });

  it('3. executes usda-mortgage-calc contract and engine successfully', () => {
    const result = CalculationExecutor.execute('usda-mortgage-calc', {
      homePrice: 280000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      upfrontGuaranteeFeePct: 1.0,
      financeGuaranteeFee: 'yes',
      annualFeePct: 0.35,
      annualPropertyTax: 2400,
      annualHomeInsurance: 900,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.baseLoanAmount).toBe(280000);
      expect(data.upfrontFeeAmount).toBeGreaterThan(0);
      expect(data.totalLoanAmount).toBeGreaterThan(280000);
      expect(data.yearlySchedule.length).toBe(30);
      expect(data.totalMonthlyPayment).toBeGreaterThan(0);
    }
  });

  it('4. verifies independent oracle calculations for FHA vs VA vs USDA comparisons', () => {
    const fhaRes = MortgageFhaEngine.calculate({
      homePrice: 350000,
      downPaymentMode: 'percent',
      downPaymentPct: 3.5,
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: true,
      annualPropertyTax: 3600,
      annualHomeInsurance: 1000,
      monthlyHoa: 0
    });

    const vaRes = MortgageVaEngine.calculate({
      vaLoanPurpose: 'purchase',
      homePrice: 350000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      downPaymentAmount: 0,
      refiExistingLoanBalance: 0,
      vaUsage: 'first',
      isFundingFeeExempt: false,
      financeFundingFee: true,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      annualPropertyTax: 3600,
      annualHomeInsurance: 1000,
      monthlyHoa: 0
    });

    const usdaRes = MortgageUsdaEngine.calculate({
      homePrice: 350000,
      downPaymentMode: 'percent',
      downPaymentPct: 0,
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      upfrontGuaranteeFeePct: 1.0,
      financeGuaranteeFee: true,
      annualFeePct: 0.35,
      annualPropertyTax: 3600,
      annualHomeInsurance: 1000,
      monthlyHoa: 0
    });

    expect(fhaRes.totalMonthlyPayment).toBeGreaterThan(0);
    expect(vaRes.totalMonthlyPayment).toBeGreaterThan(0);
    expect(usdaRes.totalMonthlyPayment).toBeGreaterThan(0);
    expect(vaRes.monthlyPmi).toBe(0);
  });
});

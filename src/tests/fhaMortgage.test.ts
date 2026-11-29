import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { MortgageFhaEngine } from '../engine/mortgage/mortgageFhaEngine.ts';
import { FHA_REGULATORY_DATA_2023, lookupFhaAnnualMipPct } from '../engine/mortgage/mortgageRegulatoryData.ts';

describe('FHA Mortgage Calculator & Engine (MEX-01)', () => {
  it('1. calculates standard FHA purchase with minimum down payment (3.5%)', () => {
    const result = CalculationExecutor.execute('fha-mortgage-calc', {
      homePrice: 400000,
      downPaymentPct: 3.5,
      annualInterestRate: 6.5,
      loanTermYears: 30,
      financeUfmip: 'yes',
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.baseLoanAmount).toBe(386000);
      expect(data.ufmipAmount).toBe(6755);
      expect(data.totalLoanAmount).toBe(392755);
      expect(data.initialLtvPct).toBe(96.50);
      expect(data.appliedAnnualMipRatePct).toBe(0.55);
      expect(data.mipDurationType).toBe('life_of_loan');
      expect(data.monthlyPI).toBeCloseTo(2482.48, 1);
      expect(data.year1MonthlyMip).toBeCloseTo(175.94, 1);
      expect(data.totalMonthlyPayment).toBeCloseTo(2658.42, 1);
    }
  });

  it('2. calculates FHA purchase with a higher down payment (10%)', () => {
    const result = CalculationExecutor.execute('fha-mortgage-calc', {
      homePrice: 500000,
      downPaymentPct: 10,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: 'yes',
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    if (result.data) {
      const data = result.data as any;
      expect(data.baseLoanAmount).toBe(450000);
      expect(data.initialLtvPct).toBe(90.00);
      // LTV <= 90% -> 11 years MIP duration
      expect(data.mipDurationType).toBe('11_years');
      expect(data.appliedAnnualMipRatePct).toBe(0.50);
    }
  });

  it('3. handles financed UFMIP vs cash-paid UFMIP correctly', () => {
    const financed = MortgageFhaEngine.calculate({
      homePrice: 300000,
      downPaymentMode: 'percent',
      downPaymentPct: 3.5,
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: true,
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });

    const cashPaid = MortgageFhaEngine.calculate({
      homePrice: 300000,
      downPaymentMode: 'percent',
      downPaymentPct: 3.5,
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: false,
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });

    expect(financed.totalLoanAmount).toBeGreaterThan(cashPaid.totalLoanAmount);
    expect(financed.monthlyPI).toBeGreaterThan(cashPaid.monthlyPI);
    expect(cashPaid.totalLoanAmount).toBe(cashPaid.baseLoanAmount);
  });

  it('4. supports positive and zero-interest rate boundary without errors', () => {
    const zeroRateResult = MortgageFhaEngine.calculate({
      homePrice: 200000,
      downPaymentMode: 'percent',
      downPaymentPct: 5.0,
      downPaymentAmount: 0,
      annualInterestRate: 0,
      loanTermYears: 15,
      financeUfmip: true,
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });

    expect(zeroRateResult.monthlyPI).toBeGreaterThan(0);
    expect(zeroRateResult.totalInterestPaid).toBe(0);
  });

  it('5. looks up annual MIP tiers correctly for 15-year and 30-year terms', () => {
    // 30yr, base loan <= 726200, LTV <= 95 -> 0.50%
    expect(lookupFhaAnnualMipPct(300000, 90, 30)).toBe(0.50);
    // 30yr, base loan <= 726200, LTV > 95 -> 0.55%
    expect(lookupFhaAnnualMipPct(300000, 96.5, 30)).toBe(0.55);
    // 15yr, base loan <= 726200, LTV <= 90 -> 0.15%
    expect(lookupFhaAnnualMipPct(200000, 85, 15)).toBe(0.15);
    // 15yr, base loan <= 726200, LTV > 90 -> 0.40%
    expect(lookupFhaAnnualMipPct(200000, 95, 15)).toBe(0.40);
  });

  it('6. enforces MIP duration rules (11 years vs life of loan based on 90% LTV)', () => {
    const resLowLtv = MortgageFhaEngine.calculate({
      homePrice: 400000,
      downPaymentMode: 'percent',
      downPaymentPct: 15, // 85% LTV
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: true,
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });
    expect(resLowLtv.mipDurationType).toBe('11_years');
    expect(resLowLtv.mipDurationYears).toBe(11);

    const resHighLtv = MortgageFhaEngine.calculate({
      homePrice: 400000,
      downPaymentMode: 'percent',
      downPaymentPct: 5, // 95% LTV
      downPaymentAmount: 0,
      annualInterestRate: 6.0,
      loanTermYears: 30,
      financeUfmip: true,
      annualPropertyTax: 0,
      annualHomeInsurance: 0,
      monthlyHoa: 0
    });
    expect(resHighLtv.mipDurationType).toBe('life_of_loan');
    expect(resHighLtv.mipDurationYears).toBe(30);
  });

  it('7. rejects down payment below FHA minimum (3.5%)', () => {
    const result = CalculationExecutor.execute('fha-mortgage-calc', {
      homePrice: 400000,
      downPaymentPct: 2.0,
      annualInterestRate: 6.5,
      loanTermYears: 30,
      financeUfmip: 'yes'
    });

    expect(result.success).toBe(false);
    expect(result.errors?.some(e => e.field === 'downPaymentPct')).toBe(true);
  });

  it('8. verifies regulatory data versioning and effective dates', () => {
    expect(FHA_REGULATORY_DATA_2023.effectiveDate).toBe('2023-03-20');
    expect(FHA_REGULATORY_DATA_2023.ufmipRatePct).toBe(1.75);
    expect(FHA_REGULATORY_DATA_2023.standardThreshold).toBe(726200);
  });
});

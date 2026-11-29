import { describe, it, expect } from 'vitest';
import {
  MortgageAffordabilityEngine,
  AffordabilityInput,
  AffordabilityValidationError,
  validateAffordabilityInput,
  MAX_SOLVER_PRICE_CEILING,
  LoanProgram
} from '../engine/mortgage/mortgageAffordabilityEngine.ts';
import { MortgageFhaEngine } from '../engine/mortgage/mortgageFhaEngine.ts';
import { MortgageVaEngine } from '../engine/mortgage/mortgageVaEngine.ts';
import { MortgageUsdaEngine } from '../engine/mortgage/mortgageUsdaEngine.ts';
import { MortgageMath } from '../engine/mortgage/mortgageMath.ts';
import { PrecisionEngine } from '../engine/PrecisionEngine.ts';

function assertAllFiniteOutputs(obj: unknown, path = 'result'): void {
  if (obj === null || obj === undefined) return;
  if (typeof obj === 'number') {
    expect(Number.isFinite(obj), `${path} must be finite, got ${obj}`).toBe(true);
    expect(Number.isNaN(obj), `${path} must not be NaN`).toBe(false);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertAllFiniteOutputs(v, `${path}[${i}]`));
    return;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      assertAllFiniteOutputs(v, `${path}.${k}`);
    }
  }
}

function hasMaxTwoDecimals(value: number): boolean {
  return Math.abs(PrecisionEngine.roundFinancial(value) - value) < 1e-9;
}

describe('MortgageAffordabilityEngine — GAP-01 Phase 1 Verification', () => {
  describe('Approved Specification Numerical & Boundary Fixtures (Fixtures 1–10)', () => {
    it('Fixture 1: Standard Conventional Purchase (20% Down, No PMI, Front-End DTI Binding & Non-Linear Conservative Comfort)', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'annual',
        annualIncome: 120000,
        monthlyDebts: 500,
        dtiPreset: 'conservative-28-36',
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.5,
        loanTermYears: 30,
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1800,
        monthlyHoa: 100,
        closingCostMode: 'percent',
        closingCostPct: 3.0
      });

      assertAllFiniteOutputs(result);
      expect(result.calculatorId).toBe('mortgage-affordability-wizard');
      expect(result.feasiblePurchasePrice).toBe(true);
      expect(result.feasibilityStatus).toBe('feasible');
      expect(result.upperBoundExceeded).toBe(false);
      expect(result.grossMonthlyIncome).toBe(10000);
      expect(result.frontEndHousingCap).toBe(2800);
      expect(result.backEndHousingCap).toBe(3100);
      expect(result.maxHousingBudget).toBe(2800);
      expect(result.bindingConstraint).toBe('front-end');

      expect(result.maxPurchasePrice).toBeCloseTo(421032.18, 1);
      expect(result.maxBaseLoan).toBeCloseTo(336825.74, 1);
      expect(result.downPaymentAmount).toBeCloseTo(84206.44, 1);
      expect(result.ltvPct).toBe(80);
      expect(result.monthlyPI).toBeCloseTo(2128.97, 1);
      expect(result.monthlyTax).toBeCloseTo(421.03, 1);
      expect(result.monthlyInsurance).toBe(150);
      expect(result.monthlyHoa).toBe(100);
      expect(result.monthlyMi).toBe(0);
      expect(result.totalMonthlyHousing).toBeCloseTo(2800, 1);
      expect(result.frontEndDtiPct).toBe(28);
      expect(result.backEndDtiPct).toBe(33);
      expect(result.budgetHeadroom).toBe(0);
      expect(result.fixedCostOverage).toBe(0);

      // Conservative Comfort must re-run solver at 0.85 * H_max ($2,380), NOT 0.85 * P_max ($357,877.35)
      expect(result.conservativeComfortBudget).toBe(2380);
      expect(result.conservativeComfortFeasible).toBe(true);
      expect(result.conservativeComfortPrice).toBeCloseTo(351685.70, 1);

      expect(result.estimatedClosingCosts).toBeCloseTo(12630.97, 1);
      expect(result.estimatedCashRequiredAtClosing!).toBeCloseTo(96837.40, 1);
    });

    it('Fixture 2: Conventional Purchase with Active PMI (10% Down, LTV = 90%)', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 10000,
        monthlyDebts: 400,
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.0,
        loanTermYears: 30,
        downPaymentMode: 'percent',
        downPaymentPct: 10,
        annualPmiRatePct: 0.5,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 0
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(2800);
      expect(result.bindingConstraint).toBe('front-end');
      expect(result.maxPurchasePrice).toBeCloseTo(408825.29, 2);
      expect(result.maxBaseLoan).toBeCloseTo(367942.76, 2);
      expect(result.ltvPct).toBe(90);
      expect(result.monthlyPI).toBeCloseTo(2206.00, 2);
      expect(result.monthlyTax).toBeCloseTo(340.69, 2);
      expect(result.monthlyInsurance).toBe(100);
      expect(result.monthlyMi).toBeCloseTo(153.31, 2);
      expect(result.totalMonthlyHousing).toBeCloseTo(2800, 2);
      expect(result.warnings).toContain('PMI_ACTIVE');
    });

    it('Fixture 3: PMI 80% LTV Discontinuity Cliff (Fixed-Dollar Down Payment)', () => {
      const input: AffordabilityInput = {
        incomeMode: 'monthly',
        monthlyIncome: 7500,
        monthlyDebts: 0,
        frontEndDtiPct: 26,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.5,
        loanTermYears: 30,
        downPaymentMode: 'amount',
        downPaymentAmount: 60000,
        annualPmiRatePct: 0.8,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 0
      };

      const atCliff = MortgageAffordabilityEngine.evaluateHousingCostAtPrice(input, 300000.0);
      const pastCliff = MortgageAffordabilityEngine.evaluateHousingCostAtPrice(input, 300000.01);
      expect(atCliff.totalMonthlyHousing).toBeCloseTo(1916.96, 2);
      expect(pastCliff.totalMonthlyHousing).toBeCloseTo(2076.96, 2);

      const result = MortgageAffordabilityEngine.calculate(input);
      assertAllFiniteOutputs(result);
      expect(result.maxPurchasePrice).toBe(300000);
      expect(result.maxBaseLoan).toBe(240000);
      expect(result.ltvPct).toBe(80);
      expect(result.monthlyMi).toBe(0);
      expect(result.totalMonthlyHousing).toBeCloseTo(1916.96, 2);
      expect(result.totalMonthlyHousing!).toBeLessThanOrEqual(result.maxHousingBudget + 0.01);
      expect(result.budgetHeadroom).toBeCloseTo(33.04, 2);
    });

    it('Fixture 4: Back-End DTI Binding (High Non-Housing Debt)', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 7500,
        monthlyDebts: 1100,
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.5,
        loanTermYears: 30,
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 50
      });

      assertAllFiniteOutputs(result);
      expect(result.frontEndHousingCap).toBe(2100);
      expect(result.backEndHousingCap).toBe(1600);
      expect(result.maxHousingBudget).toBe(1600);
      expect(result.bindingConstraint).toBe('back-end');
      expect(result.maxPurchasePrice).toBeCloseTo(239410.46, 1);
      expect(result.maxBaseLoan).toBeCloseTo(191528.36, 1);
      expect(result.monthlyPI).toBeCloseTo(1210.59, 1);
      expect(result.monthlyTax).toBeCloseTo(239.41, 1);
      expect(result.monthlyInsurance).toBe(100);
      expect(result.monthlyHoa).toBe(50);
      expect(result.frontEndDtiPct).toBe(21.33);
      expect(result.backEndDtiPct).toBe(36);
    });

    it('Fixture 5: Zero Percent (0%) Note Rate Boundary', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 8000,
        monthlyDebts: 0,
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 0,
        loanTermYears: 20,
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 0,
        insuranceMode: 'amount',
        annualHomeInsurance: 240,
        monthlyHoa: 0
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(2240);
      expect(result.monthlyPI).toBe(2220);
      expect(result.maxBaseLoan).toBe(532800);
      expect(result.maxPurchasePrice).toBe(666000);
      expect(result.totalMonthlyHousing).toBe(2240);
    });

    it('Fixture 6: FHA Purchase (3.5% Down, 1.75% Financed UFMIP, 0.55% Year-1 MIP) & MortgageFhaEngine Parity', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 9000,
        monthlyDebts: 400,
        loanProgram: 'fha',
        frontEndDtiPct: 31,
        backEndDtiPct: 43,
        enforceFrontEndCap: true,
        downPaymentMode: 'percent',
        downPaymentPct: 3.5,
        financeUpfrontFee: true,
        annualInterestRate: 6.25,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1500,
        monthlyHoa: 50
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(2790);
      expect(result.maxPurchasePrice).toBeCloseTo(349347.79, 2);
      expect(result.maxBaseLoan).toBeCloseTo(337120.62, 2);
      expect(result.maxTotalLoan).toBeCloseTo(343020.23, 2);
      expect(result.monthlyPI).toBeCloseTo(2112.03, 2);
      expect(result.monthlyMi).toBeCloseTo(153.62, 2);
      expect(result.monthlyTax).toBeCloseTo(349.35, 2);
      expect(result.totalMonthlyHousing).toBeCloseTo(2790, 2);
      expect(result.fhaMipDurationType).toBe('life_of_loan');
      expect(result.fhaMipDurationYears).toBe(30);

      // Cross-engine parity against MortgageFhaEngine.calculate
      const fhaCheck = MortgageFhaEngine.calculate({
        homePrice: result.maxPurchasePrice!,
        downPaymentMode: 'percent',
        downPaymentPct: 3.5,
        downPaymentAmount: 0,
        annualInterestRate: 6.25,
        loanTermYears: 30,
        financeUfmip: true,
        annualPropertyTax: result.maxPurchasePrice! * 0.012,
        annualHomeInsurance: 1500,
        monthlyHoa: 50
      });
      expect(Math.abs(fhaCheck.totalMonthlyPayment - result.totalMonthlyHousing!)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(fhaCheck.monthlyPI - result.monthlyPI!)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(fhaCheck.year1MonthlyMip - result.monthlyMi!)).toBeLessThanOrEqual(0.02);
    });

    it('Fixture 7: VA Purchase (0% Down, First-Time Use, 2.15% Financed Funding Fee, Back-End 41% Only) & MortgageVaEngine Parity', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 8500,
        monthlyDebts: 500,
        loanProgram: 'va',
        vaUsage: 'first',
        isFundingFeeExempt: false,
        financeUpfrontFee: true,
        backEndDtiPct: 41,
        enforceFrontEndCap: false,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 0
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(2985);
      expect(result.bindingConstraint).toBe('back-end');
      expect(result.maxPurchasePrice).toBeCloseTo(414646.02, 1);
      expect(result.maxBaseLoan).toBeCloseTo(414646.02, 1);
      expect(result.upfrontFeeAmount).toBeCloseTo(8914.89, 1);
      expect(result.maxTotalLoan).toBeCloseTo(423560.91, 1);
      expect(result.monthlyPI).toBeCloseTo(2539.46, 1);
      expect(result.monthlyMi).toBe(0);
      expect(result.monthlyTax).toBeCloseTo(345.54, 1);
      expect(result.totalMonthlyHousing).toBeCloseTo(2985, 1);
      expect(result.frontEndDtiPct).toBe(35.12);
      expect(result.backEndDtiPct).toBe(41);
      expect(result.warnings).toContain('VA_RESIDUAL_INCOME_NOT_MODELED');

      const vaCheck = MortgageVaEngine.calculate({
        vaLoanPurpose: 'purchase',
        homePrice: result.maxPurchasePrice!,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        downPaymentAmount: 0,
        refiExistingLoanBalance: 0,
        vaUsage: 'first',
        isFundingFeeExempt: false,
        financeFundingFee: true,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        annualPropertyTax: result.maxPurchasePrice! * 0.01,
        annualHomeInsurance: 1200,
        monthlyHoa: 0
      });
      expect(Math.abs(vaCheck.totalMonthlyPayment - result.totalMonthlyHousing!)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(vaCheck.monthlyPI - result.monthlyPI!)).toBeLessThanOrEqual(0.02);
    });

    it('Fixture 8 Part A: Direct H(0) Evaluation Across All 4 Programs (No NaN / Infinity)', () => {
      const programs: LoanProgram[] = ['conventional', 'fha', 'va', 'usda'];
      for (const loanProgram of programs) {
        const evalZero = MortgageAffordabilityEngine.evaluateHousingCostAtPrice(
          {
            incomeMode: 'monthly',
            monthlyIncome: 5000,
            monthlyDebts: 0,
            loanProgram,
            downPaymentMode: 'amount',
            downPaymentAmount: 50000,
            taxMode: 'rate',
            annualPropertyTaxRatePct: 1.2,
            insuranceMode: 'amount',
            annualHomeInsurance: 1200,
            monthlyHoa: 50,
            annualInterestRate: 6.5,
            loanTermYears: 30
          },
          0
        );

        assertAllFiniteOutputs(evalZero, `H0_${loanProgram}`);
        expect(evalZero.totalMonthlyHousing).toBe(150);
        expect(evalZero.downPaymentPct).toBe(0);
        expect(evalZero.ltvPct).toBe(0);
        expect(evalZero.upfrontFeeAmount).toBe(0);
        expect(evalZero.monthlyPI).toBe(0);
        expect(evalZero.monthlyMi).toBe(0);
      }
    });

    it('Fixture 8 Part B: VA Debt-Exhausted $0 Sentinel with Unhidden $150 Fixed Housing Costs & Fixed-Cost Overage', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 5000,
        monthlyDebts: 2100,
        loanProgram: 'va',
        backEndDtiPct: 41,
        enforceFrontEndCap: false,
        downPaymentMode: 'amount',
        downPaymentAmount: 25000,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 50
      });

      assertAllFiniteOutputs(result);
      expect(result.feasiblePurchasePrice).toBe(false);
      expect(result.feasibilityStatus).toBe('debt-exhausted');
      expect(result.bindingConstraint).toBe('debt-exhausted');
      expect(result.educationalBenchmarkStatus).toBe('no-feasible-debt-exhausted');
      expect(result.upperBoundExceeded).toBe(false);
      expect(result.maxHousingBudget).toBe(0);
      expect(result.maxPurchasePrice).toBe(0);
      expect(result.maxBaseLoan).toBe(0);
      expect(result.maxTotalLoan).toBe(0);
      expect(result.conservativeComfortPrice).toBe(0);
      expect(result.conservativeComfortFeasible).toBe(false);
      expect(result.downPaymentPct).toBe(0);
      expect(result.upfrontFeeAmount).toBe(0);
      expect(result.monthlyPI).toBe(0);
      expect(result.monthlyMi).toBe(0);
      expect(result.monthlyInsurance).toBe(100);
      expect(result.monthlyHoa).toBe(50);
      expect(result.totalMonthlyHousing).toBe(150);
      expect(result.fixedCostOverage).toBe(150);
      expect(result.warnings).toContain('DEBT_EXHAUSTED');
      expect(result.warnings).toContain('FIXED_COSTS_EXCEED_BUDGET');
    });

    it('Fixture 9: Solver Search Ceiling Exceeded (>$100,000,000)', () => {
      const ceilingEval = MortgageAffordabilityEngine.evaluateHousingCostAtPrice(
        {
          incomeMode: 'monthly',
          monthlyIncome: 3000000,
          monthlyDebts: 0,
          frontEndDtiPct: 28,
          backEndDtiPct: 36,
          enforceFrontEndCap: true,
          loanProgram: 'conventional',
          annualInterestRate: 6.5,
          loanTermYears: 30,
          downPaymentMode: 'percent',
          downPaymentPct: 20,
          taxMode: 'rate',
          annualPropertyTaxRatePct: 1.2,
          insuranceMode: 'amount',
          annualHomeInsurance: 1200,
          monthlyHoa: 0
        },
        MAX_SOLVER_PRICE_CEILING
      );
      expect(ceilingEval.totalMonthlyHousing).toBeCloseTo(605754.42, 2);

      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 3000000,
        monthlyDebts: 0,
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.5,
        loanTermYears: 30,
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        monthlyHoa: 0
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(840000);
      expect(result.feasiblePurchasePrice).toBe(true);
      expect(result.feasibilityStatus).toBe('upper-bound-exceeded');
      expect(result.upperBoundExceeded).toBe(true);
      expect(result.bindingConstraint).toBe('upper-bound-exceeded');
      expect(result.maxPurchasePrice).toBeNull();
      expect(result.maxPurchasePrice).not.toBe(100000000);
      expect(result.maxBaseLoan).toBeNull();
      expect(result.maxTotalLoan).toBeNull();
      expect(result.warnings).toContain('SOLVER_UPPER_BOUND_EXCEEDED');
    });

    it('Fixture 10: Fixed-Dollar Down Payment Combined with Available-Cash Constraint', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 10000,
        monthlyDebts: 300,
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        annualInterestRate: 6.5,
        loanTermYears: 30,
        annualPmiRatePct: 0.55,
        downPaymentMode: 'amount',
        downPaymentAmount: 60000,
        enforceEducationalMinDownPayment: true,
        minDownPaymentAssumptionPct: 3.0,
        capByAvailableCash: true,
        totalCashAvailable: 67500,
        closingCostMode: 'percent',
        closingCostPct: 3.0,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1500,
        monthlyHoa: 100
      });

      assertAllFiniteOutputs(result);
      expect(result.maxHousingBudget).toBe(2800);
      expect(result.maxPurchasePrice).toBe(250000);
      expect(result.bindingConstraint).toBe('cash-available');
      expect(result.maxBaseLoan).toBe(190000);
      expect(result.downPaymentAmount).toBe(60000);
      expect(result.ltvPct).toBe(76);
      expect(result.monthlyMi).toBe(0);
      expect(result.monthlyPI).toBeCloseTo(1200.93, 2);
      expect(result.monthlyTax).toBe(250);
      expect(result.monthlyInsurance).toBe(125);
      expect(result.monthlyHoa).toBe(100);
      expect(result.totalMonthlyHousing).toBeCloseTo(1675.93, 2);
      expect(result.budgetHeadroom).toBeCloseTo(1124.07, 2);
      expect(result.estimatedClosingCosts).toBe(7500);
      expect(result.estimatedCashRequiredAtClosing).toBe(67500);
      expect(result.cashRemainingAfterClosing).toBe(0);
    });
  });

  describe('Three-Way Feasibility Regimes & Edge Cases', () => {
    it('Fixed Costs > Positive Budget: returns feasiblePurchasePrice=false, $0 sentinel, and exact fixedCostOverage', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 5000,
        monthlyDebts: 1700,
        backEndDtiPct: 36,
        enforceFrontEndCap: false, // H_max = 5000 * 0.36 - 1700 = $100
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        taxMode: 'amount',
        annualPropertyTaxAmount: 0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200, // $100/mo
        monthlyHoa: 100 // H(0) = $200 > $100
      });

      assertAllFiniteOutputs(result);
      expect(result.feasiblePurchasePrice).toBe(false);
      expect(result.feasibilityStatus).toBe('fixed-costs-exceed-budget');
      expect(result.bindingConstraint).toBe('fixed-costs-exceed-budget');
      expect(result.educationalBenchmarkStatus).toBe('no-feasible-fixed-costs-exceed-budget');
      expect(result.maxHousingBudget).toBe(100);
      expect(result.maxPurchasePrice).toBe(0);
      expect(result.maxBaseLoan).toBe(0);
      expect(result.maxTotalLoan).toBe(0);
      expect(result.conservativeComfortPrice).toBe(0);
      expect(result.conservativeComfortFeasible).toBe(false);
      expect(result.totalMonthlyHousing).toBe(200);
      expect(result.fixedCostOverage).toBe(100);
      expect(result.warnings).toContain('FIXED_COSTS_EXCEED_BUDGET');
    });

    it('Fixed Costs === Positive Housing Budget: feasible at $0 price sentinel with $0 overage and comfort infeasible', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 5000,
        monthlyDebts: 1600,
        backEndDtiPct: 36,
        enforceFrontEndCap: false, // H_max = 1800 - 1600 = 200
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200, // $100/mo
        monthlyHoa: 100 // H(0) = 200 === H_max
      });

      assertAllFiniteOutputs(result);
      expect(result.feasiblePurchasePrice).toBe(true);
      expect(result.feasibilityStatus).toBe('feasible');
      expect(result.maxHousingBudget).toBe(200);
      expect(result.maxPurchasePrice).toBe(0);
      expect(result.totalMonthlyHousing).toBe(200);
      expect(result.fixedCostOverage).toBe(0);
      expect(result.conservativeComfortBudget).toBe(170);
      expect(result.conservativeComfortFeasible).toBe(false);
      expect(result.conservativeComfortPrice).toBe(0);
    });

    it('USDA Purchase Scenario: 1.0% gross-up upfront guarantee fee, 0.35% annual fee & MortgageUsdaEngine Parity', () => {
      const result = MortgageAffordabilityEngine.calculate({
        incomeMode: 'annual',
        annualIncome: 84000, // $7,000/mo
        monthlyDebts: 300,
        loanProgram: 'usda',
        dtiPreset: 'program-benchmark', // 29% / 41% -> 2030 front-end
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        financeUpfrontFee: true,
        usdaUpfrontGuaranteeFeePct: 1.0,
        usdaAnnualFeePct: 0.35,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 0.8,
        insuranceMode: 'amount',
        annualHomeInsurance: 1000,
        monthlyHoa: 0
      });

      assertAllFiniteOutputs(result);
      expect(result.feasiblePurchasePrice).toBe(true);
      expect(result.maxHousingBudget).toBe(2030);
      expect(result.bindingConstraint).toBe('front-end');
      expect(result.warnings).toContain('USDA_ELIGIBILITY_NOT_MODELED');
      expect(result.maxTotalLoan!).toBeGreaterThan(result.maxBaseLoan!);
      expect(result.upfrontFeeAmount!).toBeCloseTo(
        result.maxTotalLoan! - result.maxBaseLoan!,
        1
      );
      expect(result.totalMonthlyHousing!).toBeLessThanOrEqual(result.maxHousingBudget + 0.01);

      const usdaCheck = MortgageUsdaEngine.calculate({
        homePrice: result.maxPurchasePrice!,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        downPaymentAmount: 0,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        upfrontGuaranteeFeePct: 1.0,
        financeGuaranteeFee: true,
        annualFeePct: 0.35,
        annualPropertyTax: result.maxPurchasePrice! * 0.008,
        annualHomeInsurance: 1000,
        monthlyHoa: 0
      });
      expect(Math.abs(usdaCheck.totalMonthlyPayment - result.totalMonthlyHousing!)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(usdaCheck.monthlyPI - result.monthlyPI!)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(usdaCheck.year1MonthlyAnnualFee - result.monthlyMi!)).toBeLessThanOrEqual(0.02);
    });

    it('Supports VA subsequent usage, funding fee exemption, unfinanced upfront fee, and FHA 15-year MIP tiers', () => {
      const vaUnfinanced = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 8500,
        monthlyDebts: 500,
        loanProgram: 'va',
        vaUsage: 'subsequent',
        isFundingFeeExempt: false,
        financeUpfrontFee: false,
        backEndDtiPct: 41,
        enforceFrontEndCap: false,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        closingCostMode: 'percent',
        closingCostPct: 2.0
      });

      expect(vaUnfinanced.upfrontFeeRatePct).toBe(3.3);
      expect(vaUnfinanced.maxTotalLoan).toBe(vaUnfinanced.maxBaseLoan);
      expect(vaUnfinanced.upfrontFeeCashPaid).toBeCloseTo(vaUnfinanced.upfrontFeeAmount!, 2);
      expect(vaUnfinanced.estimatedCashRequiredAtClosing).toBeCloseTo(
        vaUnfinanced.estimatedClosingCosts! + vaUnfinanced.upfrontFeeCashPaid!,
        1
      );

      const vaExempt = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 8500,
        monthlyDebts: 500,
        loanProgram: 'va',
        vaUsage: 'subsequent',
        isFundingFeeExempt: true,
        financeUpfrontFee: true,
        backEndDtiPct: 41,
        enforceFrontEndCap: false,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200
      });

      const vaFinancedSubsequent = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 8500,
        monthlyDebts: 500,
        loanProgram: 'va',
        vaUsage: 'subsequent',
        isFundingFeeExempt: false,
        financeUpfrontFee: true,
        backEndDtiPct: 41,
        enforceFrontEndCap: false,
        downPaymentMode: 'percent',
        downPaymentPct: 0,
        annualInterestRate: 6.0,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200,
        closingCostMode: 'percent',
        closingCostPct: 2.0
      });

      expect(vaExempt.upfrontFeeRatePct).toBe(0);
      expect(vaExempt.upfrontFeeAmount).toBe(0);
      expect(vaExempt.maxPurchasePrice).toBe(vaUnfinanced.maxPurchasePrice);
      expect(vaExempt.estimatedCashRequiredAtClosing!).toBeLessThan(
        vaUnfinanced.estimatedCashRequiredAtClosing!
      );
      expect(vaExempt.maxPurchasePrice!).toBeGreaterThan(
        vaFinancedSubsequent.maxPurchasePrice!
      );

      const fha15 = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 10000,
        monthlyDebts: 0,
        loanProgram: 'fha',
        frontEndDtiPct: 31,
        backEndDtiPct: 43,
        enforceFrontEndCap: true,
        downPaymentMode: 'percent',
        downPaymentPct: 15, // 85% LTV -> 15yr <= 90% LTV -> 0.15% MIP & 11_years
        annualInterestRate: 6.0,
        loanTermYears: 15,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200
      });

      expect(fha15.appliedAnnualMiRatePct).toBe(0.15);
      expect(fha15.fhaMipDurationType).toBe('11_years');
      expect(fha15.fhaMipDurationYears).toBe(11);
    });

    it('Educational DP Assumption: allows 1% down when disabled, rejects/caps when enabled; enforces US USD FHFA advisory only in USD', () => {
      const allowedCustomDp = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 10000,
        monthlyDebts: 0,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 1.0,
        enforceEducationalMinDownPayment: false,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200
      });
      expect(allowedCustomDp.feasiblePurchasePrice).toBe(true);
      expect(allowedCustomDp.downPaymentPct).toBe(1);

      expect(() =>
        MortgageAffordabilityEngine.calculate({
          incomeMode: 'monthly',
          monthlyIncome: 10000,
          monthlyDebts: 0,
          loanProgram: 'conventional',
          downPaymentMode: 'percent',
          downPaymentPct: 1.0,
          enforceEducationalMinDownPayment: true,
          minDownPaymentAssumptionPct: 3.0,
          annualInterestRate: 6.5,
          loanTermYears: 30
        })
      ).toThrow(AffordabilityValidationError);

      // Fixed-dollar DP capped by educational min DP assumption (e.g. $15,000 / 5% = $300,000 cap)
      const dpAssumptionCapped = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 25000,
        monthlyDebts: 0,
        loanProgram: 'conventional',
        downPaymentMode: 'amount',
        downPaymentAmount: 15000,
        enforceEducationalMinDownPayment: true,
        minDownPaymentAssumptionPct: 5.0,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.0,
        insuranceMode: 'amount',
        annualHomeInsurance: 1200
      });
      expect(dpAssumptionCapped.maxPurchasePrice).toBe(300000);
      expect(dpAssumptionCapped.bindingConstraint).toBe('educational-min-down-payment');
      expect(dpAssumptionCapped.warnings).toContain('EDUCATIONAL_MIN_DP_CAP_APPLIED');

      // Non-USD display currency suppresses US FHFA conforming limits
      const nonUsd = MortgageAffordabilityEngine.calculate({
        incomeMode: 'monthly',
        monthlyIncome: 30000,
        monthlyDebts: 0,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        displayCurrencyCode: 'EUR'
      });
      expect(nonUsd.conformingClassification).toBe('not-applicable');
      expect(nonUsd.applicableConformingLimit).toBeNull();
      expect(nonUsd.warnings).toContain('NON_USD_DISPLAY_ONLY');
    });

    it('Supports itemized debt entry and co-borrower income aggregation', () => {
      const itemized = MortgageAffordabilityEngine.calculate({
        incomeMode: 'annual',
        annualIncome: 96000, // 8000/mo
        coBorrowerMonthlyIncome: 2000, // combined = 10000/mo
        debtEntryMode: 'itemized',
        autoLoanDebt: 350,
        studentLoanDebt: 250,
        creditCardDebt: 100,
        otherInstallmentDebt: 50, // total = 750/mo
        frontEndDtiPct: 28,
        backEndDtiPct: 36,
        enforceFrontEndCap: true,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30
      });

      expect(itemized.grossMonthlyIncome).toBe(10000);
      expect(itemized.totalMonthlyDebts).toBe(750);
      expect(itemized.maxHousingBudget).toBe(2800); // min(2800, 3600 - 750 = 2850)
    });
  });

  describe('Input Validation & Error Handling', () => {
    it('rejects zero/negative income, NaN, Infinity, negative debts, negative note rate, and invalid term', () => {
      const zeroIncomeErrors = validateAffordabilityInput({
        incomeMode: 'annual',
        annualIncome: 0,
        coBorrowerMonthlyIncome: 0,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30
      });
      expect(zeroIncomeErrors.some((e) => e.field === 'annualIncome')).toBe(true);

      const nanErrors = validateAffordabilityInput({
        incomeMode: 'monthly',
        monthlyIncome: Number.NaN,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: Number.POSITIVE_INFINITY,
        loanTermYears: 0,
        monthlyDebts: -100
      });
      expect(nanErrors.some((e) => e.field === 'monthlyIncome')).toBe(true);
      expect(nanErrors.some((e) => e.field === 'annualInterestRate')).toBe(true);
      expect(nanErrors.some((e) => e.field === 'loanTermYears')).toBe(true);
      expect(nanErrors.some((e) => e.field === 'monthlyDebts')).toBe(true);

      expect(() =>
        MortgageAffordabilityEngine.calculate({
          incomeMode: 'monthly',
          monthlyIncome: 5000,
          loanProgram: 'conventional',
          downPaymentMode: 'percent',
          downPaymentPct: 20,
          annualInterestRate: -1,
          loanTermYears: 30
        })
      ).toThrow(AffordabilityValidationError);
    });

    it('rejects backEndDtiPct < frontEndDtiPct when enforceFrontEndCap is true, and cash inconsistency', () => {
      const dtiErrors = validateAffordabilityInput({
        incomeMode: 'monthly',
        monthlyIncome: 8000,
        loanProgram: 'conventional',
        downPaymentMode: 'percent',
        downPaymentPct: 20,
        annualInterestRate: 6.5,
        loanTermYears: 30,
        enforceFrontEndCap: true,
        frontEndDtiPct: 32,
        backEndDtiPct: 28
      });
      expect(dtiErrors.some((e) => e.field === 'backEndDtiPct')).toBe(true);

      const cashErrors = validateAffordabilityInput({
        incomeMode: 'monthly',
        monthlyIncome: 8000,
        loanProgram: 'conventional',
        downPaymentMode: 'amount',
        downPaymentAmount: 70000,
        capByAvailableCash: true,
        totalCashAvailable: 60000,
        annualInterestRate: 6.5,
        loanTermYears: 30
      });
      expect(cashErrors.some((e) => e.field === 'downPaymentAmount')).toBe(true);
    });
  });

  describe('Deterministic Parameter Sweep — Rounding, Finiteness & Conditional Budget Invariant', () => {
    it('maintains 2-decimal precision and conditional invariant across 120 scenarios', () => {
      const programs: LoanProgram[] = ['conventional', 'fha', 'va', 'usda'];
      const incomes = [4500, 9500, 18000];
      const rates = [0, 4.75, 6.875];
      const dpModes: Array<{ mode: 'percent' | 'amount'; val: number }> = [
        { mode: 'percent', val: 5 },
        { mode: 'percent', val: 20 },
        { mode: 'amount', val: 45000 }
      ];

      let checkedCount = 0;
      for (const loanProgram of programs) {
        for (const monthlyIncome of incomes) {
          for (const annualInterestRate of rates) {
            for (const dp of dpModes) {
              const res = MortgageAffordabilityEngine.calculate({
                incomeMode: 'monthly',
                monthlyIncome,
                monthlyDebts: checkedCount % 3 === 0 ? 400 : 1200,
                loanProgram,
                dtiPreset: 'program-benchmark',
                annualInterestRate,
                loanTermYears: checkedCount % 2 === 0 ? 30 : 15,
                downPaymentMode: dp.mode,
                downPaymentPct: dp.mode === 'percent' ? dp.val : undefined,
                downPaymentAmount: dp.mode === 'amount' ? dp.val : undefined,
                taxMode: 'rate',
                annualPropertyTaxRatePct: 1.15,
                insuranceMode: checkedCount % 2 === 0 ? 'amount' : 'rate',
                annualHomeInsurance: 1440,
                annualHomeInsuranceRatePct: 0.45,
                monthlyHoa: checkedCount % 4 === 0 ? 150 : 0,
                capByAvailableCash: checkedCount % 5 === 0,
                totalCashAvailable: 90000
              });

              assertAllFiniteOutputs(res, `sweep_${checkedCount}`);

              const monetaryFields = [
                res.grossMonthlyIncome,
                res.maxHousingBudget,
                res.maxPurchasePrice,
                res.maxBaseLoan,
                res.maxTotalLoan,
                res.downPaymentAmount,
                res.monthlyPI,
                res.monthlyTax,
                res.monthlyInsurance,
                res.monthlyHoa,
                res.monthlyMi,
                res.totalMonthlyHousing,
                res.budgetHeadroom,
                res.fixedCostOverage,
                res.estimatedClosingCosts,
                res.estimatedCashRequiredAtClosing
              ];
              for (const val of monetaryFields) {
                if (val !== null) {
                  expect(hasMaxTwoDecimals(val)).toBe(true);
                }
              }

              // Conditional global feasibility invariant
              if (res.feasiblePurchasePrice && !res.upperBoundExceeded) {
                expect(res.totalMonthlyHousing!).toBeLessThanOrEqual(res.maxHousingBudget + 0.01);
                expect(res.fixedCostOverage).toBe(0);
              } else if (!res.feasiblePurchasePrice) {
                expect(res.maxPurchasePrice).toBe(0);
                expect(res.fixedCostOverage).toBeGreaterThanOrEqual(0);
              }

              checkedCount++;
            }
          }
        }
      }

      expect(checkedCount).toBe(108);
    });
  });
});

import { PrecisionEngine } from '../PrecisionEngine.ts';
import { MortgageMath } from './mortgageMath.ts';

export const FHFA_CONFORMING_LIMITS = {
  2026: {
    baseline: { 1: 832750, 2: 1066250, 3: 1288800, 4: 1601750 },
    highCost: { 1: 1249125, 2: 1599375, 3: 1933200, 4: 2402625 }
  },
  2025: {
    baseline: { 1: 806500, 2: 1032650, 3: 1248150, 4: 1551250 },
    highCost: { 1: 1209750, 2: 1548975, 3: 1872225, 4: 2326875 }
  }
} as const;

export interface JumboLoanInput {
  homePrice: number;
  downPaymentMode: 'percent' | 'amount';
  downPaymentPct: number;
  downPaymentAmount: number;
  annualInterestRate: number;
  loanTermYears: number;
  limitYear: 2025 | 2026;
  propertyUnits: 1 | 2 | 3 | 4;
  locationTier: 'baseline' | 'high-cost' | 'custom';
  customConformingLimit?: number;
  annualPropertyTax: number;
  annualHomeInsurance: number;
  monthlyHoa: number;
}

export interface JumboLoanResult {
  loanAmount: number;
  downPaymentAmount: number;
  downPaymentPct: number;
  applicableConformingLimit: number;
  classification: 'conforming' | 'high-balance-conforming' | 'jumbo';
  isJumbo: boolean;
  excessOverLimit: number;
  ltvPct: number;
  monthlyPI: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  totalMonthlyPayment: number;
  totalInterestPaid: number;
  totalLoanCost: number;
  additionalDownNeededForConforming: number;
}

export class MortgageJumboEngine {
  public static calculate(input: JumboLoanInput): JumboLoanResult {
    const dpAmount = input.downPaymentMode === 'percent'
      ? input.homePrice * (input.downPaymentPct / 100)
      : input.downPaymentAmount;
    const downPaymentPct = input.homePrice > 0 ? (dpAmount / input.homePrice) * 100 : 0;
    const loanAmount = Math.max(0, input.homePrice - dpAmount);

    let conformingLimit = 832750;
    if (input.locationTier === 'custom' && input.customConformingLimit !== undefined) {
      conformingLimit = input.customConformingLimit;
    } else {
      const yearLimits = FHFA_CONFORMING_LIMITS[input.limitYear] || FHFA_CONFORMING_LIMITS[2026];
      const tierMap = input.locationTier === 'high-cost' ? yearLimits.highCost : yearLimits.baseline;
      conformingLimit = tierMap[input.propertyUnits] || tierMap[1];
    }

    const baselineLimit = FHFA_CONFORMING_LIMITS[input.limitYear].baseline[input.propertyUnits];

    let classification: 'conforming' | 'high-balance-conforming' | 'jumbo' = 'conforming';
    if (loanAmount <= baselineLimit) {
      classification = 'conforming';
    } else if (loanAmount <= conformingLimit) {
      classification = 'high-balance-conforming';
    } else {
      classification = 'jumbo';
    }

    const isJumbo = loanAmount > conformingLimit;
    const excessOverLimit = Math.max(0, loanAmount - conformingLimit);

    const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
    const n = input.loanTermYears * 12;
    const monthlyPI = MortgageMath.solvePeriodicPayment(loanAmount, r, n);

    const monthlyTax = input.annualPropertyTax / 12;
    const monthlyIns = input.annualHomeInsurance / 12;
    const totalMonthlyPayment = monthlyPI + monthlyTax + monthlyIns + input.monthlyHoa;

    const totalInterestPaid = (monthlyPI * n) - loanAmount;
    const ltv = input.homePrice > 0 ? (loanAmount / input.homePrice) * 100 : 0;

    return {
      loanAmount: PrecisionEngine.roundFinancial(loanAmount),
      downPaymentAmount: PrecisionEngine.roundFinancial(dpAmount),
      downPaymentPct: Number(downPaymentPct.toFixed(2)),
      applicableConformingLimit: conformingLimit,
      classification,
      isJumbo,
      excessOverLimit: PrecisionEngine.roundFinancial(excessOverLimit),
      ltvPct: Number(ltv.toFixed(2)),
      monthlyPI: PrecisionEngine.roundFinancial(monthlyPI),
      monthlyTax: PrecisionEngine.roundFinancial(monthlyTax),
      monthlyInsurance: PrecisionEngine.roundFinancial(monthlyIns),
      monthlyHoa: PrecisionEngine.roundFinancial(input.monthlyHoa),
      totalMonthlyPayment: PrecisionEngine.roundFinancial(totalMonthlyPayment),
      totalInterestPaid: PrecisionEngine.roundFinancial(Math.max(0, totalInterestPaid)),
      totalLoanCost: PrecisionEngine.roundFinancial(monthlyPI * n),
      additionalDownNeededForConforming: PrecisionEngine.roundFinancial(excessOverLimit)
    };
  }
}

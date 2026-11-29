import { PrecisionEngine } from '../PrecisionEngine.ts';
import { ValidationEngine } from '../ValidationEngine.ts';
import { CalculationError } from '../types.ts';
import { MortgageMath } from './mortgageMath.ts';
import { FHA_REGULATORY_DATA_2023, lookupFhaAnnualMipPct } from './mortgageRegulatoryData.ts';
import { MortgageVaEngine } from './mortgageVaEngine.ts';
import { FHFA_CONFORMING_LIMITS } from './mortgageJumboEngine.ts';

export const CALCULATOR_ID_MORTGAGE_AFFORDABILITY = 'mortgage-affordability-wizard' as const;
export const MAX_SOLVER_PRICE_CEILING = 100_000_000;
export const CONSERVATIVE_COMFORT_BUDGET_FACTOR = 0.85;

export type LoanProgram = 'conventional' | 'fha' | 'va' | 'usda';
export type IncomeMode = 'annual' | 'monthly';
export type DebtEntryMode = 'total' | 'itemized';
export type DownPaymentMode = 'percent' | 'amount';
export type TaxMode = 'rate' | 'amount';
export type InsuranceMode = 'amount' | 'rate';
export type ClosingCostMode = 'percent' | 'amount';
export type DtiPreset = 'conservative-28-36' | 'program-benchmark' | 'custom';
export type LocationTier = 'baseline' | 'high-cost';
export type VaUsage = 'first' | 'subsequent';

export type FeasibilityStatus =
  | 'feasible'
  | 'debt-exhausted'
  | 'fixed-costs-exceed-budget'
  | 'upper-bound-exceeded';

export type BindingConstraint =
  | 'front-end'
  | 'back-end'
  | 'cash-available'
  | 'educational-min-down-payment'
  | 'debt-exhausted'
  | 'fixed-costs-exceed-budget'
  | 'upper-bound-exceeded';

export type EducationalBenchmarkStatus =
  | 'within-conservative-benchmark'
  | 'within-extended-benchmark'
  | 'exceeds-target-benchmark'
  | 'no-feasible-debt-exhausted'
  | 'no-feasible-fixed-costs-exceed-budget';

export type ConformingClassification =
  | 'conforming'
  | 'high-balance-conforming'
  | 'jumbo'
  | 'not-applicable';

export type FhaMipDurationType = '11_years' | 'life_of_loan' | 'none';

export type AffordabilityWarningCode =
  | 'DEBT_EXHAUSTED'
  | 'FIXED_COSTS_EXCEED_BUDGET'
  | 'SOLVER_UPPER_BOUND_EXCEEDED'
  | 'PMI_ACTIVE'
  | 'FHA_HIGH_BALANCE_MIP'
  | 'JUMBO_LOAN_TERRITORY'
  | 'HIGH_BALANCE_CONFORMING'
  | 'VA_RESIDUAL_INCOME_NOT_MODELED'
  | 'USDA_ELIGIBILITY_NOT_MODELED'
  | 'EDUCATIONAL_MIN_DP_CAP_APPLIED'
  | 'NON_USD_DISPLAY_ONLY';

export const EDUCATIONAL_DEFAULT_MIN_DP_PCT: Record<LoanProgram, number> = {
  conventional: 3.0,
  fha: 3.5,
  va: 0,
  usda: 0
};

export const PROGRAM_GUIDELINE_DTI_BENCHMARKS: Record<
  LoanProgram,
  { frontEndDtiPct: number; backEndDtiPct: number; enforceFrontEndCap: boolean }
> = {
  conventional: { frontEndDtiPct: 28, backEndDtiPct: 36, enforceFrontEndCap: true },
  fha: { frontEndDtiPct: 31, backEndDtiPct: 43, enforceFrontEndCap: true },
  va: { frontEndDtiPct: 41, backEndDtiPct: 41, enforceFrontEndCap: false },
  usda: { frontEndDtiPct: 29, backEndDtiPct: 41, enforceFrontEndCap: true }
};

export const AFFORDABILITY_REGULATORY_METADATA = {
  jurisdiction: 'US',
  baseCurrency: 'USD',
  fha: {
    effectiveDate: FHA_REGULATORY_DATA_2023.effectiveDate,
    source: FHA_REGULATORY_DATA_2023.source,
    versionYear: 2023,
    standardThreshold: FHA_REGULATORY_DATA_2023.standardThreshold,
    ufmipRatePct: FHA_REGULATORY_DATA_2023.ufmipRatePct
  },
  fhfa: {
    effectiveDate: '2026-01-01',
    source: 'FHFA Conforming Loan Limit Values',
    versionYear: 2026,
    limits: FHFA_CONFORMING_LIMITS
  },
  va: {
    effectiveDate: '2023-04-07',
    source: 'VA Circular 26-23-06 / 38 U.S.C. 3729 Funding Fee Schedule',
    versionYear: 2026
  },
  usda: {
    effectiveDate: '2016-10-01',
    source: 'USDA HB-1-3555 Single Family Housing Guaranteed Loan Program',
    versionYear: 2026,
    defaultUpfrontGuaranteeFeePct: 1.0,
    defaultAnnualFeePct: 0.35
  }
} as const;

export interface AffordabilityInput {
  incomeMode: IncomeMode;
  annualIncome?: number;
  monthlyIncome?: number;
  coBorrowerMonthlyIncome?: number;

  debtEntryMode?: DebtEntryMode;
  monthlyDebts?: number;
  autoLoanDebt?: number;
  studentLoanDebt?: number;
  creditCardDebt?: number;
  otherInstallmentDebt?: number;

  loanProgram: LoanProgram;
  annualInterestRate: number; // Annual Mortgage Interest Rate (Note Rate %)
  loanTermYears: number;

  downPaymentMode: DownPaymentMode;
  downPaymentPct?: number;
  downPaymentAmount?: number;
  enforceEducationalMinDownPayment?: boolean;
  minDownPaymentAssumptionPct?: number;

  capByAvailableCash?: boolean;
  totalCashAvailable?: number;

  taxMode?: TaxMode;
  annualPropertyTaxRatePct?: number;
  annualPropertyTaxAmount?: number;

  insuranceMode?: InsuranceMode;
  annualHomeInsurance?: number;
  annualHomeInsuranceRatePct?: number;

  monthlyHoa?: number;

  closingCostMode?: ClosingCostMode;
  closingCostPct?: number;
  closingCostAmount?: number;

  dtiPreset?: DtiPreset;
  frontEndDtiPct?: number;
  backEndDtiPct?: number;
  enforceFrontEndCap?: boolean;

  annualPmiRatePct?: number;
  financeUpfrontFee?: boolean;
  fhaMipThresholdAmount?: number;
  fhaAnnualMipOverridePct?: number;
  vaUsage?: VaUsage;
  isFundingFeeExempt?: boolean;
  vaFundingFeeOverridePct?: number | null;
  usdaUpfrontGuaranteeFeePct?: number;
  usdaAnnualFeePct?: number;

  propertyUnits?: 1 | 2 | 3 | 4;
  locationTier?: LocationTier;
  limitYear?: 2025 | 2026;
  displayCurrencyCode?: string;
}

export interface NormalizedAffordabilityInput {
  incomeMode: IncomeMode;
  annualIncome: number;
  monthlyIncome: number;
  coBorrowerMonthlyIncome: number;

  debtEntryMode: DebtEntryMode;
  monthlyDebts: number;
  autoLoanDebt: number;
  studentLoanDebt: number;
  creditCardDebt: number;
  otherInstallmentDebt: number;

  loanProgram: LoanProgram;
  annualInterestRate: number;
  loanTermYears: number;

  downPaymentMode: DownPaymentMode;
  downPaymentPct: number;
  downPaymentAmount: number;
  enforceEducationalMinDownPayment: boolean;
  minDownPaymentAssumptionPct: number;

  capByAvailableCash: boolean;
  totalCashAvailable: number;

  taxMode: TaxMode;
  annualPropertyTaxRatePct: number;
  annualPropertyTaxAmount: number;

  insuranceMode: InsuranceMode;
  annualHomeInsurance: number;
  annualHomeInsuranceRatePct: number;

  monthlyHoa: number;

  closingCostMode: ClosingCostMode;
  closingCostPct: number;
  closingCostAmount: number;

  dtiPreset: DtiPreset;
  frontEndDtiPct: number;
  backEndDtiPct: number;
  enforceFrontEndCap: boolean;

  annualPmiRatePct: number;
  financeUpfrontFee: boolean;
  fhaMipThresholdAmount: number;
  fhaAnnualMipOverridePct?: number;
  vaUsage: VaUsage;
  isFundingFeeExempt: boolean;
  vaFundingFeeOverridePct?: number | null;
  usdaUpfrontGuaranteeFeePct: number;
  usdaAnnualFeePct: number;

  propertyUnits: 1 | 2 | 3 | 4;
  locationTier: LocationTier;
  limitYear: 2025 | 2026;
  displayCurrencyCode: string;
}

export interface HousingCostEvaluation {
  homePrice: number;
  downPaymentAmount: number;
  downPaymentPct: number;
  baseLoanAmount: number;
  upfrontFeeRatePct: number;
  upfrontFeeAmount: number;
  totalLoanAmount: number;
  ltvPct: number;
  monthlyPI: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  monthlyMi: number;
  totalMonthlyHousing: number;
  appliedAnnualMiRatePct: number;
  fhaMipDurationYears: number;
  fhaMipDurationType: FhaMipDurationType;
}

export interface AffordabilityResult {
  calculatorId: typeof CALCULATOR_ID_MORTGAGE_AFFORDABILITY;
  jurisdiction: 'US';
  baseCurrency: 'USD';
  loanProgram: LoanProgram;

  feasiblePurchasePrice: boolean;
  feasibilityStatus: FeasibilityStatus;
  upperBoundExceeded: boolean;
  bindingConstraint: BindingConstraint;
  educationalBenchmarkStatus: EducationalBenchmarkStatus;
  warnings: AffordabilityWarningCode[];

  grossMonthlyIncome: number;
  totalMonthlyDebts: number;
  frontEndDtiLimitPct: number;
  backEndDtiLimitPct: number;
  enforceFrontEndCap: boolean;
  frontEndHousingCap: number;
  backEndHousingCap: number;
  maxHousingBudget: number;

  maxPurchasePrice: number | null;
  maxBaseLoan: number | null;
  maxTotalLoan: number | null;
  downPaymentAmount: number | null;
  downPaymentPct: number;
  ltvPct: number;

  upfrontFeeRatePct: number;
  upfrontFeeAmount: number | null;
  upfrontFeeFinanced: boolean;
  appliedAnnualMiRatePct: number;
  fhaMipDurationYears: number;
  fhaMipDurationType: FhaMipDurationType;

  monthlyPI: number | null;
  monthlyTax: number | null;
  monthlyInsurance: number | null;
  monthlyHoa: number;
  monthlyMi: number | null;
  totalMonthlyHousing: number | null;
  budgetHeadroom: number | null;
  fixedCostOverage: number;

  frontEndDtiPct: number | null;
  backEndDtiPct: number | null;

  conservativeComfortBudget: number;
  conservativeComfortFeasible: boolean;
  conservativeComfortPrice: number | null;

  estimatedClosingCosts: number | null;
  upfrontFeeCashPaid: number | null;
  estimatedCashRequiredAtClosing: number | null;
  cashRemainingAfterClosing: number | null;

  conformingClassification: ConformingClassification;
  applicableConformingLimit: number | null;
  excessOverConformingLimit: number | null;

  solverIterations: number;
  usedClosedFormPath: boolean;
}

export class AffordabilityValidationError extends Error {
  public readonly errors: CalculationError[];

  constructor(errors: CalculationError[]) {
    super(errors.map((e) => `${e.field ?? 'input'}: ${e.message}`).join('; '));
    this.name = 'AffordabilityValidationError';
    this.errors = errors;
  }
}

const VALID_PROGRAMS: ReadonlyArray<LoanProgram> = ['conventional', 'fha', 'va', 'usda'];

function normalizeInput(input: AffordabilityInput): NormalizedAffordabilityInput {
  const loanProgram: LoanProgram = VALID_PROGRAMS.includes(input.loanProgram)
    ? input.loanProgram
    : 'conventional';

  const dtiPreset: DtiPreset = input.dtiPreset ?? 'conservative-28-36';
  const benchmarkDefaults =
    dtiPreset === 'program-benchmark'
      ? PROGRAM_GUIDELINE_DTI_BENCHMARKS[loanProgram]
      : { frontEndDtiPct: 28, backEndDtiPct: 36, enforceFrontEndCap: true };

  const debtEntryMode: DebtEntryMode = input.debtEntryMode ?? 'total';
  const itemizedDebts =
    (input.autoLoanDebt ?? 0) +
    (input.studentLoanDebt ?? 0) +
    (input.creditCardDebt ?? 0) +
    (input.otherInstallmentDebt ?? 0);

  return {
    incomeMode: input.incomeMode,
    annualIncome: input.annualIncome ?? 0,
    monthlyIncome: input.monthlyIncome ?? 0,
    coBorrowerMonthlyIncome: input.coBorrowerMonthlyIncome ?? 0,

    debtEntryMode,
    monthlyDebts: debtEntryMode === 'itemized' ? itemizedDebts : (input.monthlyDebts ?? 0),
    autoLoanDebt: input.autoLoanDebt ?? 0,
    studentLoanDebt: input.studentLoanDebt ?? 0,
    creditCardDebt: input.creditCardDebt ?? 0,
    otherInstallmentDebt: input.otherInstallmentDebt ?? 0,

    loanProgram,
    annualInterestRate: input.annualInterestRate,
    loanTermYears: input.loanTermYears,

    downPaymentMode: input.downPaymentMode,
    downPaymentPct: input.downPaymentPct ?? 20,
    downPaymentAmount: input.downPaymentAmount ?? 0,
    enforceEducationalMinDownPayment: input.enforceEducationalMinDownPayment ?? false,
    minDownPaymentAssumptionPct:
      input.minDownPaymentAssumptionPct ?? EDUCATIONAL_DEFAULT_MIN_DP_PCT[loanProgram],

    capByAvailableCash: input.capByAvailableCash ?? false,
    totalCashAvailable: input.totalCashAvailable ?? 0,

    taxMode: input.taxMode ?? 'rate',
    annualPropertyTaxRatePct: input.annualPropertyTaxRatePct ?? 0,
    annualPropertyTaxAmount: input.annualPropertyTaxAmount ?? 0,

    insuranceMode: input.insuranceMode ?? 'amount',
    annualHomeInsurance: input.annualHomeInsurance ?? 0,
    annualHomeInsuranceRatePct: input.annualHomeInsuranceRatePct ?? 0,

    monthlyHoa: input.monthlyHoa ?? 0,

    closingCostMode: input.closingCostMode ?? 'percent',
    closingCostPct: input.closingCostPct ?? 3.0,
    closingCostAmount: input.closingCostAmount ?? 0,

    dtiPreset,
    frontEndDtiPct: input.frontEndDtiPct ?? benchmarkDefaults.frontEndDtiPct,
    backEndDtiPct: input.backEndDtiPct ?? benchmarkDefaults.backEndDtiPct,
    enforceFrontEndCap: input.enforceFrontEndCap ?? benchmarkDefaults.enforceFrontEndCap,

    annualPmiRatePct: input.annualPmiRatePct ?? 0.55,
    financeUpfrontFee: input.financeUpfrontFee ?? true,
    fhaMipThresholdAmount:
      input.fhaMipThresholdAmount ?? FHA_REGULATORY_DATA_2023.standardThreshold,
    fhaAnnualMipOverridePct: input.fhaAnnualMipOverridePct,
    vaUsage: input.vaUsage ?? 'first',
    isFundingFeeExempt: input.isFundingFeeExempt ?? false,
    vaFundingFeeOverridePct: input.vaFundingFeeOverridePct,
    usdaUpfrontGuaranteeFeePct:
      input.usdaUpfrontGuaranteeFeePct ??
      AFFORDABILITY_REGULATORY_METADATA.usda.defaultUpfrontGuaranteeFeePct,
    usdaAnnualFeePct:
      input.usdaAnnualFeePct ??
      AFFORDABILITY_REGULATORY_METADATA.usda.defaultAnnualFeePct,

    propertyUnits: input.propertyUnits ?? 1,
    locationTier: input.locationTier ?? 'baseline',
    limitYear: input.limitYear ?? 2026,
    displayCurrencyCode: input.displayCurrencyCode ?? 'USD'
  };
}

function checkNumericField(
  errors: CalculationError[],
  field: string,
  value: unknown,
  opts: {
    required?: boolean;
    min?: number;
    max?: number;
    integer?: boolean;
    positive?: boolean;
    nonNegative?: boolean;
  } = {}
): number | null {
  if (value === undefined || value === null || value === '') {
    if (opts.required) {
      errors.push({
        field,
        code: 'REQUIRED_FIELD_MISSING',
        message: `Field "${field}" is required.`,
        invalidValue: value
      });
    }
    return null;
  }

  const numErr = ValidationEngine.validateNumeric(field, value);
  if (numErr) {
    errors.push(numErr);
    return null;
  }

  const num = Number(value);

  if (opts.integer) {
    const intErr = ValidationEngine.validateInteger(field, num);
    if (intErr) errors.push(intErr);
  }
  if (opts.positive) {
    const posErr = ValidationEngine.validatePositive(field, num);
    if (posErr) errors.push(posErr);
  }
  if (opts.nonNegative) {
    const nnErr = ValidationEngine.validateNonNegative(field, num);
    if (nnErr) errors.push(nnErr);
  }
  if (opts.min !== undefined || opts.max !== undefined) {
    const rangeErr = ValidationEngine.validateRange(field, num, opts.min, opts.max);
    if (rangeErr) errors.push(rangeErr);
  }

  return num;
}

export function validateAffordabilityInput(input: Partial<AffordabilityInput>): CalculationError[] {
  const errors: CalculationError[] = [];

  if (!input || typeof input !== 'object') {
    errors.push({
      field: 'input',
      code: 'REQUIRED_FIELD_MISSING',
      message: 'Affordability input object is required.'
    });
    return errors;
  }

  if (input.incomeMode !== 'annual' && input.incomeMode !== 'monthly') {
    errors.push({
      field: 'incomeMode',
      code: 'UNSUPPORTED_OPERATION',
      message: 'incomeMode must be "annual" or "monthly".',
      invalidValue: input.incomeMode
    });
  }

  if (!input.loanProgram || !VALID_PROGRAMS.includes(input.loanProgram)) {
    errors.push({
      field: 'loanProgram',
      code: 'UNSUPPORTED_OPERATION',
      message: 'loanProgram must be conventional, fha, va, or usda.',
      invalidValue: input.loanProgram
    });
  }

  if (input.downPaymentMode !== 'percent' && input.downPaymentMode !== 'amount') {
    errors.push({
      field: 'downPaymentMode',
      code: 'UNSUPPORTED_OPERATION',
      message: 'downPaymentMode must be "percent" or "amount".',
      invalidValue: input.downPaymentMode
    });
  }

  const annualIncome =
    input.incomeMode === 'annual'
      ? checkNumericField(errors, 'annualIncome', input.annualIncome, {
          required: true,
          nonNegative: true
        })
      : checkNumericField(errors, 'annualIncome', input.annualIncome, { nonNegative: true });

  const monthlyIncome =
    input.incomeMode === 'monthly'
      ? checkNumericField(errors, 'monthlyIncome', input.monthlyIncome, {
          required: true,
          nonNegative: true
        })
      : checkNumericField(errors, 'monthlyIncome', input.monthlyIncome, { nonNegative: true });

  const coBorrower =
    checkNumericField(errors, 'coBorrowerMonthlyIncome', input.coBorrowerMonthlyIncome, {
      nonNegative: true
    }) ?? 0;

  if (
    (input.incomeMode === 'annual' && annualIncome !== null) ||
    (input.incomeMode === 'monthly' && monthlyIncome !== null)
  ) {
    const primaryMonthly =
      input.incomeMode === 'annual' ? (annualIncome ?? 0) / 12 : (monthlyIncome ?? 0);
    if (primaryMonthly + coBorrower <= 0) {
      errors.push({
        field: input.incomeMode === 'annual' ? 'annualIncome' : 'monthlyIncome',
        code: 'POSITIVE_NUMBER_REQUIRED',
        message: 'Combined gross monthly household income must be greater than 0.',
        invalidValue: primaryMonthly + coBorrower
      });
    }
  }

  checkNumericField(errors, 'monthlyDebts', input.monthlyDebts, { nonNegative: true });
  checkNumericField(errors, 'autoLoanDebt', input.autoLoanDebt, { nonNegative: true });
  checkNumericField(errors, 'studentLoanDebt', input.studentLoanDebt, { nonNegative: true });
  checkNumericField(errors, 'creditCardDebt', input.creditCardDebt, { nonNegative: true });
  checkNumericField(errors, 'otherInstallmentDebt', input.otherInstallmentDebt, { nonNegative: true });

  checkNumericField(errors, 'annualInterestRate', input.annualInterestRate, {
    required: true,
    min: 0,
    max: 50
  });

  checkNumericField(errors, 'loanTermYears', input.loanTermYears, {
    required: true,
    integer: true,
    min: 1,
    max: 50
  });

  if (input.downPaymentMode === 'percent') {
    const dpPct = checkNumericField(errors, 'downPaymentPct', input.downPaymentPct, {
      required: true,
      min: 0,
      max: 95
    });
    const minDpPct =
      input.minDownPaymentAssumptionPct ??
      (input.loanProgram && VALID_PROGRAMS.includes(input.loanProgram)
        ? EDUCATIONAL_DEFAULT_MIN_DP_PCT[input.loanProgram]
        : 0);

    if (
      input.enforceEducationalMinDownPayment === true &&
      dpPct !== null &&
      PrecisionEngine.isValidNumber(minDpPct) &&
      dpPct < minDpPct
    ) {
      errors.push({
        field: 'downPaymentPct',
        code: 'RANGE_OUT_OF_BOUNDS',
        message: `Down payment (${dpPct}%) is below the configured educational minimum assumption (${minDpPct}%). Disable the educational floor to model custom/DPA scenarios.`,
        invalidValue: dpPct
      });
    }
  } else if (input.downPaymentMode === 'amount') {
    const dpAmt = checkNumericField(errors, 'downPaymentAmount', input.downPaymentAmount, {
      required: true,
      nonNegative: true
    });
    const cashAvail = checkNumericField(errors, 'totalCashAvailable', input.totalCashAvailable, {
      required: input.capByAvailableCash === true,
      nonNegative: true
    });
    if (input.capByAvailableCash === true && dpAmt !== null && cashAvail !== null && dpAmt > cashAvail) {
      errors.push({
        field: 'downPaymentAmount',
        code: 'RANGE_OUT_OF_BOUNDS',
        message: 'Down payment amount cannot exceed total cash available when cash cap is enabled.',
        invalidValue: dpAmt
      });
    }
  }

  if (input.capByAvailableCash === true && input.downPaymentMode === 'percent') {
    checkNumericField(errors, 'totalCashAvailable', input.totalCashAvailable, {
      required: true,
      nonNegative: true
    });
  }

  checkNumericField(errors, 'minDownPaymentAssumptionPct', input.minDownPaymentAssumptionPct, {
    min: 0,
    max: 95
  });

  checkNumericField(errors, 'annualPropertyTaxRatePct', input.annualPropertyTaxRatePct, {
    min: 0,
    max: 10
  });
  checkNumericField(errors, 'annualPropertyTaxAmount', input.annualPropertyTaxAmount, {
    nonNegative: true
  });
  checkNumericField(errors, 'annualHomeInsurance', input.annualHomeInsurance, {
    nonNegative: true
  });
  checkNumericField(errors, 'annualHomeInsuranceRatePct', input.annualHomeInsuranceRatePct, {
    min: 0,
    max: 5
  });
  checkNumericField(errors, 'monthlyHoa', input.monthlyHoa, { nonNegative: true });
  checkNumericField(errors, 'closingCostPct', input.closingCostPct, { min: 0, max: 15 });
  checkNumericField(errors, 'closingCostAmount', input.closingCostAmount, { nonNegative: true });

  checkNumericField(errors, 'annualPmiRatePct', input.annualPmiRatePct, { min: 0, max: 5 });
  checkNumericField(errors, 'fhaMipThresholdAmount', input.fhaMipThresholdAmount, {
    positive: true
  });
  checkNumericField(errors, 'fhaAnnualMipOverridePct', input.fhaAnnualMipOverridePct, {
    min: 0,
    max: 5
  });
  if (input.vaFundingFeeOverridePct !== null && input.vaFundingFeeOverridePct !== undefined) {
    checkNumericField(errors, 'vaFundingFeeOverridePct', input.vaFundingFeeOverridePct, {
      min: 0,
      max: 10
    });
  }
  checkNumericField(errors, 'usdaUpfrontGuaranteeFeePct', input.usdaUpfrontGuaranteeFeePct, {
    min: 0,
    max: 10
  });
  checkNumericField(errors, 'usdaAnnualFeePct', input.usdaAnnualFeePct, { min: 0, max: 3 });

  const normalizedForDti =
    input.loanProgram && VALID_PROGRAMS.includes(input.loanProgram)
      ? normalizeInput(input as AffordabilityInput)
      : null;

  const frontEnd = checkNumericField(
    errors,
    'frontEndDtiPct',
    input.frontEndDtiPct ?? normalizedForDti?.frontEndDtiPct,
    { min: 1, max: 100 }
  );
  const backEnd = checkNumericField(
    errors,
    'backEndDtiPct',
    input.backEndDtiPct ?? normalizedForDti?.backEndDtiPct,
    { min: 1, max: 100 }
  );

  const enforceFront =
    input.enforceFrontEndCap ?? normalizedForDti?.enforceFrontEndCap ?? true;

  if (enforceFront && frontEnd !== null && backEnd !== null && backEnd < frontEnd) {
    errors.push({
      field: 'backEndDtiPct',
      code: 'RANGE_OUT_OF_BOUNDS',
      message: 'Target Back-End DTI cannot be lower than Target Front-End DTI when front-end cap is enforced.',
      invalidValue: backEnd
    });
  }

  return errors;
}

export class MortgageAffordabilityEngine {
  /**
   * Evaluates unrounded monthly housing costs and loan parameters at any candidate price P >= 0.
   * Explicitly guards P <= 0 across all 4 programs (including VA dp% zero-price division safety).
   */
  public static evaluateHousingCostAtPrice(
    rawInput: AffordabilityInput,
    homePrice: number
  ): HousingCostEvaluation {
    const input = normalizeInput(rawInput);
    const P = PrecisionEngine.isValidNumber(homePrice) && homePrice > 0 ? homePrice : 0;

    const monthlyTaxFixed =
      input.taxMode === 'amount' ? input.annualPropertyTaxAmount / 12 : 0;
    const monthlyInsuranceFixed =
      input.insuranceMode === 'amount' ? input.annualHomeInsurance / 12 : 0;

    if (P <= 0) {
      const totalAtZero = monthlyTaxFixed + monthlyInsuranceFixed + input.monthlyHoa;
      return {
        homePrice: 0,
        downPaymentAmount: 0,
        downPaymentPct: 0,
        baseLoanAmount: 0,
        upfrontFeeRatePct: 0,
        upfrontFeeAmount: 0,
        totalLoanAmount: 0,
        ltvPct: 0,
        monthlyPI: 0,
        monthlyTax: monthlyTaxFixed,
        monthlyInsurance: monthlyInsuranceFixed,
        monthlyHoa: input.monthlyHoa,
        monthlyMi: 0,
        totalMonthlyHousing: totalAtZero,
        appliedAnnualMiRatePct: 0,
        fhaMipDurationYears: 0,
        fhaMipDurationType: 'none'
      };
    }

    const downPaymentAmount =
      input.downPaymentMode === 'percent'
        ? P * (input.downPaymentPct / 100)
        : Math.min(P, input.downPaymentAmount);

    // Explicit P > 0 zero-price guard matching MortgageVaEngine (prevents 0/0 = NaN)
    const downPaymentPct = P > 0 ? Math.min(100, (downPaymentAmount / P) * 100) : 0;
    const baseLoanAmount = Math.max(0, P - downPaymentAmount);
    const ltvPct = P > 0 ? (baseLoanAmount / P) * 100 : 0;

    const rMonthly = MortgageMath.solvePeriodicRate(input.annualInterestRate, 'monthly', 12);
    const totalPeriods = input.loanTermYears * 12;

    let upfrontFeeRatePct = 0;
    let upfrontFeeAmount = 0;
    let totalLoanAmount = baseLoanAmount;
    let monthlyMi = 0;
    let appliedAnnualMiRatePct = 0;
    let fhaMipDurationYears = 0;
    let fhaMipDurationType: FhaMipDurationType = 'none';

    if (input.loanProgram === 'conventional') {
      const hasPmi =
        input.downPaymentMode === 'percent'
          ? input.downPaymentPct < 20 - 1e-12
          : baseLoanAmount > P * 0.8 + 1e-9;

      if (hasPmi && baseLoanAmount > 0 && input.annualPmiRatePct > 0) {
        appliedAnnualMiRatePct = input.annualPmiRatePct;
        monthlyMi = (baseLoanAmount * (appliedAnnualMiRatePct / 100)) / 12;
      }
    } else if (input.loanProgram === 'fha') {
      upfrontFeeRatePct = FHA_REGULATORY_DATA_2023.ufmipRatePct;
      upfrontFeeAmount = baseLoanAmount * (upfrontFeeRatePct / 100);
      totalLoanAmount = input.financeUpfrontFee
        ? baseLoanAmount + upfrontFeeAmount
        : baseLoanAmount;

      if (baseLoanAmount > 0) {
        appliedAnnualMiRatePct =
          input.fhaAnnualMipOverridePct ??
          lookupFhaAnnualMipPct(
            baseLoanAmount,
            ltvPct,
            input.loanTermYears,
            input.fhaMipThresholdAmount
          );

        fhaMipDurationYears =
          ltvPct <= 90 ? Math.min(11, input.loanTermYears) : input.loanTermYears;
        fhaMipDurationType = ltvPct <= 90 ? '11_years' : 'life_of_loan';

        const baseMonthlyPI = MortgageMath.solvePeriodicPayment(
          baseLoanAmount,
          rMonthly,
          totalPeriods
        );
        const avgYear1BaseBal = MortgageMath.computeAverageScheduledBalanceForYear(
          baseLoanAmount,
          rMonthly,
          baseMonthlyPI,
          1,
          12
        );
        monthlyMi = (avgYear1BaseBal * (appliedAnnualMiRatePct / 100)) / 12;
      }
    } else if (input.loanProgram === 'va') {
      upfrontFeeRatePct =
        input.vaFundingFeeOverridePct !== undefined && input.vaFundingFeeOverridePct !== null
          ? input.vaFundingFeeOverridePct
          : MortgageVaEngine.lookupFundingFeePct(
              'purchase',
              input.vaUsage,
              downPaymentPct,
              input.isFundingFeeExempt
            );
      upfrontFeeAmount = baseLoanAmount * (upfrontFeeRatePct / 100);
      totalLoanAmount = input.financeUpfrontFee
        ? baseLoanAmount + upfrontFeeAmount
        : baseLoanAmount;
      appliedAnnualMiRatePct = 0;
      monthlyMi = 0;
    } else if (input.loanProgram === 'usda') {
      upfrontFeeRatePct = input.usdaUpfrontGuaranteeFeePct;
      const fUp = upfrontFeeRatePct / 100;
      totalLoanAmount =
        input.financeUpfrontFee && fUp < 1 ? baseLoanAmount / (1 - fUp) : baseLoanAmount;
      upfrontFeeAmount =
        input.financeUpfrontFee && fUp < 1
          ? totalLoanAmount - baseLoanAmount
          : baseLoanAmount * fUp;
      appliedAnnualMiRatePct = input.usdaAnnualFeePct;

      if (totalLoanAmount > 0 && appliedAnnualMiRatePct > 0) {
        const totalMonthlyPIForSchedule = MortgageMath.solvePeriodicPayment(
          totalLoanAmount,
          rMonthly,
          totalPeriods
        );
        const avgYear1TotalBal = MortgageMath.computeAverageScheduledBalanceForYear(
          totalLoanAmount,
          rMonthly,
          totalMonthlyPIForSchedule,
          1,
          12
        );
        monthlyMi = (avgYear1TotalBal * (appliedAnnualMiRatePct / 100)) / 12;
      }
    }

    const monthlyPI = MortgageMath.solvePeriodicPayment(
      totalLoanAmount,
      rMonthly,
      totalPeriods
    );
    const monthlyTax =
      input.taxMode === 'rate'
        ? (P * (input.annualPropertyTaxRatePct / 100)) / 12
        : monthlyTaxFixed;
    const monthlyInsurance =
      input.insuranceMode === 'rate'
        ? (P * (input.annualHomeInsuranceRatePct / 100)) / 12
        : monthlyInsuranceFixed;

    const totalMonthlyHousing =
      monthlyPI + monthlyTax + monthlyInsurance + input.monthlyHoa + monthlyMi;

    return {
      homePrice: P,
      downPaymentAmount,
      downPaymentPct,
      baseLoanAmount,
      upfrontFeeRatePct,
      upfrontFeeAmount,
      totalLoanAmount,
      ltvPct,
      monthlyPI,
      monthlyTax,
      monthlyInsurance,
      monthlyHoa: input.monthlyHoa,
      monthlyMi,
      totalMonthlyHousing,
      appliedAnnualMiRatePct,
      fhaMipDurationYears,
      fhaMipDurationType
    };
  }

  private static computeClosingCostsUnrounded(
    input: NormalizedAffordabilityInput,
    evalResult: HousingCostEvaluation
  ): {
    closingCosts: number;
    upfrontFeeCashPaid: number;
    totalCashRequired: number;
  } {
    const P = evalResult.homePrice;
    const closingCosts =
      input.closingCostMode === 'percent'
        ? P * (input.closingCostPct / 100)
        : input.closingCostAmount;
    const upfrontFeeCashPaid =
      input.loanProgram === 'conventional' || input.financeUpfrontFee
        ? 0
        : evalResult.upfrontFeeAmount;
    const totalCashRequired =
      evalResult.downPaymentAmount + closingCosts + upfrontFeeCashPaid;
    return { closingCosts, upfrontFeeCashPaid, totalCashRequired };
  }

  private static solveCashCeilingPrice(input: NormalizedAffordabilityInput): number {
    if (!input.capByAvailableCash) {
      return Number.POSITIVE_INFINITY;
    }

    const evalAtZero = this.evaluateHousingCostAtPrice(input, 0);
    const cashAtZero = this.computeClosingCostsUnrounded(input, evalAtZero).totalCashRequired;
    if (cashAtZero > input.totalCashAvailable + 1e-9) {
      return 0;
    }

    const evalAtMax = this.evaluateHousingCostAtPrice(input, MAX_SOLVER_PRICE_CEILING);
    const cashAtMax = this.computeClosingCostsUnrounded(input, evalAtMax).totalCashRequired;
    if (cashAtMax <= input.totalCashAvailable) {
      return Number.POSITIVE_INFINITY;
    }

    let low = 0;
    let high = MAX_SOLVER_PRICE_CEILING;
    for (let i = 0; i < 80; i++) {
      if (high - low < 1e-9) break;
      const mid = (low + high) / 2;
      const evalMid = this.evaluateHousingCostAtPrice(input, mid);
      const cashMid = this.computeClosingCostsUnrounded(input, evalMid).totalCashRequired;
      if (cashMid <= input.totalCashAvailable + 1e-11) {
        low = mid;
      } else {
        high = mid;
      }
    }

    let floored = Math.floor(low * 100) / 100;
    const stepUp = Math.round((floored + 0.01) * 100) / 100;
    if (stepUp <= MAX_SOLVER_PRICE_CEILING) {
      const cashStepUp = this.computeClosingCostsUnrounded(
        input,
        this.evaluateHousingCostAtPrice(input, stepUp)
      ).totalCashRequired;
      if (cashStepUp <= input.totalCashAvailable + 1e-9) {
        floored = stepUp;
      }
    }
    return floored;
  }

  private static solveMaxPriceForBudget(
    input: NormalizedAffordabilityInput,
    budget: number,
    pCapDp: number,
    pCapCash: number
  ): {
    feasible: boolean;
    upperBoundExceeded: boolean;
    dtiSolvedPrice: number;
    finalPrice: number | null;
    bindingNonDti: 'cash-available' | 'educational-min-down-payment' | null;
    iterations: number;
    usedClosedFormPath: boolean;
  } {
    const evalZero = this.evaluateHousingCostAtPrice(input, 0);
    const fixedCosts = evalZero.totalMonthlyHousing;

    if (budget <= 0 || fixedCosts > budget + 1e-9) {
      return {
        feasible: false,
        upperBoundExceeded: false,
        dtiSolvedPrice: 0,
        finalPrice: 0,
        bindingNonDti: null,
        iterations: 0,
        usedClosedFormPath: false
      };
    }

    const lowestExternalCap = Math.min(pCapDp, pCapCash);
    const hasLowerCapThanCeiling = lowestExternalCap < MAX_SOLVER_PRICE_CEILING;

    // 1. Closed-form fast path for constant-LTV Conventional (% down payment)
    if (input.loanProgram === 'conventional' && input.downPaymentMode === 'percent') {
      const dpFrac = input.downPaymentPct / 100;
      const loanFrac = 1 - dpFrac;
      const rMonthly = MortgageMath.solvePeriodicRate(input.annualInterestRate, 'monthly', 12);
      const totalPeriods = input.loanTermYears * 12;
      const piFactor = MortgageMath.solvePeriodicPayment(1, rMonthly, totalPeriods);
      const taxPerDollar =
        input.taxMode === 'rate' ? input.annualPropertyTaxRatePct / 100 / 12 : 0;
      const insPerDollar =
        input.insuranceMode === 'rate' ? input.annualHomeInsuranceRatePct / 100 / 12 : 0;
      const hasPmi = input.downPaymentPct < 20 - 1e-12;
      const pmiPerDollar = hasPmi ? (loanFrac * (input.annualPmiRatePct / 100)) / 12 : 0;

      const aPrice = loanFrac * piFactor + taxPerDollar + insPerDollar + pmiPerDollar;

      if (aPrice <= 0) {
        if (!hasLowerCapThanCeiling) {
          return {
            feasible: true,
            upperBoundExceeded: true,
            dtiSolvedPrice: Number.POSITIVE_INFINITY,
            finalPrice: null,
            bindingNonDti: null,
            iterations: 0,
            usedClosedFormPath: true
          };
        }
        const capped = Math.floor(lowestExternalCap * 100) / 100;
        return {
          feasible: true,
          upperBoundExceeded: false,
          dtiSolvedPrice: Number.POSITIVE_INFINITY,
          finalPrice: capped,
          bindingNonDti:
            pCapCash <= pCapDp ? 'cash-available' : 'educational-min-down-payment',
          iterations: 0,
          usedClosedFormPath: true
        };
      }

      const analyticalP = Math.max(0, (budget - fixedCosts) / aPrice);
      if (analyticalP >= MAX_SOLVER_PRICE_CEILING) {
        if (!hasLowerCapThanCeiling) {
          return {
            feasible: true,
            upperBoundExceeded: true,
            dtiSolvedPrice: analyticalP,
            finalPrice: null,
            bindingNonDti: null,
            iterations: 0,
            usedClosedFormPath: true
          };
        }
        let capped = Math.floor(lowestExternalCap * 100) / 100;
        if (this.evaluateHousingCostAtPrice(input, capped).totalMonthlyHousing > budget + 1e-9) {
          capped = Math.max(0, Math.round((capped - 0.01) * 100) / 100);
        }
        return {
          feasible: true,
          upperBoundExceeded: false,
          dtiSolvedPrice: analyticalP,
          finalPrice: capped,
          bindingNonDti:
            pCapCash <= pCapDp ? 'cash-available' : 'educational-min-down-payment',
          iterations: 0,
          usedClosedFormPath: true
        };
      }

      let dtiFloored = Math.floor(analyticalP * 100) / 100;
      const stepUp = Math.round((dtiFloored + 0.01) * 100) / 100;
      if (
        stepUp < MAX_SOLVER_PRICE_CEILING &&
        this.evaluateHousingCostAtPrice(input, stepUp).totalMonthlyHousing <= budget + 1e-9
      ) {
        dtiFloored = stepUp;
      } else if (
        this.evaluateHousingCostAtPrice(input, dtiFloored).totalMonthlyHousing > budget + 1e-9
      ) {
        dtiFloored = Math.max(0, Math.round((dtiFloored - 0.01) * 100) / 100);
      }

      let finalPrice = dtiFloored;
      let bindingNonDti: 'cash-available' | 'educational-min-down-payment' | null = null;
      if (lowestExternalCap < dtiFloored - 1e-9) {
        finalPrice = Math.floor(lowestExternalCap * 100) / 100;
        bindingNonDti =
          pCapCash <= pCapDp ? 'cash-available' : 'educational-min-down-payment';
      }

      return {
        feasible: true,
        upperBoundExceeded: false,
        dtiSolvedPrice: dtiFloored,
        finalPrice,
        bindingNonDti,
        iterations: 0,
        usedClosedFormPath: true
      };
    }

    // 2. General Monotonic Bracketed Bisection (All Programs + Fixed-Dollar Mode)
    const evalCeiling = this.evaluateHousingCostAtPrice(input, MAX_SOLVER_PRICE_CEILING);
    if (evalCeiling.totalMonthlyHousing <= budget) {
      if (!hasLowerCapThanCeiling) {
        return {
          feasible: true,
          upperBoundExceeded: true,
          dtiSolvedPrice: Number.POSITIVE_INFINITY,
          finalPrice: null,
          bindingNonDti: null,
          iterations: 0,
          usedClosedFormPath: false
        };
      }

      let capped = Math.floor(lowestExternalCap * 100) / 100;
      if (this.evaluateHousingCostAtPrice(input, capped).totalMonthlyHousing > budget + 1e-9) {
        capped = Math.max(0, Math.round((capped - 0.01) * 100) / 100);
      }
      return {
        feasible: true,
        upperBoundExceeded: false,
        dtiSolvedPrice: Number.POSITIVE_INFINITY,
        finalPrice: capped,
        bindingNonDti:
          pCapCash <= pCapDp ? 'cash-available' : 'educational-min-down-payment',
        iterations: 0,
        usedClosedFormPath: false
      };
    }

    let pLow = 0;
    let pHigh = MAX_SOLVER_PRICE_CEILING;

    if (input.downPaymentMode === 'amount' && input.downPaymentAmount > 0) {
      const dpThreshold = Math.min(input.downPaymentAmount, MAX_SOLVER_PRICE_CEILING);
      if (this.evaluateHousingCostAtPrice(input, dpThreshold).totalMonthlyHousing <= budget) {
        pLow = dpThreshold;
      } else {
        pHigh = dpThreshold;
      }
    }

    // Tighten upper bracket via doubling from a reasonable seed
    let candidateHigh = Math.min(
      pHigh,
      Math.max(100_000, pLow * 2, input.downPaymentAmount * 2)
    );
    while (
      candidateHigh < pHigh &&
      this.evaluateHousingCostAtPrice(input, candidateHigh).totalMonthlyHousing <= budget
    ) {
      pLow = candidateHigh;
      candidateHigh = Math.min(pHigh, candidateHigh * 2);
    }
    pHigh = candidateHigh;

    let iterations = 0;
    for (let iter = 0; iter < 80; iter++) {
      if (pHigh - pLow < 1e-9) break;
      iterations++;
      const pMid = (pLow + pHigh) / 2;
      if (this.evaluateHousingCostAtPrice(input, pMid).totalMonthlyHousing <= budget) {
        pLow = pMid;
      } else {
        pHigh = pMid;
      }
    }

    let dtiFloored = Math.floor(pLow * 100) / 100;
    const stepUp = Math.round((dtiFloored + 0.01) * 100) / 100;
    if (
      stepUp < MAX_SOLVER_PRICE_CEILING &&
      this.evaluateHousingCostAtPrice(input, stepUp).totalMonthlyHousing <= budget + 1e-9
    ) {
      dtiFloored = stepUp;
    } else if (
      this.evaluateHousingCostAtPrice(input, dtiFloored).totalMonthlyHousing > budget + 1e-9
    ) {
      dtiFloored = Math.max(0, Math.round((dtiFloored - 0.01) * 100) / 100);
    }

    let finalPrice = dtiFloored;
    let bindingNonDti: 'cash-available' | 'educational-min-down-payment' | null = null;
    if (lowestExternalCap < dtiFloored - 1e-9) {
      finalPrice = Math.floor(lowestExternalCap * 100) / 100;
      if (this.evaluateHousingCostAtPrice(input, finalPrice).totalMonthlyHousing > budget + 1e-9) {
        finalPrice = Math.max(0, Math.round((finalPrice - 0.01) * 100) / 100);
      }
      bindingNonDti =
        pCapCash <= pCapDp ? 'cash-available' : 'educational-min-down-payment';
    }

    return {
      feasible: true,
      upperBoundExceeded: false,
      dtiSolvedPrice: dtiFloored,
      finalPrice,
      bindingNonDti,
      iterations,
      usedClosedFormPath: false
    };
  }

  public static calculate(rawInput: AffordabilityInput): AffordabilityResult {
    const validationErrors = validateAffordabilityInput(rawInput);
    if (validationErrors.length > 0) {
      throw new AffordabilityValidationError(validationErrors);
    }

    const input = normalizeInput(rawInput);

    // 1. Gross Monthly Income & Allowable Monthly Housing Budget
    const primaryMonthlyIncome =
      input.incomeMode === 'annual' ? input.annualIncome / 12 : input.monthlyIncome;
    const grossMonthlyIncome = primaryMonthlyIncome + input.coBorrowerMonthlyIncome;
    const totalMonthlyDebts = input.monthlyDebts;

    const frontEndHousingCapRaw = grossMonthlyIncome * (input.frontEndDtiPct / 100);
    const backEndHousingCapRaw =
      grossMonthlyIncome * (input.backEndDtiPct / 100) - totalMonthlyDebts;

    const isDebtExhausted = backEndHousingCapRaw <= 0;
    const rawMaxHousingBudget = input.enforceFrontEndCap
      ? Math.max(0, Math.min(frontEndHousingCapRaw, backEndHousingCapRaw))
      : Math.max(0, backEndHousingCapRaw);

    const dtiBindingSide: 'front-end' | 'back-end' =
      input.enforceFrontEndCap && frontEndHousingCapRaw <= backEndHousingCapRaw
        ? 'front-end'
        : 'back-end';

    // 2. Non-DTI Price Ceilings
    const pCapDp =
      input.downPaymentMode === 'amount' &&
      input.enforceEducationalMinDownPayment &&
      input.minDownPaymentAssumptionPct > 0
        ? input.downPaymentAmount / (input.minDownPaymentAssumptionPct / 100)
        : Number.POSITIVE_INFINITY;

    const pCapCash = this.solveCashCeilingPrice(input);

    // 3. Zero-Price Evaluation & Three-Way Feasibility Gate
    const evalZero = this.evaluateHousingCostAtPrice(input, 0);
    const warnings: AffordabilityWarningCode[] = [];

    if (input.displayCurrencyCode !== 'USD') {
      warnings.push('NON_USD_DISPLAY_ONLY');
    }
    if (input.loanProgram === 'va') {
      warnings.push('VA_RESIDUAL_INCOME_NOT_MODELED');
    }
    if (input.loanProgram === 'usda') {
      warnings.push('USDA_ELIGIBILITY_NOT_MODELED');
    }

    if (isDebtExhausted || rawMaxHousingBudget <= 0) {
      warnings.push('DEBT_EXHAUSTED');
      if (evalZero.totalMonthlyHousing > 0) {
        warnings.push('FIXED_COSTS_EXCEED_BUDGET');
      }
      const fixedCostTotal = PrecisionEngine.roundFinancial(evalZero.totalMonthlyHousing);
      return {
        calculatorId: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
        jurisdiction: 'US',
        baseCurrency: 'USD',
        loanProgram: input.loanProgram,

        feasiblePurchasePrice: false,
        feasibilityStatus: 'debt-exhausted',
        upperBoundExceeded: false,
        bindingConstraint: 'debt-exhausted',
        educationalBenchmarkStatus: 'no-feasible-debt-exhausted',
        warnings,

        grossMonthlyIncome: PrecisionEngine.roundFinancial(grossMonthlyIncome),
        totalMonthlyDebts: PrecisionEngine.roundFinancial(totalMonthlyDebts),
        frontEndDtiLimitPct: PrecisionEngine.roundTo(input.frontEndDtiPct, 2),
        backEndDtiLimitPct: PrecisionEngine.roundTo(input.backEndDtiPct, 2),
        enforceFrontEndCap: input.enforceFrontEndCap,
        frontEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, frontEndHousingCapRaw)),
        backEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, backEndHousingCapRaw)),
        maxHousingBudget: 0,

        maxPurchasePrice: 0,
        maxBaseLoan: 0,
        maxTotalLoan: 0,
        downPaymentAmount: 0,
        downPaymentPct: 0,
        ltvPct: 0,

        upfrontFeeRatePct: 0,
        upfrontFeeAmount: 0,
        upfrontFeeFinanced: input.loanProgram !== 'conventional' && input.financeUpfrontFee,
        appliedAnnualMiRatePct: 0,
        fhaMipDurationYears: 0,
        fhaMipDurationType: 'none',

        monthlyPI: 0,
        monthlyTax: PrecisionEngine.roundFinancial(evalZero.monthlyTax),
        monthlyInsurance: PrecisionEngine.roundFinancial(evalZero.monthlyInsurance),
        monthlyHoa: PrecisionEngine.roundFinancial(evalZero.monthlyHoa),
        monthlyMi: 0,
        totalMonthlyHousing: fixedCostTotal,
        budgetHeadroom: 0,
        fixedCostOverage: fixedCostTotal,

        frontEndDtiPct: PrecisionEngine.roundTo(
          (evalZero.totalMonthlyHousing / grossMonthlyIncome) * 100,
          2
        ),
        backEndDtiPct: PrecisionEngine.roundTo(
          ((evalZero.totalMonthlyHousing + totalMonthlyDebts) / grossMonthlyIncome) * 100,
          2
        ),

        conservativeComfortBudget: 0,
        conservativeComfortFeasible: false,
        conservativeComfortPrice: 0,

        estimatedClosingCosts: 0,
        upfrontFeeCashPaid: 0,
        estimatedCashRequiredAtClosing: 0,
        cashRemainingAfterClosing: input.capByAvailableCash
          ? PrecisionEngine.roundFinancial(input.totalCashAvailable)
          : null,

        conformingClassification: 'not-applicable',
        applicableConformingLimit: null,
        excessOverConformingLimit: null,

        solverIterations: 0,
        usedClosedFormPath: false
      };
    }

    if (evalZero.totalMonthlyHousing > rawMaxHousingBudget + 1e-9) {
      warnings.push('FIXED_COSTS_EXCEED_BUDGET');
      const overage = PrecisionEngine.roundFinancial(
        evalZero.totalMonthlyHousing - rawMaxHousingBudget
      );
      return {
        calculatorId: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
        jurisdiction: 'US',
        baseCurrency: 'USD',
        loanProgram: input.loanProgram,

        feasiblePurchasePrice: false,
        feasibilityStatus: 'fixed-costs-exceed-budget',
        upperBoundExceeded: false,
        bindingConstraint: 'fixed-costs-exceed-budget',
        educationalBenchmarkStatus: 'no-feasible-fixed-costs-exceed-budget',
        warnings,

        grossMonthlyIncome: PrecisionEngine.roundFinancial(grossMonthlyIncome),
        totalMonthlyDebts: PrecisionEngine.roundFinancial(totalMonthlyDebts),
        frontEndDtiLimitPct: PrecisionEngine.roundTo(input.frontEndDtiPct, 2),
        backEndDtiLimitPct: PrecisionEngine.roundTo(input.backEndDtiPct, 2),
        enforceFrontEndCap: input.enforceFrontEndCap,
        frontEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, frontEndHousingCapRaw)),
        backEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, backEndHousingCapRaw)),
        maxHousingBudget: PrecisionEngine.roundFinancial(rawMaxHousingBudget),

        maxPurchasePrice: 0,
        maxBaseLoan: 0,
        maxTotalLoan: 0,
        downPaymentAmount: 0,
        downPaymentPct: 0,
        ltvPct: 0,

        upfrontFeeRatePct: 0,
        upfrontFeeAmount: 0,
        upfrontFeeFinanced: input.loanProgram !== 'conventional' && input.financeUpfrontFee,
        appliedAnnualMiRatePct: 0,
        fhaMipDurationYears: 0,
        fhaMipDurationType: 'none',

        monthlyPI: 0,
        monthlyTax: PrecisionEngine.roundFinancial(evalZero.monthlyTax),
        monthlyInsurance: PrecisionEngine.roundFinancial(evalZero.monthlyInsurance),
        monthlyHoa: PrecisionEngine.roundFinancial(evalZero.monthlyHoa),
        monthlyMi: 0,
        totalMonthlyHousing: PrecisionEngine.roundFinancial(evalZero.totalMonthlyHousing),
        budgetHeadroom: 0,
        fixedCostOverage: overage,

        frontEndDtiPct: PrecisionEngine.roundTo(
          (evalZero.totalMonthlyHousing / grossMonthlyIncome) * 100,
          2
        ),
        backEndDtiPct: PrecisionEngine.roundTo(
          ((evalZero.totalMonthlyHousing + totalMonthlyDebts) / grossMonthlyIncome) * 100,
          2
        ),

        conservativeComfortBudget: PrecisionEngine.roundFinancial(
          rawMaxHousingBudget * CONSERVATIVE_COMFORT_BUDGET_FACTOR
        ),
        conservativeComfortFeasible: false,
        conservativeComfortPrice: 0,

        estimatedClosingCosts: 0,
        upfrontFeeCashPaid: 0,
        estimatedCashRequiredAtClosing: 0,
        cashRemainingAfterClosing: input.capByAvailableCash
          ? PrecisionEngine.roundFinancial(input.totalCashAvailable)
          : null,

        conformingClassification: 'not-applicable',
        applicableConformingLimit: null,
        excessOverConformingLimit: null,

        solverIterations: 0,
        usedClosedFormPath: false
      };
    }

    // 4. Solve Primary Max Purchase Price
    const primarySolve = this.solveMaxPriceForBudget(
      input,
      rawMaxHousingBudget,
      pCapDp,
      pCapCash
    );

    const comfortBudget = rawMaxHousingBudget * CONSERVATIVE_COMFORT_BUDGET_FACTOR;
    const comfortSolve = this.solveMaxPriceForBudget(
      input,
      comfortBudget,
      pCapDp,
      pCapCash
    );

    if (primarySolve.upperBoundExceeded || primarySolve.finalPrice === null) {
      warnings.push('SOLVER_UPPER_BOUND_EXCEEDED');
      return {
        calculatorId: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
        jurisdiction: 'US',
        baseCurrency: 'USD',
        loanProgram: input.loanProgram,

        feasiblePurchasePrice: true,
        feasibilityStatus: 'upper-bound-exceeded',
        upperBoundExceeded: true,
        bindingConstraint: 'upper-bound-exceeded',
        educationalBenchmarkStatus:
          input.frontEndDtiPct <= 28 && input.backEndDtiPct <= 36
            ? 'within-conservative-benchmark'
            : 'within-extended-benchmark',
        warnings,

        grossMonthlyIncome: PrecisionEngine.roundFinancial(grossMonthlyIncome),
        totalMonthlyDebts: PrecisionEngine.roundFinancial(totalMonthlyDebts),
        frontEndDtiLimitPct: PrecisionEngine.roundTo(input.frontEndDtiPct, 2),
        backEndDtiLimitPct: PrecisionEngine.roundTo(input.backEndDtiPct, 2),
        enforceFrontEndCap: input.enforceFrontEndCap,
        frontEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, frontEndHousingCapRaw)),
        backEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, backEndHousingCapRaw)),
        maxHousingBudget: PrecisionEngine.roundFinancial(rawMaxHousingBudget),

        maxPurchasePrice: null,
        maxBaseLoan: null,
        maxTotalLoan: null,
        downPaymentAmount: null,
        downPaymentPct:
          input.downPaymentMode === 'percent' ? PrecisionEngine.roundTo(input.downPaymentPct, 2) : 0,
        ltvPct:
          input.downPaymentMode === 'percent'
            ? PrecisionEngine.roundTo(100 - input.downPaymentPct, 2)
            : 0,

        upfrontFeeRatePct: 0,
        upfrontFeeAmount: null,
        upfrontFeeFinanced: input.loanProgram !== 'conventional' && input.financeUpfrontFee,
        appliedAnnualMiRatePct: 0,
        fhaMipDurationYears: 0,
        fhaMipDurationType: 'none',

        monthlyPI: null,
        monthlyTax: null,
        monthlyInsurance: null,
        monthlyHoa: PrecisionEngine.roundFinancial(input.monthlyHoa),
        monthlyMi: null,
        totalMonthlyHousing: null,
        budgetHeadroom: null,
        fixedCostOverage: 0,

        frontEndDtiPct: null,
        backEndDtiPct: null,

        conservativeComfortBudget: PrecisionEngine.roundFinancial(comfortBudget),
        conservativeComfortFeasible: comfortSolve.feasible,
        conservativeComfortPrice: comfortSolve.upperBoundExceeded
          ? null
          : PrecisionEngine.roundFinancial(comfortSolve.finalPrice ?? 0),

        estimatedClosingCosts: null,
        upfrontFeeCashPaid: null,
        estimatedCashRequiredAtClosing: null,
        cashRemainingAfterClosing: null,

        conformingClassification: 'not-applicable',
        applicableConformingLimit: null,
        excessOverConformingLimit: null,

        solverIterations: primarySolve.iterations,
        usedClosedFormPath: primarySolve.usedClosedFormPath
      };
    }

    // 5. Evaluate Full Output Metrics at Solved Price
    const solvedEval = this.evaluateHousingCostAtPrice(input, primarySolve.finalPrice);
    const closingBreakdown = this.computeClosingCostsUnrounded(input, solvedEval);

    const bindingConstraint: BindingConstraint =
      primarySolve.bindingNonDti ?? dtiBindingSide;

    if (bindingConstraint === 'educational-min-down-payment') {
      warnings.push('EDUCATIONAL_MIN_DP_CAP_APPLIED');
    }
    if (input.loanProgram === 'conventional' && solvedEval.monthlyMi > 0) {
      warnings.push('PMI_ACTIVE');
    }
    if (
      input.loanProgram === 'fha' &&
      solvedEval.baseLoanAmount > input.fhaMipThresholdAmount
    ) {
      warnings.push('FHA_HIGH_BALANCE_MIP');
    }

    // US USD FHFA Conforming vs High-Balance vs Jumbo advisory classification
    let conformingClassification: ConformingClassification = 'not-applicable';
    let applicableConformingLimit: number | null = null;
    let excessOverConformingLimit: number | null = null;

    if (input.displayCurrencyCode === 'USD' && input.loanProgram === 'conventional') {
      const yearLimits = FHFA_CONFORMING_LIMITS[input.limitYear] ?? FHFA_CONFORMING_LIMITS[2026];
      const baselineLimit = yearLimits.baseline[input.propertyUnits] ?? yearLimits.baseline[1];
      const tierMap =
        input.locationTier === 'high-cost' ? yearLimits.highCost : yearLimits.baseline;
      const limit = tierMap[input.propertyUnits] ?? tierMap[1];

      applicableConformingLimit = limit;
      if (solvedEval.baseLoanAmount <= baselineLimit) {
        conformingClassification = 'conforming';
        excessOverConformingLimit = 0;
      } else if (solvedEval.baseLoanAmount <= limit) {
        conformingClassification = 'high-balance-conforming';
        excessOverConformingLimit = 0;
        warnings.push('HIGH_BALANCE_CONFORMING');
      } else {
        conformingClassification = 'jumbo';
        excessOverConformingLimit = PrecisionEngine.roundFinancial(
          solvedEval.baseLoanAmount - limit
        );
        warnings.push('JUMBO_LOAN_TERRITORY');
      }
    }

    const frontEndDtiPct = (solvedEval.totalMonthlyHousing / grossMonthlyIncome) * 100;
    const backEndDtiPct =
      ((solvedEval.totalMonthlyHousing + totalMonthlyDebts) / grossMonthlyIncome) * 100;

    let educationalBenchmarkStatus: EducationalBenchmarkStatus;
    if (
      backEndDtiPct <= 36 + 1e-6 &&
      (!input.enforceFrontEndCap || frontEndDtiPct <= 28 + 1e-6)
    ) {
      educationalBenchmarkStatus = 'within-conservative-benchmark';
    } else if (
      backEndDtiPct <= input.backEndDtiPct + 1e-6 &&
      (!input.enforceFrontEndCap || frontEndDtiPct <= input.frontEndDtiPct + 1e-6)
    ) {
      educationalBenchmarkStatus = 'within-extended-benchmark';
    } else {
      educationalBenchmarkStatus = 'exceeds-target-benchmark';
    }

    const roundedMaxBudget = PrecisionEngine.roundFinancial(rawMaxHousingBudget);
    const roundedTotalHousing = PrecisionEngine.roundFinancial(solvedEval.totalMonthlyHousing);
    const headroom = PrecisionEngine.roundFinancial(
      Math.max(0, rawMaxHousingBudget - solvedEval.totalMonthlyHousing)
    );

    const roundedCashRequired = PrecisionEngine.roundFinancial(
      closingBreakdown.totalCashRequired
    );
    const cashRemaining = input.capByAvailableCash
      ? PrecisionEngine.roundFinancial(
          Math.max(0, input.totalCashAvailable - closingBreakdown.totalCashRequired)
        )
      : null;

    return {
      calculatorId: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
      jurisdiction: 'US',
      baseCurrency: 'USD',
      loanProgram: input.loanProgram,

      feasiblePurchasePrice: true,
      feasibilityStatus: 'feasible',
      upperBoundExceeded: false,
      bindingConstraint,
      educationalBenchmarkStatus,
      warnings,

      grossMonthlyIncome: PrecisionEngine.roundFinancial(grossMonthlyIncome),
      totalMonthlyDebts: PrecisionEngine.roundFinancial(totalMonthlyDebts),
      frontEndDtiLimitPct: PrecisionEngine.roundTo(input.frontEndDtiPct, 2),
      backEndDtiLimitPct: PrecisionEngine.roundTo(input.backEndDtiPct, 2),
      enforceFrontEndCap: input.enforceFrontEndCap,
      frontEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, frontEndHousingCapRaw)),
      backEndHousingCap: PrecisionEngine.roundFinancial(Math.max(0, backEndHousingCapRaw)),
      maxHousingBudget: roundedMaxBudget,

      maxPurchasePrice: PrecisionEngine.roundFinancial(solvedEval.homePrice),
      maxBaseLoan: PrecisionEngine.roundFinancial(solvedEval.baseLoanAmount),
      maxTotalLoan: PrecisionEngine.roundFinancial(solvedEval.totalLoanAmount),
      downPaymentAmount: PrecisionEngine.roundFinancial(solvedEval.downPaymentAmount),
      downPaymentPct: PrecisionEngine.roundTo(solvedEval.downPaymentPct, 2),
      ltvPct: PrecisionEngine.roundTo(solvedEval.ltvPct, 2),

      upfrontFeeRatePct: PrecisionEngine.roundTo(solvedEval.upfrontFeeRatePct, 2),
      upfrontFeeAmount: PrecisionEngine.roundFinancial(solvedEval.upfrontFeeAmount),
      upfrontFeeFinanced: input.loanProgram !== 'conventional' && input.financeUpfrontFee,
      appliedAnnualMiRatePct: PrecisionEngine.roundTo(solvedEval.appliedAnnualMiRatePct, 2),
      fhaMipDurationYears: solvedEval.fhaMipDurationYears,
      fhaMipDurationType: solvedEval.fhaMipDurationType,

      monthlyPI: PrecisionEngine.roundFinancial(solvedEval.monthlyPI),
      monthlyTax: PrecisionEngine.roundFinancial(solvedEval.monthlyTax),
      monthlyInsurance: PrecisionEngine.roundFinancial(solvedEval.monthlyInsurance),
      monthlyHoa: PrecisionEngine.roundFinancial(solvedEval.monthlyHoa),
      monthlyMi: PrecisionEngine.roundFinancial(solvedEval.monthlyMi),
      totalMonthlyHousing: roundedTotalHousing,
      budgetHeadroom: headroom,
      fixedCostOverage: 0,

      frontEndDtiPct: PrecisionEngine.roundTo(frontEndDtiPct, 2),
      backEndDtiPct: PrecisionEngine.roundTo(backEndDtiPct, 2),

      conservativeComfortBudget: PrecisionEngine.roundFinancial(comfortBudget),
      conservativeComfortFeasible: comfortSolve.feasible,
      conservativeComfortPrice: comfortSolve.upperBoundExceeded
        ? null
        : comfortSolve.feasible
          ? PrecisionEngine.roundFinancial(comfortSolve.finalPrice ?? 0)
          : 0,

      estimatedClosingCosts: PrecisionEngine.roundFinancial(closingBreakdown.closingCosts),
      upfrontFeeCashPaid: PrecisionEngine.roundFinancial(closingBreakdown.upfrontFeeCashPaid),
      estimatedCashRequiredAtClosing: roundedCashRequired,
      cashRemainingAfterClosing: cashRemaining,

      conformingClassification,
      applicableConformingLimit,
      excessOverConformingLimit,

      solverIterations: primarySolve.iterations,
      usedClosedFormPath: primarySolve.usedClosedFormPath
    };
  }
}

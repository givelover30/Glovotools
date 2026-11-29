import { CalculationContract, CalculationError } from '../types.ts';
import { ResultFormatter } from '../ResultFormatter.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';
import {
  MbsCprPsaEngine,
  MbsCprPsaInput,
  MbsCprPsaResult
} from '../mortgage/mbsCprPsaEngine.ts';

export const MBS_CPR_PSA_CONTRACT: CalculationContract<MbsCprPsaInput, MbsCprPsaResult> = {
  id: 'adv-fin-mbs-mortgage-backed-security-cpr-psa',
  name: 'Mortgage-Backed Security (MBS) Prepayment Speed (CPR & PSA)',
  category: 'financial',
  subcategoryId: 'fixed-income',
  implementationTier: 'explicit-untested',
  isSyntheticFallback: false,
  formulaMeta: {
    formulaName: 'MBS Pool Cash-Flow & PSA/CPR/SMM Prepayment Model',
    formulaExpression:
      'CPR(t) = (PSA/100) * min(0.06, 0.06 * t / 30); SMM = 1 - (1 - CPR)^(1/12); WAL = Sum(m * TotalPrincipal_m) / Sum(TotalPrincipal_m) / 12',
    variables: [
      { symbol: 'P0', name: 'Original Mortgage Pool Balance', unit: 'USD' },
      { symbol: 'WAC', name: 'Weighted Average Coupon (Gross Borrower Rate)', unit: '%' },
      { symbol: 'WAM', name: 'Weighted Average Maturity', unit: 'months' },
      { symbol: 'PSA', name: 'PSA Prepayment Speed', unit: '%' },
      { symbol: 't0', name: 'Initial Pool Seasoning', unit: 'months' }
    ]
  },
  inputSchema: {
    fields: [
      {
        name: 'originalBalance',
        label: 'Original Mortgage Pool Balance ($)',
        type: 'currency',
        required: true,
        defaultValue: 100000000,
        min: 0.01,
        description: 'Initial aggregate unpaid principal balance (UPB) of the mortgage pool.'
      },
      {
        name: 'wac',
        label: 'Weighted Average Coupon (WAC %)',
        type: 'percentage',
        required: true,
        defaultValue: 6.0,
        min: 0,
        max: 100,
        description: 'Gross annual borrower mortgage coupon rate (before external servicing/guarantee spreads).'
      },
      {
        name: 'wamMonths',
        label: 'Weighted Average Maturity (Months)',
        type: 'integer',
        required: true,
        defaultValue: 360,
        min: 1,
        max: 600,
        unit: 'months',
        description: 'Remaining contractual amortization maturity in months (e.g., 360 months = 30 years).'
      },
      {
        name: 'psaSpeed',
        label: 'PSA Prepayment Speed (%)',
        type: 'percentage',
        required: true,
        defaultValue: 100,
        min: 0,
        max: 10000,
        description: 'Prepayment speed relative to the standard PSA benchmark (100% PSA ramps to 6% CPR at month 30).'
      },
      {
        name: 'initialSeasoningMonths',
        label: 'Initial Pool Seasoning (Months)',
        type: 'integer',
        required: false,
        defaultValue: 0,
        min: 0,
        max: 600,
        unit: 'months',
        description: 'Optional prior pool age in months (0 = newly originated pool at month 1 of PSA ramp).'
      }
    ]
  },
  validate: (inputs: MbsCprPsaInput): CalculationError[] => {
    const errors: CalculationError[] = [];

    const balance = Number(inputs.originalBalance);
    if (
      inputs.originalBalance === undefined ||
      inputs.originalBalance === null ||
      !PrecisionEngine.isValidNumber(balance) ||
      balance <= 0
    ) {
      errors.push({
        field: 'originalBalance',
        code: 'POSITIVE_NUMBER_REQUIRED',
        message: 'Original mortgage pool balance must be strictly greater than zero.'
      });
    }

    const wac = Number(inputs.wac);
    if (inputs.wac === undefined || inputs.wac === null || !PrecisionEngine.isValidNumber(wac) || wac < 0) {
      errors.push({
        field: 'wac',
        code: 'NON_NEGATIVE_REQUIRED',
        message: 'Weighted Average Coupon (WAC) must be a non-negative percentage.'
      });
    } else if (wac > 100) {
      errors.push({
        field: 'wac',
        code: 'PERCENTAGE_OUT_OF_BOUNDS',
        message: 'Weighted Average Coupon (WAC) cannot exceed 100%.'
      });
    }

    const wam = Number(inputs.wamMonths);
    if (
      inputs.wamMonths === undefined ||
      inputs.wamMonths === null ||
      !PrecisionEngine.isValidNumber(wam) ||
      wam <= 0
    ) {
      errors.push({
        field: 'wamMonths',
        code: 'POSITIVE_NUMBER_REQUIRED',
        message: 'Weighted Average Maturity (WAM) must be greater than zero.'
      });
    } else if (!Number.isInteger(wam) || wam > 600) {
      errors.push({
        field: 'wamMonths',
        code: 'RANGE_OUT_OF_BOUNDS',
        message: 'Weighted Average Maturity (WAM) must be a whole number between 1 and 600 months.'
      });
    }

    const psa = Number(inputs.psaSpeed);
    if (
      inputs.psaSpeed === undefined ||
      inputs.psaSpeed === null ||
      !PrecisionEngine.isValidNumber(psa) ||
      psa < 0
    ) {
      errors.push({
        field: 'psaSpeed',
        code: 'NON_NEGATIVE_REQUIRED',
        message: 'PSA prepayment speed must be a non-negative percentage.'
      });
    } else if (psa > 10000) {
      errors.push({
        field: 'psaSpeed',
        code: 'RANGE_OUT_OF_BOUNDS',
        message: 'PSA prepayment speed cannot exceed 10,000%.'
      });
    }

    if (inputs.initialSeasoningMonths !== undefined && inputs.initialSeasoningMonths !== null) {
      const seasoning = Number(inputs.initialSeasoningMonths);
      if (!PrecisionEngine.isValidNumber(seasoning) || seasoning < 0) {
        errors.push({
          field: 'initialSeasoningMonths',
          code: 'NON_NEGATIVE_REQUIRED',
          message: 'Initial pool seasoning must be non-negative.'
        });
      } else if (!Number.isInteger(seasoning) || seasoning > 600) {
        errors.push({
          field: 'initialSeasoningMonths',
          code: 'RANGE_OUT_OF_BOUNDS',
          message: 'Initial pool seasoning must be a whole number between 0 and 600 months.'
        });
      }
    }

    return errors;
  },
  calculate: (inputs: MbsCprPsaInput) => {
    return MbsCprPsaEngine.calculate(inputs);
  },
  formatResult: (res: MbsCprPsaResult) => {
    return {
      primary: {
        label: 'Weighted Average Life (WAL)',
        value: `${res.weightedAverageLifeYears.toFixed(2)} years`,
        numericValue: res.weightedAverageLifeYears,
        unit: 'years'
      },
      secondary: [
        {
          label: 'Terminal CPR (Seasoned)',
          value: `${res.terminalCprPct.toFixed(2)}%`,
          numericValue: res.terminalCprPct
        },
        {
          label: 'Terminal SMM (Monthly)',
          value: `${res.terminalSmmPct.toFixed(4)}%`,
          numericValue: res.terminalSmmPct
        },
        {
          label: 'Total Interest Collected',
          value: ResultFormatter.formatCurrency(res.totalInterestCollected),
          numericValue: res.totalInterestCollected
        },
        {
          label: 'Cumulative Prepayments',
          value: ResultFormatter.formatCurrency(res.totalPrepayments),
          numericValue: res.totalPrepayments
        },
        {
          label: 'Total Scheduled Principal',
          value: ResultFormatter.formatCurrency(res.totalScheduledPrincipal),
          numericValue: res.totalScheduledPrincipal
        },
        {
          label: 'Final Payoff Month',
          value: `Month ${res.finalPayoffMonth}`,
          numericValue: res.finalPayoffMonth
        }
      ],
      breakdown: [
        { label: 'Original Pool Balance', value: ResultFormatter.formatCurrency(res.originalBalance) },
        { label: 'Initial Scheduled Monthly Payment', value: ResultFormatter.formatCurrency(res.initialScheduledPayment) },
        { label: 'Total Principal Returned', value: ResultFormatter.formatCurrency(res.totalPrincipalReturned) },
        { label: 'Total Pool Cash Flows', value: ResultFormatter.formatCurrency(res.totalCashFlows) },
        { label: 'Average Annual CPR', value: `${res.averageAnnualCprPct.toFixed(2)}%` }
      ],
      summaryText: `At ${res.psaSpeed}% PSA (${res.wac}% WAC, ${res.wamMonths}-month WAM), the pool has a Weighted Average Life of ${res.weightedAverageLifeYears.toFixed(2)} years, collects ${ResultFormatter.formatCurrency(res.totalInterestCollected)} in gross interest, and experiences ${ResultFormatter.formatCurrency(res.totalPrepayments)} in cumulative prepayments through Month ${res.finalPayoffMonth}.`
    };
  }
};

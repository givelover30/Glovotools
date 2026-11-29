import { CalculationContract, CalculationError } from '../types.ts';
import { ResultFormatter } from '../ResultFormatter.ts';
import {
  MortgageRateChangeEngine,
  MortgageRateChangeInput,
  MortgageRateChangeComparisonResult
} from '../mortgage/mortgageRateChangeEngine.ts';

export const MORTGAGE_RATE_CHANGE_CONTRACT: CalculationContract<MortgageRateChangeInput, MortgageRateChangeComparisonResult> = {
  id: 'mortgage-rate-change-simulator',
  name: 'Mortgage Rate Change Simulator',
  category: 'financial',
  subcategoryId: 'mortgage',
  formulaMeta: {
    formulaName: 'Mortgage Rate Change & Amortization Comparison Model',
    formulaExpression: 'M = P * [r(1+r)^n] / [(1+r)^n - 1]; Comparison = Current - Proposed Payments & Interest',
    variables: [
      { symbol: 'P', name: 'Remaining Mortgage Principal', unit: 'USD' },
      { symbol: 'r1', name: 'Current Periodic Interest Rate', unit: 'decimal' },
      { symbol: 'r2', name: 'Proposed Periodic Interest Rate', unit: 'decimal' },
      { symbol: 'n', name: 'Remaining Amortization Months', unit: 'months' }
    ]
  },
  inputSchema: {
    fields: [
      {
        name: 'principal',
        label: 'Remaining Mortgage Principal ($)',
        type: 'currency',
        required: true,
        defaultValue: 250000,
        min: 0,
        description: 'Outstanding mortgage balance currently owed.'
      },
      {
        name: 'currentRate',
        label: 'Current Annual Interest Rate (%)',
        type: 'percentage',
        required: true,
        defaultValue: 7.0,
        min: 0,
        max: 50,
        description: 'Current mortgage note rate.'
      },
      {
        name: 'proposedRate',
        label: 'Proposed New Annual Interest Rate (%)',
        type: 'percentage',
        required: true,
        defaultValue: 5.5,
        min: 0,
        max: 50,
        description: 'Proposed alternative mortgage note rate.'
      },
      {
        name: 'remainingYears',
        label: 'Remaining Term (Years)',
        type: 'integer',
        required: true,
        defaultValue: 25,
        min: 1,
        max: 50,
        description: 'Remaining loan repayment horizon in years.'
      }
    ]
  },
  validate: (inputs: MortgageRateChangeInput): CalculationError[] => {
    const errors: CalculationError[] = [];
    if (inputs.principal === undefined || inputs.principal < 0) {
      errors.push({ field: 'principal', code: 'NON_NEGATIVE_REQUIRED', message: 'Principal must be a non-negative number.' });
    }
    if (inputs.currentRate === undefined || inputs.currentRate < 0) {
      errors.push({ field: 'currentRate', code: 'NON_NEGATIVE_REQUIRED', message: 'Current annual rate must be non-negative.' });
    }
    if (inputs.proposedRate === undefined || inputs.proposedRate < 0) {
      errors.push({ field: 'proposedRate', code: 'NON_NEGATIVE_REQUIRED', message: 'Proposed annual rate must be non-negative.' });
    }
    if (inputs.remainingYears === undefined || inputs.remainingYears <= 0) {
      errors.push({ field: 'remainingYears', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Remaining loan term must be greater than zero.' });
    }
    return errors;
  },
  calculate: (inputs: MortgageRateChangeInput) => {
    return MortgageRateChangeEngine.calculate(inputs);
  },
  formatResult: (res: MortgageRateChangeComparisonResult) => {
    const isSavings = res.monthlyPaymentDifference > 0;
    return {
      primary: {
        label: isSavings ? 'Monthly Payment Savings' : 'Monthly Payment Increase',
        value: ResultFormatter.formatCurrency(Math.abs(res.monthlyPaymentDifference)),
        numericValue: res.monthlyPaymentDifference,
        unit: '/mo'
      },
      secondary: [
        { label: 'Current Monthly P&I Payment', value: ResultFormatter.formatCurrency(res.currentMonthlyPayment), unit: '/mo' },
        { label: 'Proposed Monthly P&I Payment', value: ResultFormatter.formatCurrency(res.proposedMonthlyPayment), unit: '/mo' },
        { label: 'Annual Payment Difference', value: ResultFormatter.formatCurrency(Math.abs(res.annualSavings)), unit: isSavings ? '/yr saved' : '/yr extra' },
        { label: 'Current Total Remaining Interest', value: ResultFormatter.formatCurrency(res.currentTotalInterest) },
        { label: 'Proposed Total Remaining Interest', value: ResultFormatter.formatCurrency(res.proposedTotalInterest) },
        { label: 'Total Interest Savings', value: ResultFormatter.formatCurrency(res.interestSavings) },
        { label: 'Monthly Payment Change', value: `${res.percentPaymentChange}%` }
      ],
      summaryText: isSavings
        ? `Switching to the proposed rate saves ${ResultFormatter.formatCurrency(res.monthlyPaymentDifference)} per month and ${ResultFormatter.formatCurrency(res.interestSavings)} in total remaining interest over the ${res.remainingMonths}-month term.`
        : `Switching to the proposed rate increases monthly payments by ${ResultFormatter.formatCurrency(Math.abs(res.monthlyPaymentDifference))} and adds ${ResultFormatter.formatCurrency(Math.abs(res.interestSavings))} in total interest over the ${res.remainingMonths}-month term.`
    };
  }
};

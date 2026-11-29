import { CalculationContract, CalculationError } from '../types.ts';
import { ResultFormatter } from '../ResultFormatter.ts';
import {
  BiweeklyMortgageEngine,
  BiweeklyMortgageInput,
  BiweeklyComparisonResult
} from '../mortgage/biweeklyMortgageEngine.ts';

export const BIWEEKLY_MORTGAGE_CONTRACT: CalculationContract<BiweeklyMortgageInput, BiweeklyComparisonResult> = {
  id: 'biweekly-mortgage-acceleration-interest-savings',
  name: 'Bi-Weekly Mortgage Acceleration & Interest Savings Calculator',
  category: 'financial',
  subcategoryId: 'mortgage',
  formulaMeta: {
    formulaName: 'Biweekly Mortgage Acceleration & Amortization Model',
    formulaExpression: 'M = P * [r(1+r)^n] / [(1+r)^n - 1]; Biweekly = M / 2 paid 26x/year (equivalent to 13 monthly payments)',
    variables: [
      { symbol: 'P', name: 'Remaining Mortgage Principal', unit: 'USD' },
      { symbol: 'r', name: 'Periodic Interest Rate', unit: 'decimal' },
      { symbol: 'n', name: 'Total Amortization Periods', unit: 'periods' }
    ]
  },
  inputSchema: {
    fields: [
      {
        name: 'principal',
        label: 'Remaining Mortgage Principal ($)',
        type: 'currency',
        required: true,
        defaultValue: 300000,
        min: 0,
        description: 'Outstanding mortgage balance currently owed.'
      },
      {
        name: 'annualRate',
        label: 'Annual Interest Rate (%)',
        type: 'percentage',
        required: true,
        defaultValue: 6.0,
        min: 0,
        max: 50,
        description: 'Annual mortgage interest note rate.'
      },
      {
        name: 'remainingYears',
        label: 'Remaining Term (Years)',
        type: 'integer',
        required: true,
        defaultValue: 30,
        min: 1,
        max: 50,
        description: 'Remaining loan repayment horizon in years.'
      }
    ]
  },
  validate: (inputs: BiweeklyMortgageInput): CalculationError[] => {
    const errors: CalculationError[] = [];
    if (inputs.principal === undefined || inputs.principal < 0) {
      errors.push({ field: 'principal', code: 'NON_NEGATIVE_REQUIRED', message: 'Principal must be non-negative.' });
    }
    if (inputs.annualRate === undefined || inputs.annualRate < 0) {
      errors.push({ field: 'annualRate', code: 'NON_NEGATIVE_REQUIRED', message: 'Annual rate must be non-negative.' });
    }
    if (inputs.remainingYears === undefined || inputs.remainingYears <= 0) {
      errors.push({ field: 'remainingYears', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Remaining years must be positive.' });
    }
    return errors;
  },
  calculate: (inputs: BiweeklyMortgageInput) => {
    return BiweeklyMortgageEngine.calculate(inputs);
  },
  formatResult: (res: BiweeklyComparisonResult) => {
    return {
      primary: {
        label: 'Total Interest Saved',
        value: ResultFormatter.formatCurrency(res.interestSaved),
        numericValue: res.interestSaved,
        unit: 'USD'
      },
      secondary: [
        { label: 'Standard Monthly Payment', value: ResultFormatter.formatCurrency(res.standardMonthlyPayment), unit: '/mo' },
        { label: 'True Biweekly Half-Payment (26x/yr)', value: ResultFormatter.formatCurrency(res.biweeklyHalfPayment), unit: '/bw' },
        { label: 'Standard Payoff Time', value: `${(res.standardPayoffMonths / 12).toFixed(1)} years (${res.standardPayoffMonths} months)` },
        { label: 'Biweekly Accelerated Payoff Time', value: `${(res.biweeklyPayoffMonths / 12).toFixed(1)} years (${res.biweeklyPayoffMonths} months)` },
        { label: 'Time Saved', value: `${res.yearsSaved} years (${res.monthsSaved} months)` },
        { label: 'Standard Total Interest', value: ResultFormatter.formatCurrency(res.standardTotalInterest) },
        { label: 'Biweekly Total Interest', value: ResultFormatter.formatCurrency(res.biweeklyTotalInterest) }
      ],
      summaryText: `Switching to true biweekly payments saves ${ResultFormatter.formatCurrency(res.interestSaved)} in total interest and shortens the loan term by ${res.yearsSaved} years.`
    };
  }
};

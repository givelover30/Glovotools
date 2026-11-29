import { CalculationContract } from '../types.ts';
import { ResultFormatter } from '../ResultFormatter.ts';
import {
  MortgageAffordabilityEngine,
  AffordabilityInput,
  AffordabilityResult,
  validateAffordabilityInput,
  CALCULATOR_ID_MORTGAGE_AFFORDABILITY
} from '../mortgage/mortgageAffordabilityEngine.ts';

function coerceInputs(raw: any): AffordabilityInput {
  if (!raw || typeof raw !== 'object') return raw;
  const copy = { ...raw };

  const toBool = (val: unknown, defaultVal: boolean) => {
    if (val === undefined || val === null) return defaultVal;
    if (typeof val === 'boolean') return val;
    if (val === 'true' || val === 'yes' || val === '1') return true;
    if (val === 'false' || val === 'no' || val === '0') return false;
    return defaultVal;
  };

  if (copy.enforceEducationalMinDownPayment !== undefined) {
    copy.enforceEducationalMinDownPayment = toBool(copy.enforceEducationalMinDownPayment, true);
  }
  if (copy.capByAvailableCash !== undefined) {
    copy.capByAvailableCash = toBool(copy.capByAvailableCash, false);
  }
  if (copy.enforceFrontEndCap !== undefined) {
    copy.enforceFrontEndCap = toBool(copy.enforceFrontEndCap, true);
  }
  if (copy.financeUpfrontFee !== undefined) {
    copy.financeUpfrontFee = toBool(copy.financeUpfrontFee, true);
  }
  if (copy.isFundingFeeExempt !== undefined) {
    copy.isFundingFeeExempt = toBool(copy.isFundingFeeExempt, false);
  }

  return copy;
}

export const MORTGAGE_AFFORDABILITY_CONTRACTS: CalculationContract<AffordabilityInput, AffordabilityResult>[] = [
  {
    id: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
    name: 'Home Affordability & Qualification Wizard',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    formulaMeta: {
      formulaName: 'Home Affordability & Reverse-Solving PITI-DTI Model',
      formulaExpression: 'H_max = min(I_gross * d_front, I_gross * d_back - D_other); H(P) = M_PI + M_tax + M_ins + M_hoa + M_mi <= H_max',
      variables: [
        { symbol: 'I_gross', name: 'Gross Monthly Income', unit: 'USD/mo' },
        { symbol: 'D_other', name: 'Total Other Monthly Debts', unit: 'USD/mo' },
        { symbol: 'd_front', name: 'Target Front-End DTI Ratio', unit: 'decimal' },
        { symbol: 'd_back', name: 'Target Back-End DTI Ratio', unit: 'decimal' },
        { symbol: 'r_ann', name: 'Annual Mortgage Interest Rate (Note Rate)', unit: '%' },
        { symbol: 'P', name: 'Candidate Purchase Price', unit: 'USD' },
        { symbol: 'H_max', name: 'Maximum Allowable Monthly Housing Budget', unit: 'USD/mo' }
      ]
    },
    inputSchema: {
      fields: [
        {
          name: 'incomeMode',
          label: 'Income Entry Mode',
          type: 'select',
          required: true,
          defaultValue: 'annual',
          options: [
            { label: 'Annual Salary', value: 'annual' },
            { label: 'Gross Monthly Income', value: 'monthly' }
          ],
          description: 'Choose whether to enter pre-tax annual salary or gross monthly income.'
        },
        {
          name: 'annualIncome',
          label: 'Gross Annual Income ($)',
          type: 'currency',
          required: false,
          defaultValue: 120000,
          min: 0,
          description: 'Pre-tax yearly household earnings before deductions.'
        },
        {
          name: 'monthlyIncome',
          label: 'Gross Monthly Income ($)',
          type: 'currency',
          required: false,
          defaultValue: 10000,
          min: 0,
          description: 'Pre-tax monthly household earnings.'
        },
        {
          name: 'coBorrowerMonthlyIncome',
          label: 'Co-Borrower Monthly Income ($)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Optional additional borrower pre-tax monthly income.'
        },
        {
          name: 'debtEntryMode',
          label: 'Debt Entry Mode',
          type: 'select',
          required: false,
          defaultValue: 'total',
          options: [
            { label: 'Total Combined Debts', value: 'total' },
            { label: 'Itemized Debts', value: 'itemized' }
          ],
          description: 'Enter combined monthly debts or itemize by loan type.'
        },
        {
          name: 'monthlyDebts',
          label: 'Total Other Monthly Debts ($)',
          type: 'currency',
          required: false,
          defaultValue: 500,
          min: 0,
          description: 'Minimum monthly payments on car loans, student loans, cards, and personal loans.'
        },
        {
          name: 'autoLoanDebt',
          label: 'Auto Loans ($/mo)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Monthly car loan/lease payments.'
        },
        {
          name: 'studentLoanDebt',
          label: 'Student Loans ($/mo)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Required monthly student loan payment.'
        },
        {
          name: 'creditCardDebt',
          label: 'Credit Card Minimums ($/mo)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Sum of minimum monthly payments across credit cards.'
        },
        {
          name: 'otherInstallmentDebt',
          label: 'Other Recurring Debts ($/mo)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Alimony, child support, or personal installment loans.'
        },
        {
          name: 'loanProgram',
          label: 'Loan Program',
          type: 'select',
          required: true,
          defaultValue: 'conventional',
          options: [
            { label: 'Conventional', value: 'conventional' },
            { label: 'FHA', value: 'fha' },
            { label: 'VA', value: 'va' },
            { label: 'USDA', value: 'usda' }
          ],
          description: 'Selects program fee/PMI rules and benchmark DTI presets.'
        },
        {
          name: 'annualInterestRate',
          label: 'Annual Mortgage Interest Rate (Note Rate %)',
          type: 'percentage',
          required: true,
          defaultValue: 6.5,
          min: 0,
          max: 50,
          description: 'Expected annual mortgage note rate used for P&I amortization (not APR).'
        },
        {
          name: 'loanTermYears',
          label: 'Loan Term (Years)',
          type: 'integer',
          required: true,
          defaultValue: 30,
          min: 1,
          max: 50,
          description: 'Repayment horizon in years (e.g. 15, 20, 30).'
        },
        {
          name: 'downPaymentMode',
          label: 'Down Payment Mode',
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: [
            { label: 'Percentage (%)', value: 'percent' },
            { label: 'Fixed Amount ($)', value: 'amount' }
          ],
          description: 'Percentage scales with home price; fixed amount models exact cash down.'
        },
        {
          name: 'downPaymentPct',
          label: 'Down Payment Percentage (%)',
          type: 'percentage',
          required: false,
          defaultValue: 20,
          min: 0,
          max: 95,
          description: 'Percentage of purchase price paid as down payment.'
        },
        {
          name: 'downPaymentAmount',
          label: 'Down Payment Amount ($)',
          type: 'currency',
          required: false,
          defaultValue: 60000,
          min: 0,
          description: 'Cash earmarked specifically for down payment.'
        },
        {
          name: 'enforceEducationalMinDownPayment',
          label: 'Apply Educational Min Down-Payment Assumption?',
          type: 'select',
          required: false,
          defaultValue: 'true',
          options: [
            { label: 'Yes', value: 'true' },
            { label: 'No', value: 'false' }
          ],
          description: 'Optional educational guideline floor (Conventional 3%, FHA 3.5%).'
        },
        {
          name: 'minDownPaymentAssumptionPct',
          label: 'Educational Min Down-Payment Assumption (%)',
          type: 'percentage',
          required: false,
          defaultValue: 3.0,
          min: 0,
          max: 95,
          description: 'Minimum down payment percentage floor under educational assumption.'
        },
        {
          name: 'capByAvailableCash',
          label: 'Cap Price by Total Cash Available?',
          type: 'select',
          required: false,
          defaultValue: 'false',
          options: [
            { label: 'No', value: 'false' },
            { label: 'Yes', value: 'true' }
          ],
          description: 'Enable to enforce a ceiling using total cash available for down payment + closing costs.'
        },
        {
          name: 'totalCashAvailable',
          label: 'Total Cash Available ($)',
          type: 'currency',
          required: false,
          defaultValue: 100000,
          min: 0,
          description: 'Total liquid funds available for down payment, closing costs, and cash fees.'
        },
        {
          name: 'taxMode',
          label: 'Property Tax Mode',
          type: 'select',
          required: false,
          defaultValue: 'rate',
          options: [
            { label: 'Annual Rate (%)', value: 'rate' },
            { label: 'Fixed Annual Amount ($)', value: 'amount' }
          ],
          description: 'Rate mode scales property tax proportionally with solved home price.'
        },
        {
          name: 'annualPropertyTaxRatePct',
          label: 'Annual Property Tax Rate (%)',
          type: 'percentage',
          required: false,
          defaultValue: 1.2,
          min: 0,
          max: 10,
          description: 'Manual estimate of annual property tax percentage of home price.'
        },
        {
          name: 'annualPropertyTaxAmount',
          label: 'Annual Property Tax Amount ($)',
          type: 'currency',
          required: false,
          defaultValue: 4800,
          min: 0,
          description: 'Manually entered fixed yearly property tax estimate.'
        },
        {
          name: 'insuranceMode',
          label: 'Home Insurance Mode',
          type: 'select',
          required: false,
          defaultValue: 'amount',
          options: [
            { label: 'Fixed Annual Amount ($)', value: 'amount' },
            { label: 'Annual Rate (%)', value: 'rate' }
          ],
          description: 'Fixed annual premium or percentage of home price.'
        },
        {
          name: 'annualHomeInsurance',
          label: 'Annual Homeowners Insurance ($)',
          type: 'currency',
          required: false,
          defaultValue: 1500,
          min: 0,
          description: 'Manually entered annual hazard/homeowners policy premium estimate.'
        },
        {
          name: 'annualHomeInsuranceRatePct',
          label: 'Annual Insurance Rate (%)',
          type: 'percentage',
          required: false,
          defaultValue: 0.4,
          min: 0,
          max: 5,
          description: 'Manually entered percentage of home price per year.'
        },
        {
          name: 'monthlyHoa',
          label: 'Monthly HOA Dues ($)',
          type: 'currency',
          required: false,
          defaultValue: 0,
          min: 0,
          description: 'Monthly homeowners or condo association fee.'
        },
        {
          name: 'closingCostMode',
          label: 'Closing Costs Mode',
          type: 'select',
          required: false,
          defaultValue: 'percent',
          options: [
            { label: 'Percentage (%)', value: 'percent' },
            { label: 'Fixed Amount ($)', value: 'amount' }
          ],
          description: 'Closing costs estimation mode.'
        },
        {
          name: 'closingCostPct',
          label: 'Estimated Closing Costs (%)',
          type: 'percentage',
          required: false,
          defaultValue: 3.0,
          min: 0,
          max: 15,
          description: 'Buyer closing costs percentage estimate.'
        },
        {
          name: 'closingCostAmount',
          label: 'Estimated Closing Costs ($)',
          type: 'currency',
          required: false,
          defaultValue: 9000,
          min: 0,
          description: 'Fixed closing cost dollar estimate.'
        },
        {
          name: 'dtiPreset',
          label: 'DTI Target Benchmark Preset',
          type: 'select',
          required: false,
          defaultValue: 'conservative-28-36',
          options: [
            { label: 'Conservative Educational (28% / 36%)', value: 'conservative-28-36' },
            { label: 'Program Guideline Preset', value: 'program-benchmark' },
            { label: 'Custom Target Ratios', value: 'custom' }
          ],
          description: 'Select educational rule of thumb, program guideline, or custom ratios.'
        },
        {
          name: 'frontEndDtiPct',
          label: 'Target Front-End DTI (%)',
          type: 'percentage',
          required: false,
          defaultValue: 28,
          min: 1,
          max: 100,
          description: 'Share of gross monthly income allocated to housing.'
        },
        {
          name: 'backEndDtiPct',
          label: 'Target Back-End DTI (%)',
          type: 'percentage',
          required: false,
          defaultValue: 36,
          min: 1,
          max: 100,
          description: 'Share of gross monthly income allocated to housing plus all other monthly debts.'
        },
        {
          name: 'enforceFrontEndCap',
          label: 'Enforce Front-End Housing Cap?',
          type: 'select',
          required: false,
          defaultValue: 'true',
          options: [
            { label: 'Yes', value: 'true' },
            { label: 'No', value: 'false' }
          ],
          description: 'When unchecked, maximum budget is constrained solely by Back-End DTI.'
        },
        {
          name: 'annualPmiRatePct',
          label: 'Annual PMI Rate (%)',
          type: 'percentage',
          required: false,
          defaultValue: 0.55,
          min: 0,
          max: 5,
          description: 'Conventional annual PMI rate applied when LTV > 80%.'
        },
        {
          name: 'financeUpfrontFee',
          label: 'Finance Program Upfront Fee?',
          type: 'select',
          required: false,
          defaultValue: 'true',
          options: [
            { label: 'Yes (Finance into Loan)', value: 'true' },
            { label: 'No (Pay in Cash)', value: 'false' }
          ],
          description: 'Finances FHA UFMIP, VA Funding Fee, or USDA Guarantee Fee into loan principal.'
        },
        {
          name: 'vaUsage',
          label: 'VA Entitlement Usage',
          type: 'select',
          required: false,
          defaultValue: 'first',
          options: [
            { label: 'First-Time Use', value: 'first' },
            { label: 'Subsequent Use', value: 'subsequent' }
          ],
          description: 'Affects VA funding fee rate when down payment is under 5%.'
        },
        {
          name: 'isFundingFeeExempt',
          label: 'Exempt from VA Funding Fee?',
          type: 'select',
          required: false,
          defaultValue: 'false',
          options: [
            { label: 'No', value: 'false' },
            { label: 'Yes (Exempt)', value: 'true' }
          ],
          description: 'Veterans with service-connected disability are generally exempt from VA funding fee.'
        },
        {
          name: 'propertyUnits',
          label: 'Property Units (FHFA Advisory)',
          type: 'select',
          required: false,
          defaultValue: 1,
          options: [
            { label: '1 Unit', value: 1 },
            { label: '2 Units', value: 2 },
            { label: '3 Units', value: 3 },
            { label: '4 Units', value: 4 }
          ],
          description: 'Used for US USD FHFA Conforming vs High-Balance vs Jumbo classification.'
        },
        {
          name: 'displayCurrencyCode',
          label: 'Display Currency Code',
          type: 'select',
          required: false,
          defaultValue: 'USD',
          options: [
            { label: 'USD ($)', value: 'USD' },
            { label: 'EUR (€)', value: 'EUR' },
            { label: 'GBP (£)', value: 'GBP' },
            { label: 'CAD ($)', value: 'CAD' }
          ],
          description: 'Global display currency (US statutory limits apply strictly to USD).'
        }
      ]
    },
    validate: (inputs: AffordabilityInput) => {
      return validateAffordabilityInput(coerceInputs(inputs));
    },
    calculate: (inputs: AffordabilityInput) => {
      return MortgageAffordabilityEngine.calculate(coerceInputs(inputs));
    },
    formatResult: (res: AffordabilityResult) => {
      if (res.upperBoundExceeded) {
        return {
          primary: {
            label: 'Estimated Maximum Affordable Purchase Price',
            value: 'Exceeds $100M Model Limit',
            numericValue: 'Exceeds $100M Model Limit',
            unit: 'USD'
          },
          secondary: [
            { label: 'Status', value: 'Solver Upper-Bound Exceeded' },
            { label: 'Maximum Allowable Monthly Budget', value: ResultFormatter.formatCurrency(res.maxHousingBudget) }
          ],
          summaryText: 'Affordability calculation exceeds the $100,000,000 model search ceiling.'
        };
      }

      if (!res.feasiblePurchasePrice) {
        const sentinelLabel =
          res.feasibilityStatus === 'debt-exhausted'
            ? 'No Feasible Purchase ($0 Sentinel) — Debt-Exhausted'
            : 'No Feasible Purchase ($0 Sentinel) — Fixed Costs Exceed Budget';

        return {
          primary: {
            label: 'Estimated Maximum Affordable Purchase Price',
            value: ResultFormatter.formatCurrency(0),
            numericValue: 0,
            unit: 'USD'
          },
          secondary: [
            { label: 'Feasibility Status', value: sentinelLabel },
            { label: 'Maximum Allowable Monthly Budget', value: ResultFormatter.formatCurrency(res.maxHousingBudget) },
            { label: 'Total Monthly Housing (Fixed Costs H(0))', value: ResultFormatter.formatCurrency(res.totalMonthlyHousing ?? 0) },
            { label: 'Fixed-Cost Budget Overage', value: ResultFormatter.formatCurrency(res.fixedCostOverage), unit: '/mo' }
          ],
          summaryText: `No feasible home purchase exists. ${res.feasibilityStatus === 'debt-exhausted' ? 'Existing monthly debts exhaust housing budget.' : 'Fixed housing costs exceed total monthly housing budget.'}`
        };
      }

      return {
        primary: {
          label: 'Estimated Maximum Affordable Purchase Price',
          value: ResultFormatter.formatCurrency(res.maxPurchasePrice ?? 0),
          numericValue: res.maxPurchasePrice ?? 0,
          unit: 'USD'
        },
        secondary: [
          { label: 'Maximum Base Loan Amount', value: ResultFormatter.formatCurrency(res.maxBaseLoan ?? 0) },
          { label: 'Maximum Total Loan Amount (incl. fees)', value: ResultFormatter.formatCurrency(res.maxTotalLoan ?? 0) },
          { label: 'Down Payment Amount', value: ResultFormatter.formatCurrency(res.downPaymentAmount ?? 0) },
          { label: 'Estimated Total Monthly Housing', value: ResultFormatter.formatCurrency(res.totalMonthlyHousing ?? 0) },
          { label: 'Max Allowable Monthly Housing Budget', value: ResultFormatter.formatCurrency(res.maxHousingBudget) },
          { label: 'Monthly Budget Headroom', value: ResultFormatter.formatCurrency(res.budgetHeadroom ?? 0) },
          { label: 'Conservative Comfort Price (85% Budget)', value: ResultFormatter.formatCurrency(res.conservativeComfortPrice ?? 0) },
          { label: 'Estimated Cash Required at Closing', value: ResultFormatter.formatCurrency(res.estimatedCashRequiredAtClosing ?? 0) }
        ],
        breakdown: [
          { label: 'Principal & Interest (P&I)', value: ResultFormatter.formatCurrency(res.monthlyPI ?? 0) },
          { label: 'Monthly Property Taxes', value: ResultFormatter.formatCurrency(res.monthlyTax ?? 0) },
          { label: 'Monthly Homeowners Insurance', value: ResultFormatter.formatCurrency(res.monthlyInsurance ?? 0) },
          { label: 'Monthly HOA Dues', value: ResultFormatter.formatCurrency(res.monthlyHoa) },
          { label: 'Monthly PMI / MIP / Annual Fee', value: ResultFormatter.formatCurrency(res.monthlyMi ?? 0) }
        ],
        summaryText: `Based on your income and debts, you can afford up to a ${ResultFormatter.formatCurrency(res.maxPurchasePrice ?? 0)} home with an estimated monthly housing commitment of ${ResultFormatter.formatCurrency(res.totalMonthlyHousing ?? 0)}/mo (${(res.frontEndDtiPct ?? 0).toFixed(1)}% front-end / ${(res.backEndDtiPct ?? 0).toFixed(1)}% back-end DTI).`
      };
    }
  }
];

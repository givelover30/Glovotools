import { CalculationContract, CalculationError } from '../types.ts';
import { ResultFormatter } from '../ResultFormatter.ts';
import { MortgageVaEngine, VaLoanResult } from '../mortgage/mortgageVaEngine.ts';
import { MortgageUsdaEngine, UsdaLoanResult } from '../mortgage/mortgageUsdaEngine.ts';
import { MortgageCanadianEngine } from '../mortgage/mortgageCanadianEngine.ts';
import { MortgageJumboEngine, JumboLoanResult } from '../mortgage/mortgageJumboEngine.ts';

export const MORTGAGE_EXPANSION_CONTRACTS: CalculationContract<any, any>[] = [
  // 1. VA Mortgage Calculator (MEX-02)
  {
    id: 'va-mortgage-calc',
    name: 'VA Mortgage Calculator',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    formulaMeta: {
      formulaName: 'VA Loan Amortization with Funding Fee',
      formulaExpression: 'Total PMT = P&I + Tax + Insurance + HOA (No monthly PMI)',
      variables: [
        { symbol: 'P&I', name: 'Principal & Interest on Total Financed Loan' },
        { symbol: 'Fee', name: 'VA Funding Fee (0.5% - 3.3%)' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'vaLoanPurpose', label: 'VA Loan Purpose', type: 'select', required: true, defaultValue: 'purchase', options: [{ label: 'Purchase', value: 'purchase' }, { label: 'IRRRL (Streamline Refinance)', value: 'irrrl' }, { label: 'Cash-Out Refinance', value: 'cashout' }] },
        { name: 'homePrice', label: 'Home Purchase Price ($)', type: 'currency', required: true, defaultValue: 400000, min: 10000 },
        { name: 'downPaymentMode', label: 'Down Payment Mode', type: 'select', required: true, defaultValue: 'percent', options: [{ label: 'Percentage (%)', value: 'percent' }, { label: 'Fixed Amount ($)', value: 'amount' }] },
        { name: 'downPaymentPct', label: 'Down Payment Percentage (%)', type: 'percentage', required: true, defaultValue: 0, min: 0, max: 99 },
        { name: 'downPaymentAmount', label: 'Down Payment Amount ($)', type: 'currency', required: false, defaultValue: 0, min: 0 },
        { name: 'refiExistingLoanBalance', label: 'Existing Loan Balance ($ [Refi])', type: 'currency', required: false, defaultValue: 350000, min: 0 },
        { name: 'vaUsage', label: 'VA Loan Entitlement Usage', type: 'select', required: true, defaultValue: 'first', options: [{ label: 'First-Time Use', value: 'first' }, { label: 'Subsequent Use', value: 'subsequent' }] },
        { name: 'isFundingFeeExempt', label: 'Exempt from VA Funding Fee (e.g. Service-connected disability)?', type: 'select', required: true, defaultValue: 'no', options: [{ label: 'No', value: 'no' }, { label: 'Yes (Exempt)', value: 'yes' }] },
        { name: 'financeFundingFee', label: 'Finance VA Funding Fee into Loan?', type: 'select', required: true, defaultValue: 'yes', options: [{ label: 'Yes (Finance into Loan)', value: 'yes' }, { label: 'No (Pay in Cash)', value: 'no' }] },
        { name: 'annualInterestRate', label: 'Interest Rate (%)', type: 'percentage', required: true, defaultValue: 6.25, min: 0 },
        { name: 'loanTermYears', label: 'Loan Term (Years)', type: 'integer', required: true, defaultValue: 30, min: 10, max: 30 },
        { name: 'annualPropertyTax', label: 'Annual Property Tax ($)', type: 'currency', required: false, defaultValue: 4000, min: 0 },
        { name: 'annualHomeInsurance', label: 'Annual Homeowners Insurance ($)', type: 'currency', required: false, defaultValue: 1200, min: 0 },
        { name: 'monthlyHoa', label: 'Monthly HOA Dues ($)', type: 'currency', required: false, defaultValue: 0, min: 0 }
      ]
    },
    validate: (inputs: any) => {
      const errors: CalculationError[] = [];
      if (inputs.vaLoanPurpose === 'purchase' && inputs.homePrice <= 0) {
        errors.push({ field: 'homePrice', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Home purchase price must be greater than zero.' });
      }
      return errors;
    },
    calculate: (inputs: any) => {
      return MortgageVaEngine.calculate({
        vaLoanPurpose: inputs.vaLoanPurpose,
        homePrice: inputs.homePrice,
        downPaymentMode: inputs.downPaymentMode,
        downPaymentPct: inputs.downPaymentPct,
        downPaymentAmount: inputs.downPaymentAmount,
        refiExistingLoanBalance: inputs.refiExistingLoanBalance,
        vaUsage: inputs.vaUsage,
        isFundingFeeExempt: inputs.isFundingFeeExempt === 'yes' || inputs.isFundingFeeExempt === true,
        financeFundingFee: inputs.financeFundingFee !== 'no' && inputs.financeFundingFee !== false,
        annualInterestRate: inputs.annualInterestRate,
        loanTermYears: inputs.loanTermYears,
        annualPropertyTax: inputs.annualPropertyTax ?? 0,
        annualHomeInsurance: inputs.annualHomeInsurance ?? 0,
        monthlyHoa: inputs.monthlyHoa ?? 0
      });
    },
    formatResult: (res: VaLoanResult) => ({
      primary: {
        label: 'Total Monthly VA Payment',
        value: ResultFormatter.formatCurrency(res.totalMonthlyPayment),
        numericValue: res.totalMonthlyPayment
      },
      secondary: [
        { label: 'Principal & Interest (P&I)', value: ResultFormatter.formatCurrency(res.monthlyPI) },
        { label: 'VA Funding Fee Amount', value: ResultFormatter.formatCurrency(res.fundingFeeAmount) },
        { label: 'Funding Fee Rate', value: `${res.fundingFeeRatePct.toFixed(2)}%` },
        { label: 'Total Financed Loan Amount', value: ResultFormatter.formatCurrency(res.totalLoanAmount) },
        { label: 'Monthly Property Tax', value: ResultFormatter.formatCurrency(res.monthlyTax) },
        { label: 'Total Interest Paid', value: ResultFormatter.formatCurrency(res.totalInterestPaid) }
      ]
    })
  },

  // 2. USDA Mortgage Calculator (MEX-03)
  {
    id: 'usda-mortgage-calc',
    name: 'USDA Rural Development Mortgage Calculator',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    formulaMeta: {
      formulaName: 'USDA Loan with Upfront & Annual Guarantee Fees',
      formulaExpression: 'Total PMT = P&I + Monthly Annual Fee + Tax + Insurance + HOA',
      variables: [
        { symbol: 'P&I', name: 'Principal & Interest' },
        { symbol: 'Fee', name: 'USDA Annual Fee (0.35% avg)' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'homePrice', label: 'Home Purchase Price ($)', type: 'currency', required: true, defaultValue: 300000, min: 10000 },
        { name: 'downPaymentMode', label: 'Down Payment Mode', type: 'select', required: true, defaultValue: 'percent', options: [{ label: 'Percentage (%)', value: 'percent' }, { label: 'Fixed Amount ($)', value: 'amount' }] },
        { name: 'downPaymentPct', label: 'Down Payment Percentage (%)', type: 'percentage', required: true, defaultValue: 0, min: 0, max: 99 },
        { name: 'downPaymentAmount', label: 'Down Payment Amount ($)', type: 'currency', required: false, defaultValue: 0, min: 0 },
        { name: 'annualInterestRate', label: 'Interest Rate (%)', type: 'percentage', required: true, defaultValue: 6.0, min: 0 },
        { name: 'loanTermYears', label: 'Loan Term (Years)', type: 'integer', required: true, defaultValue: 30, min: 15, max: 30 },
        { name: 'upfrontGuaranteeFeePct', label: 'Upfront Guarantee Fee (%)', type: 'percentage', required: true, defaultValue: 1.0, min: 0, max: 5 },
        { name: 'financeGuaranteeFee', label: 'Finance Upfront Fee into Loan?', type: 'select', required: true, defaultValue: 'yes', options: [{ label: 'Yes (Finance into Loan)', value: 'yes' }, { label: 'No (Pay in Cash)', value: 'no' }] },
        { name: 'annualFeePct', label: 'Annual Guarantee Fee Rate (%)', type: 'percentage', required: true, defaultValue: 0.35, min: 0, max: 2 },
        { name: 'annualPropertyTax', label: 'Annual Property Tax ($)', type: 'currency', required: false, defaultValue: 2400, min: 0 },
        { name: 'annualHomeInsurance', label: 'Annual Homeowners Insurance ($)', type: 'currency', required: false, defaultValue: 1000, min: 0 },
        { name: 'monthlyHoa', label: 'Monthly HOA Dues ($)', type: 'currency', required: false, defaultValue: 0, min: 0 }
      ]
    },
    validate: (inputs: any) => {
      const errors: CalculationError[] = [];
      if (inputs.homePrice <= 0) {
        errors.push({ field: 'homePrice', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Home purchase price must be greater than zero.' });
      }
      return errors;
    },
    calculate: (inputs: any) => {
      return MortgageUsdaEngine.calculate({
        homePrice: inputs.homePrice,
        downPaymentMode: inputs.downPaymentMode,
        downPaymentPct: inputs.downPaymentPct,
        downPaymentAmount: inputs.downPaymentAmount,
        annualInterestRate: inputs.annualInterestRate,
        loanTermYears: inputs.loanTermYears,
        upfrontGuaranteeFeePct: inputs.upfrontGuaranteeFeePct,
        financeGuaranteeFee: inputs.financeGuaranteeFee !== 'no' && inputs.financeGuaranteeFee !== false,
        annualFeePct: inputs.annualFeePct,
        annualPropertyTax: inputs.annualPropertyTax ?? 0,
        annualHomeInsurance: inputs.annualHomeInsurance ?? 0,
        monthlyHoa: inputs.monthlyHoa ?? 0
      });
    },
    formatResult: (res: UsdaLoanResult) => ({
      primary: {
        label: 'Total Monthly USDA Payment (Yr 1)',
        value: ResultFormatter.formatCurrency(res.totalMonthlyPayment),
        numericValue: res.totalMonthlyPayment
      },
      secondary: [
        { label: 'Principal & Interest (P&I)', value: ResultFormatter.formatCurrency(res.monthlyPI) },
        { label: 'Year 1 Monthly USDA Fee', value: ResultFormatter.formatCurrency(res.year1MonthlyAnnualFee) },
        { label: 'Upfront Guarantee Fee', value: ResultFormatter.formatCurrency(res.upfrontFeeAmount) },
        { label: 'Total Financed Loan Amount', value: ResultFormatter.formatCurrency(res.totalLoanAmount) },
        { label: 'Effective LTV', value: `${res.effectiveLtvPct.toFixed(2)}%` },
        { label: 'Total Program Fees Paid', value: ResultFormatter.formatCurrency(res.totalProgramFeesPaid) }
      ]
    })
  },

  // 3. Canadian Mortgage Calculator (MEX-05)
  {
    id: 'canadian-mortgage-calc',
    name: 'Canadian Mortgage Calculator',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    formulaMeta: {
      formulaName: 'Semi-Annual Compounding Canadian Mortgage',
      formulaExpression: 'Effective r from (1 + r_semi/2)^2 = (1 + r_eff)^12 - 1',
      variables: [
        { symbol: 'PMT', name: 'Periodic payment based on frequency' },
        { symbol: 'CMHC', name: 'Mortgage Loan Insurance' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'homePrice', label: 'Home Purchase Price ($)', type: 'currency', required: true, defaultValue: 600000, min: 10000 },
        { name: 'downPayment', label: 'Down Payment Amount ($)', type: 'currency', required: true, defaultValue: 60000, min: 0 },
        { name: 'nominalAnnualRatePct', label: 'Nominal Annual Interest Rate (%)', type: 'percentage', required: true, defaultValue: 5.5, min: 0 },
        { name: 'amortizationYears', label: 'Amortization Period (Years)', type: 'integer', required: true, defaultValue: 25, min: 5, max: 30 },
        { name: 'termYears', label: 'Term Length (Years)', type: 'integer', required: true, defaultValue: 5, min: 1, max: 10 },
        { name: 'paymentFrequency', label: 'Payment Frequency', type: 'select', required: true, defaultValue: 'monthly', options: [
          { label: 'Monthly (12x/yr)', value: 'monthly' },
          { label: 'Semi-Monthly (24x/yr)', value: 'semi-monthly' },
          { label: 'Bi-Weekly (26x/yr)', value: 'biweekly' },
          { label: 'Accelerated Bi-Weekly (PMT/2)', value: 'accelerated-biweekly' },
          { label: 'Weekly (52x/yr)', value: 'weekly' },
          { label: 'Accelerated Weekly (PMT/4)', value: 'accelerated-weekly' }
        ]},
        { name: 'includeCmhcInsurance', label: 'Include CMHC Insurance (if down payment < 20%)?', type: 'select', required: true, defaultValue: 'yes', options: [{ label: 'Yes', value: 'yes' }, { label: 'No', value: 'no' }] }
      ]
    },
    validate: (inputs: any) => {
      const errors: CalculationError[] = [];
      if (inputs.homePrice <= 0) {
        errors.push({ field: 'homePrice', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Home purchase price must be greater than zero.' });
      }
      return errors;
    },
    calculate: (inputs: any) => {
      const sim = MortgageCanadianEngine.simulateSchedule({
        homePrice: inputs.homePrice,
        downPayment: inputs.downPayment,
        nominalAnnualRatePct: inputs.nominalAnnualRatePct,
        amortizationYears: inputs.amortizationYears,
        termYears: inputs.termYears,
        paymentFrequency: inputs.paymentFrequency,
        includeCmhcInsurance: inputs.includeCmhcInsurance !== 'no' && inputs.includeCmhcInsurance !== false
      });
      return {
        ...sim.schedule,
        basePrincipal: sim.basePrincipal,
        cmhcAmount: sim.cmhcAmount,
        totalPrincipal: sim.totalPrincipal,
        downPaymentPct: sim.downPaymentPct
      };
    },
    formatResult: (res: any) => ({
      primary: {
        label: 'Calculated Periodic Payment',
        value: ResultFormatter.formatCurrency(res.payment),
        numericValue: res.payment
      },
      secondary: [
        { label: 'Total Principal (incl. CMHC)', value: ResultFormatter.formatCurrency(res.totalPrincipal) },
        { label: 'CMHC Insurance Fee', value: ResultFormatter.formatCurrency(res.cmhcAmount) },
        { label: 'Effective Annual Rate (EAR)', value: `${res.effectiveAnnualRatePct.toFixed(3)}%` },
        { label: 'Term End Balance', value: ResultFormatter.formatCurrency(res.termEndBalance) },
        { label: 'Principal Paid in Term', value: ResultFormatter.formatCurrency(res.principalPaidInTerm) },
        { label: 'Interest Paid in Term', value: ResultFormatter.formatCurrency(res.interestPaidInTerm) }
      ]
    })
  },

  // 4. Jumbo Mortgage Calculator (MEX-06)
  {
    id: 'jumbo-mortgage-calc',
    name: 'Jumbo Mortgage Calculator & Conforming Limit Checker',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    formulaMeta: {
      formulaName: 'FHFA Conforming vs Jumbo Loan Classifier',
      formulaExpression: 'Classification based on FHFA limits for 2025/2026',
      variables: [
        { symbol: 'Limit', name: 'FHFA Baseline / High-Cost Limit' },
        { symbol: 'Jumbo', name: 'Loan amount exceeding conforming limit' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'homePrice', label: 'Home Purchase Price ($)', type: 'currency', required: true, defaultValue: 1200000, min: 50000 },
        { name: 'downPaymentMode', label: 'Down Payment Mode', type: 'select', required: true, defaultValue: 'percent', options: [{ label: 'Percentage (%)', value: 'percent' }, { label: 'Fixed Amount ($)', value: 'amount' }] },
        { name: 'downPaymentPct', label: 'Down Payment Percentage (%)', type: 'percentage', required: true, defaultValue: 20, min: 0, max: 99 },
        { name: 'downPaymentAmount', label: 'Down Payment Amount ($)', type: 'currency', required: false, defaultValue: 240000, min: 0 },
        { name: 'annualInterestRate', label: 'Interest Rate (%)', type: 'percentage', required: true, defaultValue: 6.75, min: 0 },
        { name: 'loanTermYears', label: 'Loan Term (Years)', type: 'integer', required: true, defaultValue: 30, min: 10, max: 30 },
        { name: 'limitYear', label: 'FHFA Limit Year', type: 'select', required: true, defaultValue: 2026, options: [{ label: '2026 ($832,750 baseline)', value: 2026 }, { label: '2025 ($806,500 baseline)', value: 2025 }] },
        { name: 'propertyUnits', label: 'Property Units', type: 'select', required: true, defaultValue: 1, options: [{ label: '1-Unit', value: 1 }, { label: '2-Unit', value: 2 }, { label: '3-Unit', value: 3 }, { label: '4-Unit', value: 4 }] },
        { name: 'locationTier', label: 'Location Market Tier', type: 'select', required: true, defaultValue: 'baseline', options: [{ label: 'Baseline Conforming Area', value: 'baseline' }, { label: 'High-Cost / Alaska / Hawaii Area', value: 'high-cost' }, { label: 'Custom Limit', value: 'custom' }] },
        { name: 'customConformingLimit', label: 'Custom Conforming Limit ($ [if custom])', type: 'currency', required: false, defaultValue: 1000000, min: 0 },
        { name: 'annualPropertyTax', label: 'Annual Property Tax ($)', type: 'currency', required: false, defaultValue: 12000, min: 0 },
        { name: 'annualHomeInsurance', label: 'Annual Homeowners Insurance ($)', type: 'currency', required: false, defaultValue: 3000, min: 0 },
        { name: 'monthlyHoa', label: 'Monthly HOA Dues ($)', type: 'currency', required: false, defaultValue: 250, min: 0 }
      ]
    },
    validate: (inputs: any) => {
      const errors: CalculationError[] = [];
      if (inputs.homePrice <= 0) {
        errors.push({ field: 'homePrice', code: 'POSITIVE_NUMBER_REQUIRED', message: 'Home purchase price must be greater than zero.' });
      }
      return errors;
    },
    calculate: (inputs: any) => {
      return MortgageJumboEngine.calculate({
        homePrice: inputs.homePrice,
        downPaymentMode: inputs.downPaymentMode,
        downPaymentPct: inputs.downPaymentPct,
        downPaymentAmount: inputs.downPaymentAmount,
        annualInterestRate: inputs.annualInterestRate,
        loanTermYears: inputs.loanTermYears,
        limitYear: Number(inputs.limitYear) as 2025 | 2026,
        propertyUnits: Number(inputs.propertyUnits) as 1 | 2 | 3 | 4,
        locationTier: inputs.locationTier,
        customConformingLimit: inputs.customConformingLimit,
        annualPropertyTax: inputs.annualPropertyTax ?? 0,
        annualHomeInsurance: inputs.annualHomeInsurance ?? 0,
        monthlyHoa: inputs.monthlyHoa ?? 0
      });
    },
    formatResult: (res: JumboLoanResult) => ({
      primary: {
        label: 'Loan Classification',
        value: res.classification.toUpperCase().replace(/-/g, ' '),
        numericValue: res.isJumbo ? 1 : 0
      },
      secondary: [
        { label: 'Total Monthly Payment', value: ResultFormatter.formatCurrency(res.totalMonthlyPayment) },
        { label: 'Principal & Interest (P&I)', value: ResultFormatter.formatCurrency(res.monthlyPI) },
        { label: 'Loan Amount', value: ResultFormatter.formatCurrency(res.loanAmount) },
        { label: 'Applicable Conforming Limit', value: ResultFormatter.formatCurrency(res.applicableConformingLimit) },
        { label: 'Excess over Limit (Jumbo Portion)', value: ResultFormatter.formatCurrency(res.excessOverLimit) },
        { label: 'Loan-to-Value (LTV)', value: `${res.ltvPct}%` }
      ]
    })
  }
];

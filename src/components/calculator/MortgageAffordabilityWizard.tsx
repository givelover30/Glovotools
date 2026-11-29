import React, { useState, useMemo, useEffect } from 'react';
import { Printer, Copy, Check, ArrowLeft, ArrowRight, ShieldAlert, AlertTriangle, TrendingUp, DollarSign, Home, Percent, FileText } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { CalculationExecutor } from '../../engine/CalculationExecutor.ts';
import { CalculationHistoryService } from '../../services/CalculationHistoryService.ts';
import {
  ToolSplitWorkspace,
  ToolInputPanel,
  ToolResultsPanel,
  ToolMetricTile,
  ToolBreakdownList,
  ToolFieldGroup,
  ToolPresetBar
} from './ToolWorkspacePrimitives.tsx';
import { CALCULATOR_ID_MORTGAGE_AFFORDABILITY, AffordabilityResult } from '../../engine/mortgage/mortgageAffordabilityEngine.ts';

const STAGES = [
  { id: 1, key: 'affordability.stage.profile', title: 'Financial Profile' },
  { id: 2, key: 'affordability.stage.property', title: 'Property Expenses' },
  { id: 3, key: 'affordability.stage.loan', title: 'Loan & DTI' },
  { id: 4, key: 'affordability.stage.analysis', title: 'Affordability Analysis' },
  { id: 5, key: 'affordability.stage.qualification', title: 'Qualification & Benchmarks' },
  { id: 6, key: 'affordability.stage.scenarios', title: 'Scenarios & Comfort' }
] as const;

export default function MortgageAffordabilityWizard() {
  const { t, language } = useTranslation();
  const { currency, currencyMeta, formatCurrency } = useCurrency();

  const [stage, setStage] = useState<number>(1);
  const [copied, setCopied] = useState<boolean>(false);

  // Form State
  const [incomeMode, setIncomeMode] = useState<'annual' | 'monthly'>('annual');
  const [annualIncome, setAnnualIncome] = useState<string>('120000');
  const [monthlyIncome, setMonthlyIncome] = useState<string>('10000');
  const [coBorrowerMonthlyIncome, setCoBorrowerMonthlyIncome] = useState<string>('0');

  const [debtEntryMode, setDebtEntryMode] = useState<'total' | 'itemized'>('total');
  const [monthlyDebts, setMonthlyDebts] = useState<string>('500');
  const [autoLoanDebt, setAutoLoanDebt] = useState<string>('0');
  const [studentLoanDebt, setStudentLoanDebt] = useState<string>('0');
  const [creditCardDebt, setCreditCardDebt] = useState<string>('0');
  const [otherInstallmentDebt, setOtherInstallmentDebt] = useState<string>('0');

  const [loanProgram, setLoanProgram] = useState<'conventional' | 'fha' | 'va' | 'usda'>('conventional');
  const [annualInterestRate, setAnnualInterestRate] = useState<string>('6.5');
  const [loanTermYears, setLoanTermYears] = useState<number>(30);

  const [downPaymentMode, setDownPaymentMode] = useState<'percent' | 'amount'>('percent');
  const [downPaymentPct, setDownPaymentPct] = useState<string>('20');
  const [downPaymentAmount, setDownPaymentAmount] = useState<string>('60000');
  const [enforceEducationalMinDownPayment, setEnforceEducationalMinDownPayment] = useState<boolean>(true);
  const [minDownPaymentAssumptionPct, setMinDownPaymentAssumptionPct] = useState<string>('3.0');

  const [capByAvailableCash, setCapByAvailableCash] = useState<boolean>(false);
  const [totalCashAvailable, setTotalCashAvailable] = useState<string>('100000');

  const [taxMode, setTaxMode] = useState<'rate' | 'amount'>('rate');
  const [annualPropertyTaxRatePct, setAnnualPropertyTaxRatePct] = useState<string>('1.2');
  const [annualPropertyTaxAmount, setAnnualPropertyTaxAmount] = useState<string>('4800');

  const [insuranceMode, setInsuranceMode] = useState<'amount' | 'rate'>('amount');
  const [annualHomeInsurance, setAnnualHomeInsurance] = useState<string>('1500');
  const [annualHomeInsuranceRatePct, setAnnualHomeInsuranceRatePct] = useState<string>('0.4');

  const [monthlyHoa, setMonthlyHoa] = useState<string>('0');

  const [closingCostMode, setClosingCostMode] = useState<'percent' | 'amount'>('percent');
  const [closingCostPct, setClosingCostPct] = useState<string>('3.0');
  const [closingCostAmount, setClosingCostAmount] = useState<string>('9000');

  const [dtiPreset, setDtiPreset] = useState<'conservative-28-36' | 'program-benchmark' | 'custom'>('conservative-28-36');
  const [frontEndDtiPct, setFrontEndDtiPct] = useState<string>('28');
  const [backEndDtiPct, setBackEndDtiPct] = useState<string>('36');
  const [enforceFrontEndCap, setEnforceFrontEndCap] = useState<boolean>(true);

  const [annualPmiRatePct, setAnnualPmiRatePct] = useState<string>('0.55');
  const [financeUpfrontFee, setFinanceUpfrontFee] = useState<boolean>(true);
  const [vaUsage, setVaUsage] = useState<'first' | 'subsequent'>('first');
  const [isFundingFeeExempt, setIsFundingFeeExempt] = useState<boolean>(false);
  const [propertyUnits, setPropertyUnits] = useState<number>(1);

  // What-If live adjustment offsets in Stage F
  const [rateOffset, setRateOffset] = useState<number>(0);
  const [extraDownPayment, setExtraDownPayment] = useState<number>(0);
  const [debtPaydown, setDebtPaydown] = useState<number>(0);

  const rawInputs = useMemo(() => {
    const computedMonthlyDebts =
      debtEntryMode === 'itemized'
        ? Number(autoLoanDebt || 0) +
          Number(studentLoanDebt || 0) +
          Number(creditCardDebt || 0) +
          Number(otherInstallmentDebt || 0)
        : Number(monthlyDebts || 0);

    const baseRate = Number(annualInterestRate || 0) + rateOffset;

    return {
      incomeMode,
      annualIncome: Number(annualIncome || 0),
      monthlyIncome: Number(monthlyIncome || 0),
      coBorrowerMonthlyIncome: Number(coBorrowerMonthlyIncome || 0),
      debtEntryMode,
      monthlyDebts: Math.max(0, computedMonthlyDebts - debtPaydown),
      loanProgram,
      annualInterestRate: Math.max(0, baseRate),
      loanTermYears,
      downPaymentMode,
      downPaymentPct: Number(downPaymentPct || 0),
      downPaymentAmount: Number(downPaymentAmount || 0) + extraDownPayment,
      enforceEducationalMinDownPayment,
      minDownPaymentAssumptionPct: Number(minDownPaymentAssumptionPct || 3),
      capByAvailableCash,
      totalCashAvailable: Number(totalCashAvailable || 0),
      taxMode,
      annualPropertyTaxRatePct: Number(annualPropertyTaxRatePct || 0),
      annualPropertyTaxAmount: Number(annualPropertyTaxAmount || 0),
      insuranceMode,
      annualHomeInsurance: Number(annualHomeInsurance || 0),
      annualHomeInsuranceRatePct: Number(annualHomeInsuranceRatePct || 0),
      monthlyHoa: Number(monthlyHoa || 0),
      closingCostMode,
      closingCostPct: Number(closingCostPct || 3),
      closingCostAmount: Number(closingCostAmount || 0),
      dtiPreset,
      frontEndDtiPct: Number(frontEndDtiPct || 28),
      backEndDtiPct: Number(backEndDtiPct || 36),
      enforceFrontEndCap,
      annualPmiRatePct: Number(annualPmiRatePct || 0.55),
      financeUpfrontFee,
      vaUsage,
      isFundingFeeExempt,
      propertyUnits,
      displayCurrencyCode: currency
    };
  }, [
    incomeMode,
    annualIncome,
    monthlyIncome,
    coBorrowerMonthlyIncome,
    debtEntryMode,
    monthlyDebts,
    autoLoanDebt,
    studentLoanDebt,
    creditCardDebt,
    otherInstallmentDebt,
    loanProgram,
    annualInterestRate,
    rateOffset,
    loanTermYears,
    downPaymentMode,
    downPaymentPct,
    downPaymentAmount,
    extraDownPayment,
    enforceEducationalMinDownPayment,
    minDownPaymentAssumptionPct,
    capByAvailableCash,
    totalCashAvailable,
    taxMode,
    annualPropertyTaxRatePct,
    annualPropertyTaxAmount,
    insuranceMode,
    annualHomeInsurance,
    annualHomeInsuranceRatePct,
    monthlyHoa,
    closingCostMode,
    closingCostPct,
    closingCostAmount,
    dtiPreset,
    frontEndDtiPct,
    backEndDtiPct,
    enforceFrontEndCap,
    annualPmiRatePct,
    financeUpfrontFee,
    vaUsage,
    isFundingFeeExempt,
    propertyUnits,
    currency,
    debtPaydown
  ]);

  const executionResult = useMemo(() => {
    return CalculationExecutor.execute<any, AffordabilityResult>(
      CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
      rawInputs
    );
  }, [rawInputs]);

  useEffect(() => {
    if (executionResult.success && executionResult.formatted?.primary) {
      const timer = setTimeout(() => {
        try {
          CalculationHistoryService.addRecord({
            calculatorId: CALCULATOR_ID_MORTGAGE_AFFORDABILITY,
            calculatorName: 'Home Affordability & Qualification Wizard',
            inputs: rawInputs,
            primaryResult: {
              label: executionResult.formatted!.primary.label,
              value: executionResult.formatted!.primary.value
            }
          });
          window.dispatchEvent(new Event('calctools:history-updated'));
        } catch {}
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [executionResult, rawInputs]);

  const handleReset = () => {
    setIncomeMode('annual');
    setAnnualIncome('120000');
    setMonthlyIncome('10000');
    setCoBorrowerMonthlyIncome('0');
    setDebtEntryMode('total');
    setMonthlyDebts('500');
    setLoanProgram('conventional');
    setAnnualInterestRate('6.5');
    setLoanTermYears(30);
    setDownPaymentMode('percent');
    setDownPaymentPct('20');
    setDownPaymentAmount('60000');
    setTaxMode('rate');
    setAnnualPropertyTaxRatePct('1.2');
    setInsuranceMode('amount');
    setAnnualHomeInsurance('1500');
    setMonthlyHoa('0');
    setDtiPreset('conservative-28-36');
    setFrontEndDtiPct('28');
    setBackEndDtiPct('36');
    setEnforceFrontEndCap(true);
    setRateOffset(0);
    setExtraDownPayment(0);
    setDebtPaydown(0);
    setStage(1);
  };

  const handleClear = () => {
    setAnnualIncome('');
    setMonthlyIncome('');
    setCoBorrowerMonthlyIncome('');
    setMonthlyDebts('');
    setAnnualInterestRate('');
    setDownPaymentPct('');
    setDownPaymentAmount('');
    setAnnualPropertyTaxRatePct('');
    setAnnualHomeInsurance('');
    setMonthlyHoa('');
  };

  const data = executionResult.data;
  const errors = executionResult.errors || [];

  const handleCopySummary = () => {
    if (!data) return;
    const text = `Glovotools Mortgage Affordability Summary — Program: ${loanProgram.toUpperCase()} | Max Price: ${data.maxPurchasePrice !== null ? formatCurrency(data.maxPurchasePrice) : 'Exceeds $100M Limit'} | Monthly Housing: ${data.totalMonthlyHousing !== null ? formatCurrency(data.totalMonthlyHousing) : 'N/A'}/mo`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <ToolSplitWorkspace
      inputs={
        <ToolInputPanel
          title={t('tool.mortgage-affordability-wizard.title')}
          subtitle={t('tool.mortgage-affordability-wizard.desc')}
          onReset={handleReset}
          onClear={handleClear}
        >
          {/* Stage Stepper Header */}
          <div className="mb-6 bg-card-bg border border-border rounded-xl p-3 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-text-secondary mb-2 px-1">
              <span>{t('breadcrumb.home')} / Wizard</span>
              <span>Step {stage} of 6</span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStage(s.id)}
                  className={`h-2 rounded-full transition-all ${
                    stage === s.id
                      ? 'bg-primary ring-2 ring-primary/30'
                      : stage > s.id
                      ? 'bg-primary/40'
                      : 'bg-border'
                  }`}
                  title={s.title}
                />
              ))}
            </div>
            <div className="mt-2 text-center text-xs font-bold text-text-primary">
              {STAGES[stage - 1].title}
            </div>
          </div>

          {/* Validation Errors Banner */}
          {errors.length > 0 && (
            <div className="mb-4 bg-status-error/10 border border-status-error/30 rounded-xl p-3 text-xs text-status-error flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block mb-0.5">Please check your inputs:</span>
                <ul className="list-disc list-inside space-y-0.5">
                  {errors.slice(0, 3).map((err, idx) => (
                    <li key={idx}>{err.message}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* STAGE 1: FINANCIAL PROFILE */}
          {stage === 1 && (
            <div className="space-y-4 animate-fadeIn">
              <ToolFieldGroup label="Income Entry Mode">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIncomeMode('annual')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      incomeMode === 'annual'
                        ? 'bg-primary text-white border-primary shadow-sm'
                        : 'bg-card-bg text-text-secondary border-border hover:bg-hover-bg'
                    }`}
                  >
                    Annual Salary
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomeMode('monthly')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      incomeMode === 'monthly'
                        ? 'bg-primary text-white border-primary shadow-sm'
                        : 'bg-card-bg text-text-secondary border-border hover:bg-hover-bg'
                    }`}
                  >
                    Monthly Income
                  </button>
                </div>
              </ToolFieldGroup>

              {incomeMode === 'annual' ? (
                <ToolFieldGroup label="Gross Annual Household Income ($)">
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={annualIncome}
                      onChange={(e) => setAnnualIncome(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                      placeholder="120000"
                    />
                  </div>
                </ToolFieldGroup>
              ) : (
                <ToolFieldGroup label="Gross Monthly Household Income ($)">
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                      placeholder="10000"
                    />
                  </div>
                </ToolFieldGroup>
              )}

              <ToolFieldGroup label="Co-Borrower Monthly Gross Income ($)">
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                  <input
                    type="number"
                    value={coBorrowerMonthlyIncome}
                    onChange={(e) => setCoBorrowerMonthlyIncome(e.target.value)}
                    className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                    placeholder="0"
                  />
                </div>
              </ToolFieldGroup>

              <ToolFieldGroup label="Recurring Monthly Debt Payments">
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setDebtEntryMode('total')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      debtEntryMode === 'total'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Total Combined
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtEntryMode('itemized')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      debtEntryMode === 'itemized'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Itemize Debts
                  </button>
                </div>

                {debtEntryMode === 'total' ? (
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={monthlyDebts}
                      onChange={(e) => setMonthlyDebts(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                      placeholder="500"
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div>
                      <label className="text-xs text-text-secondary mb-1 block">Auto Loan / Lease ($/mo)</label>
                      <input
                        type="number"
                        value={autoLoanDebt}
                        onChange={(e) => setAutoLoanDebt(e.target.value)}
                        className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-text-secondary mb-1 block">Student Loans ($/mo)</label>
                      <input
                        type="number"
                        value={studentLoanDebt}
                        onChange={(e) => setStudentLoanDebt(e.target.value)}
                        className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-text-secondary mb-1 block">Credit Card Minimums ($/mo)</label>
                      <input
                        type="number"
                        value={creditCardDebt}
                        onChange={(e) => setCreditCardDebt(e.target.value)}
                        className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-text-secondary mb-1 block">Other Recurring Debts ($/mo)</label>
                      <input
                        type="number"
                        value={otherInstallmentDebt}
                        onChange={(e) => setOtherInstallmentDebt(e.target.value)}
                        className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                        placeholder="0"
                      />
                    </div>
                  </div>
                )}
              </ToolFieldGroup>

              <ToolFieldGroup label="Down Payment Mode">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDownPaymentMode('percent')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      downPaymentMode === 'percent'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Percentage (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownPaymentMode('amount')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      downPaymentMode === 'amount'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Fixed Amount ($)
                  </button>
                </div>
              </ToolFieldGroup>

              {downPaymentMode === 'percent' ? (
                <ToolFieldGroup label="Down Payment Percentage (%)">
                  <input
                    type="number"
                    value={downPaymentPct}
                    onChange={(e) => setDownPaymentPct(e.target.value)}
                    className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                    placeholder="20"
                    min="0"
                    max="95"
                  />
                </ToolFieldGroup>
              ) : (
                <ToolFieldGroup label="Down Payment Amount ($)">
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={downPaymentAmount}
                      onChange={(e) => setDownPaymentAmount(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                      placeholder="60000"
                    />
                  </div>
                </ToolFieldGroup>
              )}
            </div>
          )}

          {/* STAGE 2: PROPERTY EXPENSES */}
          {stage === 2 && (
            <div className="space-y-4 animate-fadeIn">
              <ToolFieldGroup label="Property Tax Mode">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTaxMode('rate')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      taxMode === 'rate' ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Annual Rate (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaxMode('amount')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      taxMode === 'amount' ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Fixed Amount ($/yr)
                  </button>
                </div>
              </ToolFieldGroup>

              {taxMode === 'rate' ? (
                <ToolFieldGroup label="Annual Property Tax Rate (Est. % of Price)">
                  <input
                    type="number"
                    value={annualPropertyTaxRatePct}
                    onChange={(e) => setAnnualPropertyTaxRatePct(e.target.value)}
                    className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                    placeholder="1.2"
                    step="0.1"
                  />
                </ToolFieldGroup>
              ) : (
                <ToolFieldGroup label="Annual Property Tax Amount ($/yr)">
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={annualPropertyTaxAmount}
                      onChange={(e) => setAnnualPropertyTaxAmount(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary"
                      placeholder="4800"
                    />
                  </div>
                </ToolFieldGroup>
              )}

              <ToolFieldGroup label="Homeowners Insurance Mode">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInsuranceMode('amount')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      insuranceMode === 'amount' ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Fixed Amount ($/yr)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInsuranceMode('rate')}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      insuranceMode === 'rate' ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'
                    }`}
                  >
                    Annual Rate (%)
                  </button>
                </div>
              </ToolFieldGroup>

              {insuranceMode === 'amount' ? (
                <ToolFieldGroup label="Annual Homeowners Insurance ($/yr)">
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                    <input
                      type="number"
                      value={annualHomeInsurance}
                      onChange={(e) => setAnnualHomeInsurance(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary"
                      placeholder="1500"
                    />
                  </div>
                </ToolFieldGroup>
              ) : (
                <ToolFieldGroup label="Annual Insurance Rate (% of Price)">
                  <input
                    type="number"
                    value={annualHomeInsuranceRatePct}
                    onChange={(e) => setAnnualHomeInsuranceRatePct(e.target.value)}
                    className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                    placeholder="0.4"
                    step="0.05"
                  />
                </ToolFieldGroup>
              )}

              <ToolFieldGroup label="Monthly HOA / Condo Dues ($/mo)">
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-text-secondary text-sm">{currencyMeta.symbol}</span>
                  <input
                    type="number"
                    value={monthlyHoa}
                    onChange={(e) => setMonthlyHoa(e.target.value)}
                    className="w-full bg-card-bg border border-border rounded-lg pl-8 pr-3 py-2 text-sm text-text-primary"
                    placeholder="0"
                  />
                </div>
              </ToolFieldGroup>

              <ToolFieldGroup label="Est. Closing Costs (%)">
                <input
                  type="number"
                  value={closingCostPct}
                  onChange={(e) => setClosingCostPct(e.target.value)}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                  placeholder="3.0"
                  step="0.5"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Property Units (FHFA Advisory)">
                <select
                  value={propertyUnits}
                  onChange={(e) => setPropertyUnits(Number(e.target.value) as any)}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                >
                  <option value={1}>1 Unit (Single Family)</option>
                  <option value={2}>2 Units (Duplex)</option>
                  <option value={3}>3 Units (Triplex)</option>
                  <option value={4}>4 Units (Quadplex)</option>
                </select>
              </ToolFieldGroup>
            </div>
          )}

          {/* STAGE 3: LOAN & DTI ASSUMPTIONS */}
          {stage === 3 && (
            <div className="space-y-4 animate-fadeIn">
              <ToolFieldGroup label="Loan Program">
                <select
                  value={loanProgram}
                  onChange={(e) => setLoanProgram(e.target.value as any)}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary font-medium"
                >
                  <option value="conventional">Conventional</option>
                  <option value="fha">FHA (Federal Housing Administration)</option>
                  <option value="va">VA (Veterans Affairs)</option>
                  <option value="usda">USDA Rural Development</option>
                </select>
              </ToolFieldGroup>

              <ToolFieldGroup label="Annual Mortgage Interest Rate (Note Rate %)">
                <input
                  type="number"
                  value={annualInterestRate}
                  onChange={(e) => setAnnualInterestRate(e.target.value)}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                  placeholder="6.5"
                  step="0.1"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Loan Term (Years)">
                <select
                  value={loanTermYears}
                  onChange={(e) => setLoanTermYears(Number(e.target.value))}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                >
                  <option value={15}>15 Years</option>
                  <option value={20}>20 Years</option>
                  <option value={30}>30 Years</option>
                </select>
              </ToolFieldGroup>

              {(loanProgram === 'conventional' || loanProgram === 'fha') && (
                <div className="bg-hover-bg/50 border border-border rounded-xl p-3 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-text-primary">
                    <input
                      type="checkbox"
                      checked={enforceEducationalMinDownPayment}
                      onChange={(e) => setEnforceEducationalMinDownPayment(e.target.checked)}
                      className="rounded text-primary focus:ring-primary/50"
                    />
                    Apply Educational Min Down-Payment Assumption ({loanProgram === 'conventional' ? '3%' : '3.5%'})
                  </label>
                  {enforceEducationalMinDownPayment && (
                    <div>
                      <label className="text-xs text-text-secondary mb-1 block">Min Down Payment Assumption (%)</label>
                      <input
                        type="number"
                        value={minDownPaymentAssumptionPct}
                        onChange={(e) => setMinDownPaymentAssumptionPct(e.target.value)}
                        className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                        step="0.5"
                      />
                    </div>
                  )}
                </div>
              )}

              {loanProgram === 'va' && (
                <div className="bg-hover-bg/50 border border-border rounded-xl p-3 space-y-3">
                  <div>
                    <label className="text-xs text-text-secondary mb-1 block">VA Entitlement Usage</label>
                    <select
                      value={vaUsage}
                      onChange={(e) => setVaUsage(e.target.value as any)}
                      className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                    >
                      <option value="first">First-Time Use</option>
                      <option value="subsequent">Subsequent Use</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-text-primary">
                    <input
                      type="checkbox"
                      checked={isFundingFeeExempt}
                      onChange={(e) => setIsFundingFeeExempt(e.target.checked)}
                      className="rounded text-primary focus:ring-primary/50"
                    />
                    Exempt from VA Funding Fee (e.g., service-connected disability)
                  </label>
                </div>
              )}

              <ToolFieldGroup label="DTI Target Preset">
                <select
                  value={dtiPreset}
                  onChange={(e) => {
                    const val = e.target.value as any;
                    setDtiPreset(val);
                    if (val === 'conservative-28-36') {
                      setFrontEndDtiPct('28');
                      setBackEndDtiPct('36');
                    } else if (val === 'program-benchmark') {
                      if (loanProgram === 'fha') { setFrontEndDtiPct('31'); setBackEndDtiPct('43'); }
                      else if (loanProgram === 'va') { setFrontEndDtiPct('41'); setBackEndDtiPct('41'); setEnforceFrontEndCap(false); }
                      else if (loanProgram === 'usda') { setFrontEndDtiPct('29'); setBackEndDtiPct('41'); }
                      else { setFrontEndDtiPct('28'); setBackEndDtiPct('36'); }
                    }
                  }}
                  className="w-full bg-card-bg border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
                >
                  <option value="conservative-28-36">Conservative Educational (28% / 36%)</option>
                  <option value="program-benchmark">Program Guideline Benchmark</option>
                  <option value="custom">Custom Target Ratios</option>
                </select>
              </ToolFieldGroup>

              {dtiPreset === 'custom' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-text-secondary mb-1 block">Front-End DTI (%)</label>
                    <input
                      type="number"
                      value={frontEndDtiPct}
                      onChange={(e) => setFrontEndDtiPct(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-text-secondary mb-1 block">Back-End DTI (%)</label>
                    <input
                      type="number"
                      value={backEndDtiPct}
                      onChange={(e) => setBackEndDtiPct(e.target.value)}
                      className="w-full bg-card-bg border border-border rounded-lg px-3 py-1.5 text-xs text-text-primary"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGES 4, 5, 6: RESULTS & SUMMARY STAGES */}
          {(stage === 4 || stage === 5 || stage === 6) && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-hover-bg border border-border rounded-xl p-4 text-center">
                <div className="text-xs uppercase tracking-wider text-text-secondary mb-1">Max Affordable Purchase Price</div>
                <div className="text-2xl font-extrabold text-primary">
                  {data?.maxPurchasePrice !== null && data?.maxPurchasePrice !== undefined
                    ? formatCurrency(data.maxPurchasePrice)
                    : data?.upperBoundExceeded
                    ? 'Exceeds $100M Limit'
                    : formatCurrency(0)}
                </div>
                <div className="text-xs text-text-secondary mt-1">
                  Binding: <span className="font-semibold text-text-primary">{data?.bindingConstraint ?? 'N/A'}</span>
                </div>
              </div>

              <ToolFieldGroup label="Quick Wizard Navigation">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStage(4)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border ${stage === 4 ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'}`}
                  >
                    Analysis
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage(5)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border ${stage === 5 ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'}`}
                  >
                    Qualification
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage(6)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold border ${stage === 6 ? 'bg-primary text-white border-primary' : 'bg-card-bg text-text-secondary border-border'}`}
                  >
                    Scenarios
                  </button>
                </div>
              </ToolFieldGroup>
            </div>
          )}

          {/* Bottom Action Footer */}
          <div className="mt-6 pt-4 border-t border-border flex items-center justify-between">
            <button
              type="button"
              disabled={stage === 1}
              onClick={() => setStage((p) => Math.max(1, p - 1))}
              className="py-2 px-4 rounded-xl text-xs font-semibold border border-border text-text-secondary hover:bg-hover-bg disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> {t('affordability.btn.back')}
            </button>
            <button
              type="button"
              disabled={stage === 6}
              onClick={() => setStage((p) => Math.min(6, p + 1))}
              className="py-2 px-4 rounded-xl text-xs font-semibold bg-primary text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-sm"
            >
              {t('affordability.btn.next')} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          state={!data ? 'empty' : 'ready'}
          title="Affordability & Qualification Summary"
          extraActions={
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopySummary}
                className="py-1.5 px-3 rounded-lg text-xs font-semibold border border-border text-text-primary hover:bg-hover-bg flex items-center gap-1.5"
                title="Copy Summary"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-status-success" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={handlePrint}
                className="py-1.5 px-3 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary/90 flex items-center gap-1.5 shadow-sm"
                title="Print Report"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          }
        >
          {data && (
            <div className="space-y-6">
              {/* STAGE 4: AFFORDABILITY ANALYSIS */}
              {stage === 4 && (
                <div className="space-y-6 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <ToolMetricTile
                      label="Max Affordable Purchase Price"
                      value={data.maxPurchasePrice !== null ? formatCurrency(data.maxPurchasePrice) : 'Exceeds $100M Limit'}
                      hint={`Limiting factor: ${data.bindingConstraint}`}
                      accent
                    />
                    <ToolMetricTile
                      label="Estimated Monthly Housing"
                      value={data.totalMonthlyHousing !== null ? formatCurrency(data.totalMonthlyHousing) : 'N/A'}
                      hint={`Max allowed budget: ${formatCurrency(data.maxHousingBudget)}`}
                    />
                  </div>

                  {!data.feasiblePurchasePrice ? (
                    <div className="bg-status-error/10 border border-status-error/30 rounded-2xl p-4 text-status-error space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        No Feasible Purchase ($0 Sentinel) — {data.feasibilityStatus.toUpperCase()}
                      </div>
                      <p className="text-xs leading-relaxed">
                        {data.feasibilityStatus === 'debt-exhausted'
                          ? 'Your existing recurring monthly debts equal or exceed your allowable back-end DTI debt ceiling. The purchase price is set to $0, and your unhidden fixed housing costs are exposed below.'
                          : 'Fixed non-loan property expenses exceed your maximum allowable monthly housing budget even at a $0 loan.'}
                      </p>
                      <div className="text-xs font-semibold pt-1 border-t border-status-error/20 flex justify-between">
                        <span>Fixed Monthly Cost H(0):</span>
                        <span>{formatCurrency(data.totalMonthlyHousing ?? 0)}/mo</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                        <div className="text-xs text-text-secondary">Max Base Loan</div>
                        <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(data.maxBaseLoan ?? 0)}</div>
                      </div>
                      <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                        <div className="text-xs text-text-secondary">Down Payment</div>
                        <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(data.downPaymentAmount ?? 0)} ({data.downPaymentPct}%)</div>
                      </div>
                      <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                        <div className="text-xs text-text-secondary">Cash at Closing</div>
                        <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(data.estimatedCashRequiredAtClosing ?? 0)}</div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">Monthly Housing Payment Breakdown</h4>
                    <ToolBreakdownList
                      items={[
                        { label: 'Principal & Interest (P&I)', value: formatCurrency(data.monthlyPI ?? 0) },
                        { label: 'Property Taxes', value: formatCurrency(data.monthlyTax ?? 0) },
                        { label: 'Homeowners Insurance', value: formatCurrency(data.monthlyInsurance ?? 0) },
                        { label: 'HOA Dues', value: formatCurrency(data.monthlyHoa) },
                        { label: 'PMI / MIP / Annual Fee', value: formatCurrency(data.monthlyMi ?? 0) }
                      ]}
                    />
                  </div>
                </div>
              )}

              {/* STAGE 5: QUALIFICATION & BENCHMARKS */}
              {stage === 5 && (
                <div className="space-y-6 animate-fadeIn">
                  <div className="bg-card-bg border border-border rounded-2xl p-5 space-y-4 shadow-sm">
                    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                      <Percent className="w-4 h-4 text-primary" /> Debt-to-Income (DTI) Ratios
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-text-secondary">Front-End Housing Ratio (Target: ≤{data.frontEndDtiLimitPct}%)</span>
                          <span className="text-text-primary">{(data.frontEndDtiPct ?? 0).toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-border h-2.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              (data.frontEndDtiPct ?? 0) <= data.frontEndDtiLimitPct ? 'bg-status-success' : 'bg-status-error'
                            }`}
                            style={{ width: `${Math.min(100, ((data.frontEndDtiPct ?? 0) / 50) * 100)}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-semibold mb-1">
                          <span className="text-text-secondary">Back-End Total Debt Ratio (Target: ≤{data.backEndDtiLimitPct}%)</span>
                          <span className="text-text-primary">{(data.backEndDtiPct ?? 0).toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-border h-2.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              (data.backEndDtiPct ?? 0) <= data.backEndDtiLimitPct ? 'bg-status-success' : 'bg-status-error'
                            }`}
                            style={{ width: `${Math.min(100, ((data.backEndDtiPct ?? 0) / 60) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-hover-bg border border-border rounded-2xl p-4 text-xs text-text-secondary leading-relaxed space-y-2">
                    <div className="font-semibold text-text-primary flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-primary" /> Program Eligibility & Educational Disclaimer
                    </div>
                    <p>{t('affordability.disclaimer')}</p>
                  </div>
                </div>
              )}

              {/* STAGE 6: SCENARIOS & COMFORT */}
              {stage === 6 && (
                <div className="space-y-6 animate-fadeIn">
                  <div className="bg-card-bg border border-border rounded-2xl p-5 space-y-4 shadow-sm">
                    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-primary" /> What-If Scenario Adjustments
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs text-text-secondary mb-1 block">Interest Rate Offset</label>
                        <select
                          value={rateOffset}
                          onChange={(e) => setRateOffset(Number(e.target.value))}
                          className="w-full bg-hover-bg border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary"
                        >
                          <option value={-1}>-1.0% Rate Cut</option>
                          <option value={-0.5}>-0.5% Rate Cut</option>
                          <option value={0}>Base Rate ({annualInterestRate}%)</option>
                          <option value={0.5}>+0.5% Rate Hike</option>
                          <option value={1}>+1.0% Rate Hike</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-text-secondary mb-1 block">Extra Down Payment</label>
                        <select
                          value={extraDownPayment}
                          onChange={(e) => setExtraDownPayment(Number(e.target.value))}
                          className="w-full bg-hover-bg border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary"
                        >
                          <option value={0}>$0 Extra</option>
                          <option value={10000}>+$10,000 Cash</option>
                          <option value={25000}>+$25,000 Cash</option>
                          <option value={50000}>+$50,000 Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-text-secondary mb-1 block">Monthly Debt Paydown</label>
                        <select
                          value={debtPaydown}
                          onChange={(e) => setDebtPaydown(Number(e.target.value))}
                          className="w-full bg-hover-bg border border-border rounded-lg px-2.5 py-1.5 text-xs text-text-primary"
                        >
                          <option value={0}>$0 Debt Reduction</option>
                          <option value={200}>-$200/mo Debt</option>
                          <option value={500}>-$500/mo Debt</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-card-bg border border-border rounded-2xl p-4 text-center">
                      <div className="text-xs text-text-secondary">Conservative Comfort Price (85% Budget)</div>
                      <div className="text-xl font-bold text-primary mt-1">
                        {data.conservativeComfortPrice !== null ? formatCurrency(data.conservativeComfortPrice) : 'N/A'}
                      </div>
                      <div className="text-xs text-text-secondary mt-1">Prudent monthly payment buffer</div>
                    </div>
                    <div className="bg-card-bg border border-border rounded-2xl p-4 text-center">
                      <div className="text-xs text-text-secondary">Target Budget Price (100% Budget)</div>
                      <div className="text-xl font-bold text-text-primary mt-1">
                        {data.maxPurchasePrice !== null ? formatCurrency(data.maxPurchasePrice) : 'N/A'}
                      </div>
                      <div className="text-xs text-text-secondary mt-1">Maximum DTI allowable ceiling</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </ToolResultsPanel>
      }
    />
  );
}

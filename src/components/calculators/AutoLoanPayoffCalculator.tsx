import { useId, useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import ExportPdfButton from '../common/ExportPdfButton.tsx';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

const DEFAULTS = {
  loanBalance: '18000',
  interestRate: '6.2',
  remainingMonths: '48',
  currentPayment: '425',
  extraMonthly: '100',
  lumpSum: '1000'
};

export default function AutoLoanPayoffCalculator() {
  const { currency, currencyMeta, formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [loanBalanceStr, setLoanBalanceStr] = useState<string>(DEFAULTS.loanBalance);
  const [interestRateStr, setInterestRateStr] = useState<string>(DEFAULTS.interestRate);
  const [remainingMonthsStr, setRemainingMonthsStr] = useState<string>(DEFAULTS.remainingMonths);
  const [currentPaymentStr, setCurrentPaymentStr] = useState<string>(DEFAULTS.currentPayment);
  const [extraMonthlyStr, setExtraMonthlyStr] = useState<string>(DEFAULTS.extraMonthly);
  const [lumpSumStr, setLumpSumStr] = useState<string>(DEFAULTS.lumpSum);
  const [copied, setCopied] = useState(false);

  const balId = useId();
  const rateId = useId();
  const monthsId = useId();
  const pmtId = useId();
  const extraId = useId();
  const lumpId = useId();

  const handleReset = () => {
    setLoanBalanceStr(DEFAULTS.loanBalance);
    setInterestRateStr(DEFAULTS.interestRate);
    setRemainingMonthsStr(DEFAULTS.remainingMonths);
    setCurrentPaymentStr(DEFAULTS.currentPayment);
    setExtraMonthlyStr(DEFAULTS.extraMonthly);
    setLumpSumStr(DEFAULTS.lumpSum);
  };

  const handleClear = () => {
    setLoanBalanceStr('');
    setInterestRateStr('');
    setRemainingMonthsStr('');
    setCurrentPaymentStr('');
    setExtraMonthlyStr('');
    setLumpSumStr('');
  };

  const isEmpty =
    loanBalanceStr.trim() === '' ||
    interestRateStr.trim() === '' ||
    remainingMonthsStr.trim() === '' ||
    currentPaymentStr.trim() === '' ||
    extraMonthlyStr.trim() === '' ||
    lumpSumStr.trim() === '';

  const loanBalance = Number(loanBalanceStr);
  const interestRate = Number(interestRateStr);
  const remainingMonths = Number(remainingMonthsStr);
  const currentPayment = Number(currentPaymentStr);
  const extraMonthly = Number(extraMonthlyStr);
  const lumpSum = Number(lumpSumStr);

  const errors: Record<string, string> = {};
  if (!isEmpty) {
    if (!Number.isFinite(loanBalance) || loanBalance <= 0) {
      errors.loanBalance = 'Loan balance must be greater than 0';
    }
    if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 40) {
      errors.interestRate = 'Interest rate must be between 0% and 40%';
    }
    if (!Number.isFinite(remainingMonths) || remainingMonths <= 0 || remainingMonths > 120) {
      errors.remainingMonths = 'Remaining months must be 1 to 120';
    }
    if (!Number.isFinite(currentPayment) || currentPayment <= 0) {
      errors.currentPayment = 'Current payment must be greater than 0';
    }
    if (!Number.isFinite(extraMonthly) || extraMonthly < 0) {
      errors.extraMonthly = 'Extra monthly payment must be 0 or greater';
    }
    if (!Number.isFinite(lumpSum) || lumpSum < 0) {
      errors.lumpSum = 'Lump sum payment must be 0 or greater';
    }
  }

  const hasErrors = Object.keys(errors).length > 0;

  let origMonths = 0;
  let origTotalInterest = 0;
  let accelMonths = 0;
  let accelTotalInterest = 0;
  let interestSaved = 0;
  let monthsSaved = 0;

  if (!isEmpty && !hasErrors) {
    const monthlyRate = interestRate / 100 / 12;

    let balOrig = loanBalance;
    while (balOrig > 0 && origMonths < 240) {
      const interest = balOrig * monthlyRate;
      origTotalInterest += interest;
      balOrig = balOrig + interest - currentPayment;
      origMonths++;
      if (balOrig < 0) balOrig = 0;
    }

    let balAccel = loanBalance - lumpSum;
    if (balAccel < 0) balAccel = 0;
    const accelPayment = currentPayment + extraMonthly;

    while (balAccel > 0 && accelMonths < 240) {
      const interest = balAccel * monthlyRate;
      accelTotalInterest += interest;
      balAccel = balAccel + interest - accelPayment;
      accelMonths++;
      if (balAccel < 0) balAccel = 0;
    }

    monthsSaved = Math.max(0, origMonths - accelMonths);
    interestSaved = Math.max(0, origTotalInterest - accelTotalInterest);
  }

  const copyText = `Auto Loan Payoff Report:\nOriginal: ${origMonths} months, Total Interest: ${formatWhole(origTotalInterest)}\nAccelerated: ${accelMonths} months, Total Interest: ${formatWhole(accelTotalInterest)}\nTime Saved: ${monthsSaved} months | Interest Saved: ${formatWhole(interestSaved)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(copyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div data-print-workspace="true">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="Auto Loan Payoff Acceleration"
            subtitle="Calculate how much interest and time you can save on your vehicle loan by making extra monthly principal payments or lump-sum reductions."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ToolFieldGroup label="Current Loan Balance" htmlFor={balId} unit={currency} error={errors.loanBalance}>
                <input
                  id={balId}
                  type="number"
                  min="0"
                  step="any"
                  value={loanBalanceStr}
                  onChange={(e) => setLoanBalanceStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="18000"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Annual Interest Rate (APR)" htmlFor={rateId} unit="%" error={errors.interestRate}>
                <input
                  id={rateId}
                  type="number"
                  min="0"
                  step="0.01"
                  value={interestRateStr}
                  onChange={(e) => setInterestRateStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="6.2"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Remaining Term (Months)" htmlFor={monthsId} unit="mo" error={errors.remainingMonths}>
                <input
                  id={monthsId}
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={remainingMonthsStr}
                  onChange={(e) => setRemainingMonthsStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="48"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Current Monthly Payment" htmlFor={pmtId} unit={currency} error={errors.currentPayment}>
                <input
                  id={pmtId}
                  type="number"
                  min="0"
                  step="any"
                  value={currentPaymentStr}
                  onChange={(e) => setCurrentPaymentStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="425"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Extra Monthly Principal" htmlFor={extraId} unit={currency} error={errors.extraMonthly}>
                <input
                  id={extraId}
                  type="number"
                  min="0"
                  step="any"
                  value={extraMonthlyStr}
                  onChange={(e) => setExtraMonthlyStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="100"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="One-Time Lump-Sum Payment" htmlFor={lumpId} unit={currency} error={errors.lumpSum}>
                <input
                  id={lumpId}
                  type="number"
                  min="0"
                  step="any"
                  value={lumpSumStr}
                  onChange={(e) => setLumpSumStr(e.target.value)}
                  className="ui-input font-mono tabular-nums text-sm"
                  placeholder="1000"
                />
              </ToolFieldGroup>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            state={hasErrors ? 'error' : isEmpty ? 'empty' : 'ready'}
            errorTitle="Please correct input errors"
            errorMessage="Ensure all loan balance, interest rate, term, and payment amounts are valid numbers."
            emptyTitle="Enter auto loan details"
            emptyDescription="Provide your loan balance, APR, term, and extra payment amounts to calculate acceleration savings."
          >
            <div data-custom-pdf-export="true" className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ToolMetricTile
                  label="Total Interest Saved"
                  value={formatWhole(interestSaved)}
                  hint="Lifetime cash savings"
                />
                <ToolMetricTile
                  label="Time Saved"
                  value={`${monthsSaved} months`}
                  hint={`(${Math.floor(monthsSaved / 12)} yrs ${monthsSaved % 12} mo earlier)`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-border-subtle bg-surface-secondary space-y-2">
                  <span className="text-xs font-semibold text-text-secondary uppercase">Original Schedule</span>
                  <div className="text-lg font-bold font-mono">{origMonths} months</div>
                  <div className="text-xs text-text-secondary">Total Interest: {formatWhole(origTotalInterest)}</div>
                </div>

                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase">Accelerated Schedule</span>
                  <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">{accelMonths} months</div>
                  <div className="text-xs text-text-secondary">Total Interest: {formatWhole(accelTotalInterest)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Payoff Summary Breakdown</h4>
                <ToolBreakdownList
                  items={[
                    { label: 'Original Payoff Term', value: `${origMonths} months (${(origMonths / 12).toFixed(1)} yrs)` },
                    { label: 'Accelerated Payoff Term', value: `${accelMonths} months (${(accelMonths / 12).toFixed(1)} yrs)` },
                    { label: 'Payments Eliminated', value: `${monthsSaved} payments` },
                    { label: 'Original Total Interest', value: formatWhole(origTotalInterest) },
                    { label: 'Accelerated Total Interest', value: formatWhole(accelTotalInterest) },
                    { label: 'Lifetime Interest Savings', value: formatWhole(interestSaved) }
                  ]}
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <ExportPdfButton documentTitle="Glovotools Auto Loan Payoff Report" />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="ui-btn ui-btn-secondary text-xs"
                >
                  {copied ? 'Copied to Clipboard!' : 'Copy Results'}
                </button>
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

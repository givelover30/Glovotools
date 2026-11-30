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
  currBalance: '22000',
  currApr: '8.5',
  currRemainingMonths: '54',
  currPayment: '495',
  newApr: '5.5',
  newTermMonths: '48',
  refiFees: '250'
};

export default function AutoLoanRefinanceCalculator() {
  const { currency, currencyMeta, formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [currBalanceStr, setCurrBalanceStr] = useState<string>(DEFAULTS.currBalance);
  const [currAprStr, setCurrAprStr] = useState<string>(DEFAULTS.currApr);
  const [currRemainingMonthsStr, setCurrRemainingMonthsStr] = useState<string>(DEFAULTS.currRemainingMonths);
  const [currPaymentStr, setCurrPaymentStr] = useState<string>(DEFAULTS.currPayment);
  const [newAprStr, setNewAprStr] = useState<string>(DEFAULTS.newApr);
  const [newTermMonthsStr, setNewTermMonthsStr] = useState<string>(DEFAULTS.newTermMonths);
  const [refiFeesStr, setRefiFeesStr] = useState<string>(DEFAULTS.refiFees);
  const [copied, setCopied] = useState(false);

  const balId = useId();
  const cAprId = useId();
  const cMoId = useId();
  const cPmtId = useId();
  const nAprId = useId();
  const nMoId = useId();
  const feeId = useId();

  const handleReset = () => {
    setCurrBalanceStr(DEFAULTS.currBalance);
    setCurrAprStr(DEFAULTS.currApr);
    setCurrRemainingMonthsStr(DEFAULTS.currRemainingMonths);
    setCurrPaymentStr(DEFAULTS.currPayment);
    setNewAprStr(DEFAULTS.newApr);
    setNewTermMonthsStr(DEFAULTS.newTermMonths);
    setRefiFeesStr(DEFAULTS.refiFees);
  };

  const handleClear = () => {
    setCurrBalanceStr('');
    setCurrAprStr('');
    setCurrRemainingMonthsStr('');
    setCurrPaymentStr('');
    setNewAprStr('');
    setNewTermMonthsStr('');
    setRefiFeesStr('');
  };

  const isEmpty =
    currBalanceStr.trim() === '' ||
    currAprStr.trim() === '' ||
    currRemainingMonthsStr.trim() === '' ||
    currPaymentStr.trim() === '' ||
    newAprStr.trim() === '' ||
    newTermMonthsStr.trim() === '' ||
    refiFeesStr.trim() === '';

  const currBalance = Number(currBalanceStr);
  const currApr = Number(currAprStr);
  const currRemainingMonths = Number(currRemainingMonthsStr);
  const currPayment = Number(currPaymentStr);
  const newApr = Number(newAprStr);
  const newTermMonths = Number(newTermMonthsStr);
  const refiFees = Number(refiFeesStr);

  const errors: Record<string, string> = {};
  if (!isEmpty) {
    if (!Number.isFinite(currBalance) || currBalance <= 0) {
      errors.currBalance = 'Balance must be greater than 0';
    }
    if (!Number.isFinite(currApr) || currApr < 0 || currApr > 40) {
      errors.currApr = 'Current APR must be between 0% and 40%';
    }
    if (!Number.isFinite(currRemainingMonths) || currRemainingMonths <= 0 || currRemainingMonths > 120) {
      errors.currRemainingMonths = 'Remaining months must be 1 to 120';
    }
    if (!Number.isFinite(currPayment) || currPayment <= 0) {
      errors.currPayment = 'Current payment must be greater than 0';
    }
    if (!Number.isFinite(newApr) || newApr < 0 || newApr > 40) {
      errors.newApr = 'New APR must be between 0% and 40%';
    }
    if (!Number.isFinite(newTermMonths) || newTermMonths <= 0 || newTermMonths > 120) {
      errors.newTermMonths = 'New term months must be 1 to 120';
    }
    if (!Number.isFinite(refiFees) || refiFees < 0) {
      errors.refiFees = 'Refinance fees must be 0 or greater';
    }
  }

  const hasErrors = Object.keys(errors).length > 0;

  let currTotalCost = 0;
  let currTotalInterest = 0;
  let newMonthlyPayment = 0;
  let newTotalCost = 0;
  let newTotalInterest = 0;
  let monthlySavings = 0;
  let netLifetimeSavings = 0;
  let breakEvenMonths = 0;

  if (!isEmpty && !hasErrors) {
    currTotalCost = currPayment * currRemainingMonths;
    currTotalInterest = Math.max(0, currTotalCost - currBalance);

    const newMonthlyRate = newApr / 100 / 12;
    if (newMonthlyRate === 0) {
      newMonthlyPayment = currBalance / newTermMonths;
    } else {
      newMonthlyPayment =
        (currBalance * newMonthlyRate * Math.pow(1 + newMonthlyRate, newTermMonths)) /
        (Math.pow(1 + newMonthlyRate, newTermMonths) - 1);
    }

    newTotalInterest = Math.max(0, newMonthlyPayment * newTermMonths - currBalance);
    newTotalCost = newMonthlyPayment * newTermMonths + refiFees;

    monthlySavings = currPayment - newMonthlyPayment;
    netLifetimeSavings = currTotalCost - newTotalCost;

    if (monthlySavings > 0) {
      breakEvenMonths = refiFees / monthlySavings;
    } else {
      breakEvenMonths = Infinity;
    }
  }

  const copyText = `Auto Loan Refinance Report:\nCurrent Payment: ${formatWhole(currPayment)} | New Payment: ${formatWhole(newMonthlyPayment)} (Monthly Savings: ${formatWhole(monthlySavings)})\nNet Lifetime Savings: ${formatWhole(netLifetimeSavings)}`;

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
            title="Auto Loan Refinance Analysis"
            subtitle="Evaluate whether refinancing your vehicle loan reduces your remaining monthly payment and net borrowing costs after fees."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-6">
              <div className="p-4 rounded-xl border border-border-subtle bg-surface-secondary/50 space-y-3">
                <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Current Loan Terms</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ToolFieldGroup label="Outstanding Balance" htmlFor={balId} unit={currency} error={errors.currBalance}>
                    <input
                      id={balId}
                      type="number"
                      min="0"
                      step="any"
                      value={currBalanceStr}
                      onChange={(e) => setCurrBalanceStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="22000"
                    />
                  </ToolFieldGroup>

                  <ToolFieldGroup label="Current APR" htmlFor={cAprId} unit="%" error={errors.currApr}>
                    <input
                      id={cAprId}
                      type="number"
                      min="0"
                      step="0.01"
                      value={currAprStr}
                      onChange={(e) => setCurrAprStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="8.5"
                    />
                  </ToolFieldGroup>

                  <ToolFieldGroup label="Remaining Term" htmlFor={cMoId} unit="mo" error={errors.currRemainingMonths}>
                    <input
                      id={cMoId}
                      type="number"
                      min="1"
                      max="120"
                      step="1"
                      value={currRemainingMonthsStr}
                      onChange={(e) => setCurrRemainingMonthsStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="54"
                    />
                  </ToolFieldGroup>

                  <ToolFieldGroup label="Current Monthly Payment" htmlFor={cPmtId} unit={currency} error={errors.currPayment}>
                    <input
                      id={cPmtId}
                      type="number"
                      min="0"
                      step="any"
                      value={currPaymentStr}
                      onChange={(e) => setCurrPaymentStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="495"
                    />
                  </ToolFieldGroup>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border-subtle bg-surface-secondary/50 space-y-3">
                <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">New Refinance Offer</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ToolFieldGroup label="New APR" htmlFor={nAprId} unit="%" error={errors.newApr}>
                    <input
                      id={nAprId}
                      type="number"
                      min="0"
                      step="0.01"
                      value={newAprStr}
                      onChange={(e) => setNewAprStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="5.5"
                    />
                  </ToolFieldGroup>

                  <ToolFieldGroup label="New Term" htmlFor={nMoId} unit="mo" error={errors.newTermMonths}>
                    <input
                      id={nMoId}
                      type="number"
                      min="1"
                      max="120"
                      step="1"
                      value={newTermMonthsStr}
                      onChange={(e) => setNewTermMonthsStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="48"
                    />
                  </ToolFieldGroup>

                  <ToolFieldGroup label="Refinance & Origination Fees" htmlFor={feeId} unit={currency} error={errors.refiFees}>
                    <input
                      id={feeId}
                      type="number"
                      min="0"
                      step="any"
                      value={refiFeesStr}
                      onChange={(e) => setRefiFeesStr(e.target.value)}
                      className="ui-input font-mono tabular-nums text-sm"
                      placeholder="250"
                    />
                  </ToolFieldGroup>
                </div>
              </div>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            state={hasErrors ? 'error' : isEmpty ? 'empty' : 'ready'}
            errorTitle="Please correct input errors"
            errorMessage="Ensure all balance, APR, term, payment, and fee amounts are valid numbers."
            emptyTitle="Enter refinance terms"
            emptyDescription="Provide your current loan balance and new refinance offer details to calculate potential savings."
          >
            <div data-custom-pdf-export="true" className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ToolMetricTile
                  label="New Monthly Payment"
                  value={formatWhole(newMonthlyPayment)}
                  hint={monthlySavings >= 0 ? `Saves ${formatWhole(monthlySavings)} / mo` : `Increases by ${formatWhole(Math.abs(monthlySavings))} / mo`}
                />
                <ToolMetricTile
                  label="Net Lifetime Savings"
                  value={formatWhole(netLifetimeSavings)}
                  hint={breakEvenMonths < Infinity && breakEvenMonths > 0 ? `Break-even in ${breakEvenMonths.toFixed(1)} months` : 'No net savings'}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-border-subtle bg-surface-secondary space-y-2">
                  <span className="text-xs font-semibold text-text-secondary uppercase">Current Remaining Cost</span>
                  <div className="text-lg font-bold font-mono">{formatWhole(currTotalCost)}</div>
                  <div className="text-xs text-text-secondary">Interest: {formatWhole(currTotalInterest)}</div>
                </div>

                <div className={`p-4 rounded-xl border ${netLifetimeSavings >= 0 ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-rose-500/30 bg-rose-500/15'} space-y-2`}>
                  <span className={`text-xs font-semibold uppercase ${netLifetimeSavings >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    New Refinance Cost
                  </span>
                  <div className={`text-lg font-bold font-mono ${netLifetimeSavings >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {formatWhole(newTotalCost)}
                  </div>
                  <div className="text-xs text-text-secondary">Interest: {formatWhole(newTotalInterest)} + Fees: {formatWhole(refiFees)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Refinance Financial Breakdown</h4>
                <ToolBreakdownList
                  items={[
                    { label: 'Current Remaining Payments', value: `${currRemainingMonths} months @ ${formatWhole(currPayment)}` },
                    { label: 'New Refinance Payments', value: `${newTermMonths} months @ ${formatWhole(newMonthlyPayment)}` },
                    { label: 'Monthly Payment Difference', value: `${monthlySavings >= 0 ? 'Saves' : 'Costs'} ${formatWhole(Math.abs(monthlySavings))}/mo` },
                    { label: 'Refinance Fees', value: formatWhole(refiFees) },
                    { label: 'Net Lifetime Savings', value: formatWhole(netLifetimeSavings) }
                  ]}
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <ExportPdfButton documentTitle="Glovotools Auto Loan Refinance Report" />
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

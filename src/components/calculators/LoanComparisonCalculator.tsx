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

interface LoanOffer {
  name: string;
  principalStr: string;
  aprStr: string;
  termYearsStr: string;
  feeStr: string;
}

const DEFAULTS: LoanOffer[] = [
  { name: 'Lender A (Bank)', principalStr: '25000', aprStr: '6.5', termYearsStr: '5', feeStr: '150' },
  { name: 'Lender B (Credit Union)', principalStr: '25000', aprStr: '5.2', termYearsStr: '5', feeStr: '0' },
  { name: 'Lender C (Online Lender)', principalStr: '25000', aprStr: '7.0', termYearsStr: '4', feeStr: '300' }
];

export default function LoanComparisonCalculator() {
  const { currency, currencyMeta, formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [loans, setLoans] = useState<LoanOffer[]>(DEFAULTS);
  const [copied, setCopied] = useState(false);

  const handleLoanChange = (index: number, field: keyof LoanOffer, value: string) => {
    const updated = [...loans];
    updated[index] = { ...updated[index], [field]: value };
    setLoans(updated);
  };

  const handleReset = () => setLoans(DEFAULTS);
  const handleClear = () =>
    setLoans(
      loans.map((l) => ({ ...l, principalStr: '', aprStr: '', termYearsStr: '', feeStr: '' }))
    );

  const errors: Record<string, string> = {};
  loans.forEach((loan, idx) => {
    const p = Number(loan.principalStr);
    const r = Number(loan.aprStr);
    const t = Number(loan.termYearsStr);
    const f = Number(loan.feeStr);

    if (loan.principalStr.trim() !== '' && (!Number.isFinite(p) || p <= 0)) {
      errors[`p${idx}`] = 'Principal must be greater than 0';
    }
    if (loan.aprStr.trim() !== '' && (!Number.isFinite(r) || r < 0 || r > 50)) {
      errors[`r${idx}`] = 'APR must be between 0% and 50%';
    }
    if (loan.termYearsStr.trim() !== '' && (!Number.isFinite(t) || t <= 0 || t > 40)) {
      errors[`t${idx}`] = 'Term must be 1 to 40 years';
    }
    if (loan.feeStr.trim() !== '' && (!Number.isFinite(f) || f < 0)) {
      errors[`f${idx}`] = 'Fee must be 0 or greater';
    }
  });

  const isEmpty = loans.some(
    (l) =>
      l.principalStr.trim() === '' ||
      l.aprStr.trim() === '' ||
      l.termYearsStr.trim() === '' ||
      l.feeStr.trim() === ''
  );
  const hasErrors = Object.keys(errors).length > 0;

  const results = loans.map((loan) => {
    const p = Number(loan.principalStr);
    const apr = Number(loan.aprStr);
    const years = Number(loan.termYearsStr);
    const fee = Number(loan.feeStr);
    const n = Math.round(years * 12);
    const r = apr / 100 / 12;

    let monthlyPayment = 0;
    if (r === 0) {
      monthlyPayment = n > 0 ? p / n : 0;
    } else {
      monthlyPayment = (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    }

    const totalPayments = monthlyPayment * n;
    const totalInterest = Math.max(0, totalPayments - p);
    const totalCost = totalPayments + fee;

    return {
      name: loan.name || `Loan ${loan}`,
      principal: p,
      apr,
      years,
      fee,
      monthlyPayment,
      totalPayments,
      totalInterest,
      totalCost
    };
  });

  const validResults = results.filter((res) => Number.isFinite(res.totalCost) && res.totalCost > 0);
  let bestLoan = validResults[0];
  validResults.forEach((res) => {
    if (res && bestLoan && res.totalCost < bestLoan.totalCost) {
      bestLoan = res;
    }
  });

  const copyText = `Loan Comparison Report:\n` + results.map(r => `${r.name}: Monthly ${formatWhole(r.monthlyPayment)}, Total Cost ${formatWhole(r.totalCost)}`).join('\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(copyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const idPrefix = useId();

  return (
    <div data-print-workspace="true">
      <ToolSplitWorkspace
        ratio="6-6"
        inputs={
          <ToolInputPanel
            title="Loan Offer Comparison"
            subtitle="Compare multiple financing offers side-by-side across interest rates, loan terms, origination fees, and total borrowing costs."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-6">
              {loans.map((loan, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-border-subtle bg-surface-secondary/50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider shrink-0">
                      Offer #{idx + 1}
                    </span>
                    <input
                      type="text"
                      value={loan.name}
                      onChange={(e) => handleLoanChange(idx, 'name', e.target.value)}
                      className="ui-input text-xs py-1 px-2.5 flex-1 max-w-[220px]"
                      placeholder="Lender Name"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ToolFieldGroup label="Principal Amount" htmlFor={`${idPrefix}-p-${idx}`} unit={currency} error={errors[`p${idx}`]}>
                      <input
                        id={`${idPrefix}-p-${idx}`}
                        type="number"
                        min="0"
                        step="any"
                        value={loan.principalStr}
                        onChange={(e) => handleLoanChange(idx, 'principalStr', e.target.value)}
                        className="ui-input font-mono tabular-nums text-sm"
                        placeholder="25000"
                      />
                    </ToolFieldGroup>

                    <ToolFieldGroup label="Annual Interest Rate (APR)" htmlFor={`${idPrefix}-r-${idx}`} unit="%" error={errors[`r${idx}`]}>
                      <input
                        id={`${idPrefix}-r-${idx}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={loan.aprStr}
                        onChange={(e) => handleLoanChange(idx, 'aprStr', e.target.value)}
                        className="ui-input font-mono tabular-nums text-sm"
                        placeholder="6.5"
                      />
                    </ToolFieldGroup>

                    <ToolFieldGroup label="Loan Term (Years)" htmlFor={`${idPrefix}-t-${idx}`} unit="yrs" error={errors[`t${idx}`]}>
                      <input
                        id={`${idPrefix}-t-${idx}`}
                        type="number"
                        min="1"
                        max="40"
                        step="1"
                        value={loan.termYearsStr}
                        onChange={(e) => handleLoanChange(idx, 'termYearsStr', e.target.value)}
                        className="ui-input font-mono tabular-nums text-sm"
                        placeholder="5"
                      />
                    </ToolFieldGroup>

                    <ToolFieldGroup label="Upfront Origination Fees" htmlFor={`${idPrefix}-f-${idx}`} unit={currency} error={errors[`f${idx}`]}>
                      <input
                        id={`${idPrefix}-f-${idx}`}
                        type="number"
                        min="0"
                        step="any"
                        value={loan.feeStr}
                        onChange={(e) => handleLoanChange(idx, 'feeStr', e.target.value)}
                        className="ui-input font-mono tabular-nums text-sm"
                        placeholder="150"
                      />
                    </ToolFieldGroup>
                  </div>
                </div>
              ))}
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            state={hasErrors ? 'error' : isEmpty ? 'empty' : 'ready'}
            errorTitle="Please correct input errors"
            errorMessage="Ensure all principal amounts, interest rates, and loan terms are valid numbers."
            emptyTitle="Enter loan offers to compare"
            emptyDescription="Fill in the principal, interest rate, and term for at least two loan offers."
          >
            <div data-custom-pdf-export="true" className="space-y-6">
              {bestLoan && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-900 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Lowest Total Cost Option
                    </span>
                    <h3 className="text-base sm:text-lg font-bold break-words">{bestLoan.name}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs text-text-secondary block">Total Cost</span>
                    <div className="text-base sm:text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatWhole(bestLoan.totalCost)}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {results.map((res, i) => (
                  <div key={i} className={`p-4 rounded-xl border ${bestLoan?.name === res.name ? 'border-accent bg-surface-selected/30 shadow-sm' : 'border-border-subtle bg-surface-secondary'} space-y-3`}>
                    <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2">
                      <span className="font-bold text-sm text-text-primary break-words flex-1">{res.name}</span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-hover shrink-0 tabular-nums">
                        {res.apr}% APR
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-text-secondary">Monthly Payment</span>
                        <span className="font-mono font-bold text-text-primary tabular-nums whitespace-nowrap">{formatWhole(res.monthlyPayment)}</span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-text-secondary">Total Interest</span>
                        <span className="font-mono text-text-primary tabular-nums whitespace-nowrap">{formatWhole(res.totalInterest)}</span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-text-secondary">Origination Fees</span>
                        <span className="font-mono text-text-primary tabular-nums whitespace-nowrap">{formatWhole(res.fee)}</span>
                      </div>
                      <div className="flex justify-between items-center gap-2 border-t border-border-subtle pt-2 font-semibold">
                        <span className="text-text-primary">Total Borrowing Cost</span>
                        <span className="font-mono text-accent tabular-nums whitespace-nowrap">{formatWhole(res.totalCost)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ToolMetricTile
                  label="Lowest Monthly Payment"
                  value={formatWhole(Math.min(...results.map(r => r.monthlyPayment)))}
                  hint="Best monthly cash flow"
                />
                <ToolMetricTile
                  label="Max Cost Difference"
                  value={formatWhole(Math.max(...results.map(r => r.totalCost)) - Math.min(...results.map(r => r.totalCost)))}
                  hint="Between cheapest & most expensive"
                />
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Detailed Breakdown</h4>
                <ToolBreakdownList
                  items={results.map((res) => ({
                    label: `${res.name} (${res.years} yrs, ${res.apr}%)`,
                    value: `${formatWhole(res.monthlyPayment)}/mo | Total: ${formatWhole(res.totalCost)}`
                  }))}
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <ExportPdfButton documentTitle="Glovotools Loan Comparison Report" />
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

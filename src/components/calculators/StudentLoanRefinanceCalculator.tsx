import { useState } from 'react';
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

export default function StudentLoanRefinanceCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [currentBalance, setCurrentBalance] = useState<string>('45000');
  const [currentApr, setCurrentApr] = useState<string>('6.8');
  const [remainingYears, setRemainingYears] = useState<string>('10');
  const [newApr, setNewApr] = useState<string>('4.9');
  const [newYears, setNewYears] = useState<string>('10');
  const [refiFees, setRefiFees] = useState<string>('250');

  const handleReset = () => {
    setCurrentBalance('45000');
    setCurrentApr('6.8');
    setRemainingYears('10');
    setNewApr('4.9');
    setNewYears('10');
    setRefiFees('250');
  };

  const handleClear = () => {
    setCurrentBalance('');
    setCurrentApr('');
    setRemainingYears('');
    setNewApr('');
    setNewYears('');
    setRefiFees('');
  };

  const bal = Number(currentBalance) || 0;
  const cApr = Number(currentApr) || 0;
  const cYrs = Number(remainingYears) || 1;
  const nApr = Number(newApr) || 0;
  const nYrs = Number(newYears) || 1;
  const fees = Number(refiFees) || 0;

  const cMonths = Math.round(cYrs * 12);
  const cMonthlyRate = cApr / 100 / 12;
  const currentMonthlyPayment = cMonthlyRate === 0
    ? (cMonths > 0 ? bal / cMonths : 0)
    : (bal * cMonthlyRate * Math.pow(1 + cMonthlyRate, cMonths)) / (Math.pow(1 + cMonthlyRate, cMonths) - 1);

  const currentTotalCost = currentMonthlyPayment * cMonths;
  const currentTotalInterest = Math.max(0, currentTotalCost - bal);

  const nMonths = Math.round(nYrs * 12);
  const nMonthlyRate = nApr / 100 / 12;
  const newMonthlyPayment = nMonthlyRate === 0
    ? (nMonths > 0 ? bal / nMonths : 0)
    : (bal * nMonthlyRate * Math.pow(1 + nMonthlyRate, nMonths)) / (Math.pow(1 + nMonthlyRate, nMonths) - 1);

  const newTotalPayments = newMonthlyPayment * nMonths;
  const newTotalInterest = Math.max(0, newTotalPayments - bal);
  const newTotalCost = newTotalPayments + fees;

  const monthlySavings = currentMonthlyPayment - newMonthlyPayment;
  const netSavings = currentTotalCost - newTotalCost;
  const breakEvenMonths = monthlySavings > 0 ? fees / monthlySavings : 0;

  const breakdownItems = [
    { label: 'Current Loan Balance', value: formatWhole(bal) },
    { label: 'Current Monthly Payment', value: formatWhole(currentMonthlyPayment) },
    { label: 'Current Remaining Interest', value: formatWhole(currentTotalInterest) },
    { label: 'Current Total Remaining Cost', value: formatWhole(currentTotalCost) },
    { label: 'New Refinance Monthly Payment', value: formatWhole(newMonthlyPayment), highlight: true },
    { label: 'New Total Interest Paid', value: formatWhole(newTotalInterest) },
    { label: 'Refinance Fees', value: formatWhole(fees) },
    { label: 'New Total Refinance Cost', value: formatWhole(newTotalCost) },
    { label: 'Monthly Payment Difference', value: `${monthlySavings >= 0 ? 'Save' : 'Cost'} ${formatWhole(Math.abs(monthlySavings))}/mo` },
    { label: 'Net Lifetime Savings', value: `${netSavings >= 0 ? 'Save' : 'Cost'} ${formatWhole(Math.abs(netSavings))}`, highlight: true }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="Student Loan Refinance Calculator"
            subtitle="Compare your existing student loan obligations against a new refinancing offer to evaluate monthly savings, total interest, and break-even timelines."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Current Loan Details</h3>
              <ToolFieldGroup label="Outstanding Loan Balance ($)" htmlFor="sl-bal">
                <input
                  id="sl-bal"
                  type="number"
                  value={currentBalance}
                  onChange={(e) => setCurrentBalance(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="500"
                />
              </ToolFieldGroup>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Current Interest Rate (%)" htmlFor="sl-capr">
                  <input
                    id="sl-capr"
                    type="number"
                    value={currentApr}
                    onChange={(e) => setCurrentApr(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="30"
                    step="0.1"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Remaining Term (Years)" htmlFor="sl-cyrs">
                  <input
                    id="sl-cyrs"
                    type="number"
                    value={remainingYears}
                    onChange={(e) => setRemainingYears(e.target.value)}
                    className="ui-input w-full"
                    min="1"
                    max="30"
                    step="1"
                  />
                </ToolFieldGroup>
              </div>

              <div className="pt-2 border-t border-border-subtle">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary pt-2">New Refinance Offer</h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="New Refinance APR (%)" htmlFor="sl-napr">
                  <input
                    id="sl-napr"
                    type="number"
                    value={newApr}
                    onChange={(e) => setNewApr(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="30"
                    step="0.1"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="New Term (Years)" htmlFor="sl-nyrs">
                  <input
                    id="sl-nyrs"
                    type="number"
                    value={newYears}
                    onChange={(e) => setNewYears(e.target.value)}
                    className="ui-input w-full"
                    min="1"
                    max="30"
                    step="1"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup label="Origination / Refinance Fees ($)" htmlFor="sl-fees">
                <input
                  id="sl-fees"
                  type="number"
                  value={refiFees}
                  onChange={(e) => setRefiFees(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="50"
                />
              </ToolFieldGroup>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            title="Student Loan Refinance Summary"
            primaryLabel="New Monthly Payment"
            primaryValue={formatWhole(newMonthlyPayment)}
            exportPdf={true}
          >
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <ToolMetricTile
                  label="Monthly Savings"
                  value={`${monthlySavings >= 0 ? '+' : ''}${formatWhole(monthlySavings)}/mo`}
                  hint={monthlySavings >= 0 ? 'Lower monthly payment' : 'Higher monthly payment'}
                />
                <ToolMetricTile
                  label="Net Lifetime Savings"
                  value={formatWhole(netSavings)}
                  hint={netSavings >= 0 ? 'Total net savings' : 'Additional borrowing cost'}
                  accent={netSavings >= 0}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolMetricTile
                  label="Current Payment"
                  value={formatWhole(currentMonthlyPayment)}
                  hint={`At ${cApr}% over ${cYrs} yrs`}
                />
                <ToolMetricTile
                  label="Break-Even Period"
                  value={breakEvenMonths > 0 ? `${breakEvenMonths.toFixed(1)} months` : 'Immediate'}
                  hint="To recover refi fees"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <span className="font-semibold block">Federal Student Loan Protection Warning:</span>
                <p className="leading-relaxed">
                  Refinancing federal student loans into a private loan means forfeiting federal borrower benefits, income-driven repayment plans, and public service loan forgiveness (PSLF) programs.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">Refinance Comparison Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

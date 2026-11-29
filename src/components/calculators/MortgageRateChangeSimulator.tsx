import { useMemo, useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { CalculationExecutor } from '../../engine/CalculationExecutor.ts';
import { MORTGAGE_RATE_CHANGE_CONTRACT } from '../../engine/contracts/mortgageRateChangeContract.ts';
import { MortgageRateChangeComparisonResult } from '../../engine/mortgage/mortgageRateChangeEngine.ts';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function MortgageRateChangeSimulator() {
  const { formatCurrency } = useCurrency();

  const [principal, setPrincipal] = useState<string>('250000');
  const [currentRate, setCurrentRate] = useState<string>('7.0');
  const [proposedRate, setProposedRate] = useState<string>('5.5');
  const [remainingYears, setRemainingYears] = useState<string>('25');
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  const parsedPrincipal = Number(principal);
  const parsedCurrentRate = Number(currentRate);
  const parsedProposedRate = Number(proposedRate);
  const parsedRemainingYears = Number(remainingYears);

  const executionResult = useMemo(() => {
    return CalculationExecutor.execute<
      { principal: number; currentRate: number; proposedRate: number; remainingYears: number },
      MortgageRateChangeComparisonResult
    >(MORTGAGE_RATE_CHANGE_CONTRACT.id, {
      principal: parsedPrincipal,
      currentRate: parsedCurrentRate,
      proposedRate: parsedProposedRate,
      remainingYears: parsedRemainingYears
    });
  }, [parsedPrincipal, parsedCurrentRate, parsedProposedRate, parsedRemainingYears]);

  const result = executionResult.success ? executionResult.data : null;
  const errors = executionResult.errors ?? [];

  const isSavings = result ? result.monthlyPaymentDifference > 0 : false;
  const isIncrease = result ? result.monthlyPaymentDifference < 0 : false;

  return (
    <ToolSplitWorkspace
      inputs={
        <ToolInputPanel title="Mortgage Rate Change Parameters">
          <ToolFieldGroup label="Remaining Mortgage Principal ($)">
            <input
              type="number"
              value={principal}
              onChange={(e) => setPrincipal(e.target.value)}
              className="w-full bg-card-bg border border-border rounded-xl px-3.5 py-2.5 text-sm text-text-primary font-mono"
              step="1000"
              min="0"
            />
          </ToolFieldGroup>

          <ToolFieldGroup label="Current Annual Interest Rate (%)">
            <input
              type="number"
              value={currentRate}
              onChange={(e) => setCurrentRate(e.target.value)}
              className="w-full bg-card-bg border border-border rounded-xl px-3.5 py-2.5 text-sm text-text-primary font-mono"
              step="0.1"
              min="0"
              max="50"
            />
          </ToolFieldGroup>

          <ToolFieldGroup label="Proposed New Annual Interest Rate (%)">
            <input
              type="number"
              value={proposedRate}
              onChange={(e) => setProposedRate(e.target.value)}
              className="w-full bg-card-bg border border-border rounded-xl px-3.5 py-2.5 text-sm text-text-primary font-mono"
              step="0.1"
              min="0"
              max="50"
            />
          </ToolFieldGroup>

          <ToolFieldGroup label="Remaining Loan Term (Years)">
            <input
              type="number"
              value={remainingYears}
              onChange={(e) => setRemainingYears(e.target.value)}
              className="w-full bg-card-bg border border-border rounded-xl px-3.5 py-2.5 text-sm text-text-primary font-mono"
              step="1"
              min="1"
              max="50"
            />
          </ToolFieldGroup>

          <div className="bg-hover-bg/50 border border-border rounded-xl p-3 text-xs text-text-secondary space-y-1.5">
            <div className="font-semibold text-text-primary">Mortgage Rate Change Simulator Note:</div>
            <p>
              Compares monthly principal & interest (P&I) payments and total remaining interest under your current note rate versus a proposed alternative rate over the exact remaining loan term.
            </p>
          </div>
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          state={!result && errors.length > 0 ? 'error' : !result ? 'empty' : 'ready'}
          title="Rate Change Comparison & Savings Summary"
          copyText={
            result
              ? `Monthly Payment Difference: ${formatCurrency(Math.abs(result.monthlyPaymentDifference))} (${isSavings ? 'Savings' : 'Increase'}) | Total Interest Savings: ${formatCurrency(result.interestSavings)}`
              : undefined
          }
        >
          {errors.length > 0 && !result && (
            <div className="bg-status-error/10 border border-status-error/30 rounded-xl p-4 text-sm text-status-error space-y-2">
              <div className="font-semibold">Please correct the following input errors:</div>
              <ul className="list-disc list-inside space-y-1 font-mono text-xs">
                {errors.map((err, idx) => (
                  <li key={idx}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {result && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ToolMetricTile
                  label={isSavings ? 'Monthly Payment Savings' : isIncrease ? 'Monthly Payment Increase' : 'Monthly Payment Change'}
                  value={formatCurrency(Math.abs(result.monthlyPaymentDifference))}
                  hint={isSavings ? `Annual savings: ${formatCurrency(result.annualSavings)}` : 'Proposed rate increases monthly commitments'}
                  accent={isSavings}
                />
                <ToolMetricTile
                  label="Total Interest Savings"
                  value={formatCurrency(result.interestSavings)}
                  hint={`Current interest: ${formatCurrency(result.currentTotalInterest)} | Proposed: ${formatCurrency(result.proposedTotalInterest)}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Current Monthly P&I</div>
                  <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(result.currentMonthlyPayment)}/mo</div>
                </div>
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Proposed Monthly P&I</div>
                  <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(result.proposedMonthlyPayment)}/mo</div>
                </div>
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Payment Change</div>
                  <div className={`text-sm font-bold mt-1 ${isSavings ? 'text-status-success' : isIncrease ? 'text-status-error' : 'text-text-primary'}`}>
                    {result.percentPaymentChange > 0 ? `-${result.percentPaymentChange}%` : `${result.percentPaymentChange}%`}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">Scenario Comparison Breakdown</h4>
                <ToolBreakdownList
                  items={[
                    { label: 'Current Monthly Payment', value: formatCurrency(result.currentMonthlyPayment) },
                    { label: 'Proposed Monthly Payment', value: formatCurrency(result.proposedMonthlyPayment), highlight: true },
                    { label: 'Monthly Payment Difference', value: formatCurrency(Math.abs(result.monthlyPaymentDifference)), highlight: true },
                    { label: 'Current Total Remaining Interest', value: formatCurrency(result.currentTotalInterest) },
                    { label: 'Proposed Total Remaining Interest', value: formatCurrency(result.proposedTotalInterest) },
                    { label: 'Total Interest Savings', value: formatCurrency(result.interestSavings), highlight: true },
                    { label: 'Remaining Amortization Horizon', value: `${result.remainingMonths} months (${(result.remainingMonths / 12).toFixed(1)} years)` }
                  ]}
                />
              </div>

              <div className="pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowSchedule(!showSchedule)}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold border border-border text-text-primary hover:bg-hover-bg transition-colors cursor-pointer"
                >
                  {showSchedule ? 'Hide Amortization Schedules' : 'View Sample Amortization Schedules (First 12 Months)'}
                </button>

                {showSchedule && (
                  <div className="mt-4 space-y-4 max-h-72 overflow-y-auto border border-border rounded-xl p-3 bg-card-bg text-xs">
                    <div>
                      <div className="font-bold text-text-primary mb-1">Current Rate Schedule Sample (First 12 Months):</div>
                      <table className="w-full text-left font-mono">
                        <thead>
                          <tr className="border-b border-border text-text-secondary">
                            <th className="pb-1">Mo</th>
                            <th className="pb-1">Payment</th>
                            <th className="pb-1">Principal</th>
                            <th className="pb-1">Interest</th>
                            <th className="pb-1">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {result.amortizationCurrent.slice(0, 12).map((row) => (
                            <tr key={row.period}>
                              <td className="py-1">#{row.period}</td>
                              <td className="py-1">{formatCurrency(row.payment)}</td>
                              <td className="py-1">{formatCurrency(row.principal)}</td>
                              <td className="py-1">{formatCurrency(row.interest)}</td>
                              <td className="py-1">{formatCurrency(row.balance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="pt-3 border-t border-border-subtle">
                      <div className="font-bold text-text-primary mb-1">Proposed Rate Schedule Sample (First 12 Months):</div>
                      <table className="w-full text-left font-mono">
                        <thead>
                          <tr className="border-b border-border text-text-secondary">
                            <th className="pb-1">Mo</th>
                            <th className="pb-1">Payment</th>
                            <th className="pb-1">Principal</th>
                            <th className="pb-1">Interest</th>
                            <th className="pb-1">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {result.amortizationProposed.slice(0, 12).map((row) => (
                            <tr key={row.period}>
                              <td className="py-1">#{row.period}</td>
                              <td className="py-1">{formatCurrency(row.payment)}</td>
                              <td className="py-1">{formatCurrency(row.principal)}</td>
                              <td className="py-1">{formatCurrency(row.interest)}</td>
                              <td className="py-1">{formatCurrency(row.balance)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </ToolResultsPanel>
      }
    />
  );
}

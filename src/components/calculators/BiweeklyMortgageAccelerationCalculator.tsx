import { useMemo, useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { CalculationExecutor } from '../../engine/CalculationExecutor.ts';
import { BIWEEKLY_MORTGAGE_CONTRACT } from '../../engine/contracts/biweeklyMortgageContract.ts';
import { BiweeklyComparisonResult } from '../../engine/mortgage/biweeklyMortgageEngine.ts';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function BiweeklyMortgageAccelerationCalculator() {
  const { formatCurrency } = useCurrency();

  const [principal, setPrincipal] = useState<string>('300000');
  const [annualRate, setAnnualRate] = useState<string>('6.0');
  const [remainingYears, setRemainingYears] = useState<string>('30');
  const [showSchedule, setShowSchedule] = useState<boolean>(false);

  const parsedPrincipal = Number(principal);
  const parsedRate = Number(annualRate);
  const parsedYears = Number(remainingYears);

  const executionResult = useMemo(() => {
    return CalculationExecutor.execute<
      { principal: number; annualRate: number; remainingYears: number },
      BiweeklyComparisonResult
    >(BIWEEKLY_MORTGAGE_CONTRACT.id, {
      principal: parsedPrincipal,
      annualRate: parsedRate,
      remainingYears: parsedYears
    });
  }, [parsedPrincipal, parsedRate, parsedYears]);

  const result = executionResult.success ? executionResult.data : null;
  const errors = executionResult.errors ?? [];

  const interestReductionPct =
    result && result.standardTotalInterest > 0
      ? `${((result.interestSaved / result.standardTotalInterest) * 100).toFixed(1)}% Saved`
      : '0.0% (0% APR)';

  return (
    <ToolSplitWorkspace
      inputs={
        <ToolInputPanel title="Mortgage & Acceleration Parameters">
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

          <ToolFieldGroup label="Annual Interest Rate (%)">
            <input
              type="number"
              value={annualRate}
              onChange={(e) => setAnnualRate(e.target.value)}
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
            <div className="font-semibold text-text-primary">Biweekly Payment Model Note:</div>
            <p>
              True biweekly payments equal half your monthly payment paid every 2 weeks (26 half-payments per year = 13 full monthly payments), accelerating principal amortization and shortening loan payoff.
            </p>
          </div>
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          state={!result && errors.length > 0 ? 'error' : !result ? 'empty' : 'ready'}
          title="Biweekly Acceleration & Savings Summary"
          copyText={
            result
              ? `Total Interest Saved: ${formatCurrency(result.interestSaved)} | Time Saved: ${result.yearsSaved} years | Biweekly Payoff: ${result.biweeklyPayoffPeriods} periods (~${(result.biweeklyPayoffMonths / 12).toFixed(1)} years)`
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
                  label="Total Interest Saved"
                  value={formatCurrency(result.interestSaved)}
                  hint={`Equivalent to shortening loan by ${result.yearsSaved} years`}
                  accent
                />
                <ToolMetricTile
                  label="New Payoff Time (Biweekly)"
                  value={`${(result.biweeklyPayoffMonths / 12).toFixed(1)} Years`}
                  hint={`Standard payoff: ${(result.standardPayoffMonths / 12).toFixed(1)} Years`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Standard Monthly P&I</div>
                  <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(result.standardMonthlyPayment)}/mo</div>
                </div>
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Biweekly Half-Payment</div>
                  <div className="text-sm font-bold text-text-primary mt-1">{formatCurrency(result.biweeklyHalfPayment)}/bw</div>
                </div>
                <div className="bg-card-bg border border-border rounded-xl p-3 text-center">
                  <div className="text-xs text-text-secondary">Interest Reduction</div>
                  <div className="text-sm font-bold text-status-success mt-1">
                    {interestReductionPct}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">Scenario Comparison Breakdown</h4>
                <ToolBreakdownList
                  items={[
                    { label: 'Standard Monthly Total Interest', value: formatCurrency(result.standardTotalInterest) },
                    { label: 'Biweekly Accelerated Total Interest', value: formatCurrency(result.biweeklyTotalInterest), highlight: true },
                    { label: 'Total Interest Savings', value: formatCurrency(result.interestSaved), highlight: true },
                    { label: 'Standard Payoff Duration', value: `${result.standardPayoffMonths} months (${(result.standardPayoffMonths / 12).toFixed(1)} years)` },
                    {
                      label: 'Biweekly Payoff Duration',
                      value: `${result.biweeklyPayoffPeriods} periods (~${Math.round(result.biweeklyPayoffPeriods * 2)} weeks / ${result.biweeklyPayoffMonths} months / ~${(result.biweeklyPayoffMonths / 12).toFixed(1)} years)`
                    }
                  ]}
                />
              </div>

              <div className="pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowSchedule(!showSchedule)}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold border border-border text-text-primary hover:bg-hover-bg transition-colors cursor-pointer"
                >
                  {showSchedule ? 'Hide Amortization Schedule' : 'View Sample Amortization Schedule (First Year)'}
                </button>

                {showSchedule && (
                  <div className="mt-4 space-y-3 overflow-x-auto max-h-64 border border-border rounded-xl p-3 bg-card-bg text-xs">
                    <div className="font-bold text-text-primary mb-2">First Year Biweekly Schedule Sample (First 26 Periods):</div>
                    <table className="w-full text-left font-mono">
                      <thead>
                        <tr className="border-b border-border text-text-secondary">
                          <th className="pb-1.5">Period</th>
                          <th className="pb-1.5">Payment</th>
                          <th className="pb-1.5">Principal</th>
                          <th className="pb-1.5">Interest</th>
                          <th className="pb-1.5">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {result.amortizationBiweekly.slice(0, 26).map((row) => (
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
                )}
              </div>
            </div>
          )}
        </ToolResultsPanel>
      }
    />
  );
}

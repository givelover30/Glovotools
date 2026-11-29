import { useEffect, useMemo, useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { CalculationExecutor } from '../../engine/CalculationExecutor.ts';
import { MBS_CPR_PSA_CONTRACT } from '../../engine/contracts/mbsCprPsaContract.ts';
import {
  MbsCprPsaInput,
  MbsCprPsaResult
} from '../../engine/mortgage/mbsCprPsaEngine.ts';
import { PrecisionEngine } from '../../engine/PrecisionEngine.ts';
import { CalculationHistoryService } from '../../services/CalculationHistoryService.ts';
import { Copy, Check } from 'lucide-react';
import ExportPdfButton from '../common/ExportPdfButton.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import {
  ToolAdvancedToggle,
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolPresetBar,
  ToolResultsPanel,
  ToolSegmentedControl,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export const MBS_CPR_PSA_LOCALIZATION_KEYS: Record<string, string> = {
  'mbs.inputs.title': 'Mortgage Pool & Prepayment Parameters',
  'mbs.inputs.subtitle': 'Model gross borrower pool cash flows under standard PSA/CPR/SMM prepayment speeds',
  'mbs.inputs.originalBalance': 'Original Mortgage Pool Balance',
  'mbs.inputs.originalBalanceHint': 'Initial aggregate unpaid principal balance (UPB) of the mortgage pool.',
  'mbs.inputs.wac': 'Weighted Average Coupon (WAC)',
  'mbs.inputs.wacHint': 'WAC is the pool’s gross weighted average borrower mortgage rate, not necessarily the investor’s net pass-through yield (which excludes servicing and guarantee fees).',
  'mbs.inputs.wam': 'Weighted Average Maturity (WAM)',
  'mbs.inputs.wamHint': 'Remaining contractual loan term in months (e.g., 360 months = 30.0 years).',
  'mbs.inputs.psaSpeed': 'PSA Prepayment Speed',
  'mbs.inputs.psaSpeedHint': '100% PSA ramps linearly from 0.2% CPR in Month 1 to 6.0% CPR at Month 30, then remains 6.0% CPR.',
  'mbs.inputs.advancedToggle': 'Seasoning & Model Assumptions',
  'mbs.inputs.initialSeasoning': 'Initial Pool Seasoning (Pool Age)',
  'mbs.inputs.initialSeasoningHint': 'Prior pool age in months before simulation Month 1 (0 = newly originated pool).',
  'mbs.assumptions.title': 'Explicit Model Assumptions',
  'mbs.assumptions.servicing': 'Servicing & Guarantee Spread: 0.00% (models gross borrower pool interest and principal cash flows).',
  'mbs.assumptions.delay': 'Payment Delay: 0 days; Monthly Compounding (WAC / 12).',
  'mbs.assumptions.reamort': 'Pool Re-amortization: Contractual scheduled payment scales proportionally with surviving pool balance each month.',
  'mbs.results.title': 'MBS Cash-Flow & Prepayment Analysis',
  'mbs.results.primaryLabel': 'Weighted Average Life (WAL)',
  'mbs.results.primaryHint': 'Principal-weighted average time to receipt of total principal (scheduled principal + unscheduled prepayments combined).',
  'mbs.results.totalInterest': 'Total Interest Collected',
  'mbs.results.cumulativePrepayments': 'Cumulative Prepayments',
  'mbs.results.totalPrincipal': 'Total Principal Returned',
  'mbs.results.totalCashFlows': 'Total Pool Cash Flows',
  'mbs.results.cprSmmHeader': 'CPR & SMM Prepayment Ramp Checkpoints',
  'mbs.results.breakdownHeader': 'Pool Cash-Flow Summary',
  'mbs.comparison.title': 'PSA Prepayment Speed Scenario Comparison',
  'mbs.comparison.subtitle': 'All scenarios hold original pool balance, WAC, WAM, and initial seasoning constant. Faster PSA speeds return principal earlier, shorten WAL, and reduce cumulative interest collected because less principal remains outstanding.',
  'mbs.schedule.title': 'Monthly Amortization & Prepayment Schedule',
  'mbs.schedule.subtitle': 'Distinguishes contractual scheduled principal amortization from unscheduled SMM prepayments.',
  'mbs.glossary.title': 'MBS Prepayment & Cash-Flow Terminology'
};

type ScheduleViewMode = 'ramp' | 'all' | 'annual';

const DEFAULT_VALUES = {
  originalBalance: '100000000',
  wac: '6.0',
  wamMonths: '360',
  psaSpeed: '100',
  initialSeasoningMonths: '0'
};

export default function MbsCprPsaCalculator() {
  const { currency, currencyMeta, formatCurrency } = useCurrency();

  const [originalBalance, setOriginalBalance] = useState<string>(DEFAULT_VALUES.originalBalance);
  const [wac, setWac] = useState<string>(DEFAULT_VALUES.wac);
  const [wamMonths, setWamMonths] = useState<string>(DEFAULT_VALUES.wamMonths);
  const [psaSpeed, setPsaSpeed] = useState<string>(DEFAULT_VALUES.psaSpeed);
  const [initialSeasoningMonths, setInitialSeasoningMonths] = useState<string>(
    DEFAULT_VALUES.initialSeasoningMonths
  );
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [scheduleView, setScheduleView] = useState<ScheduleViewMode>('ramp');
  const [copiedResults, setCopiedResults] = useState<boolean>(false);

  const handleCopyResults = () => {
    if (!result) return;
    const text =
      `MBS Pool & Prepayment Analysis\n` +
      `----------------------------------------\n` +
      `Original Pool Balance: ${formatCurrency(result.originalBalance)}\n` +
      `Weighted Average Coupon (WAC): ${result.wac}%\n` +
      `Weighted Average Maturity (WAM): ${result.wamMonths} months\n` +
      `PSA Prepayment Speed: ${result.psaSpeed}%\n` +
      `Initial Pool Seasoning: ${result.initialSeasoningMonths} months\n\n` +
      `RESULTS KPI SUMMARY:\n` +
      `- Weighted Average Life (WAL): ${result.weightedAverageLifeYears.toFixed(2)} years (Payoff Month ${result.finalPayoffMonth})\n` +
      `- Total Interest Collected: ${formatCurrency(result.totalInterestCollected)}\n` +
      `- Cumulative Prepayments: ${formatCurrency(result.totalPrepayments)}\n` +
      `- Total Principal Returned: ${formatCurrency(result.totalPrincipalReturned)}\n` +
      `- Total Pool Cash Flows: ${formatCurrency(result.totalCashFlows)}\n\n` +
      `CALCULATION BREAKDOWN:\n` +
      `- Original Mortgage Pool Balance: ${formatCurrency(result.originalBalance)}\n` +
      `- Month 1 Scheduled P&I Payment: ${formatCurrency(result.initialScheduledPayment)}\n` +
      `- Total Scheduled Principal Amortization: ${formatCurrency(result.totalScheduledPrincipal)}\n` +
      `- Total Unscheduled Prepayments: ${formatCurrency(result.totalPrepayments)}\n` +
      `- Total Principal Returned: ${formatCurrency(result.totalPrincipalReturned)}\n` +
      `- Total Gross Interest Collected: ${formatCurrency(result.totalInterestCollected)}\n` +
      `- Final Pool Payoff Month: Month ${result.finalPayoffMonth} of ${result.wamMonths}\n` +
      `- Average Annual CPR: ${result.averageAnnualCprPct.toFixed(4)}%`;

    navigator.clipboard?.writeText(text);
    setCopiedResults(true);
    window.setTimeout(() => setCopiedResults(false), 2000);
  };

  const rawInputs = useMemo(() => {
    const parseNum = (val: string) => (val.trim() === '' ? '' : Number(val));
    return {
      originalBalance: parseNum(originalBalance),
      wac: parseNum(wac),
      wamMonths: parseNum(wamMonths),
      psaSpeed: parseNum(psaSpeed),
      initialSeasoningMonths:
        initialSeasoningMonths.trim() === '' ? 0 : Number(initialSeasoningMonths)
    };
  }, [originalBalance, wac, wamMonths, psaSpeed, initialSeasoningMonths]);

  const executionResult = useMemo(() => {
    return CalculationExecutor.execute<MbsCprPsaInput, MbsCprPsaResult>(
      MBS_CPR_PSA_CONTRACT.id,
      rawInputs
    );
  }, [rawInputs]);

  const result = executionResult.success ? executionResult.data ?? null : null;
  const errors = executionResult.errors ?? [];

  const fieldErrors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const err of errors) {
      if (err.field && !map[err.field]) {
        map[err.field] = err.message;
      }
    }
    return map;
  }, [errors]);

  useEffect(() => {
    if (!executionResult.success || !executionResult.formatted?.primary || !result) return;
    const timer = setTimeout(() => {
      try {
        CalculationHistoryService.addRecord({
          calculatorId: MBS_CPR_PSA_CONTRACT.id,
          calculatorName: MBS_CPR_PSA_CONTRACT.name,
          inputs: rawInputs,
          primaryResult: {
            label: executionResult.formatted!.primary.label,
            value: executionResult.formatted!.primary.value
          }
        });
        window.dispatchEvent(new Event('calctools:history-updated'));
      } catch {
        // Ignore storage unavailability
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [executionResult, rawInputs, result]);

  const handleReset = () => {
    setOriginalBalance(DEFAULT_VALUES.originalBalance);
    setWac(DEFAULT_VALUES.wac);
    setWamMonths(DEFAULT_VALUES.wamMonths);
    setPsaSpeed(DEFAULT_VALUES.psaSpeed);
    setInitialSeasoningMonths(DEFAULT_VALUES.initialSeasoningMonths);
  };

  const handleClear = () => {
    setOriginalBalance('');
    setWac('');
    setWamMonths('');
    setPsaSpeed('');
    setInitialSeasoningMonths('0');
  };

  const annualScheduleRows = useMemo(() => {
    if (!result) return [];
    const years: Array<{
      year: number;
      startMonth: number;
      endMonth: number;
      avgCprPct: number;
      avgSmmPct: number;
      beginningBalance: number;
      interest: number;
      scheduledPrincipal: number;
      unscheduledPrepayment: number;
      totalPrincipal: number;
      endingBalance: number;
      cumulativePrepayments: number;
    }> = [];

    for (let i = 0; i < result.schedule.length; i += 12) {
      const slice = result.schedule.slice(i, i + 12);
      const yearNum = Math.floor(i / 12) + 1;
      const sumInterest = slice.reduce((acc, r) => acc + r.interest, 0);
      const sumSchedPrin = slice.reduce((acc, r) => acc + r.scheduledPrincipal, 0);
      const sumPrepay = slice.reduce((acc, r) => acc + r.unscheduledPrepayment, 0);
      const sumTotPrin = slice.reduce((acc, r) => acc + r.totalPrincipal, 0);
      const avgCpr = slice.reduce((acc, r) => acc + r.cprPct, 0) / slice.length;
      const avgSmm = slice.reduce((acc, r) => acc + r.smmPct, 0) / slice.length;
      const roundedSched = PrecisionEngine.roundFinancial(sumSchedPrin);
      const roundedPrepay = PrecisionEngine.roundFinancial(sumPrepay);
      const roundedTotPrin = PrecisionEngine.roundFinancial(roundedSched + roundedPrepay);
      years.push({
        year: yearNum,
        startMonth: slice[0].month,
        endMonth: slice[slice.length - 1].month,
        avgCprPct: avgCpr,
        avgSmmPct: avgSmm,
        beginningBalance: slice[0].beginningBalance,
        interest: PrecisionEngine.roundFinancial(sumInterest),
        scheduledPrincipal: roundedSched,
        unscheduledPrepayment: roundedPrepay,
        totalPrincipal: roundedTotPrin,
        endingBalance: slice[slice.length - 1].endingBalance,
        cumulativePrepayments: slice[slice.length - 1].cumulativePrepayments
      });
    }
    return years;
  }, [result]);

  const displayedMonthlyRows = useMemo(() => {
    if (!result) return [];
    if (scheduleView === 'ramp') {
      return result.schedule.slice(0, 36);
    }
    return result.schedule;
  }, [result, scheduleView]);

  const parsedWamNum = Number(wamMonths);
  const wamYearsDisplay =
    Number.isFinite(parsedWamNum) && parsedWamNum > 0
      ? `${(parsedWamNum / 12).toFixed(1)} years`
      : undefined;

  const allBlank =
    originalBalance.trim() === '' &&
    wac.trim() === '' &&
    wamMonths.trim() === '' &&
    psaSpeed.trim() === '';

  const resultsState: 'ready' | 'empty' | 'error' = allBlank
    ? 'empty'
    : !result && errors.length > 0
      ? 'error'
      : result
        ? 'ready'
        : 'empty';

  return (
    <ToolSplitWorkspace
      ratio="6-6"
      inputs={
        <ToolInputPanel
          title={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.title']}
          subtitle={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.subtitle']}
          onReset={handleReset}
          onClear={handleClear}
        >
          <ToolPresetBar
            label="Quick Pools:"
            presets={[
              {
                label: '100% PSA ($100M / 6% / 360m)',
                onSelect: () => {
                  setOriginalBalance('100000000');
                  setWac('6.0');
                  setWamMonths('360');
                  setPsaSpeed('100');
                  setInitialSeasoningMonths('0');
                }
              },
              {
                label: '0% PSA (No Prepay)',
                onSelect: () => {
                  setOriginalBalance('100000000');
                  setWac('6.0');
                  setWamMonths('360');
                  setPsaSpeed('0');
                  setInitialSeasoningMonths('0');
                }
              },
              {
                label: '150% PSA (Fast)',
                onSelect: () => {
                  setOriginalBalance('100000000');
                  setWac('6.0');
                  setWamMonths('360');
                  setPsaSpeed('150');
                  setInitialSeasoningMonths('0');
                }
              },
              {
                label: '15-Yr Seasoned (200% PSA)',
                onSelect: () => {
                  setOriginalBalance('100000000');
                  setWac('6.0');
                  setWamMonths('180');
                  setPsaSpeed('200');
                  setInitialSeasoningMonths('180');
                }
              }
            ]}
          />

          <ToolFieldGroup
            label={`${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.originalBalance']} (${currency})`}
            htmlFor="mbs-original-balance"
            hint={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.originalBalanceHint']}
            error={fieldErrors.originalBalance}
            required
          >
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-tertiary font-mono text-sm">
                {currencyMeta.symbol}
              </span>
              <input
                id="mbs-original-balance"
                type="number"
                value={originalBalance}
                onChange={(e) => setOriginalBalance(e.target.value)}
                className={`ui-input font-mono tabular-nums ${
                  currencyMeta.symbol.length >= 3
                    ? 'pl-11'
                    : currencyMeta.symbol.length === 2
                      ? 'pl-9'
                      : 'pl-7'
                } ${fieldErrors.originalBalance ? 'border-status-error' : ''}`}
                step="100000"
                min="0"
              />
            </div>
          </ToolFieldGroup>

          <ToolFieldGroup
            label={`${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.wac']} (%)`}
            htmlFor="mbs-wac"
            unit="Annual borrower rate"
            hint={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.wacHint']}
            error={fieldErrors.wac}
            required
          >
            <div className="relative">
              <input
                id="mbs-wac"
                type="number"
                value={wac}
                onChange={(e) => setWac(e.target.value)}
                className={`ui-input font-mono tabular-nums pr-10 ${
                  fieldErrors.wac ? 'border-status-error' : ''
                }`}
                step="0.125"
                min="0"
                max="100"
              />
              <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-tertiary font-mono text-xs">
                %
              </span>
            </div>
          </ToolFieldGroup>

          <ToolFieldGroup
            label={`${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.wam']} (Months)`}
            htmlFor="mbs-wam"
            unit={wamYearsDisplay}
            hint={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.wamHint']}
            error={fieldErrors.wamMonths}
            required
          >
            <div className="space-y-2">
              <div className="relative">
                <input
                  id="mbs-wam"
                  type="number"
                  value={wamMonths}
                  onChange={(e) => setWamMonths(e.target.value)}
                  className={`ui-input font-mono tabular-nums pr-16 ${
                    fieldErrors.wamMonths ? 'border-status-error' : ''
                  }`}
                  step="12"
                  min="1"
                  max="600"
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-tertiary font-mono text-xs">
                  months
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[120, 180, 240, 300, 360].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setWamMonths(String(m))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                      Number(wamMonths) === m
                        ? 'bg-accent text-white border-accent'
                        : 'border-border-main bg-surface-secondary/60 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {m}m ({m / 12}y)
                  </button>
                ))}
              </div>
            </div>
          </ToolFieldGroup>

          <ToolFieldGroup
            label={`${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.psaSpeed']} (%)`}
            htmlFor="mbs-psa-speed"
            unit="% of standard PSA"
            hint={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.psaSpeedHint']}
            error={fieldErrors.psaSpeed}
            required
          >
            <div className="space-y-2">
              <div className="relative">
                <input
                  id="mbs-psa-speed"
                  type="number"
                  value={psaSpeed}
                  onChange={(e) => setPsaSpeed(e.target.value)}
                  className={`ui-input font-mono tabular-nums pr-16 ${
                    fieldErrors.psaSpeed ? 'border-status-error' : ''
                  }`}
                  step="25"
                  min="0"
                  max="10000"
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-tertiary font-mono text-xs">
                  % PSA
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[0, 50, 100, 150, 200, 300].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => setPsaSpeed(String(speed))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                      Number(psaSpeed) === speed
                        ? 'bg-accent text-white border-accent'
                        : 'border-border-main bg-surface-secondary/60 text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {speed}% PSA
                  </button>
                ))}
              </div>
            </div>
          </ToolFieldGroup>

          <ToolAdvancedToggle
            label={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.advancedToggle']}
            isOpen={showAdvanced}
            onToggle={() => setShowAdvanced(!showAdvanced)}
          >
            <ToolFieldGroup
              label={`${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.initialSeasoning']} (Months)`}
              htmlFor="mbs-initial-seasoning"
              unit="0 = unseasoned"
              hint={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.inputs.initialSeasoningHint']}
              error={fieldErrors.initialSeasoningMonths}
            >
              <div className="relative">
                <input
                  id="mbs-initial-seasoning"
                  type="number"
                  value={initialSeasoningMonths}
                  onChange={(e) => setInitialSeasoningMonths(e.target.value)}
                  className={`ui-input font-mono tabular-nums pr-16 ${
                    fieldErrors.initialSeasoningMonths ? 'border-status-error' : ''
                  }`}
                  step="1"
                  min="0"
                  max="600"
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-tertiary font-mono text-xs">
                  months
                </span>
              </div>
            </ToolFieldGroup>

            <div className="rounded-xl border border-border-subtle bg-surface-secondary/60 p-3 text-xs text-text-secondary space-y-1">
              <div className="font-semibold text-text-primary">
                {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.assumptions.title']}
              </div>
              <p>{MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.assumptions.servicing']}</p>
              <p>{MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.assumptions.delay']}</p>
              <p>{MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.assumptions.reamort']}</p>
            </div>
          </ToolAdvancedToggle>
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          state={resultsState}
          title=""
          printable={false}
          exportPdf={false}
          topActions={
            result ? (
              <div className="no-print flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] dark:border-blue-800 dark:bg-blue-950/40">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-200">
                  RESULTS ACTIONS
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyResults}
                    className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface text-text-primary hover:bg-[#2563EB] hover:text-white border border-border-main hover:border-[#2563EB] transition-colors duration-200 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    {copiedResults ? <Check className="w-3.5 h-3.5 text-status-success group-hover:text-white transition-colors duration-200" /> : <Copy className="w-3.5 h-3.5 text-text-secondary group-hover:text-white transition-colors duration-200" />}
                    <span>{copiedResults ? 'Copied Results!' : 'Copy Results'}</span>
                  </button>
                  <ExportPdfButton scope="workspace" />
                  <PrintResultButton scope="workspace" />
                </div>
              </div>
            ) : undefined
          }
          errorTitle="Invalid MBS Pool Parameters"
          errorMessage={errors[0]?.message || 'Please review the highlighted input parameters.'}
          primaryColorVariant="blue"
          primaryLabel={result ? MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.primaryLabel'] : undefined}
          primaryValue={result ? `${result.weightedAverageLifeYears.toFixed(2)} years` : undefined}
          primaryUnit={result ? `(${result.psaSpeed}% PSA)` : undefined}
          primarySubtext={
            result
              ? `Final Payoff: Month ${result.finalPayoffMonth} (${(result.finalPayoffMonth / 12).toFixed(1)} yrs). ${MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.primaryHint']}`
              : undefined
          }
          copyText={
            result
              ? `MBS Pool (${result.psaSpeed}% PSA, ${result.wac}% WAC, ${result.wamMonths}m WAM) | WAL: ${result.weightedAverageLifeYears.toFixed(2)} yrs | Terminal CPR: ${result.terminalCprPct.toFixed(2)}% | Terminal SMM: ${result.terminalSmmPct.toFixed(4)}% | Total Interest: ${formatCurrency(result.totalInterestCollected)} | Cumulative Prepayments: ${formatCurrency(result.totalPrepayments)}`
              : undefined
          }
        >
          {errors.length > 1 && resultsState === 'error' && (
            <ul className="list-disc list-inside text-xs text-status-error space-y-1 font-mono">
              {errors.map((err, idx) => (
                <li key={idx}>{err.message}</li>
              ))}
            </ul>
          )}

          {result && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ToolMetricTile
                  label={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.totalInterest']}
                  value={formatCurrency(result.totalInterestCollected)}
                  hint={`Gross borrower coupon @ ${result.wac}% WAC`}
                  colorVariant="green"
                />
                <ToolMetricTile
                  label={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.cumulativePrepayments']}
                  value={formatCurrency(result.totalPrepayments)}
                  hint={`${((result.totalPrepayments / result.originalBalance) * 100).toFixed(1)}% of original balance`}
                  colorVariant="orange"
                  accent
                />
                <ToolMetricTile
                  label={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.totalPrincipal']}
                  value={formatCurrency(result.totalPrincipalReturned)}
                  hint={`Scheduled: ${formatCurrency(result.totalScheduledPrincipal)}`}
                  colorVariant="purple"
                />
                <ToolMetricTile
                  label={MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.totalCashFlows']}
                  value={formatCurrency(result.totalCashFlows)}
                  hint={`Avg Annual CPR: ${result.averageAnnualCprPct.toFixed(2)}%`}
                  colorVariant="teal"
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                  {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.cprSmmHeader']}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="rounded-xl border border-border-subtle bg-surface-secondary/60 p-2.5">
                    <div className="text-[11px] text-text-secondary">
                      Month 1 {result.initialSeasoningMonths > 0 ? `(Age ${result.initialSeasoningMonths + 1})` : ''}
                    </div>
                    <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
                      {result.month1CprPct.toFixed(2)}% CPR
                    </div>
                    <div className="text-[11px] font-mono text-text-tertiary">
                      {result.month1SmmPct.toFixed(4)}% SMM
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-secondary/60 p-2.5">
                    <div className="text-[11px] text-text-secondary">
                      Month 12 {result.initialSeasoningMonths > 0 ? `(Age ${result.initialSeasoningMonths + 12})` : ''}
                    </div>
                    <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
                      {result.month12CprPct.toFixed(2)}% CPR
                    </div>
                    <div className="text-[11px] font-mono text-text-tertiary">
                      {result.month12SmmPct.toFixed(4)}% SMM
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface-secondary/60 p-2.5">
                    <div className="text-[11px] text-text-secondary">
                      Month 30 {result.initialSeasoningMonths > 0 ? `(Age ${result.initialSeasoningMonths + 30})` : ''}
                    </div>
                    <div className="text-sm font-bold font-mono text-text-primary mt-0.5">
                      {result.month30CprPct.toFixed(2)}% CPR
                    </div>
                    <div className="text-[11px] font-mono text-text-tertiary">
                      {result.month30SmmPct.toFixed(4)}% SMM
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-result-bg/60 p-2.5">
                    <div className="text-[11px] text-text-secondary">Seasoned (Age 31+)</div>
                    <div className="text-sm font-bold font-mono text-result-icon mt-0.5">
                      {result.terminalCprPct.toFixed(2)}% CPR
                    </div>
                    <div className="text-[11px] font-mono text-text-tertiary">
                      {result.terminalSmmPct.toFixed(4)}% SMM
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                  {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.results.breakdownHeader']}
                </h3>
                <ToolBreakdownList
                  items={[
                    { label: 'Original Mortgage Pool Balance', value: formatCurrency(result.originalBalance) },
                    { label: 'Month 1 Scheduled P&I Payment', value: formatCurrency(result.initialScheduledPayment) },
                    { label: 'Total Scheduled Principal Amortization', value: formatCurrency(result.totalScheduledPrincipal) },
                    { label: 'Total Unscheduled Prepayments', value: formatCurrency(result.totalPrepayments), highlight: true },
                    { label: 'Total Principal Returned', value: formatCurrency(result.totalPrincipalReturned), highlight: true },
                    { label: 'Total Gross Interest Collected', value: formatCurrency(result.totalInterestCollected) },
                    { label: 'Final Pool Payoff Month', value: `Month ${result.finalPayoffMonth} of ${result.wamMonths}` },
                    { label: 'Average Annual CPR', value: `${result.averageAnnualCprPct.toFixed(4)}%` }
                  ]}
                />
              </div>
            </div>
          )}
        </ToolResultsPanel>
      }
      below={
        result ? (
          <div className="space-y-5">
            {/* PSA Scenario Comparison */}
            <section className="ui-panel p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-text-primary">
                  {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.comparison.title']}
                </h2>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.comparison.subtitle']}
                </p>
              </div>

              <div className="overflow-x-auto border border-border-subtle rounded-xl">
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead className="bg-surface-secondary/70 border-b border-border-subtle text-text-secondary">
                    <tr>
                      <th className="py-2.5 px-3 font-sans font-semibold">PSA Speed</th>
                      <th className="py-2.5 px-3 font-sans font-semibold">Payoff Month</th>
                      <th className="py-2.5 px-3 font-sans font-semibold">WAL (Years)</th>
                      <th className="py-2.5 px-3 font-sans font-semibold">Peak CPR / SMM</th>
                      <th className="py-2.5 px-3 font-sans font-semibold text-right">Interest Collected</th>
                      <th className="py-2.5 px-3 font-sans font-semibold text-right">Cumulative Prepayments</th>
                      <th className="py-2.5 px-3 font-sans font-semibold text-right">Yr 1 / Yr 5 Principal %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {result.scenarioComparisons.map((scenario) => {
                      const isCurrent = scenario.psaSpeed === result.psaSpeed;
                      return (
                        <tr
                          key={scenario.psaSpeed}
                          onClick={() => setPsaSpeed(String(scenario.psaSpeed))}
                          className={`cursor-pointer transition-colors ${
                            isCurrent
                              ? 'bg-result-bg/60 font-semibold text-text-primary'
                              : 'hover:bg-surface-hover text-text-secondary'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-sans">
                            <span className={isCurrent ? 'text-result-icon font-bold' : 'text-text-primary font-medium'}>
                              {scenario.label}
                            </span>
                            {isCurrent && (
                              <span className="ml-2 text-[10px] uppercase tracking-wide text-result-icon">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">Mo {scenario.finalPayoffMonth}</td>
                          <td className="py-2.5 px-3">{scenario.weightedAverageLifeYears.toFixed(2)} yrs</td>
                          <td className="py-2.5 px-3">
                            {scenario.peakCprPct.toFixed(2)}% / {scenario.peakSmmPct.toFixed(3)}%
                          </td>
                          <td className="py-2.5 px-3 text-right">{formatCurrency(scenario.totalInterestCollected)}</td>
                          <td className="py-2.5 px-3 text-right">{formatCurrency(scenario.totalPrepayments)}</td>
                          <td className="py-2.5 px-3 text-right">
                            {scenario.year1PrincipalReturnedPct.toFixed(1)}% / {scenario.year5PrincipalReturnedPct.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Amortization & Prepayment Schedule */}
            <section className="ui-panel p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-text-primary">
                    {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.schedule.title']}
                  </h2>
                  <p className="text-xs text-text-secondary">
                    {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.schedule.subtitle']}
                  </p>
                </div>

                <ToolSegmentedControl<ScheduleViewMode>
                  ariaLabel="Schedule view mode"
                  value={scheduleView}
                  onChange={setScheduleView}
                  options={[
                    { value: 'ramp', label: 'PSA Ramp (Mo 1–36)' },
                    { value: 'annual', label: 'Annual Summary' },
                    { value: 'all', label: `All ${result.schedule.length} Months` }
                  ]}
                />
              </div>

              <div className="overflow-x-auto max-h-96 border border-border-subtle rounded-xl">
                {scheduleView === 'annual' ? (
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead className="sticky top-0 bg-surface-secondary border-b border-border-subtle text-text-secondary">
                      <tr>
                        <th className="py-2 px-3 font-sans font-semibold">Year</th>
                        <th className="py-2 px-3 font-sans font-semibold">Avg CPR</th>
                        <th className="py-2 px-3 font-sans font-semibold">Avg SMM</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Beg. Balance</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Interest</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Sched. Principal</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Unsched. Prepay</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Total Principal</th>
                        <th className="py-2 px-3 font-sans font-semibold text-right">Ending Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {annualScheduleRows.map((yr) => (
                        <tr key={yr.year} className="hover:bg-surface-hover">
                          <td className="py-2 px-3 font-sans font-medium text-text-primary">
                            Yr {yr.year} (M{yr.startMonth}–{yr.endMonth})
                          </td>
                          <td className="py-2 px-3">{yr.avgCprPct.toFixed(2)}%</td>
                          <td className="py-2 px-3">{yr.avgSmmPct.toFixed(4)}%</td>
                          <td className="py-2 px-3 text-right">{formatCurrency(yr.beginningBalance)}</td>
                          <td className="py-2 px-3 text-right">{formatCurrency(yr.interest)}</td>
                          <td className="py-2 px-3 text-right">{formatCurrency(yr.scheduledPrincipal)}</td>
                          <td className="py-2 px-3 text-right text-result-icon font-semibold">
                            {formatCurrency(yr.unscheduledPrepayment)}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold">{formatCurrency(yr.totalPrincipal)}</td>
                          <td className="py-2 px-3 text-right">{formatCurrency(yr.endingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead className="sticky top-0 bg-surface-secondary border-b border-border-subtle text-text-secondary">
                      <tr>
                        <th className="py-2 px-2.5 font-sans font-semibold">Mo</th>
                        <th className="py-2 px-2.5 font-sans font-semibold">Age</th>
                        <th className="py-2 px-2.5 font-sans font-semibold">CPR</th>
                        <th className="py-2 px-2.5 font-sans font-semibold">SMM</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Beg. Balance</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Sched. Pmt</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Interest</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Sched. Prin</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Unsched. Prepay</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">Total Prin</th>
                        <th className="py-2 px-2.5 font-sans font-semibold text-right">End Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {displayedMonthlyRows.map((row) => (
                        <tr key={row.month} className="hover:bg-surface-hover">
                          <td className="py-1.5 px-2.5 text-text-primary font-semibold">#{row.month}</td>
                          <td className="py-1.5 px-2.5 text-text-tertiary">{row.poolAgeMonth}</td>
                          <td className="py-1.5 px-2.5">{row.cprPct.toFixed(2)}%</td>
                          <td className="py-1.5 px-2.5">{row.smmPct.toFixed(4)}%</td>
                          <td className="py-1.5 px-2.5 text-right">{formatCurrency(row.beginningBalance)}</td>
                          <td className="py-1.5 px-2.5 text-right">{formatCurrency(row.scheduledPayment)}</td>
                          <td className="py-1.5 px-2.5 text-right">{formatCurrency(row.interest)}</td>
                          <td className="py-1.5 px-2.5 text-right">{formatCurrency(row.scheduledPrincipal)}</td>
                          <td className="py-1.5 px-2.5 text-right text-result-icon font-semibold">
                            {formatCurrency(row.unscheduledPrepayment)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-semibold">{formatCurrency(row.totalPrincipal)}</td>
                          <td className="py-1.5 px-2.5 text-right">{formatCurrency(row.endingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            {/* Financial Terminology Explanations */}
            <section className="ui-panel p-5 sm:p-6 space-y-3">
              <h2 className="text-sm font-bold text-text-primary">
                {MBS_CPR_PSA_LOCALIZATION_KEYS['mbs.glossary.title']}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-text-secondary leading-relaxed">
                <div className="space-y-1">
                  <div className="font-semibold text-text-primary">Weighted Average Coupon (WAC) vs. Net Yield</div>
                  <p>
                    WAC is the balance-weighted average gross interest rate paid by borrowers in the mortgage pool. Investor pass-through coupon yield is typically lower after subtracting mortgage servicing and agency guarantee fees (modeled here as 0.00% gross pool cash flows).
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-text-primary">PSA Benchmark &amp; CPR Ramp</div>
                  <p>
                    Under 100% PSA, annualized Conditional Prepayment Rate (CPR) increases linearly from 0.2% in seasoning Month 1 to 6.0% in Month 30, then remains flat at 6.0%. Other PSA speeds scale proportionally (e.g., 150% PSA peaks at 9.0% CPR).
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-text-primary">Single Monthly Mortality (SMM)</div>
                  <p>
                    SMM converts annual CPR into a monthly prepayment fraction: SMM = 1 − (1 − CPR)^(1/12). It is applied to the surviving pool balance after scheduled principal amortization each month.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-text-primary">Weighted Average Life (WAL)</div>
                  <p>
                    WAL measures the principal-weighted average time (in years) until each dollar of principal is repaid, combining both scheduled amortization and unscheduled prepayments: Sum(Month × Total Principal) / Total Principal / 12.
                  </p>
                </div>
              </div>
            </section>
          </div>
        ) : null
      }
    />
  );
}

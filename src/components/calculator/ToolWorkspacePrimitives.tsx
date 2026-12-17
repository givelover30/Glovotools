import React, { useState } from 'react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  Eraser,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';
import { UiStatusLabel, UiStatusTone } from '../ui/AppPrimitives.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import ExportPdfButton from '../common/ExportPdfButton.tsx';

/* ============================================================================
   CALCTOOLS 2.0 — PHASE 4 UNIVERSAL TOOL WORKSPACE PRIMITIVES
   Utily-inspired compact surfaces · Single-elevation depth · Light + Dark tokens
   ============================================================================ */

export type KpiHoverAnimation = 'bounce' | 'shake' | 'wobble' | 'pulse' | 'elastic' | 'none';

export const KPI_HOVER_ANIMATION_CLASS: Record<KpiHoverAnimation, string> = {
  bounce: 'kpi-hover-bounce',
  shake: 'kpi-hover-shake',
  wobble: 'kpi-hover-wobble',
  pulse: 'kpi-hover-pulse',
  elastic: 'kpi-hover-elastic',
  none: ''
};

interface ToolSplitWorkspaceProps {
  inputs: React.ReactNode;
  results: React.ReactNode;
  below?: React.ReactNode;
  ratio?: '6-6' | '7-5';
}

export function ToolSplitWorkspace({
  inputs,
  results,
  below,
  ratio = '7-5'
}: ToolSplitWorkspaceProps) {
  const leftSpan = ratio === '6-6' ? 'lg:col-span-6' : 'lg:col-span-7';
  const rightSpan = ratio === '6-6' ? 'lg:col-span-6' : 'lg:col-span-5';

  return (
    <div className="space-y-5">
      <div className="glovo-print-split grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={`${leftSpan} min-w-0 glovo-print-inputs-col`}>{inputs}</div>
        <div className={`${rightSpan} min-w-0 glovo-print-results-col`}>{results}</div>
      </div>
      {below && <div className="glovo-print-below">{below}</div>}
    </div>
  );
}

interface ToolInputPanelProps {
  title: string;
  subtitle?: string;
  onReset?: () => void;
  onClear?: () => void;
  resetLabel?: string;
  clearLabel?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

export function ToolInputPanel({
  title,
  subtitle,
  onReset,
  onClear,
  resetLabel,
  clearLabel,
  headerExtra,
  children
}: ToolInputPanelProps) {
  const { t } = useTranslation();
  const rLabel = resetLabel || t('btn.reset');
  const cLabel = clearLabel || t('btn.clear');
  return (
    <section className="glovo-print-input-panel ui-panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-text-primary">{title}</h2>
          {subtitle && <p className="text-xs text-text-secondary mt-0.5">{subtitle}</p>}
        </div>

        <div className="no-print flex items-center gap-1.5 shrink-0">
          {headerExtra}
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{cLabel}</span>
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover border border-border-subtle transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{rLabel}</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">{children}</div>
    </section>
  );
}

interface ToolFieldGroupProps {
  label: string;
  htmlFor?: string;
  unit?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function ToolFieldGroup({
  label,
  htmlFor,
  unit,
  hint,
  error,
  required,
  children
}: ToolFieldGroupProps) {
  return (
    <div className="glovo-field-group space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="ui-label block">
          {label}
          {required && <span className="text-status-error ml-0.5">*</span>}
        </label>
        {unit && (
          <span className="text-[11px] font-mono text-text-tertiary shrink-0">{unit}</span>
        )}
      </div>

      {children}

      {error ? (
        <p role="alert" className="text-xs text-status-error font-medium flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-xs text-text-tertiary leading-normal">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface ToolSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: any) => void;
  ariaLabel: string;
  className?: string;
}

export function ToolSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = ''
}: ToolSegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-surface-secondary border border-border-subtle ${className}`.trim()}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-surface text-accent shadow-xs border border-border-main/80'
                : 'text-text-secondary hover:text-text-primary border border-transparent'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface ToolPresetBarProps {
  label?: string;
  presets: Array<{ label: string; onSelect: () => void }>;
}

export function ToolPresetBar({ label, presets }: ToolPresetBarProps) {
  const { t } = useTranslation();
  const displayLabel = label || t('label.examples');
  if (presets.length === 0) return null;
  return (
    <div className="no-print flex flex-wrap items-center gap-1.5 pt-1">
      <span className="text-xs font-medium text-text-tertiary mr-1">{displayLabel}</span>
      {presets.map((preset, idx) => (
        <button
          key={idx}
          type="button"
          onClick={preset.onSelect}
          className="px-2.5 py-1 text-xs font-medium rounded-lg border border-border-main bg-surface-secondary/60 hover:bg-surface-hover hover:border-accent/60 text-text-secondary hover:text-text-primary transition-colors cursor-pointer whitespace-nowrap"
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}

interface ToolAdvancedToggleProps {
  label?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

export function ToolAdvancedToggle({
  label,
  isOpen,
  onToggle,
  children
}: ToolAdvancedToggleProps) {
  const { t } = useTranslation();
  const displayLabel = label || t('label.advancedOptions');
  return (
    <div className="pt-2 border-t border-border-subtle">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="no-print w-full flex items-center justify-between py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
          <span>{displayLabel}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-text-tertiary transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-accent' : ''
          }`}
        />
      </button>

      {isOpen && <div className="pt-3 space-y-4 animate-fadeIn">{children}</div>}
    </div>
  );
}

export type KpiColorVariant = 'blue' | 'green' | 'orange' | 'purple' | 'teal' | 'default';

const PRIMARY_COLOR_MAP: Record<KpiColorVariant, { bg: string; border: string; text: string; subText: string; badgeBg: string }> = {
  default: {
    bg: 'bg-result-bg',
    border: 'border-result-border',
    text: 'text-result-text',
    subText: 'text-result-text-secondary',
    badgeBg: 'bg-result-badge-bg'
  },
  blue: {
    bg: 'bg-blue-50/90 dark:bg-blue-950/40',
    border: 'border-blue-200 dark:border-blue-800',
    text: 'text-blue-950 dark:text-blue-50',
    subText: 'text-blue-900/80 dark:text-blue-200',
    badgeBg: 'bg-blue-100 dark:bg-blue-900/60'
  },
  green: {
    bg: 'bg-emerald-50/90 dark:bg-emerald-950/40',
    border: 'border-emerald-200 dark:border-emerald-800',
    text: 'text-emerald-950 dark:text-emerald-50',
    subText: 'text-emerald-900/80 dark:text-emerald-200',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-900/60'
  },
  orange: {
    bg: 'bg-amber-50/90 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-800',
    text: 'text-amber-950 dark:text-amber-50',
    subText: 'text-amber-900/80 dark:text-amber-200',
    badgeBg: 'bg-amber-100 dark:bg-amber-900/60'
  },
  purple: {
    bg: 'bg-purple-50/90 dark:bg-purple-950/40',
    border: 'border-purple-200 dark:border-purple-800',
    text: 'text-purple-950 dark:text-purple-50',
    subText: 'text-purple-900/80 dark:text-purple-200',
    badgeBg: 'bg-purple-100 dark:bg-purple-900/60'
  },
  teal: {
    bg: 'bg-teal-50/90 dark:bg-teal-950/40',
    border: 'border-teal-200 dark:border-teal-800',
    text: 'text-teal-950 dark:text-teal-50',
    subText: 'text-teal-900/80 dark:text-teal-200',
    badgeBg: 'bg-teal-100 dark:bg-teal-900/60'
  }
};

const METRIC_COLOR_MAP: Record<KpiColorVariant, { bg: string; border: string; text: string; subText: string; hint: string }> = {
  default: {
    bg: 'bg-surface-secondary/70 dark:bg-surface-elevated/60',
    border: 'border-border-subtle',
    text: 'text-text-primary',
    subText: 'text-text-secondary',
    hint: 'text-text-tertiary'
  },
  blue: {
    bg: 'bg-blue-50/80 dark:bg-blue-950/30',
    border: 'border-blue-200/80 dark:border-blue-800/60',
    text: 'text-blue-950 dark:text-blue-100',
    subText: 'text-blue-800/80 dark:text-blue-200/80',
    hint: 'text-blue-700/70 dark:text-blue-300/70'
  },
  green: {
    bg: 'bg-emerald-50/80 dark:bg-emerald-950/30',
    border: 'border-emerald-200/80 dark:border-emerald-800/60',
    text: 'text-emerald-950 dark:text-emerald-100',
    subText: 'text-emerald-800/80 dark:text-emerald-200/80',
    hint: 'text-emerald-700/70 dark:text-emerald-300/70'
  },
  orange: {
    bg: 'bg-amber-50/80 dark:bg-amber-950/30',
    border: 'border-amber-200/80 dark:border-amber-800/60',
    text: 'text-amber-950 dark:text-amber-100',
    subText: 'text-amber-800/80 dark:text-amber-200/80',
    hint: 'text-amber-700/70 dark:text-amber-300/70'
  },
  purple: {
    bg: 'bg-purple-50/80 dark:bg-purple-950/30',
    border: 'border-purple-200/80 dark:border-purple-800/60',
    text: 'text-purple-950 dark:text-purple-100',
    subText: 'text-purple-800/80 dark:text-purple-200/80',
    hint: 'text-purple-700/70 dark:text-purple-300/70'
  },
  teal: {
    bg: 'bg-teal-50/80 dark:bg-teal-950/30',
    border: 'border-teal-200/80 dark:border-teal-800/60',
    text: 'text-teal-950 dark:text-teal-100',
    subText: 'text-teal-800/80 dark:text-teal-200/80',
    hint: 'text-teal-700/70 dark:text-teal-300/70'
  }
};

interface ToolResultsPanelProps {
  title?: string;
  primaryLabel?: string;
  primaryValue?: string;
  primaryUnit?: string;
  primarySubtext?: string;
  primaryColorVariant?: KpiColorVariant;
  statusLabel?: string;
  statusTone?: UiStatusTone;
  copyText?: string;
  copyLabel?: string;
  copiedLabel?: string;
  state?: 'ready' | 'empty' | 'error';
  emptyTitle?: string;
  emptyDescription?: string;
  errorTitle?: string;
  errorMessage?: string;
  /** Whether to show the Print Result action button when results are ready (defaults to true) */
  printable?: boolean;
  /** Whether to show the Save as PDF action button when results are ready (defaults to true when printable) */
  exportPdf?: boolean;
  /** Print scoping mode */
  printScope?: 'workspace' | 'result-only';
  /** Optional extra result action controls */
  extraActions?: React.ReactNode;
  /** Optional hover animation override for primary KPI result card */
  primaryHoverAnimation?: KpiHoverAnimation;
  /** Optional top actions toolbar rendered above primary KPI card */
  topActions?: React.ReactNode;
  children?: React.ReactNode;
}

export function ToolResultsPanel({
  title = '',
  primaryLabel,
  primaryValue,
  primaryUnit,
  primarySubtext,
  primaryColorVariant = 'default',
  statusLabel,
  statusTone = 'accent',
  copyText,
  copyLabel = 'Copy result',
  copiedLabel = 'Copied',
  state = 'ready',
  emptyTitle = 'Enter values to calculate',
  emptyDescription = 'Adjust any input on the left to view live formatted results here.',
  errorTitle = 'Check your inputs',
  errorMessage = 'Please enter valid values to complete the calculation.',
  printable = true,
  exportPdf,
  printScope = 'workspace',
  extraActions,
  topActions,
  primaryHoverAnimation,
  children
}: ToolResultsPanelProps) {
  const [copied, setCopied] = useState(false);

  // Main calculation result KPI cards receive Bounce; important successful result cards receive Pulse
  const resolvedPrimaryAnim: KpiHoverAnimation =
    primaryHoverAnimation ?? (statusTone === 'success' ? 'pulse' : 'bounce');
  const primaryAnimClass = KPI_HOVER_ANIMATION_CLASS[resolvedPrimaryAnim];

  const handleCopy = () => {
    if (!copyText || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(copyText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const showPdfExport = exportPdf ?? printable;
  const primColors = PRIMARY_COLOR_MAP[primaryColorVariant] || PRIMARY_COLOR_MAP.default;

  return (
    <section
      aria-live="polite"
      className="glovo-print-results-panel ui-panel p-5 sm:p-6 space-y-5 lg:sticky lg:top-28"
    >
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border-subtle">
          <h2 className="text-sm font-bold text-text-primary">{title}</h2>
          {state === 'ready' && (copyText || printable || showPdfExport || extraActions) && (
            <div className="no-print flex flex-wrap items-center gap-1.5">
              {extraActions}
              {copyText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface text-text-primary hover:bg-[#2563EB] hover:text-white border border-border-main hover:border-[#2563EB] transition-colors duration-200 cursor-pointer whitespace-nowrap shadow-xs"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-status-success group-hover:text-white transition-colors duration-200" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-text-secondary group-hover:text-white transition-colors duration-200" />
                  )}
                  <span>{copied ? copiedLabel : copyLabel}</span>
                </button>
              )}
              {showPdfExport && <ExportPdfButton scope={printScope} />}
              {printable && <PrintResultButton scope={printScope} />}
            </div>
          )}
        </div>
      )}

      {state === 'error' ? (
        <div role="alert" className="ui-error-state flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold text-xs">{errorTitle}</div>
            <p className="text-xs opacity-90 font-normal">{errorMessage}</p>
          </div>
        </div>
      ) : state === 'empty' ? (
        <div className="ui-empty-state space-y-1.5">
          <p className="text-sm font-semibold text-text-primary">{emptyTitle}</p>
          <p className="text-xs text-text-secondary max-w-xs mx-auto">{emptyDescription}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {topActions}

          {primaryValue !== undefined && (
            <div
              className={`print-avoid-break glovo-print-primary-card ${primaryAnimClass} rounded-xl border ${primColors.border} ${primColors.bg} p-4 sm:p-5 space-y-2`.trim()}
            >
              <div className="flex items-center justify-between gap-2">
                {primaryLabel && (
                  <span className={`text-xs font-semibold ${primColors.subText}`}>
                    {primaryLabel}
                  </span>
                )}
                {statusLabel && (
                  <UiStatusLabel
                    tone={statusTone === 'accent' ? 'success' : statusTone}
                    className={
                      statusTone === 'accent' || statusTone === 'success'
                        ? `!${primColors.badgeBg} !${primColors.text}`
                        : ''
                    }
                  >
                    {statusLabel}
                  </UiStatusLabel>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className={`text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight ${primColors.text} break-words [overflow-wrap:anywhere]`}>
                  {primaryValue}
                </span>
                {primaryUnit && (
                  <span className={`text-sm font-medium ${primColors.subText}`}>{primaryUnit}</span>
                )}
              </div>

              {primarySubtext && (
                <p className={`text-xs ${primColors.subText} leading-relaxed`}>{primarySubtext}</p>
              )}
            </div>
          )}

          {children}
        </div>
      )}
    </section>
  );
}

interface ToolMetricTileProps {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  colorVariant?: KpiColorVariant;
  /** Hover animation style (defaults to 'shake' for secondary result metric cards) */
  hoverAnimation?: KpiHoverAnimation;
}

export function ToolMetricTile({
  label,
  value,
  hint,
  accent = false,
  colorVariant = 'default',
  hoverAnimation = 'shake'
}: ToolMetricTileProps) {
  const animClass = KPI_HOVER_ANIMATION_CLASS[hoverAnimation];
  const cColors = METRIC_COLOR_MAP[colorVariant] || METRIC_COLOR_MAP.default;

  return (
    <div
      className={`print-avoid-break ${animClass} rounded-xl border ${cColors.border} ${cColors.bg} p-3.5 min-w-0`.trim()}
    >
      <span className={`block text-xs ${cColors.subText} truncate`}>{label}</span>
      <span
        className={`mt-1 block text-base font-bold font-mono tabular-nums break-words [overflow-wrap:anywhere] ${
          accent ? 'text-result-icon' : cColors.text
        }`}
      >
        {value}
      </span>
      {hint && <span className={`mt-0.5 block text-[11px] ${cColors.hint} truncate`}>{hint}</span>}
    </div>
  );
}

interface ToolBreakdownListProps {
  items: Array<{ label: string; value: string; highlight?: boolean }>;
}

export function ToolBreakdownList({ items }: ToolBreakdownListProps) {
  return (
    <div className="glovo-print-breakdown divide-y divide-border-subtle border-t border-border-subtle text-xs">
      {items.map((item, idx) => (
        <div key={idx} className="print-avoid-break flex items-center justify-between gap-3 py-2.5">
          <span className={item.highlight ? 'font-semibold text-text-primary' : 'text-text-secondary'}>
            {item.label}
          </span>
          <span
            className={`font-mono tabular-nums text-right ${
              item.highlight ? 'font-bold text-result-icon' : 'font-semibold text-text-primary'
            }`}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

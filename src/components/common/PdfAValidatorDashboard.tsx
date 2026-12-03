import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileWarning,
  HelpCircle,
  Info,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import type {
  PdfACheckStatus,
  PdfAPreflightStatus,
  PdfAValidationReportData,
} from '../../services/pdf/v2/pdfAValidationEngine';

export interface PdfADownloadItem {
  fileName: string;
  blobUrl: string;
  sizeText: string;
  mimeType?: string;
}

interface PdfAValidatorDashboardProps {
  report: PdfAValidationReportData;
  primaryDownload?: PdfADownloadItem;
  additionalOutputs?: PdfADownloadItem[];
}

type StatusFilter = 'ALL' | PdfACheckStatus;

const STATUS_META: Record<
  PdfACheckStatus,
  {
    label: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
  }
> = {
  PASS: {
    label: 'Pass',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-500/10',
    borderClass: 'border-emerald-500/30',
  },
  FAIL: {
    label: 'Fail',
    textClass: 'text-red-700 dark:text-red-300',
    bgClass: 'bg-red-500/10',
    borderClass: 'border-red-500/30',
  },
  WARNING: {
    label: 'Warning',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/30',
  },
  NOT_CHECKED: {
    label: 'Not Checked',
    textClass: 'text-slate-600 dark:text-slate-300',
    bgClass: 'bg-slate-500/10',
    borderClass: 'border-slate-500/30',
  },
};

function PreflightBadgeTone(status: PdfAPreflightStatus): string {
  switch (status) {
    case 'PREFLIGHT_PASS_WITH_LIMITATIONS':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'PREFLIGHT_WARNINGS':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300';
    case 'PREFLIGHT_FAILED':
    case 'NO_PDFA_DECLARATION':
    default:
      return 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300';
  }
}

function StatusIcon({
  status,
  className = 'w-4 h-4 shrink-0',
}: {
  status: PdfACheckStatus;
  className?: string;
}) {
  switch (status) {
    case 'PASS':
      return <CheckCircle2 className={`${className} text-emerald-600 dark:text-emerald-400`} aria-hidden="true" />;
    case 'FAIL':
      return <XCircle className={`${className} text-red-600 dark:text-red-400`} aria-hidden="true" />;
    case 'WARNING':
      return <AlertTriangle className={`${className} text-amber-600 dark:text-amber-400`} aria-hidden="true" />;
    case 'NOT_CHECKED':
    default:
      return <HelpCircle className={`${className} text-slate-500 dark:text-slate-400`} aria-hidden="true" />;
  }
}

function formatByteSizeReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfAValidatorDashboard({
  report,
  primaryDownload,
  additionalOutputs = [],
}: PdfAValidatorDashboardProps) {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [expandedChecks, setExpandedChecks] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const check of report.checks) {
      if (check.status === 'FAIL' || check.status === 'WARNING') {
        initial[check.id] = true;
      }
    }
    return initial;
  });

  const txtDownload = useMemo(() => {
    if (primaryDownload?.fileName.toLowerCase().endsWith('.txt')) return primaryDownload;
    return additionalOutputs.find((o) => o.fileName.toLowerCase().endsWith('.txt'));
  }, [primaryDownload, additionalOutputs]);

  const jsonDownload = useMemo(() => {
    if (primaryDownload?.fileName.toLowerCase().endsWith('.json')) return primaryDownload;
    return additionalOutputs.find((o) => o.fileName.toLowerCase().endsWith('.json'));
  }, [primaryDownload, additionalOutputs]);

  const filteredChecks = useMemo(() => {
    const statusRank: Record<PdfACheckStatus, number> = {
      FAIL: 0,
      WARNING: 1,
      NOT_CHECKED: 2,
      PASS: 3,
    };

    return report.checks
      .filter((c) => statusFilter === 'ALL' || c.status === statusFilter)
      .sort((a, b) => {
        const diff = statusRank[a.status] - statusRank[b.status];
        return diff !== 0 ? diff : a.checkNumber - b.checkNumber;
      });
  }, [report.checks, statusFilter]);

  const toggleCheck = (checkId: string) => {
    setExpandedChecks((prev) => ({
      ...prev,
      [checkId]: !prev[checkId],
    }));
  };

  const allFilteredExpanded =
    filteredChecks.length > 0 && filteredChecks.every((c) => Boolean(expandedChecks[c.id]));

  const toggleExpandAll = () => {
    const next = !allFilteredExpanded;
    setExpandedChecks((prev) => {
      const copy = { ...prev };
      for (const c of filteredChecks) {
        copy[c.id] = next;
      }
      return copy;
    });
  };

  const statusFilterOptions: Array<{ value: StatusFilter; label: string; count: number }> = [
    { value: 'ALL', label: 'All Checks', count: report.counts.totalChecks },
    { value: 'FAIL', label: t('pdfAVal.failed') || 'Failed', count: report.counts.failed },
    { value: 'WARNING', label: t('pdfAVal.warnings') || 'Warnings', count: report.counts.warnings },
    { value: 'NOT_CHECKED', label: t('pdfAVal.notChecked') || 'Not Checked', count: report.counts.notChecked },
    { value: 'PASS', label: t('pdfAVal.passed') || 'Passed', count: report.counts.passed },
  ];

  return (
    <div className="space-y-4">
      {/* Declared Profile & Preflight Outcome Header */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border-subtle">
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-medium text-text-secondary">
              {t('pdfAVal.declaredProfileLabel') || 'Declared PDF/A Profile'}
            </div>
            <div className="text-base font-bold text-text-primary tracking-tight">
              {report.declaredProfile.displayLabel}
            </div>
            <div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${PreflightBadgeTone(
                  report.preflightStatus
                )}`}
              >
                {report.preflightStatusLabel}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {txtDownload && (
              <a
                href={txtDownload.blobUrl}
                download={txtDownload.fileName}
                className="no-print ui-btn-result text-xs py-2 px-3 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('pdfAVal.downloadTxt') || 'Download Preflight Report (.txt)'}</span>
              </a>
            )}
            {jsonDownload && (
              <a
                href={jsonDownload.blobUrl}
                download={jsonDownload.fileName}
                className="no-print ui-btn-secondary text-xs py-2 px-3 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('pdfAVal.downloadJson') || 'Download JSON Report (.json)'}</span>
              </a>
            )}
          </div>
        </div>

        {/* Clean Unboxed Document Metadata */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-text-secondary">
          <span className="font-semibold text-text-primary truncate max-w-[220px]" title={report.fileName}>
            {report.fileName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {report.pageCount} {report.pageCount === 1 ? 'page' : 'pages'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatByteSizeReadable(report.byteLength)}</span>
          <span aria-hidden="true">·</span>
          <span>PDF {report.pdfVersion || '1.x'}</span>
          <span aria-hidden="true">·</span>
          <span>{report.isEncrypted ? 'Encrypted' : 'Unencrypted'}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {report.summaryFacts.totalFontsInspected} fonts inspected ({report.summaryFacts.unembeddedFontsCount} unembedded)
          </span>
        </div>

        <p className="text-xs text-text-primary leading-relaxed">{report.preflightSummary}</p>

        {/* Summary Metric Buttons (No numeric score) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'PASS' ? 'ALL' : 'PASS'))}
            className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
              statusFilter === 'PASS'
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-border-subtle bg-surface-primary hover:bg-surface-hover/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-text-secondary">
              <span>{t('pdfAVal.passed') || 'Passed'}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {report.counts.passed}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'FAIL' ? 'ALL' : 'FAIL'))}
            className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
              statusFilter === 'FAIL'
                ? 'border-red-500/50 bg-red-500/10'
                : 'border-border-subtle bg-surface-primary hover:bg-surface-hover/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-text-secondary">
              <span>{t('pdfAVal.failed') || 'Failed'}</span>
              <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" aria-hidden="true" />
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-red-700 dark:text-red-300">
              {report.counts.failed}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'WARNING' ? 'ALL' : 'WARNING'))}
            className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
              statusFilter === 'WARNING'
                ? 'border-amber-500/50 bg-amber-500/10'
                : 'border-border-subtle bg-surface-primary hover:bg-surface-hover/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-text-secondary">
              <span>{t('pdfAVal.warnings') || 'Warnings'}</span>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {report.counts.warnings}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'NOT_CHECKED' ? 'ALL' : 'NOT_CHECKED'))}
            className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
              statusFilter === 'NOT_CHECKED'
                ? 'border-slate-500/50 bg-slate-500/10'
                : 'border-border-subtle bg-surface-primary hover:bg-surface-hover/60'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-text-secondary">
              <span>{t('pdfAVal.notChecked') || 'Not Checked'}</span>
              <HelpCircle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {report.counts.notChecked}
            </div>
          </button>
        </div>
      </div>

      {/* Prominent Non-Certification / veraPDF Disclaimer */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
        <div className="flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-semibold text-text-primary">
              {t('pdfAVal.disclaimerTitle') || 'Browser-Local Preflight vs. Certified ISO 19005 Validation'}
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">{report.disclaimer}</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-secondary/30 p-3">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter preflight checks by status">
          {statusFilterOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                statusFilter === opt.value
                  ? 'bg-accent text-white'
                  : 'bg-surface-primary border border-border-subtle text-text-secondary hover:text-text-primary'
              }`}
            >
              {opt.label} ({opt.count})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={toggleExpandAll}
          disabled={filteredChecks.length === 0}
          className="text-xs font-medium text-accent hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          {allFilteredExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      {/* Detailed 10 Preflight Checks */}
      {filteredChecks.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-surface-secondary/30 p-6 text-center text-xs text-text-secondary">
          {t('pdfAVal.noChecksFiltered') || 'No preflight checks match the selected filter.'}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-primary overflow-hidden">
          {filteredChecks.map((check) => {
            const isExpanded = Boolean(expandedChecks[check.id]);
            const meta = STATUS_META[check.status];

            return (
              <div key={check.id}>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleCheck(check.id)}
                  className="w-full text-left p-3.5 hover:bg-surface-hover/50 transition-colors cursor-pointer flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 text-text-tertiary shrink-0">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                    <StatusIcon status={check.status} className="w-4 h-4 mt-0.5 shrink-0" />
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-text-primary leading-snug">
                        <span className="font-mono tabular-nums text-text-tertiary mr-1.5">
                          {String(check.checkNumber).padStart(2, '0')}.
                        </span>
                        {check.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-text-secondary">
                        <span>{check.category}</span>
                        {check.findings.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums font-medium text-text-primary">
                              {check.findings.length}{' '}
                              {check.findings.length === 1 ? 'finding' : 'findings'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border shrink-0 whitespace-nowrap ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                  >
                    {meta.label}
                  </span>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 pl-10 space-y-3 bg-surface-secondary/20 border-t border-border-subtle/60">
                    <p className="text-xs text-text-primary leading-relaxed">{check.summary}</p>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-text-secondary">
                        {t('pdfAVal.remediationHeading') || 'Recommended Remediation'}
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed">{check.recommendation}</p>
                    </div>

                    <div className="rounded-lg border border-border-subtle bg-surface-secondary/40 p-2.5 space-y-1 text-[11px] text-text-secondary">
                      <div>
                        <span className="font-semibold text-text-primary">
                          {t('pdfAVal.verifiableScopeHeading') || 'Verified Scope'}:
                        </span>{' '}
                        {check.verifiableScope}
                      </div>
                      {check.unverifiedScope && (
                        <div className="flex items-start gap-1.5 pt-0.5">
                          <Info className="w-3.5 h-3.5 text-text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            <span className="font-semibold text-text-primary">
                              {t('pdfAVal.unverifiedScopeHeading') || 'Not Verified Locally'}:
                            </span>{' '}
                            {check.unverifiedScope}
                          </span>
                        </div>
                      )}
                    </div>

                    {check.findings.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-text-secondary">
                          {t('pdfAVal.findingsHeading') || 'Detected Findings & Locations'} (
                          <span className="tabular-nums">{check.findings.length}</span>)
                        </div>
                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                          {check.findings.map((finding) => (
                            <div
                              key={finding.id}
                              className="rounded-lg border border-border-subtle bg-surface-primary p-2.5 space-y-1 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 font-medium text-text-primary">
                                  {finding.severity === 'error' ? (
                                    <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                                  ) : finding.severity === 'warning' ? (
                                    <FileWarning className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Info className="w-3.5 h-3.5 text-text-tertiary shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{finding.location}</span>
                                </div>
                                <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                                  {finding.pageNumber !== null ? `Page ${finding.pageNumber}` : 'Document'}
                                </span>
                              </div>
                              <p className="text-[11px] text-text-primary leading-relaxed">{finding.message}</p>
                              <p className="text-[11px] text-text-secondary leading-relaxed">
                                Fix: {finding.remediation}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

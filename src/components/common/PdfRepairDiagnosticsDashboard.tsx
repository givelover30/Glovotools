import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileCheck2,
  Info,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import type {
  PdfRepairDiagnosticsDetail,
  PdfRepairRecoveryClassification,
} from '../../services/pdf/v2/pdfOptimizationRepairEngine';
import PdfThumbnailPreview from './PdfThumbnailPreview.tsx';

export interface PdfRepairDownloadItem {
  fileName: string;
  blobUrl: string;
  sizeText: string;
}

interface PdfRepairDiagnosticsDashboardProps {
  diagnostics: PdfRepairDiagnosticsDetail;
  summary: string;
  warnings?: string[];
  limitations?: string[];
  primaryDownload: PdfRepairDownloadItem;
  previewFile?: File;
}

function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusPresentation(
  classification: PdfRepairRecoveryClassification,
  isEs: boolean
): {
  title: string;
  subtitle: string;
  containerClass: string;
  accentTextClass: string;
  icon: 'success' | 'partial' | 'fail';
} {
  switch (classification) {
    case 'HEALTHY_REINDEXED':
      return {
        title: isEs ? 'PDF válido — Verificado y reindexado' : 'Valid PDF — Verified & Re-indexed',
        subtitle: isEs
          ? 'No se detectaron daños estructurales. Se generó una copia limpia y verificada.'
          : 'No structural corruption found. A clean, verified copy has been prepared.',
        containerClass: 'border-emerald-500/35 bg-emerald-500/10',
        accentTextClass: 'text-emerald-700 dark:text-emerald-300',
        icon: 'success',
      };
    case 'REPAIRED_FULL':
      return {
        title: isEs ? 'Reparación completa verificada' : 'Full Structural Repair Verified',
        subtitle: isEs
          ? 'Se reconstruyó la estructura dañada y se verificaron todas las páginas al reabrir.'
          : 'Damaged PDF structures were rebuilt and every recovered page was verified on reopen.',
        containerClass: 'border-emerald-500/35 bg-emerald-500/10',
        accentTextClass: 'text-emerald-700 dark:text-emerald-300',
        icon: 'success',
      };
    case 'PARTIALLY_RECOVERED':
      return {
        title: isEs ? 'Recuperación parcial de páginas' : 'Partial Document Recovery',
        subtitle: isEs
          ? 'Se rescataron las páginas válidas; el contenido dañado se detalla a continuación.'
          : 'Valid pages were salvaged safely; unrecoverable damage is disclosed below.',
        containerClass: 'border-amber-500/40 bg-amber-500/10',
        accentTextClass: 'text-amber-800 dark:text-amber-300',
        icon: 'partial',
      };
    case 'UNRECOVERABLE':
    default:
      return {
        title: isEs ? 'PDF irrecuperable' : 'Unrecoverable PDF',
        subtitle: isEs
          ? 'No se pudieron recuperar páginas verificables.'
          : 'No verifiable pages could be salvaged from this file.',
        containerClass: 'border-red-500/40 bg-red-500/10',
        accentTextClass: 'text-red-700 dark:text-red-300',
        icon: 'fail',
      };
  }
}

export default function PdfRepairDiagnosticsDashboard({
  diagnostics,
  summary,
  warnings = [],
  limitations = [],
  primaryDownload,
  previewFile,
}: PdfRepairDiagnosticsDashboardProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const [showPipelineStages, setShowPipelineStages] = useState<boolean>(false);

  const presentation = getStatusPresentation(diagnostics.recoveryClassification, isEs);
  const allLimitations =
    limitations.length > 0 ? limitations : diagnostics.limitations || [];

  return (
    <div className="space-y-4" data-testid="pdf-repair-diagnostics-dashboard">
      {/* Primary Download & Status Header */}
      <div className={`rounded-xl border p-4 space-y-3 ${presentation.containerClass}`}>
        <div className="flex items-start gap-2.5">
          {presentation.icon === 'success' ? (
            <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${presentation.accentTextClass}`} aria-hidden="true" />
          ) : presentation.icon === 'partial' ? (
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${presentation.accentTextClass}`} aria-hidden="true" />
          ) : (
            <XCircle className={`w-5 h-5 shrink-0 mt-0.5 ${presentation.accentTextClass}`} aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <div className={`text-sm font-bold leading-snug ${presentation.accentTextClass}`}>
              {presentation.title}
            </div>
            <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
              {presentation.subtitle}
            </p>
            <p className="text-[11px] font-mono text-text-secondary mt-1.5 break-all">
              {primaryDownload.fileName} · {primaryDownload.sizeText}
            </p>
          </div>
        </div>

        <a
          href={primaryDownload.blobUrl}
          download={primaryDownload.fileName}
          className="no-print ui-btn-result w-full"
          data-testid="pdf-repair-download-btn"
        >
          <Download className="w-4 h-4" />
          <span>
            {diagnostics.recoveryClassification === 'PARTIALLY_RECOVERED'
              ? isEs
                ? 'Descargar PDF recuperado parcialmente'
                : 'Download Partially Recovered PDF'
              : isEs
                ? 'Descargar PDF reparado'
                : 'Download Repaired PDF'}
          </span>
        </a>
      </div>

      {/* Key Metrics Strip (No pill spam, clean structured grid with tabular numbers) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Páginas recuperadas' : 'Pages Recovered'}
          </div>
          <div className="text-base font-bold text-text-primary tabular-nums mt-0.5">
            {diagnostics.recoveredPageCount} / {diagnostics.estimatedSourcePageCount}
          </div>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Verificación al reabrir' : 'Reopen Check'}
          </div>
          <div className="text-base font-bold text-text-primary tabular-nums mt-0.5 flex items-center gap-1.5">
            <ShieldCheck
              className={`w-4 h-4 shrink-0 ${
                diagnostics.reopenedVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
              }`}
              aria-hidden="true"
            />
            <span>
              {diagnostics.reopenedVerified
                ? `${diagnostics.verifiedOutputPageCount ?? diagnostics.recoveredPageCount} OK`
                : isEs
                  ? 'Pendiente'
                  : 'Failed'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Texto buscable' : 'Extractable Text'}
          </div>
          <div className="text-base font-bold text-text-primary tabular-nums mt-0.5">
            {(diagnostics.verifiedExtractableTextChars ?? 0).toLocaleString()} {isEs ? 'car.' : 'chars'}
          </div>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Tamaño original -> nuevo' : 'Size (In -> Out)'}
          </div>
          <div className="text-xs font-bold font-mono text-text-primary tabular-nums mt-1">
            {formatBytesReadable(diagnostics.originalByteLength)} →{' '}
            {formatBytesReadable(diagnostics.repairedByteLength)}
          </div>
        </div>
      </div>

      {/* Summary line */}
      <p className="text-xs text-text-secondary leading-relaxed rounded-xl border border-border-subtle bg-surface-secondary/40 p-3">
        {summary}
      </p>

      {/* Recovered Document Page Preview */}
      {previewFile && (
        <div
          className="rounded-xl border border-border-subtle bg-surface-secondary/30 p-3.5 space-y-2.5"
          data-testid="pdf-repair-preview-section"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
              <FileCheck2 className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>{isEs ? 'Vista previa del PDF reparado' : 'Recovered PDF Preview'}</span>
            </div>
            {diagnostics.preservedPageDimensions && diagnostics.preservedPageDimensions.length > 0 && (
              <span className="text-[11px] font-mono text-text-secondary tabular-nums">
                {diagnostics.preservedPageDimensions[0].widthPt} ×{' '}
                {diagnostics.preservedPageDimensions[0].heightPt} pt
              </span>
            )}
          </div>
          <PdfThumbnailPreview file={previewFile} />
        </div>
      )}

      {/* Structural Integrity Analysis Breakdown */}
      <div className="grid grid-cols-1 gap-3">
        {/* Detected Structural Issues */}
        <div className="rounded-xl border border-border-subtle bg-surface-secondary/30 p-3.5 space-y-2">
          <div className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-text-secondary shrink-0" aria-hidden="true" />
            <span>
              {isEs ? 'Problemas estructurales detectados' : 'Detected Structural Issues'} (
              {diagnostics.detectedAnomalies.length})
            </span>
          </div>
          {diagnostics.detectedAnomalies.length > 0 ? (
            <ul className="space-y-1 text-xs text-text-secondary list-disc pl-4">
              {diagnostics.detectedAnomalies.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-secondary">
              {isEs
                ? 'No se detectaron daños de cabecera, tabla XRef, tráiler ni árbol de páginas.'
                : 'No header, XRef table, trailer, or page-tree anomalies detected.'}
            </p>
          )}
        </div>

        {/* Repairs Applied */}
        {diagnostics.repairedAnomalies.length > 0 && (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {isEs ? 'Reparaciones aplicadas' : 'Repairs Applied'} ({diagnostics.repairedAnomalies.length})
            </div>
            <ul className="space-y-1 text-xs text-text-secondary list-disc pl-4">
              {diagnostics.repairedAnomalies.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Unrecoverable Content & Warnings */}
        {(diagnostics.unrecoveredAnomalies.length > 0 || warnings.length > 0) && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEs ? 'Contenido no recuperado y advertencias' : 'Unrecovered Content & Warnings'}
              </span>
            </div>
            <ul className="space-y-1 text-xs text-text-primary list-disc pl-4">
              {diagnostics.unrecoveredAnomalies.map((item, idx) => (
                <li key={`unrec-${idx}`} className="leading-relaxed">
                  {item}
                </li>
              ))}
              {warnings.map((w, idx) => (
                <li key={`warn-${idx}`} className="leading-relaxed">
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Expandable Recovery Pipeline Stages */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/20 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPipelineStages((prev) => !prev)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-text-primary hover:bg-surface-secondary/50 transition-colors cursor-pointer"
        >
          <span>
            {isEs ? 'Detalles de etapas de recuperación' : 'Recovery Pipeline Details'} (
            {diagnostics.winningStage || 'N/A'})
          </span>
          {showPipelineStages ? (
            <ChevronDown className="w-4 h-4 text-text-secondary" />
          ) : (
            <ChevronRight className="w-4 h-4 text-text-secondary" />
          )}
        </button>
        {showPipelineStages && (
          <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-border-subtle">
            {diagnostics.stages.map((stage) => (
              <div
                key={stage.stageNumber}
                className="rounded-lg border border-border-subtle bg-surface-primary/60 p-2.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">
                    Stage {stage.stageNumber}: {stage.stageName}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      stage.succeeded
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : stage.attempted
                          ? 'text-text-secondary'
                          : 'text-text-tertiary'
                    }`}
                  >
                    {stage.succeeded ? 'PASS' : stage.attempted ? 'SKIPPED/NEXT' : 'NOT NEEDED'}
                  </span>
                </div>
                {stage.notes.length > 0 && (
                  <p className="text-[11px] text-text-secondary leading-relaxed">
                    {stage.notes.join(' ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Scope & Limitations */}
      {allLimitations.length > 0 && (
        <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-3 text-[11px] text-text-secondary space-y-1">
          <div className="font-semibold text-text-primary flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isEs ? 'Alcance y limitaciones' : 'Recovery Scope & Limitations'}</span>
          </div>
          {allLimitations.map((lim, idx) => (
            <p key={idx} className="leading-relaxed">
              {lim}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

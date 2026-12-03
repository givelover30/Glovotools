import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Filter,
  Info,
  Layers,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import type { PdfComparisonReportData } from '../../services/pdf/v2/pdfInspectionAnalysisEngine';

export interface PdfComparisonDownloadItem {
  fileName: string;
  blobUrl: string;
  sizeText: string;
  mimeType?: string;
}

interface PdfComparisonDashboardProps {
  report: PdfComparisonReportData;
  primaryDownload: PdfComparisonDownloadItem;
  additionalOutputs?: PdfComparisonDownloadItem[];
  summary: string;
  warnings?: string[];
  limitations?: string[];
}

function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PdfComparisonDashboard({
  report,
  primaryDownload,
  additionalOutputs = [],
  summary,
  warnings = [],
  limitations = [],
}: PdfComparisonDashboardProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CHANGED' | 'METADATA' | 'VISUAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedTxt, setCopiedTxt] = useState<boolean>(false);

  const filteredPages = report.pages.filter((p) => {
    if (activeFilter === 'CHANGED') {
      if (p.comparisonStatus === 'IDENTICAL') return false;
    }
    if (activeFilter === 'VISUAL') {
      if (p.visualResourceMatch && p.dimensionsMatch) return false;
    }
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matchPage = String(p.pageNumber).includes(q);
      const matchStatus = p.comparisonStatus.toLowerCase().includes(q);
      const matchAdded = p.addedLines.some((l) => l.toLowerCase().includes(q));
      const matchRemoved = p.removedLines.some((l) => l.toLowerCase().includes(q));
      if (!matchPage && !matchStatus && !matchAdded && !matchRemoved) return false;
    }
    return true;
  });

  const handleCopyReport = async () => {
    try {
      const reportLines = [
        `GLOVOTOOLS PDF COMPARISON REPORT`,
        `Document A: ${report.fileNameA} (${formatBytesReadable(report.byteLengthA)}, ${report.pageCountA}p)`,
        `Document B: ${report.fileNameB} (${formatBytesReadable(report.byteLengthB)}, ${report.pageCountB}p)`,
        `Verdict: ${report.areIdentical ? 'IDENTICAL' : 'DIFFERENCES DETECTED'}`,
        `Identical Pages: ${report.identicalPageCount} | Changed: ${report.changedPageCount} | Added: ${report.addedPageCount} | Removed: ${report.removedPageCount}`,
        `Metadata Differences: ${report.metadataDifferences.length}`,
        ...report.pages.map(
          (p) => `Page ${p.pageNumber}: ${p.comparisonStatus} [${p.changeCategories.join(', ')}]`
        ),
      ];
      await navigator.clipboard.writeText(reportLines.join('\n'));
      setCopiedTxt(true);
      setTimeout(() => setCopiedTxt(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5" data-testid="pdf-comparison-dashboard">
      {/* Header Status Card */}
      <div
        className={`rounded-xl border p-5 space-y-4 ${
          report.areIdentical
            ? 'border-emerald-500/35 bg-emerald-500/10 dark:bg-emerald-500/15'
            : 'border-accent/35 bg-surface-secondary/80'
        }`}
      >
        <div className="flex items-start gap-3">
          {report.areIdentical ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <ArrowRightLeft className="w-6 h-6 text-accent shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              {report.areIdentical
                ? isEs
                  ? 'Documentos 100% idénticos'
                  : 'Documents Are 100% Identical'
                : isEs
                  ? 'Diferencias detectadas entre documentos'
                  : 'Differences Detected Between Documents'}
            </h3>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">{summary}</p>
          </div>
        </div>

        {/* File Comparison Quick Info Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border-subtle/70 text-xs">
          <div className="p-2.5 rounded-lg bg-surface-primary/70 border border-border-subtle">
            <div className="font-semibold text-text-primary truncate">
              📄 Doc A: {report.fileNameA}
            </div>
            <div className="text-text-secondary mt-0.5 font-mono">
              {formatBytesReadable(report.byteLengthA)} · {report.pageCountA} page(s)
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-surface-primary/70 border border-border-subtle">
            <div className="font-semibold text-text-primary truncate">
              📑 Doc B: {report.fileNameB}
            </div>
            <div className="text-text-secondary mt-0.5 font-mono">
              {formatBytesReadable(report.byteLengthB)} · {report.pageCountB} page(s)
            </div>
          </div>
        </div>

        {/* Download Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <a
            href={primaryDownload.blobUrl}
            download={primaryDownload.fileName}
            className="no-print ui-btn-result inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            data-testid="download-txt-report-btn"
          >
            <Download className="w-4 h-4" />
            <span>
              {isEs ? 'Descargar informe TXT' : 'Download TXT Report'} ({primaryDownload.sizeText})
            </span>
          </a>

          {additionalOutputs.map((out, idx) => (
            <a
              key={idx}
              href={out.blobUrl}
              download={out.fileName}
              className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-primary text-text-primary hover:bg-surface-hover border border-border-main transition-colors"
              data-testid={`download-report-json-${idx}`}
            >
              <Download className="w-3.5 h-3.5 text-accent" />
              <span>
                {out.fileName.endsWith('.json')
                  ? isEs
                    ? 'Informe JSON'
                    : 'JSON Data Report'
                  : out.fileName} ({out.sizeText})
              </span>
            </a>
          ))}

          <button
            type="button"
            onClick={handleCopyReport}
            className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-primary text-text-primary hover:bg-surface-hover border border-border-main transition-colors ml-auto"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedTxt ? (isEs ? '¡Copiado!' : 'Copied!') : isEs ? 'Copiar resumen' : 'Copy Summary'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Páginas idénticas' : 'Identical Pages'}
          </div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {report.identicalPageCount} / {Math.max(report.pageCountA, report.pageCountB)}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Páginas modificadas' : 'Changed Pages'}
          </div>
          <div className="text-lg font-bold text-accent mt-0.5">{report.changedPageCount}</div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Líneas añadidas/eliminadas' : 'Added / Removed Lines'}
          </div>
          <div className="text-sm font-bold text-text-primary mt-1 font-mono">
            <span className="text-emerald-600 dark:text-emerald-400">+{report.totalAddedLinesCount}</span>{' '}
            / <span className="text-red-600 dark:text-red-400">-{report.totalRemovedLinesCount}</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Diferencias de metadatos' : 'Metadata Diffs'}
          </div>
          <div className="text-lg font-bold text-text-primary mt-0.5">
            {report.metadataDifferences.length}
          </div>
        </div>
      </div>

      {/* Metadata Differences Panel if any */}
      {report.metadataDifferences.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              {isEs ? 'Diferencias en metadatos del documento' : 'Document Metadata Differences Detected'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {report.metadataDifferences.map((m, idx) => (
              <div key={idx} className="p-2 rounded bg-surface-primary/80 border border-border-subtle">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-text-tertiary block">
                  {m.field}
                </span>
                <div className="font-mono text-text-primary mt-0.5 truncate">
                  <span className="text-red-600 dark:text-red-400">A: {m.valueA ?? '(none)'}</span>
                  <span className="text-text-tertiary mx-1.5">→</span>
                  <span className="text-emerald-600 dark:text-emerald-400">B: {m.valueB ?? '(none)'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 bg-surface-secondary/60 p-1 rounded-xl border border-border-subtle">
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeFilter === 'ALL' ? 'bg-surface-primary text-text-primary shadow-sm font-semibold' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {isEs ? `Todas las páginas (${report.pages.length})` : `All Pages (${report.pages.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('CHANGED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeFilter === 'CHANGED' ? 'bg-surface-primary text-text-primary shadow-sm font-semibold' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {isEs ? `Modificadas (${report.changedPageCount + report.addedPageCount + report.removedPageCount})` : `Changed (${report.changedPageCount + report.addedPageCount + report.removedPageCount})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('VISUAL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeFilter === 'VISUAL' ? 'bg-surface-primary text-text-primary shadow-sm font-semibold' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {isEs ? 'Cambios visuales' : 'Visual / Layout'}
          </button>
        </div>

        <div className="relative min-w-[200px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEs ? 'Buscar páginas o texto...' : 'Search pages or text...'}
            className="ui-input pl-9 text-xs py-1.5"
          />
        </div>
      </div>

      {/* Page Comparison Table / Cards */}
      <div className="space-y-3">
        {filteredPages.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary bg-surface-secondary/30 rounded-xl border border-border-subtle">
            {isEs ? 'No se encontraron páginas con el filtro actual.' : 'No pages match the current filter or search query.'}
          </div>
        ) : (
          filteredPages.map((page) => {
            const isIdentical = page.comparisonStatus === 'IDENTICAL';
            return (
              <div
                key={page.pageNumber}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  isIdentical
                    ? 'border-border-subtle bg-surface-primary/60'
                    : 'border-accent/30 bg-surface-secondary/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-surface-secondary flex items-center justify-center font-mono text-xs font-bold text-text-primary">
                      {page.pageNumber}
                    </span>
                    <span className="text-xs font-semibold text-text-primary">
                      {isEs ? `Página ${page.pageNumber}` : `Page ${page.pageNumber}`}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                        page.comparisonStatus === 'IDENTICAL'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : page.comparisonStatus === 'CHANGED'
                            ? 'bg-accent/15 text-accent'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {page.comparisonStatus}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-text-secondary font-mono">
                    <span>
                      Dim A: {page.dimensionsA ? `${page.dimensionsA.widthPt}×${page.dimensionsA.heightPt}pt` : 'N/A'}
                    </span>
                    <span>→</span>
                    <span>
                      Dim B: {page.dimensionsB ? `${page.dimensionsB.widthPt}×${page.dimensionsB.heightPt}pt` : 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Change Categories Badges */}
                {page.changeCategories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {page.changeCategories.map((cat, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-surface-hover text-[10px] font-medium text-text-primary border border-border-subtle"
                      >
                        {cat}
                      </span>
                    ))}
                    {!page.visualResourceMatch && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-[10px] font-medium text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        {isEs ? 'Diferencia visual detectada' : 'Visual Content Diff'}
                      </span>
                    )}
                  </div>
                )}

                {/* Added / Removed Lines Inspection */}
                {(page.addedLines.length > 0 || page.removedLines.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                    {page.removedLines.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 space-y-1">
                        <div className="text-[10px] font-bold text-red-700 dark:text-red-300 uppercase tracking-wider">
                          {isEs ? 'Texto eliminado / anterior' : 'Removed / Previous Text'}
                        </div>
                        {page.removedLines.map((l, i) => (
                          <div key={i} className="text-text-primary truncate">
                            - {l}
                          </div>
                        ))}
                      </div>
                    )}

                    {page.addedLines.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                        <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                          {isEs ? 'Texto añadido / nuevo' : 'Added / New Text'}
                        </div>
                        {page.addedLines.map((l, i) => (
                          <div key={i} className="text-text-primary truncate">
                            + {l}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Disclosures & Warnings */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-4 space-y-2 text-xs text-text-secondary">
        <div className="font-semibold text-text-primary">
          {isEs ? 'Garantías de seguridad y privacidad' : 'Security & Privacy Guarantee'}
        </div>
        <p>
          {isEs
            ? 'Todos los archivos se procesan 100% en el navegador utilizando PDF.js y @cantoo/pdf-lib. Ningún documento original se modifica jamás.'
            : 'All comparisons execute 100% locally in your browser using PDF.js and @cantoo/pdf-lib. Original uploaded files remain completely unmodified.'}
        </p>
        {warnings.length > 0 && (
          <ul className="list-disc pl-4 space-y-1 text-amber-700 dark:text-amber-300 pt-1">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

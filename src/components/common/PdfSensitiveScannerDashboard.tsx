import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Filter,
  Info,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import type { PdfSensitiveScanReportData } from '../../services/pdf/v2/pdfSensitiveScannerEngine';

export interface PdfSensitiveScannerDownloadItem {
  fileName: string;
  blobUrl: string;
  sizeText: string;
  mimeType?: string;
}

interface PdfSensitiveScannerDashboardProps {
  report: PdfSensitiveScanReportData;
  primaryDownload: PdfSensitiveScannerDownloadItem;
  additionalOutputs?: PdfSensitiveScannerDownloadItem[];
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

export default function PdfSensitiveScannerDashboard({
  report,
  primaryDownload,
  additionalOutputs = [],
  summary,
  warnings = [],
  limitations = [],
}: PdfSensitiveScannerDashboardProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [revealValues, setRevealValues] = useState<boolean>(false);
  const [copiedTxt, setCopiedTxt] = useState<boolean>(false);

  const filteredFindings = report.findings.filter((f) => {
    if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
    if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase();
      const matchType = f.type.toLowerCase().includes(q);
      const matchDesc = f.description.toLowerCase().includes(q);
      const matchSnippet = f.snippet.toLowerCase().includes(q);
      const matchPage = f.pageNumber !== null && String(f.pageNumber).includes(q);
      if (!matchType && !matchDesc && !matchSnippet && !matchPage) return false;
    }
    return true;
  });

  const handleCopyReport = async () => {
    try {
      const lines = [
        `GLOVOTOOLS SENSITIVE INFORMATION SCAN REPORT`,
        `File: ${report.fileName} (${formatBytesReadable(report.byteLength)}, ${report.pageCount}p)`,
        `Total Findings: ${report.totalFindings} (High: ${report.highSeverityCount}, Medium: ${report.mediumSeverityCount})`,
        ...report.findings.map(
          (f) => `[${f.severity}] Page ${f.pageNumber ?? 'N/A'}: ${f.type} -> ${revealValues ? f.snippet : f.maskedSnippet}`
        ),
      ];
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedTxt(true);
      setTimeout(() => setCopiedTxt(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5" data-testid="pdf-sensitive-scanner-dashboard">
      {/* Header Status Card */}
      <div
        className={`rounded-xl border p-5 space-y-4 ${
          report.totalFindings === 0
            ? 'border-emerald-500/35 bg-emerald-500/10 dark:bg-emerald-500/15'
            : report.highSeverityCount > 0
              ? 'border-red-500/35 bg-red-500/10 dark:bg-red-500/15'
              : 'border-amber-500/35 bg-amber-500/10 dark:bg-amber-500/15'
        }`}
      >
        <div className="flex items-start gap-3">
          {report.totalFindings === 0 ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : report.highSeverityCount > 0 ? (
            <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              {report.totalFindings === 0
                ? isEs
                  ? 'No se detectaron datos sensibles o PII'
                  : 'No Sensitive Information or PII Detected'
                : isEs
                  ? `Se detectaron ${report.totalFindings} posible(s) riesgo(s) de exposición`
                  : `Detected ${report.totalFindings} Potential Sensitive Finding(s)`}
            </h3>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">{summary}</p>
          </div>
        </div>

        {/* File Quick Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border-subtle/70 text-xs">
          <div className="p-2.5 rounded-lg bg-surface-primary/70 border border-border-subtle">
            <div className="font-semibold text-text-primary truncate">📄 {report.fileName}</div>
            <div className="text-text-secondary mt-0.5 font-mono">
              {formatBytesReadable(report.byteLength)} · {report.pageCount} page(s)
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-surface-primary/70 border border-border-subtle flex items-center justify-between">
            <div>
              <div className="font-semibold text-text-primary">
                {isEs ? 'Valores sensibles en informes' : 'Report Value Masking'}
              </div>
              <div className="text-text-secondary mt-0.5 text-[11px]">
                {revealValues
                  ? isEs
                    ? 'Valores expuestos en pantalla (precaución)'
                    : 'Values unmasked in UI (use caution)'
                  : isEs
                    ? 'Valores enmascarados por privacidad'
                    : 'Values masked by default for privacy'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRevealValues(!revealValues)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary text-text-primary hover:bg-surface-hover border border-border-main transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              {revealValues ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{revealValues ? (isEs ? 'Ocultar' : 'Mask') : isEs ? 'Revelar' : 'Reveal'}</span>
            </button>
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
            {isEs ? 'Total de hallazgos' : 'Total Findings'}
          </div>
          <div className="text-lg font-bold text-text-primary mt-0.5">{report.totalFindings}</div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Severidad alta' : 'High Severity'}
          </div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              report.highSeverityCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {report.highSeverityCount}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Severidad media' : 'Medium Severity'}
          </div>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {report.mediumSeverityCount}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-subtle">
          <div className="text-[11px] font-medium text-text-secondary">
            {isEs ? 'Metadatos / Archivos' : 'Metadata / Attachments'}
          </div>
          <div className="text-lg font-bold text-text-primary mt-0.5">
            {report.metadataFindingsCount + report.attachmentFindingsCount}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 bg-surface-secondary/60 p-1 rounded-xl border border-border-subtle">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  severityFilter === sev ? 'bg-surface-primary text-text-primary shadow-sm font-semibold' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {sev === 'ALL' ? (isEs ? 'Todas severidades' : 'All Severities') : sev}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="ui-select text-xs py-1.5"
          >
            <option value="ALL">{isEs ? 'Todas las categorías' : 'All Categories'}</option>
            <option value="PERSONAL_INFO">{isEs ? 'Información Personal (PII)' : 'Personal Info (PII)'}</option>
            <option value="DOCUMENT_SECURITY">{isEs ? 'Seguridad del Documento' : 'Document Security'}</option>
            <option value="REDACTION_INSPECTION">{isEs ? 'Inspección de Redacción' : 'Redaction Inspection'}</option>
            <option value="METADATA">{isEs ? 'Metadatos' : 'Metadata'}</option>
          </select>
        </div>

        <div className="relative min-w-[200px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-text-tertiary absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEs ? 'Buscar hallazgos...' : 'Search findings...'}
            className="ui-input pl-9 text-xs py-1.5"
          />
        </div>
      </div>

      {/* Findings List */}
      <div className="space-y-3">
        {filteredFindings.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary bg-surface-secondary/30 rounded-xl border border-border-subtle">
            {isEs ? 'No se encontraron hallazgos con los filtros seleccionados.' : 'No findings match the selected severity or category filter.'}
          </div>
        ) : (
          filteredFindings.map((finding) => (
            <div
              key={finding.id}
              className={`rounded-xl border p-4 space-y-2.5 ${
                finding.severity === 'HIGH'
                  ? 'border-red-500/30 bg-red-500/5'
                  : finding.severity === 'MEDIUM'
                    ? 'border-amber-500/30 bg-amber-500/5'
                    : 'border-border-subtle bg-surface-primary/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      finding.severity === 'HIGH'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : finding.severity === 'MEDIUM'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-surface-secondary text-text-secondary'
                    }`}
                  >
                    {finding.severity}
                  </span>
                  <span className="text-xs font-bold text-text-primary">{finding.type}</span>
                  <span className="text-[11px] font-mono text-text-secondary">
                    {finding.pageNumber !== null ? (isEs ? `Pág. ${finding.pageNumber}` : `Page ${finding.pageNumber}`) : (isEs ? 'Metadatos / Archivo' : 'Metadata / Global')}
                  </span>
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-surface-secondary text-text-secondary">
                  {finding.confidence}
                </span>
              </div>

              <p className="text-xs text-text-primary leading-relaxed">{finding.description}</p>

              <div className="p-2.5 rounded-lg bg-surface-primary border border-border-subtle font-mono text-xs text-text-primary break-all flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-text-tertiary block mb-0.5">
                    {isEs ? 'Evidencia / Valor detectado:' : 'Detected Evidence Value:'}
                  </span>
                  <span className={finding.severity === 'HIGH' ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                    {revealValues ? finding.snippet : finding.maskedSnippet}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-text-secondary font-medium">
                💡 <span className="font-semibold text-text-primary">{isEs ? 'Acción recomendada:' : 'Recommended Action:'}</span> {finding.recommendedAction}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Disclosures & Warnings */}
      <div className="rounded-xl border border-border-subtle bg-surface-secondary/40 p-4 space-y-2 text-xs text-text-secondary">
        <div className="font-semibold text-text-primary">
          {isEs ? 'Aviso legal y de privacidad' : 'Privacy & Legal Disclaimer'}
        </div>
        <p>
          {isEs
            ? 'Este escáner opera 100% en el navegador utilizando heurísticas locales. No es una certificación de cumplimiento legal ni garantiza la ausencia de información confidencial.'
            : 'This scanner operates 100% locally in your browser using heuristic pattern matching. It is not a legal compliance certification or absolute guarantee of zero data exposure.'}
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

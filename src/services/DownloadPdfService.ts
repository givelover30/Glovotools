import type { Language } from '../i18n/translations.ts';

export interface PdfReportInputRow {
  label: string;
  value: string;
}

export interface PdfReportPrimaryCard {
  label?: string;
  value: string;
  unit?: string;
  statusBadge?: string;
  subtext?: string;
}

export interface PdfReportMetricCard {
  label: string;
  value: string;
  hint?: string;
}

export interface PdfReportBreakdownItem {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface PdfReportChartItem {
  title?: string;
  /** Direct PNG data URL (e.g. from <canvas>) */
  pngDataUrl?: string;
  /** Serialized SVG markup rasterized to 2x HiDPI PNG before embedding */
  svgMarkup?: string;
  width: number;
  height: number;
}

export interface PdfReportTable {
  title?: string;
  subtitle?: string;
  headers: string[];
  rows: string[][];
}

export interface PdfReportNote {
  title?: string;
  text: string;
  mono?: boolean;
}

export interface PrintableReportData {
  calculatorName: string;
  categoryLine: string;
  subtitle: string;
  generatedOnLabel: string;
  timestamp: string;
  inputsHeading: string;
  resultsHeading: string;
  footerText: string;
  language: Language;
  inputs: PdfReportInputRow[];
  primaryCard?: PdfReportPrimaryCard;
  metrics: PdfReportMetricCard[];
  breakdowns: PdfReportBreakdownItem[];
  charts: PdfReportChartItem[];
  tables: PdfReportTable[];
  notes: PdfReportNote[];
  /** Fallback text blocks if a specialized tool renders unstructured output */
  fallbackParagraphs: string[];
}

export interface DownloadPdfResult {
  filename: string;
  byteLength: number;
  mimeType: 'application/pdf';
}

/**
 * Glovotools DownloadPdfService
 *
 * Captures the live calculator result state and renders a genuine, multi-page PDF
 * document powered by `jsPDF` (via `MortgagePdfExportService`) with Glovotools
 * branding, structured inputs, green result highlights, KPI tiles, breakdowns,
 * HiDPI charts, complete amortization schedules / tables with repeated headers,
 * and Page X of Y footers.
 */
export const DownloadPdfService = {
  /**
   * Builds a clean, standardized PDF filename:
   * Glovotools_Loan_Mortgage_Calculator_2026-11-24.pdf
   */
  buildFileName(calculatorName: string, date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStamp = `${year}-${month}-${day}`;

    const cleanName = calculatorName
      .replace(/&/g, ' ')
      .replace(/[^a-zA-Z0-9\s]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join('_')
      .slice(0, 64);

    return `Glovotools_${cleanName || 'Calculation_Report'}_${dateStamp}.pdf`;
  },

  /**
   * Renders a multi-page PDF binary (Uint8Array) using `jsPDF` via `MortgagePdfExportService`.
   */
  async generatePdfBytes(data: PrintableReportData): Promise<Uint8Array> {
    const { MortgagePdfExportService } = await import('./MortgagePdfExportService.ts');
    return MortgagePdfExportService.generatePdfBytes(data);
  },

  /**
   * Generates a valid `application/pdf` Blob and standardized filename.
   */
  async createPdfBlob(data: PrintableReportData): Promise<{
    blob: Blob;
    filename: string;
    byteLength: number;
  }> {
    const pdfBytes = await DownloadPdfService.generatePdfBytes(data);
    const filename = DownloadPdfService.buildFileName(data.calculatorName);
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    return { blob, filename, byteLength: pdfBytes.byteLength };
  },

  /**
   * Generates and downloads a genuine `.pdf` report directly to the user's device,
   * revoking the temporary object URL after the download is initiated.
   */
  async downloadReport(data: PrintableReportData): Promise<DownloadPdfResult> {
    const { blob, filename, byteLength } = await DownloadPdfService.createPdfBlob(data);

    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 5000);
    }

    return {
      filename,
      byteLength,
      mimeType: 'application/pdf'
    };
  },

  /**
   * Captures the live calculator result state directly from the active workspace DOM
   * and immediately downloads the multi-page PDF report.
   */
  async downloadFromWorkspace(
    workspace?: HTMLElement | null,
    options: {
      scope?: 'workspace' | 'result-only';
      language?: Language;
      documentTitle?: string;
    } = {}
  ): Promise<DownloadPdfResult> {
    if (typeof document === 'undefined') {
      throw new Error('DownloadPdfService requires a browser DOM environment.');
    }

    const targetWorkspace =
      workspace ||
      document.querySelector<HTMLElement>('[data-print-workspace="true"]');

    if (!targetWorkspace) {
      throw new Error('No active calculator result workspace found.');
    }

    const { buildPrintablePayload } = await import('../utils/printResult.ts');
    const payload = buildPrintablePayload(targetWorkspace, {
      scope: options.scope ?? 'workspace',
      language: options.language ?? 'en',
      documentTitle: options.documentTitle
    });

    return DownloadPdfService.downloadReport(payload.reportData);
  }
};

import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PDFDocument } from 'pdf-lib';
import { MortgagePdfExportService, sanitizePdfText } from '../services/MortgagePdfExportService.ts';
import { DownloadPdfService, type PrintableReportData } from '../services/DownloadPdfService.ts';
import { I18nProvider } from '../i18n/I18nContext.tsx';
import { CurrencyProvider } from '../i18n/CurrencyContext.tsx';
import LoanCalculator from '../components/calculators/LoanCalculator.tsx';
import { TRANSLATIONS } from '../i18n/translations.ts';

function createSampleMortgageReport(overrides: Partial<PrintableReportData> = {}): PrintableReportData {
  return {
    calculatorName: 'Loan & Mortgage Calculator',
    categoryLine: 'Financial · Loans & Mortgages',
    subtitle: 'Calculate monthly payments, total interest, and full amortization schedules.',
    generatedOnLabel: 'Calculated on',
    timestamp: 'Nov 28, 2026, 05:00 PM',
    inputsHeading: 'Input Values',
    resultsHeading: 'Calculation Result',
    footerText: 'Generated with Glovotools · Browser-based calculation summary',
    language: 'en',
    inputs: [
      { label: 'Loan Amount', value: '$350,000' },
      { label: 'Annual Interest Rate', value: '6.5%' },
      { label: 'Loan Term', value: '30 Years (360 payments)' },
      { label: 'Down Payment', value: '$70,000' },
      { label: 'Monthly Tax & Insurance', value: '$420' }
    ],
    primaryCard: {
      label: 'Monthly Payment (P&I)',
      value: '$1,769.79',
      unit: '/ mo',
      statusBadge: '30-Year Fixed',
      subtext: '360 fixed monthly payments at 6.5% APR on $280,000 financed principal'
    },
    metrics: [
      { label: 'Total Interest', value: '$357,124.51', hint: '56% of total cost' },
      { label: 'Total Loan Cost', value: '$637,124.51', hint: '30 year total' },
      { label: 'Est. Total Monthly (PITI)', value: '$2,189.79', hint: 'Includes tax & insurance' },
      { label: 'Principal Financed', value: '$280,000.00' }
    ],
    breakdowns: [
      { label: 'Principal Financed', value: '$280,000.00' },
      { label: 'Total Interest Paid', value: '$357,124.51' },
      { label: 'Est. Monthly Tax & Insurance', value: '$420.00' },
      { label: 'Total Est. Monthly (PITI)', value: '$2,189.79', highlight: true }
    ],
    charts: [],
    tables: [
      {
        title: 'Amortization Preview',
        subtitle: '$1,769.79 / mo',
        headers: ['Month', 'Payment', 'Principal', 'Interest', 'Remaining Balance'],
        rows: [
          ['Month 1', '$1,769.79', '$253.12', '$1,516.67', '$279,746.88'],
          ['Month 2', '$1,769.79', '$254.49', '$1,515.30', '$279,492.39'],
          ['Month 3', '$1,769.79', '$255.87', '$1,513.92', '$279,236.52']
        ]
      }
    ],
    notes: [
      {
        title: 'Formula',
        text: 'M = P * [r(1 + r)^n] / [(1 + r)^n - 1]',
        mono: true
      }
    ],
    fallbackParagraphs: [],
    ...overrides
  };
}

describe('MortgagePdfExportService (jsPDF)', () => {
  it('builds standardized Glovotools PDF filenames', () => {
    const fixedDate = new Date(2026, 10, 28);
    expect(MortgagePdfExportService.buildFileName('Loan & Mortgage Calculator', fixedDate)).toBe(
      'Glovotools_Loan_Mortgage_Calculator_2026-11-28.pdf'
    );
    expect(MortgagePdfExportService.buildFileName('FHA Loan Calculator', fixedDate)).toBe(
      'Glovotools_FHA_Loan_Calculator_2026-11-28.pdf'
    );
  });

  it('generates a valid branded PDF via jsPDF with expected metadata', async () => {
    const report = createSampleMortgageReport();
    const bytes = await MortgagePdfExportService.generatePdfBytes(report);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(1500);

    const header = new TextDecoder('ascii').decode(bytes.slice(0, 8));
    expect(header.startsWith('%PDF-1.')).toBe(true);

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(parsed.getTitle()).toBe('Loan & Mortgage Calculator - Glovotools');
    expect(parsed.getAuthor()).toBe('Glovotools');
    expect(parsed.getCreator()).toContain('jsPDF');

    const compactBytes = await MortgagePdfExportService.generatePdfBytes(
      createSampleMortgageReport({ tables: [], notes: [] })
    );
    const compactParsed = await PDFDocument.load(compactBytes);
    expect(compactParsed.getPageCount()).toBe(1);
  });

  it('paginates a full 360-month amortization schedule across multiple pages', async () => {
    const rows = Array.from({ length: 360 }, (_, idx) => [
      `Month ${idx + 1}`,
      '$1,769.79',
      '$500.00',
      '$1,269.79',
      `$${(280000 - (idx + 1) * 777).toLocaleString('en-US')}.00`
    ]);

    const report = createSampleMortgageReport({
      tables: [
        {
          title: 'Complete Amortization Schedule (360 Months)',
          subtitle: '$1,769.79 / mo',
          headers: ['Month', 'Payment', 'Principal', 'Interest', 'Remaining Balance'],
          rows
        }
      ]
    });

    const bytes = await MortgagePdfExportService.generatePdfBytes(report);
    const parsed = await PDFDocument.load(bytes);

    expect(parsed.getPageCount()).toBeGreaterThan(5);
  });

  it('embeds PNG chart images and sanitizes Unicode & multi-currency text cleanly', async () => {
    // Minimal valid 1x1 emerald PNG
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    expect(sanitizePdfText('€1,580.17 — ₹45,000 ≤ 43% → OK')).toBe(
      '€1,580.17 - INR 45,000 <= 43% -> OK'
    );

    const report = createSampleMortgageReport({
      calculatorName: 'European & Global Mortgage — Calculator',
      primaryCard: {
        label: 'Monthly Payment',
        value: '€1,580.17',
        unit: '/ mo',
        subtext: 'Fixed rate ≤ 6.5% — INR 140,000 equivalent'
      },
      charts: [
        {
          title: 'Principal Balance Over Time',
          pngDataUrl: tinyPngDataUrl,
          width: 480,
          height: 220
        }
      ]
    });

    const bytes = await MortgagePdfExportService.generatePdfBytes(report);
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('delegates DownloadPdfService.generatePdfBytes and createPdfBlob to the jsPDF service', async () => {
    const report = createSampleMortgageReport();
    const { blob, filename, byteLength } = await DownloadPdfService.createPdfBlob(report);

    expect(blob.type).toBe('application/pdf');
    expect(byteLength).toBeGreaterThan(1500);
    expect(filename).toMatch(/^Glovotools_Loan_Mortgage_Calculator_\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('provides Save as PDF and toast translations across all 9 supported languages', () => {
    const expectedLangs = ['en', 'es', 'fr', 'pt-BR', 'de', 'it', 'ja', 'zh-CN', 'pl'];
    for (const lang of expectedLangs) {
      const dict = TRANSLATIONS[lang];
      expect(dict['btn.savePdf']?.trim().length).toBeGreaterThan(0);
      expect(dict['pdf.generating']?.trim().length).toBeGreaterThan(0);
      expect(dict['pdf.toastSaved']?.trim().length).toBeGreaterThan(0);
      expect(dict['pdf.toastFailed']?.trim().length).toBeGreaterThan(0);
    }
  });

  it('renders the Save as PDF button inside LoanCalculator results panel', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        I18nProvider,
        null,
        React.createElement(
          CurrencyProvider,
          null,
          React.createElement(LoanCalculator, { initialTermYears: '30' })
        )
      )
    );

    expect(html).toContain('data-export-pdf-trigger="true"');
    expect(html).toContain('Save as PDF');
    expect(html).toContain('data-print-complete-table="true"');
  });
});

import React, { useCallback, useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { DownloadPdfService } from '../../services/DownloadPdfService.ts';
import ToastNotification from './ToastNotification.tsx';

export interface ExportPdfButtonProps {
  /** Override localized label (defaults to t('btn.savePdf')) */
  label?: string;
  /** 'workspace' exports inputs + results + charts + schedules; 'result-only' omits upload dropzones */
  scope?: 'workspace' | 'result-only';
  /** Optional custom document title for header and PDF filename */
  documentTitle?: string;
  /** Visual variant matching existing Glovotools action buttons */
  variant?: 'result' | 'secondary';
  /** Compact sizing for dense toolbars */
  size?: 'xs' | 'sm';
  /** Disable when no valid result is available */
  disabled?: boolean;
  /** Optional callback executed immediately prior to PDF generation */
  onBeforeExport?: () => void;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Reusable "Save as PDF" action button for Glovotools mortgage and financial calculators.
 * Captures the owning calculator workspace, generates a branded multi-page PDF via jsPDF
 * (MortgagePdfExportService / DownloadPdfService), downloads it immediately, and shows
 * a brief ToastNotification confirmation.
 */
export default function ExportPdfButton({
  label,
  scope = 'workspace',
  documentTitle,
  variant = 'result',
  size = 'xs',
  disabled = false,
  onBeforeExport,
  className = ''
}: ExportPdfButtonProps) {
  const { language, t } = useTranslation();
  const [isExporting, setIsExporting] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastKey, setToastKey] = useState(0);

  const buttonLabel = isExporting
    ? t('pdf.generating')
    : label || t('btn.savePdf');

  const handleCloseToast = useCallback(() => {
    setToastOpen(false);
  }, []);

  const handleExportPdf = async (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || isExporting) return;

    const triggerEl = event.currentTarget;
    const workspace =
      triggerEl.closest<HTMLElement>('[data-print-workspace="true"]') ||
      (typeof document !== 'undefined'
        ? document.querySelector<HTMLElement>('[data-print-workspace="true"]')
        : null);

    onBeforeExport?.();
    setIsExporting(true);

    try {
      const customTarget = workspace?.querySelector<HTMLElement>('[data-custom-pdf-export="true"]');
      if (customTarget) {
        const customEvent = new CustomEvent<{ handledPromise?: Promise<unknown> }>('glovo:export-pdf', {
          bubbles: false,
          cancelable: true,
          detail: {}
        });
        const notCanceled = customTarget.dispatchEvent(customEvent);
        if (!notCanceled || customEvent.detail?.handledPromise) {
          if (customEvent.detail?.handledPromise) {
            await customEvent.detail.handledPromise;
          }
          setToastMessage(t('pdf.toastSaved'));
          setToastKey((prev) => prev + 1);
          setToastOpen(true);
          return;
        }
      }

      await DownloadPdfService.downloadFromWorkspace(workspace, {
        scope,
        language,
        documentTitle
      });
      setToastMessage(t('pdf.toastSaved'));
      setToastKey((prev) => prev + 1);
      setToastOpen(true);
    } catch {
      setToastMessage(t('pdf.toastFailed'));
      setToastKey((prev) => prev + 1);
      setToastOpen(true);
    } finally {
      setIsExporting(false);
    }
  };

  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs gap-1.5 rounded-lg'
      : 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg';

  const variantClass =
    variant === 'secondary'
      ? 'text-text-secondary hover:text-text-primary bg-surface hover:bg-surface-hover border border-border-main'
      : 'bg-surface text-text-primary border border-border-main hover:bg-[#EA580C] hover:text-white hover:border-[#EA580C] transition-colors duration-200 group';

  return (
    <>
      <button
        type="button"
        onClick={handleExportPdf}
        disabled={disabled || isExporting}
        aria-label={buttonLabel}
        title={buttonLabel}
        data-export-pdf-trigger="true"
        className={`no-print inline-flex items-center justify-center font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`.trim()}
      >
        {isExporting ? (
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-text-secondary group-hover:text-white transition-colors duration-200" aria-hidden="true" />
        ) : (
          <FileDown className="w-3.5 h-3.5 shrink-0 text-text-secondary group-hover:text-white transition-colors duration-200" aria-hidden="true" />
        )}
        <span>{buttonLabel}</span>
      </button>

      <ToastNotification
        open={toastOpen}
        message={toastMessage}
        onClose={handleCloseToast}
        closeLabel={t('btn.close')}
        triggerKey={toastKey}
        dataAttr="pdf-export"
      />
    </>
  );
}

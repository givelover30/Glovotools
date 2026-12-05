import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface PdfLargeFileBannerProps {
  message: string | null;
  onDismiss?: () => void;
  className?: string;
}

export default function PdfLargeFileBanner({
  message,
  onDismiss,
  className = ''
}: PdfLargeFileBannerProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      data-testid="pdf-large-file-warning"
      className={`rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-100 flex items-start justify-between gap-3 ${className}`.trim()}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle
          className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss large file notice"
          className="p-1 rounded-md text-amber-700 dark:text-amber-300 hover:bg-amber-200/50 dark:hover:bg-amber-800/40 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

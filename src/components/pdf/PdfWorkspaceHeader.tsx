import React from 'react';
import { Lock } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';

interface PdfWorkspaceHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  actionButton?: React.ReactNode;
  badges?: React.ReactNode;
}

export default function PdfWorkspaceHeader({
  eyebrow,
  title,
  description,
  actionButton,
  badges
}: PdfWorkspaceHeaderProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          <span className="font-semibold text-[#2563EB] dark:text-blue-400">{eyebrow}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{isEs ? 'Local en navegador' : 'Browser-local'}</span>
          </span>
          {badges}
        </div>
        <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {description && (
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            {description}
          </p>
        )}
      </div>

      {actionButton && <div className="no-print flex items-center gap-2 shrink-0">{actionButton}</div>}
    </div>
  );
}

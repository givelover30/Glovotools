import React from 'react';
import type { PdfAccentTone, VisualPdfCategoryMeta } from './pdfCategories.ts';

interface PdfCategoryCardProps {
  category: VisualPdfCategoryMeta;
  isEs: boolean;
  isSelected?: boolean;
  onSelect: (categoryId: VisualPdfCategoryMeta['id']) => void;
}

const ICON_TONE: Record<PdfAccentTone, string> = {
  blue: 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 border-blue-200/70 dark:border-blue-800/60',
  purple: 'bg-purple-50 dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400 border-purple-200/70 dark:border-purple-800/60',
  indigo: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-800/60',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/60',
  amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/60',
  rose: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60',
  teal: 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-800/60',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
};

export default function PdfCategoryCard({
  category,
  isEs,
  isSelected = false,
  onSelect
}: PdfCategoryCardProps) {
  const Icon = category.icon;
  const count = category.toolIds.length;

  return (
    <button
      type="button"
      onClick={() => onSelect(category.id)}
      aria-pressed={isSelected}
      className={`group text-left rounded-xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
        isSelected
          ? 'border-[#2563EB] bg-blue-50/60 dark:bg-blue-950/35 ring-2 ring-[#2563EB]/20'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] hover:border-[#2563EB]/70 dark:hover:border-blue-500/70 hover:shadow-xs'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${ICON_TONE[category.tone]}`}
        >
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
        <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
          {count} {count === 1 ? (isEs ? 'herr.' : 'tool') : (isEs ? 'herrs.' : 'tools')}
        </span>
      </div>

      <div className="space-y-1">
        <h3
          className={`text-sm font-bold leading-snug transition-colors ${
            isSelected
              ? 'text-[#1D4ED8] dark:text-blue-300'
              : 'text-slate-900 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400'
          }`}
        >
          {isEs ? category.titleEs : category.titleEn}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
          {isEs ? category.descriptionEs : category.descriptionEn}
        </p>
      </div>
    </button>
  );
}

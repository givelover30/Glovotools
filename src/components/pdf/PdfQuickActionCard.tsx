import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { CalculatorId } from '../../types.ts';
import { getVisualPdfCategoryForTool, type PdfAccentTone, type PopularPdfQuickTool } from './pdfCategories.ts';

interface PdfQuickActionCardProps {
  tool: PopularPdfQuickTool;
  isEs: boolean;
  onSelect: (id: CalculatorId) => void;
}

const TONE_CLASSES: Record<PdfAccentTone, string> = {
  blue: 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 border-blue-200/70 dark:border-blue-800/60',
  purple: 'bg-purple-50 dark:bg-purple-950/40 text-[#7C3AED] dark:text-purple-400 border-purple-200/70 dark:border-purple-800/60',
  indigo: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-800/60',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/60',
  amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/60',
  rose: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/60',
  teal: 'bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-800/60',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
};

export default function PdfQuickActionCard({
  tool,
  isEs,
  onSelect
}: PdfQuickActionCardProps) {
  const category = getVisualPdfCategoryForTool(tool.id);
  const Icon = category?.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(tool.id)}
      className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] hover:border-[#2563EB] dark:hover:border-blue-500 p-4 shadow-2xs hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${TONE_CLASSES[tool.tone]}`}
        >
          {Icon && <Icon className="w-5 h-5" aria-hidden="true" />}
        </div>
        <ArrowRight
          className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
          aria-hidden="true"
        />
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
          {isEs ? tool.labelEs : tool.labelEn}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
          {isEs ? tool.shortDescEs : tool.shortDescEn}
        </p>
      </div>
    </button>
  );
}

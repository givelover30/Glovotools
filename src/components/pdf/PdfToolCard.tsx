import React from 'react';
import { ArrowRight, Star } from 'lucide-react';
import type { CalculatorId, CalculatorMeta } from '../../types.ts';
import ToolIconBadge from '../common/ToolIconBadge.tsx';
import { getVisualPdfCategoryForTool } from './pdfCategories.ts';

interface PdfToolCardProps {
  tool: CalculatorMeta;
  isEs: boolean;
  isFavorite?: boolean;
  onSelect: (id: CalculatorId) => void;
  onToggleFavorite?: (id: CalculatorId) => void;
}

export default function PdfToolCard({
  tool,
  isEs,
  isFavorite = false,
  onSelect,
  onToggleFavorite
}: PdfToolCardProps) {
  const visualCategory = getVisualPdfCategoryForTool(tool.id);
  const categoryLabel = visualCategory
    ? isEs
      ? visualCategory.titleEs
      : visualCategory.titleEn
    : tool.category;

  return (
    <div className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] hover:border-[#2563EB] dark:hover:border-blue-500 p-4 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0">
          <ToolIconBadge tool={tool} size="md" className="shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-[#2563EB] dark:text-blue-400 truncate">
              {categoryLabel}
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
              <button
                type="button"
                onClick={() => onSelect(tool.id)}
                className="text-left focus:outline-none cursor-pointer after:absolute after:inset-0 after:content-['']"
              >
                {tool.name}
              </button>
            </h3>
          </div>
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            aria-label={
              isFavorite
                ? isEs
                  ? `Quitar ${tool.name} de favoritos`
                  : `Remove ${tool.name} from favorites`
                : isEs
                ? `Guardar ${tool.name} en favoritos`
                : `Save ${tool.name} to favorites`
            }
            className={`relative z-10 p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              isFavorite
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
        {tool.shortDesc}
      </p>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
        <span>{isEs ? 'Abrir herramienta' : 'Open tool'}</span>
        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
      </div>
    </div>
  );
}

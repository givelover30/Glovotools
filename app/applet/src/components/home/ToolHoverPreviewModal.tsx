import React from 'react';
import { CalculatorMeta, CalculatorId } from '../../types.ts';
import { Star, ArrowRight } from 'lucide-react';

interface ToolHoverPreviewModalProps {
  tool: CalculatorMeta;
  categoryLabel: string;
  anchorRect: DOMRect;
  isFavorite: boolean;
  onClose: () => void;
  onSelect: (id: CalculatorId) => void;
  onToggleFavorite: (id: CalculatorId) => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

export default function ToolHoverPreviewModal({
  tool,
  categoryLabel,
  anchorRect,
  isFavorite,
  onClose: _onClose,
  onSelect,
  onToggleFavorite,
  onMouseEnter,
  onMouseLeave
}: ToolHoverPreviewModalProps) {
  const top = Math.min(window.innerHeight - 200, anchorRect.bottom + 8);
  const left = Math.min(window.innerWidth - 320, Math.max(16, anchorRect.left));

  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ top: `${top}px`, left: `${left}px` }}
      className="fixed z-50 w-80 p-4 rounded-2xl bg-surface border border-border-main shadow-xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <span className="text-[10px] font-semibold text-text-tertiary uppercase tracking-wider">
            {categoryLabel}
          </span>
          <h4 className="text-base font-bold text-text-primary">{tool.name}</h4>
        </div>
        <button
          type="button"
          onClick={() => onToggleFavorite(tool.id)}
          className="p-1 rounded-lg hover:bg-surface-secondary text-text-tertiary hover:text-amber-500 transition"
        >
          <Star className={`w-4 h-4 ${isFavorite ? 'text-amber-400 fill-amber-400' : ''}`} />
        </button>
      </div>

      <p className="text-xs text-text-secondary mb-4 leading-relaxed">{tool.shortDesc}</p>

      <button
        type="button"
        onClick={() => onSelect(tool.id)}
        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
      >
        <span>Open Tool</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

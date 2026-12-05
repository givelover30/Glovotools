import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { getLocalizedCalculator } from '../../i18n/esTranslations.ts';
import type { CalculatorId, CalculatorMeta } from '../../types.ts';
import { intentSearch } from '../../utils/intentSearch.ts';
import {
  getAllUniquePdfEcosystemTools,
  getVisualPdfCategoryForTool
} from './pdfCategories.ts';

interface PdfSearchProps {
  onSelectTool: (toolId: CalculatorId) => void;
  placeholder?: string;
  inputId?: string;
}

const QUICK_SEARCH_HINTS: Array<{ query: string; labelEn: string; labelEs: string }> = [
  { query: 'merge', labelEn: 'Merge', labelEs: 'Unir' },
  { query: 'compress', labelEn: 'Compress', labelEs: 'Comprimir' },
  { query: 'word', labelEn: 'PDF to Word', labelEs: 'PDF a Word' },
  { query: 'sign', labelEn: 'Sign', labelEs: 'Firmar' },
  { query: 'ocr', labelEn: 'OCR', labelEs: 'OCR' },
  { query: 'protect', labelEn: 'Protect', labelEs: 'Proteger' }
];

export default function PdfSearch({
  onSelectTool,
  placeholder,
  inputId = 'pdf-hub-search-input'
}: PdfSearchProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const uniquePdfPool = useMemo(() => getAllUniquePdfEcosystemTools(), []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    // Use existing intentSearch scoped exclusively to the 63 unique PDF ecosystem tools
    const ranked = intentSearch(query, uniquePdfPool);
    const seen = new Set(ranked.map((r) => r.id));

    // Also evaluate localized names/descriptions so ES queries match cleanly
    const extraMatches: CalculatorMeta[] = [];
    for (const raw of uniquePdfPool) {
      if (seen.has(raw.id)) continue;
      const localized = getLocalizedCalculator(raw, language);
      if (
        localized.name.toLowerCase().includes(q) ||
        localized.shortDesc.toLowerCase().includes(q) ||
        raw.id.toLowerCase().includes(q)
      ) {
        extraMatches.push(raw);
        seen.add(raw.id);
      }
    }

    return [...ranked, ...extraMatches].slice(0, 8);
  }, [query, uniquePdfPool, language]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  const handleSelect = (toolId: CalculatorId) => {
    setIsOpen(false);
    setQuery('');
    onSelectTool(toolId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && results.length > 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
    }
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = activeIndex >= 0 ? results[activeIndex] : results[0];
      if (target) {
        handleSelect(target.id);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-2">
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen && results.length > 0}
          aria-controls={`${inputId}-listbox`}
          aria-label={isEs ? 'Buscar herramientas PDF' : 'Search PDF tools'}
          placeholder={
            placeholder ||
            (isEs
              ? 'Buscar entre 63 herramientas PDF (ej. unir, comprimir, Word, OCR, firmar)...'
              : 'Search 63 PDF tools (e.g. merge, compress, Word, OCR, sign)...')
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (query.trim().length >= 2) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 shadow-2xs transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            aria-label={isEs ? 'Limpiar búsqueda PDF' : 'Clear PDF search'}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {isOpen && query.trim().length >= 2 && (
          <div
            id={`${inputId}-listbox`}
            role="listbox"
            className="absolute z-40 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141A24] shadow-lg overflow-hidden"
          >
            {results.length === 0 ? (
              <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? `No se encontraron herramientas PDF para "${query}".`
                  : `No PDF tools found matching "${query}".`}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                {results.map((rawTool, index) => {
                  const localized = getLocalizedCalculator(rawTool, language);
                  const visualCat = getVisualPdfCategoryForTool(rawTool.id);
                  const isActive = index === activeIndex;
                  return (
                    <li key={rawTool.id} role="option" aria-selected={isActive}>
                      <button
                        type="button"
                        onClick={() => handleSelect(rawTool.id)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-200'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {localized.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {visualCat
                              ? isEs
                                ? visualCat.titleEs
                                : visualCat.titleEn
                              : rawTool.category}{' '}
                            · {localized.shortDesc}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Quick search triggers (interactive buttons, zero static pills) */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span>{isEs ? 'Sugerencias:' : 'Quick search:'}</span>
        {QUICK_SEARCH_HINTS.map((hint) => (
          <button
            key={hint.query}
            type="button"
            onClick={() => {
              setQuery(hint.query);
              setIsOpen(true);
            }}
            className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400 text-slate-600 dark:text-slate-300 font-medium transition-colors cursor-pointer"
          >
            {isEs ? hint.labelEs : hint.labelEn}
          </button>
        ))}
      </div>
    </div>
  );
}

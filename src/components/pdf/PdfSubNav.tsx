import React, { useState } from 'react';
import { ArrowLeft, FileText, Menu, Search, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';

interface PdfSubNavProps {
  totalPdfTools: number;
  activeView: 'hub' | 'category';
  activeSectionTitle?: string;
  onNavigateAllDirectories?: () => void;
  onNavigatePdfHub?: () => void;
  onJumpSection?: (sectionId: string) => void;
  onOpenAllPdfTools?: () => void;
}

export default function PdfSubNav({
  totalPdfTools,
  activeView,
  activeSectionTitle,
  onNavigateAllDirectories,
  onNavigatePdfHub,
  onJumpSection,
  onOpenAllPdfTools
}: PdfSubNavProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: string; labelEn: string; labelEs: string; onClick: () => void }> =
    activeView === 'hub'
      ? [
          {
            id: 'popular',
            labelEn: 'Popular Tools',
            labelEs: 'Populares',
            onClick: () => onJumpSection?.('pdf-popular-section')
          },
          {
            id: 'categories',
            labelEn: '10 Categories',
            labelEs: '10 Categorías',
            onClick: () => onJumpSection?.('pdf-categories-section')
          },
          {
            id: 'directory',
            labelEn: `All ${totalPdfTools} PDF Tools`,
            labelEs: `Todas (${totalPdfTools})`,
            onClick: () => (onOpenAllPdfTools ? onOpenAllPdfTools() : onJumpSection?.('pdf-catalog-section'))
          }
        ]
      : [
          {
            id: 'pdf-hub',
            labelEn: 'PDF Suite Home',
            labelEs: 'Inicio PDF',
            onClick: () => onNavigatePdfHub?.()
          },
          {
            id: 'pdf-tools-grid',
            labelEn: 'Browse Tools',
            labelEs: 'Explorar herramientas',
            onClick: () => onJumpSection?.('pdf-category-tools-section')
          }
        ];

  return (
    <div className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0D121A]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {onNavigateAllDirectories && (
            <button
              type="button"
              onClick={onNavigateAllDirectories}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isEs ? 'Centros de herramientas' : 'Tool Hubs'}
              </span>
            </button>
          )}

          {onNavigateAllDirectories && (
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              /
            </span>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {activeSectionTitle || (isEs ? 'Suite PDF GLOVOTOOLS' : 'GLOVOTOOLS PDF Suite')}
            </span>
            <span className="hidden md:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              · {totalPdfTools} {isEs ? 'herramientas' : 'tools'}
            </span>
          </div>
        </div>

        {/* Desktop navigation */}
        <nav aria-label={isEs ? 'Navegación de herramientas PDF' : 'PDF tools navigation'} className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isEs ? item.labelEs : item.labelEn}
            </button>
          ))}
          {onJumpSection && (
            <button
              type="button"
              onClick={() => {
                const input = document.getElementById('pdf-hub-search-input');
                if (input) {
                  input.focus();
                  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } else {
                  onJumpSection('pdf-hero-search');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141A24] hover:border-[#2563EB] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{isEs ? 'Buscar' : 'Search'}</span>
            </button>
          )}
        </nav>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={isEs ? 'Menú PDF' : 'PDF Navigation Menu'}
          className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] px-4 py-3 flex flex-col gap-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                item.onClick();
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#141A24] hover:text-[#2563EB] transition-colors cursor-pointer"
            >
              {isEs ? item.labelEs : item.labelEn}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

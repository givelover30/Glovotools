import React, { useMemo, useState } from 'react';
import { ArrowRight, FolderOpen, Layers, Search, X } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { getLocalizedCalculator } from '../../i18n/esTranslations.ts';
import type { CalculatorId, CategoryId } from '../../types.ts';
import {
  getAllUniquePdfEcosystemTools,
  getToolsForVisualPdfCategory,
  POPULAR_PDF_QUICK_TOOLS,
  VISUAL_PDF_CATEGORIES,
  type VisualPdfCategoryId
} from './pdfCategories.ts';
import PdfCategoryCard from './PdfCategoryCard.tsx';
import PdfHero from './PdfHero.tsx';
import PdfQuickActionCard from './PdfQuickActionCard.tsx';
import PdfSubNav from './PdfSubNav.tsx';
import PdfToolCard from './PdfToolCard.tsx';

interface PdfHubViewProps {
  onCloseHub: () => void;
  onSelectCategory: (categoryId: CategoryId, subcategoryId?: string) => void;
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  favoriteIds?: CalculatorId[];
  onToggleFavorite?: (calcId: CalculatorId) => void;
}

export default function PdfHubView({
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: PdfHubViewProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [selectedVisualCategory, setSelectedVisualCategory] = useState<VisualPdfCategoryId | 'all'>('all');
  const [directoryFilter, setDirectoryFilter] = useState('');

  const allUniquePdfTools = useMemo(() => getAllUniquePdfEcosystemTools(), []);

  const visibleCatalogTools = useMemo(() => {
    const baseList =
      selectedVisualCategory === 'all'
        ? allUniquePdfTools
        : getToolsForVisualPdfCategory(selectedVisualCategory);

    const q = directoryFilter.trim().toLowerCase();
    const filtered = !q
      ? baseList
      : baseList.filter((raw) => {
          const localized = getLocalizedCalculator(raw, language);
          return (
            localized.name.toLowerCase().includes(q) ||
            localized.shortDesc.toLowerCase().includes(q) ||
            raw.id.toLowerCase().includes(q)
          );
        });

    return filtered.map((raw) => getLocalizedCalculator(raw, language));
  }, [allUniquePdfTools, selectedVisualCategory, directoryFilter, language]);

  const activeCategoryMeta = useMemo(
    () =>
      selectedVisualCategory === 'all'
        ? null
        : VISUAL_PDF_CATEGORIES.find((c) => c.id === selectedVisualCategory) || null,
    [selectedVisualCategory]
  );

  const jumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectVisualCategory = (categoryId: VisualPdfCategoryId) => {
    setSelectedVisualCategory((prev) => (prev === categoryId ? 'all' : categoryId));
    setTimeout(() => {
      jumpToSection('pdf-catalog-section');
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0E11] text-slate-900 dark:text-white animate-fadeIn pb-16">
      {/* Dedicated PDF Sub-Navigation */}
      <PdfSubNav
        totalPdfTools={allUniquePdfTools.length}
        activeView="hub"
        onNavigateAllDirectories={onCloseHub}
        onJumpSection={jumpToSection}
        onOpenAllPdfTools={() => {
          setSelectedVisualCategory('all');
          setDirectoryFilter('');
          jumpToSection('pdf-catalog-section');
        }}
      />

      {/* Minimalist SaaS PDF Hero + Upload + Search */}
      <PdfHero
        totalPdfTools={allUniquePdfTools.length}
        onSelectTool={onSelectCalculator}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-12">
        {/* Popular PDF Tools Quick-Access Grid */}
        <section id="pdf-popular-section" aria-labelledby="pdf-popular-heading" className="space-y-4 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 id="pdf-popular-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEs ? 'Herramientas PDF populares' : 'Popular PDF Tools'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                {isEs
                  ? 'Accede directamente a las operaciones PDF más utilizadas.'
                  : 'Jump straight into the most-used browser-local PDF workflows.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedVisualCategory('all');
                jumpToSection('pdf-catalog-section');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer self-start sm:self-auto"
            >
              <span>
                {isEs ? `Explorar las ${allUniquePdfTools.length} herramientas` : `Browse all ${allUniquePdfTools.length} tools`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {POPULAR_PDF_QUICK_TOOLS.map((tool) => (
              <PdfQuickActionCard
                key={tool.id}
                tool={tool}
                isEs={isEs}
                onSelect={onSelectCalculator}
              />
            ))}
          </div>
        </section>

        {/* 10 Visual PDF Categories */}
        <section id="pdf-categories-section" aria-labelledby="pdf-categories-heading" className="space-y-4 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 id="pdf-categories-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEs ? '10 Categorías de Herramientas PDF' : 'Explore by PDF Workflow'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                {isEs
                  ? 'Selecciona cualquier categoría para filtrar herramientas sin duplicados.'
                  : 'Select any of the 10 workflow categories to filter all 63 unique PDF tools.'}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              10 {isEs ? 'categorías' : 'categories'} · {allUniquePdfTools.length} {isEs ? 'herramientas únicas' : 'unique tools'}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {VISUAL_PDF_CATEGORIES.map((category) => (
              <PdfCategoryCard
                key={category.id}
                category={category}
                isEs={isEs}
                isSelected={selectedVisualCategory === category.id}
                onSelect={handleSelectVisualCategory}
              />
            ))}
          </div>
        </section>

        {/* Dedicated Category Landing Links (Preserves all 3 raw PDF ecosystem routes) */}
        <section aria-labelledby="pdf-suites-heading" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
              <h2 id="pdf-suites-heading" className="text-sm font-bold text-slate-900 dark:text-white">
                {isEs ? 'Páginas de categoría del ecosistema PDF' : 'PDF Ecosystem Category Pages'}
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              3 {isEs ? 'colecciones' : 'collections'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'pdf-tools' as CategoryId,
                titleEn: 'PDF Tools',
                titleEs: 'Herramientas PDF',
                descEn: '39 core PDF editing, merge, split, OCR, compression & security tools',
                descEs: '39 herramientas de edición, unión, división, OCR, compresión y seguridad',
                count: 39
              },
              {
                id: 'document-converters' as CategoryId,
                titleEn: 'Document Converters',
                titleEs: 'Conversores de Documentos',
                descEn: '20 bidirectional PDF & office document format converters',
                descEs: '20 conversores bidireccionales entre PDF y formatos de oficina',
                count: 20
              },
              {
                id: 'e-signature' as CategoryId,
                titleEn: 'E-Signature',
                titleEs: 'Firma Electrónica',
                descEn: '4 interactive PDF signing, drawing, form-fill & date/initials tools',
                descEs: '4 herramientas de firma, dibujo, rellenado, fechas e iniciales PDF',
                count: 4
              }
            ].map((suite) => (
              <button
                key={suite.id}
                type="button"
                onClick={() => onSelectCategory(suite.id)}
                className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F17] hover:border-[#2563EB] dark:hover:border-blue-500 p-4 transition-all cursor-pointer flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400">
                      {isEs ? suite.titleEs : suite.titleEn}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {isEs ? suite.descEs : suite.descEn}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                  {suite.count}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Full Interactive Tool Directory Grid */}
        <section id="pdf-catalog-section" aria-labelledby="pdf-catalog-heading" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 id="pdf-catalog-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {activeCategoryMeta
                  ? isEs
                    ? activeCategoryMeta.titleEs
                    : activeCategoryMeta.titleEn
                  : isEs
                  ? 'Todas las herramientas PDF'
                  : 'All PDF Tools'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                {activeCategoryMeta
                  ? isEs
                    ? activeCategoryMeta.descriptionEs
                    : activeCategoryMeta.descriptionEn
                  : isEs
                  ? `${visibleCatalogTools.length} de ${allUniquePdfTools.length} herramientas únicas disponibles.`
                  : `Showing ${visibleCatalogTools.length} of ${allUniquePdfTools.length} unique registered PDF tools.`}
              </p>
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={directoryFilter}
                onChange={(e) => setDirectoryFilter(e.target.value)}
                aria-label={isEs ? 'Filtrar lista de herramientas PDF' : 'Filter PDF tools directory'}
                placeholder={isEs ? 'Filtrar herramientas...' : 'Filter tools...'}
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
              {directoryFilter && (
                <button
                  type="button"
                  onClick={() => setDirectoryFilter('')}
                  aria-label={isEs ? 'Limpiar filtro' : 'Clear filter'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={isEs ? 'Filtrar por categoría PDF' : 'Filter by PDF category'}>
            <button
              type="button"
              role="tab"
              aria-selected={selectedVisualCategory === 'all'}
              onClick={() => setSelectedVisualCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                selectedVisualCategory === 'all'
                  ? 'bg-[#2563EB] text-white shadow-2xs'
                  : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#2563EB]'
              }`}
            >
              {isEs ? `Todas (${allUniquePdfTools.length})` : `All (${allUniquePdfTools.length})`}
            </button>
            {VISUAL_PDF_CATEGORIES.map((cat) => {
              const active = selectedVisualCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedVisualCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-2xs'
                      : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#2563EB]'
                  }`}
                >
                  {isEs ? cat.titleEs : cat.titleEn} ({cat.toolIds.length})
                </button>
              );
            })}
          </div>

          {visibleCatalogTools.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEs
                  ? `No hay herramientas que coincidan con "${directoryFilter}".`
                  : `No PDF tools matched "${directoryFilter}".`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDirectoryFilter('');
                  setSelectedVisualCategory('all');
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isEs ? 'Restablecer filtros' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleCatalogTools.map((tool) => (
                <PdfToolCard
                  key={tool.id}
                  tool={tool}
                  isEs={isEs}
                  isFavorite={favoriteIds.includes(tool.id)}
                  onSelect={onSelectCalculator}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

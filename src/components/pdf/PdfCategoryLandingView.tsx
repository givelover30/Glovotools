import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  FolderOpen,
  Search,
  Share2,
  Star,
  X
} from 'lucide-react';
import type {
  CalculatorId,
  CalculatorMeta,
  CategoryId,
  CategoryMeta,
  SubcategoryMeta
} from '../../types.ts';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { getLocalizedCalculator } from '../../i18n/esTranslations.ts';
import { CALCULATORS } from '../../data/calculators.ts';
import PdfSubNav from './PdfSubNav.tsx';
import PdfToolCard from './PdfToolCard.tsx';
import { getAllUniquePdfEcosystemTools } from './pdfCategories.ts';

interface PdfCategoryLandingViewProps {
  rawCategoryId: string;
  category: CategoryMeta;
  subcategories: SubcategoryMeta[];
  activeSubcategoryId?: string | null;
  allCategoryTools: CalculatorMeta[];
  favoriteIds?: CalculatorId[];
  favoriteSubcategoryIds?: string[];
  onSelectSubcategory: (subcatId: string | null) => void;
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  onBackToCategories: () => void;
  onBackToHome: () => void;
  onNavigatePdfHub?: () => void;
  onSwitchPdfCategory?: (categoryId: CategoryId) => void;
  onToggleFavorite?: (calcId: CalculatorId) => void;
  onToggleFavoriteSubcategory?: (subId: string) => void;
}

export default function PdfCategoryLandingView({
  rawCategoryId,
  category,
  subcategories,
  activeSubcategoryId,
  allCategoryTools,
  favoriteIds = [],
  favoriteSubcategoryIds = [],
  onSelectSubcategory,
  onSelectCalculator,
  onBackToCategories,
  onBackToHome,
  onNavigatePdfHub,
  onSwitchPdfCategory,
  onToggleFavorite,
  onToggleFavoriteSubcategory
}: PdfCategoryLandingViewProps) {
  const { language, t } = useTranslation();
  const isEs = language === 'es';
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const activeSubcat = useMemo(
    () => subcategories.find((s) => s.id === activeSubcategoryId),
    [subcategories, activeSubcategoryId]
  );

  const filteredTools = useMemo(() => {
    let list = allCategoryTools;
    if (activeSubcategoryId) {
      list = list.filter((c) => c.subcategoryId === activeSubcategoryId);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shortDesc.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.tags && c.tags.some((tag) => tag.toLowerCase().includes(q)))
      );
    }
    return list;
  }, [allCategoryTools, activeSubcategoryId, searchQuery]);

  const popularInCat = useMemo(
    () => allCategoryTools.filter((c) => c.isPopular),
    [allCategoryTools]
  );

  const relatedPdfTools = useMemo(() => {
    const seen = new Set(allCategoryTools.map((t) => t.id));
    return getAllUniquePdfEcosystemTools()
      .filter((t) => !seen.has(t.id))
      .slice(0, 4)
      .map((t) => getLocalizedCalculator(t, language));
  }, [allCategoryTools, language]);

  const totalUniqueEcosystemCount = useMemo(
    () => getAllUniquePdfEcosystemTools().length,
    []
  );

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const pdfSuiteSwitcher: Array<{ id: CategoryId; labelEn: string; labelEs: string; count: number }> = useMemo(() => {
    const countUnique = (catId: string) =>
      new Set(CALCULATORS.filter((c) => c.category === catId).map((c) => c.id)).size;
    return [
      { id: 'pdf-tools', labelEn: 'PDF Tools', labelEs: 'Herramientas PDF', count: countUnique('pdf-tools') },
      { id: 'document-converters', labelEn: 'Document Converters', labelEs: 'Conversores de Documentos', count: countUnique('document-converters') },
      { id: 'e-signature', labelEn: 'E-Signature', labelEs: 'Firma Electrónica', count: countUnique('e-signature') }
    ];
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0E11] text-slate-900 dark:text-white pb-20 animate-fadeIn">
      <PdfSubNav
        totalPdfTools={totalUniqueEcosystemCount}
        activeView="category"
        activeSectionTitle={category.title}
        onNavigateAllDirectories={onBackToCategories}
        onNavigatePdfHub={onNavigatePdfHub || onBackToCategories}
        onJumpSection={(sectionId) => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* Category Hero */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50 via-white to-white dark:from-[#0E1420] dark:via-[#0B0E11] dark:to-[#0B0E11] pt-6 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Breadcrumbs + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onBackToHome}
                className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                {t('breadcrumb.home')}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                onClick={onNavigatePdfHub || onBackToCategories}
                className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                {isEs ? 'Suite PDF' : 'PDF Hub'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => onSelectSubcategory(null)}
                className={`transition-colors cursor-pointer ${
                  activeSubcat
                    ? 'hover:text-[#2563EB] dark:hover:text-blue-400'
                    : 'text-[#2563EB] dark:text-blue-400 font-semibold'
                }`}
              >
                {category.title}
              </button>
              {activeSubcat && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                    {activeSubcat.name}
                  </span>
                </>
              )}
            </nav>

            <div className="flex items-center gap-2">
              {onNavigatePdfHub && (
                <button
                  type="button"
                  onClick={onNavigatePdfHub}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/35 hover:bg-[#2563EB] hover:text-white text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Ir a la Suite PDF' : 'All 10 PDF Categories'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] hover:border-[#2563EB] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('msg.linkCopied')}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Compartir' : 'Share'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Category Title & Search */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                /calculators/{category.slug} ·{' '}
                <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
                  {allCategoryTools.length}
                </strong>{' '}
                {isEs ? 'herramientas locales en navegador' : 'browser-local tools'}
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
                {activeSubcat ? `${category.title} — ${activeSubcat.name}` : category.title}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {activeSubcat ? activeSubcat.description : category.description}
              </p>
            </div>

            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={isEs ? `Buscar en ${category.title}` : `Search in ${category.title}`}
                placeholder={
                  isEs ? `Buscar en ${category.title}...` : `Search ${category.title.toLowerCase()}...`
                }
                className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isEs ? 'Limpiar búsqueda' : 'Clear search'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Ecosystem Cross-Nav (PDF Tools / Document Converters / E-Signature) */}
          {onSwitchPdfCategory && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                {isEs ? 'Colección PDF:' : 'PDF Collections:'}
              </span>
              {pdfSuiteSwitcher.map((item) => {
                const isCurrent = item.id === rawCategoryId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSwitchPdfCategory(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                      isCurrent
                        ? 'bg-[#7C3AED] text-white'
                        : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11161F] text-slate-700 dark:text-slate-300 hover:border-[#7C3AED]'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{isEs ? item.labelEs : item.labelEn}</span>
                    <span className="opacity-80">({item.count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Subcategory Filter Buttons (Zero static pills, accessible tab buttons) */}
          {subcategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onSelectSubcategory(null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-left max-w-full ${
                  !activeSubcategoryId
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#2563EB]'
                }`}
              >
                {isEs ? 'Todas las subcategorías' : 'All Subcategories'}
              </button>
              {subcategories.map((subcat) => {
                const isActive = activeSubcategoryId === subcat.id;
                const favKey = `${rawCategoryId}:${subcat.id}`;
                const isSubFav = favoriteSubcategoryIds.includes(favKey);
                return (
                  <div key={subcat.id} className="inline-flex items-center max-w-full">
                    <button
                      type="button"
                      onClick={() => onSelectSubcategory(subcat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-left max-w-full flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-[#2563EB]'
                      }`}
                    >
                      <span className="leading-snug">{subcat.name}</span>
                      {onToggleFavoriteSubcategory && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteSubcategory(favKey);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              onToggleFavoriteSubcategory(favKey);
                            }
                          }}
                          aria-label={isSubFav ? 'Remove subcategory favorite' : 'Favorite subcategory'}
                          className="p-0.5 hover:text-amber-400 shrink-0"
                        >
                          <Star className={`w-3 h-3 ${isSubFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Popular Tools in This Category */}
        {!searchQuery && !activeSubcategoryId && popularInCat.length > 0 && (
          <section className="space-y-3.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {isEs ? 'Más populares en esta colección' : 'Most Popular in This Collection'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {popularInCat.slice(0, 4).map((tool) => (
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
          </section>
        )}

        {/* Main Tool Cards Grid */}
        <section id="pdf-category-tools-section" className="space-y-4 scroll-mt-20">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div>
              {isEs ? 'Mostrando' : 'Showing'}{' '}
              <strong className="text-slate-900 dark:text-white font-mono tabular-nums">
                {filteredTools.length}
              </strong>{' '}
              {filteredTools.length === 1
                ? isEs
                  ? 'herramienta'
                  : 'tool'
                : isEs
                ? 'herramientas'
                : 'tools'}
            </div>
            {(searchQuery || activeSubcategoryId) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onSelectSubcategory(null);
                }}
                className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                {isEs ? 'Ver todas' : 'Show all'}
              </button>
            )}
          </div>

          {filteredTools.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEs
                  ? `No se encontraron herramientas para "${searchQuery}".`
                  : `No tools matched "${searchQuery}".`}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isEs ? 'Limpiar búsqueda' : 'Clear search'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredTools.map((tool) => (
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

        {/* Related PDF Ecosystem Tools */}
        {relatedPdfTools.length > 0 && (
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {isEs ? 'Otras herramientas PDF relacionadas' : 'More Related PDF Tools'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {relatedPdfTools.map((tool) => (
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
          </section>
        )}
      </div>
    </div>
  );
}

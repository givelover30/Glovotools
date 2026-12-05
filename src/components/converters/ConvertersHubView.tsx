import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Calculator,
  ChevronDown,
  ChevronRight,
  FileText,
  Languages,
  Search,
  Star,
  X
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import {
  getLocalizedCalculator,
  getLocalizedCategory
} from '../../i18n/esTranslations.ts';
import { CATEGORIES } from '../../data/calculators.ts';
import type { HubSubjectCategoryAssociation } from '../../data/toolClassification.ts';
import type { CalculatorId, CalculatorMeta, CategoryId } from '../../types.ts';
import CalculatorIcon from '../common/CalculatorIcon.tsx';
import { getShortToolDisplayName } from '../../utils/toolDisplayName.ts';
import ConvertersQuickLauncher, { ExpressPreset } from './ConvertersQuickLauncher.tsx';
import {
  buildConverterCategoryBuckets,
  buildConverterDirectoryGroups,
  findMatchingConverters,
  resolveCommonConversionGroups
} from './convertersCatalog.ts';

export interface ConvertersHubViewProps {
  hubTools: CalculatorMeta[];
  coreCategories: HubSubjectCategoryAssociation[];
  onCloseHub: () => void;
  onSelectCategory: (categoryId: CategoryId, subcategoryId?: string) => void;
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  favoriteIds?: CalculatorId[];
  onToggleFavorite?: (calcId: CalculatorId) => void;
}

function readShowAllCategoriesParam(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('view') === 'categories';
}

export default function ConvertersHubView({
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: ConvertersHubViewProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [showAllCategoriesView, setShowAllCategoriesView] = useState<boolean>(() =>
    readShowAllCategoriesParam()
  );
  const [isMobileCategoriesOpen, setIsMobileCategoriesOpen] = useState(false);

  // Express preset state (when user clicks "Try in Express" from Find Converter)
  const [expressPreset, setExpressPreset] = useState<ExpressPreset | null>(null);

  // Find the Converter inputs
  const [findFromQuery, setFindFromQuery] = useState('');
  const [findToQuery, setFindToQuery] = useState('');

  // Full Converter Directory filtering
  const [directoryFilter, setDirectoryFilter] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [popularOnly, setPopularOnly] = useState(false);

  useEffect(() => {
    const syncFromUrl = () => {
      setShowAllCategoriesView(readShowAllCategoriesParam());
    };
    const handleHubOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'converters') {
        setShowAllCategoriesView(false);
        setSelectedCategoryId('all');
        setDirectoryFilter('');
        setPopularOnly(false);
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('calctools:hub-open', handleHubOpen);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('calctools:hub-open', handleHubOpen);
    };
  }, []);

  const categoryBuckets = useMemo(
    () => buildConverterCategoryBuckets(hubTools, coreCategories),
    [hubTools, coreCategories]
  );

  const commonGroups = useMemo(
    () => resolveCommonConversionGroups(hubTools),
    [hubTools]
  );

  const directoryGroups = useMemo(
    () => buildConverterDirectoryGroups(hubTools),
    [hubTools]
  );

  const categoryTitleLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of CATEGORIES) {
      map.set(cat.id, getLocalizedCategory(cat, language).title);
    }
    return map;
  }, [language]);

  const findMatches = useMemo(
    () => findMatchingConverters(findFromQuery, findToQuery, hubTools, language, 6),
    [findFromQuery, findToQuery, hubTools, language]
  );

  const isDirectoryFiltered =
    directoryFilter.trim() !== '' || selectedCategoryId !== 'all' || popularOnly;

  const filteredDirectoryTools = useMemo(() => {
    const q = directoryFilter.trim().toLowerCase();
    return hubTools.filter((raw) => {
      if (selectedCategoryId !== 'all' && raw.category !== selectedCategoryId) {
        return false;
      }
      if (popularOnly && !raw.isPopular) {
        return false;
      }
      if (!q) return true;
      const loc = getLocalizedCalculator(raw, language);
      const catTitle = categoryTitleLookup.get(raw.category) || raw.category;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.shortDesc.toLowerCase().includes(q) ||
        raw.id.toLowerCase().includes(q) ||
        catTitle.toLowerCase().includes(q) ||
        (raw.tags && raw.tags.some((tag) => tag.toLowerCase().includes(q)))
      );
    });
  }, [hubTools, selectedCategoryId, popularOnly, directoryFilter, language, categoryTitleLookup]);

  const toggleAllCategoriesView = (open: boolean) => {
    setShowAllCategoriesView(open);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('hub', 'converters');
      if (open) {
        params.set('view', 'categories');
      } else {
        params.delete('view');
      }
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      if (typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const jumpToSection = (sectionId: string) => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleFindConverterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (findMatches.length > 0) {
      onSelectCalculator(findMatches[0].tool.id);
      return;
    }
    const combined = `${findFromQuery} ${findToQuery}`.trim();
    if (combined) {
      setDirectoryFilter(combined);
      setSelectedCategoryId('all');
      setPopularOnly(false);
      jumpToSection('converters-full-directory');
    }
  };

  // ============================================================================
  // OPTIONAL DEDICATED ALL-CATEGORIES OVERVIEW (?hub=converters&view=categories)
  // ============================================================================
  if (showAllCategoriesView) {
    return (
      <div
        data-testid="converters-all-categories-view"
        className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0E11] text-[#0F172A] dark:text-white animate-fadeIn pb-16"
      >
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800 text-[13px]">
            <nav
              aria-label={isEs ? 'Ruta de navegación' : 'Breadcrumb'}
              className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400"
            >
              <button
                type="button"
                onClick={onCloseHub}
                className="font-medium hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                {isEs ? 'Centros de herramientas' : 'Tool Hubs'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <button
                type="button"
                onClick={() => toggleAllCategoriesView(false)}
                className="font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                {isEs ? 'Conversores' : 'Converters'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span className="font-semibold text-[#0F172A] dark:text-white">
                {isEs ? 'Todas las categorías' : 'All Categories'}
              </span>
            </nav>

            <button
              type="button"
              onClick={() => toggleAllCategoriesView(false)}
              className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isEs ? 'Volver a Conversores' : 'Back to Converters'}</span>
            </button>
          </div>

          <header className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              {isEs ? 'Todas las categorías de conversión' : 'All Converter Categories'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isEs
                ? `${categoryBuckets.length} categorías registradas que agrupan ${hubTools.length} herramientas de conversión.`
                : `${categoryBuckets.length} registered categories organizing ${hubTools.length} converter tools.`}
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryBuckets.map(({ category, toolCount }) => {
              const locCat = getLocalizedCategory(category, language);
              return (
                <article
                  key={category.id}
                  data-testid={`all-categories-card-${category.id}`}
                  className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] hover:border-[#2563EB] dark:hover:border-blue-500 p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: category.iconBg,
                          color: category.iconColor
                        }}
                      >
                        <CalculatorIcon
                          name={category.iconName}
                          className="w-5 h-5 stroke-[2.1]"
                          style={{ color: category.iconColor }}
                        />
                      </div>

                      <span className="text-sm font-mono font-semibold tabular-nums text-[#0F172A] dark:text-white">
                        {toolCount}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                          {toolCount === 1 ? (isEs ? 'herramienta' : 'tool') : isEs ? 'herramientas' : 'tools'}
                        </span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCategory(category.id)}
                      className="text-left w-full space-y-1 cursor-pointer group"
                    >
                      <h2 className="text-base font-bold text-[#0F172A] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors leading-snug">
                        {locCat.title}
                      </h2>
                      <p className="text-[13px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {locCat.description}
                      </p>
                    </button>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-2 text-[13px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(category.id);
                        setDirectoryFilter('');
                        setPopularOnly(false);
                        toggleAllCategoriesView(false);
                        setTimeout(() => jumpToSection('converters-full-directory'), 60);
                      }}
                      className="text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white font-medium cursor-pointer"
                    >
                      {isEs ? 'Filtrar en directorio' : 'Filter in directory'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(category.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <span>{isEs ? 'Abrir categoría' : 'Open Category'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // MAIN CONVERTERS HUB HOMEPAGE (UnitConverters.net Functional Reference)
  // ============================================================================
  return (
    <div
      data-testid="converters-hub-view"
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0E11] text-[#0F172A] dark:text-white animate-fadeIn pb-16"
    >
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-8">
        {/* CONVERTERS DIRECTORY HERO HEADER - STANDARDIZED WITH HOMEPAGE HERO HEIGHT & STRUCTURE */}
        <section
          aria-labelledby="converters-hub-heading"
          className="relative overflow-hidden rounded-2xl border border-border-subtle bg-gradient-to-b from-white via-orange-50/30 to-white dark:from-[#0B0E11] dark:via-[#0E1514] dark:to-[#0B0E11] py-7 sm:py-9 px-4 sm:px-6 lg:px-8 mb-8"
        >
          {/* Soft flowing gradient waves & ambient glows */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-orange-500/10 dark:bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-amber-500/10 dark:bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex items-center justify-between pb-3">
              <button
                type="button"
                onClick={onCloseHub}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-main bg-surface hover:bg-surface-hover text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors cursor-pointer shadow-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEs ? 'Volver a Centros' : 'Back to Hubs'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* LEFT ILLUSTRATION CARDS */}
              <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5">
                <div className="bg-white dark:bg-slate-900 border border-orange-200/60 dark:border-orange-800/60 p-3 rounded-xl shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Document & Text</div>
                      <div className="text-[10px] text-orange-600 dark:text-orange-400 font-semibold">Format Switcher</div>
                    </div>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-orange-200/60 dark:border-orange-800/60 p-3 rounded-xl shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Languages className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Translation</div>
                      <div className="text-[10px] text-slate-500">Universal Sync</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* CENTRAL CONTENT */}
              <div className="lg:col-span-6 text-center space-y-3 sm:space-y-4">
                {/* Hub Badge */}
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-orange-100 to-amber-100 dark:from-orange-950/70 dark:to-amber-950/70 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold shadow-2xs">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Converters Tool Hub</span>
                </div>

                {/* Main Heading */}
                <h1
                  id="converters-hub-heading"
                  className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-slate-900 dark:text-white"
                >
                  Explore <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600 bg-clip-text text-transparent">Converters</span>
                </h1>

                {/* Subtitle */}
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
                  Convert, transform, and switch between different units, formats, currencies, and more — quickly and easily.
                </p>

                {/* Single KPI Statistics Row */}
                <div className="pt-1 flex justify-center">
                  <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 shadow-xs text-left">
                    <div className="p-2 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {hubTools.length.toLocaleString()}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Converters
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT ILLUSTRATION CARDS */}
              <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5">
                <div className="bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-amber-800/60 p-3 rounded-xl shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Calculator className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Unit Conversion</div>
                      <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">kg ↔ lb | °C ↔ °F</div>
                    </div>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-orange-200/60 dark:border-orange-800/60 p-3 rounded-xl shadow-md">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">Instant Switch</div>
                      <div className="text-[10px] text-orange-600 dark:text-orange-400 font-semibold">Zero Latency</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PRIMARY WORKSPACE ROW: Main Express Converter (Left) + All 13 Categories Sidebar (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT / MAIN COLUMN */}
          <div className="lg:col-span-8 space-y-6 min-w-0">
            {/* 1. MAIN CONVERTER EXPRESS */}
            <ConvertersQuickLauncher
              hubTools={hubTools}
              onSelectCalculator={onSelectCalculator}
              presetRequest={expressPreset}
            />

            {/* 3. FIND THE CONVERTER */}
            <section
              id="converters-find-section"
              data-testid="converters-find-section"
              aria-labelledby="find-converter-heading"
              className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2
                  id="find-converter-heading"
                  className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white"
                >
                  {isEs ? 'Encuentra el conversor' : 'Find the Converter'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {isEs
                    ? 'Escribe origen y destino para ir directo al conversor'
                    : 'Enter source and target formats to jump to the matching tool'}
                </span>
              </div>

              <form
                onSubmit={handleFindConverterSubmit}
                className="flex flex-col sm:flex-row sm:items-end gap-2.5 sm:gap-3"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <label
                    htmlFor="find-converter-from-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    {isEs ? 'De (origen)' : 'From'}
                  </label>
                  <input
                    id="find-converter-from-input"
                    data-testid="find-converter-from-input"
                    type="text"
                    value={findFromQuery}
                    onChange={(e) => setFindFromQuery(e.target.value)}
                    placeholder={isEs ? 'ej. cm, kg, JSON, PDF' : 'e.g. cm, kg, JSON, PDF'}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#0B0E11] transition-colors"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <label
                    htmlFor="find-converter-to-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    {isEs ? 'A (destino)' : 'To'}
                  </label>
                  <input
                    id="find-converter-to-input"
                    data-testid="find-converter-to-input"
                    type="text"
                    value={findToQuery}
                    onChange={(e) => setFindToQuery(e.target.value)}
                    placeholder={isEs ? 'ej. pulgadas, lbs, CSV, Word' : 'e.g. inches, lbs, CSV, Word'}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#0B0E11] transition-colors"
                  />
                </div>

                <div className="sm:shrink-0 flex items-center gap-2">
                  {(findFromQuery || findToQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFindFromQuery('');
                        setFindToQuery('');
                      }}
                      aria-label={isEs ? 'Limpiar búsqueda' : 'Clear search'}
                      className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="submit"
                    data-testid="find-converter-submit-btn"
                    className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    <span>{isEs ? 'Ir al conversor' : 'Find Converter'}</span>
                  </button>
                </div>
              </form>

              {/* Live Find Converter Results */}
              {(findFromQuery.trim() !== '' || findToQuery.trim() !== '') && (
                <div
                  data-testid="find-converter-results"
                  className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2"
                >
                  {findMatches.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {isEs
                          ? 'Sin coincidencia exacta. Puedes buscar en el directorio completo.'
                          : 'No exact match found. Try searching the complete directory below.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDirectoryFilter(`${findFromQuery} ${findToQuery}`.trim());
                          setSelectedCategoryId('all');
                          jumpToSection('converters-full-directory');
                        }}
                        className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {isEs ? 'Buscar en directorio →' : 'Search directory →'}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {isEs ? 'Conversores coincidentes:' : 'Matching converters:'}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {findMatches.map((match) => {
                          const locTool = getLocalizedCalculator(match.tool, language);
                          return (
                            <div
                              key={match.tool.id}
                              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] overflow-hidden"
                            >
                              <button
                                type="button"
                                data-testid={`find-match-${match.tool.id}`}
                                onClick={() => onSelectCalculator(match.tool.id)}
                                className="px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] dark:hover:text-blue-400 hover:bg-white dark:hover:bg-[#11161F] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                                title={locTool.name}
                              >
                                <span>{isEs ? match.matchLabelEs : match.matchLabelEn}</span>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                              </button>
                              {match.expressPreset && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpressPreset({
                                      ...match.expressPreset!,
                                      seq: Date.now()
                                    })
                                  }
                                  className="px-2.5 py-1.5 border-l border-slate-200 dark:border-slate-700 text-[11px] font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-950/30 transition-colors cursor-pointer whitespace-nowrap"
                                  title={isEs ? 'Cargar en Conversor Exprés' : 'Load in Express Converter'}
                                >
                                  {isEs ? 'Exprés' : 'Express'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN — CATEGORY NAVIGATION SIDEBAR (All 13 Categories) */}
          <aside
            data-testid="converters-category-sidebar"
            aria-label={isEs ? 'Categorías de conversores' : 'Converter Categories'}
            className="lg:col-span-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] overflow-hidden min-w-0"
          >
            {/* Mobile Collapsible Header (< lg) */}
            <button
              type="button"
              onClick={() => setIsMobileCategoriesOpen((prev) => !prev)}
              aria-expanded={isMobileCategoriesOpen}
              className="w-full lg:hidden px-4 py-3.5 flex items-center justify-between gap-2 text-left font-bold text-sm text-[#0F172A] dark:text-white bg-[#F8FAFC] dark:bg-[#0D1117] border-b border-slate-200/80 dark:border-slate-800 cursor-pointer"
            >
              <span>
                {isEs
                  ? `Todas las categorías (${categoryBuckets.length})`
                  : `All Converters (${categoryBuckets.length} Categories)`}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform ${
                  isMobileCategoriesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Desktop Static Header (lg+) */}
            <div className="hidden lg:flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0D1117]">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
                {isEs ? 'Todas las categorías' : 'All Converters'}
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {categoryBuckets.length}
              </span>
            </div>

            {/* Category Links List (Collapsible on mobile, always shown on desktop) */}
            <div className={`${isMobileCategoriesOpen ? 'block' : 'hidden'} lg:block`}>
              <nav aria-label={isEs ? 'Lista de categorías de conversión' : 'Converter category list'}>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {categoryBuckets.map(({ category, toolCount }) => {
                    const locCat = getLocalizedCategory(category, language);
                    return (
                      <li key={category.id}>
                        <button
                          type="button"
                          data-testid={`sidebar-category-item-${category.id}`}
                          onClick={() => onSelectCategory(category.id)}
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-[#EFF6FF]/70 dark:hover:bg-blue-950/30 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: category.iconBg,
                                color: category.iconColor
                              }}
                            >
                              <CalculatorIcon
                                name={category.iconName}
                                className="w-3.5 h-3.5 stroke-[2.1]"
                                style={{ color: category.iconColor }}
                              />
                            </span>
                            <span className="text-[13px] font-medium text-[#0F172A] dark:text-slate-200 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate">
                              {locCat.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {toolCount}
                            </span>
                            <ChevronRight
                              className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-[#0D1117]/60 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  data-testid="sidebar-view-all-categories"
                  onClick={() => toggleAllCategoriesView(true)}
                  className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <span>
                    {isEs
                      ? `Ver las ${categoryBuckets.length} categorías`
                      : `View all ${categoryBuckets.length} categories`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {hubTools.length} {isEs ? 'herramientas' : 'tools'}
                </span>
              </div>
            </div>
          </aside>
        </div>

        {/* 4. COMMON CONVERSIONS (UnitConverters.net Multi-Column Shortcuts) */}
        <section
          id="converters-common-section"
          data-testid="converters-common-section"
          aria-labelledby="common-conversions-heading"
          className="space-y-3.5 scroll-mt-20"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="common-conversions-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-[#0F172A] dark:text-white"
            >
              {isEs ? 'Conversiones comunes' : 'Common Conversions'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isEs
                ? 'Accesos directos a los pares de conversión más consultados'
                : 'Direct links to frequently used conversion pairs'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {commonGroups.map((group) => (
              <div
                key={group.id}
                data-testid={`common-group-${group.id}`}
                className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] p-4 sm:p-5 space-y-3"
              >
                <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400">
                  {isEs ? group.titleEs : group.titleEn}
                </h3>

                <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {group.items.map((item) => (
                    <li key={item.id} className="min-w-0">
                      <button
                        type="button"
                        data-testid={`common-link-${item.id}`}
                        onClick={() => onSelectCalculator(item.tool.id)}
                        title={getLocalizedCalculator(item.tool, language).name}
                        className="w-full py-1 text-left text-[13px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline truncate cursor-pointer"
                      >
                        {isEs ? item.labelEs : item.labelEn}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 5. FULL CONVERTER DIRECTORY (All 166 Registered Converters, Zero Duplicates) */}
        <section
          id="converters-full-directory"
          data-testid="converters-full-directory"
          aria-labelledby="full-directory-heading"
          className="space-y-5 pt-2 scroll-mt-20"
        >
          {/* Directory Toolbar */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2
                id="full-directory-heading"
                className="text-lg sm:text-xl font-bold tracking-tight text-[#0F172A] dark:text-white"
              >
                {isEs ? 'Directorio completo de conversores' : 'Complete Converter Directory'}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 tabular-nums">
                {isDirectoryFiltered
                  ? isEs
                    ? `Mostrando ${filteredDirectoryTools.length} de ${hubTools.length} conversores registrados`
                    : `Showing ${filteredDirectoryTools.length} of ${hubTools.length} registered converters`
                  : isEs
                  ? `${hubTools.length} conversores organizados en ${categoryBuckets.length} categorías`
                  : `${hubTools.length} converters organized across ${categoryBuckets.length} categories`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  data-testid="converters-directory-filter-input"
                  value={directoryFilter}
                  onChange={(e) => setDirectoryFilter(e.target.value)}
                  aria-label={isEs ? 'Filtrar directorio completo' : 'Filter complete directory'}
                  placeholder={
                    isEs
                      ? `Buscar entre ${hubTools.length} herramientas...`
                      : `Filter all ${hubTools.length} converters...`
                  }
                  className="w-full h-10 pl-9 pr-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-[13px] text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
                {directoryFilter && (
                  <button
                    type="button"
                    onClick={() => setDirectoryFilter('')}
                    aria-label={isEs ? 'Limpiar filtro' : 'Clear filter'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                data-testid="directory-category-select"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-[13px] font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB] cursor-pointer"
              >
                <option value="all">
                  {isEs
                    ? `Todas las categorías (${hubTools.length})`
                    : `All Categories (${hubTools.length})`}
                </option>
                {categoryBuckets.map(({ category, toolCount }) => (
                  <option key={category.id} value={category.id}>
                    {getLocalizedCategory(category, language).title} ({toolCount})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setPopularOnly((prev) => !prev)}
                aria-pressed={popularOnly}
                className={`h-10 px-3.5 rounded-lg border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  popularOnly
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-[#F8FAFC] dark:bg-[#0B0E11] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${popularOnly ? 'fill-white' : ''}`} />
                <span>{isEs ? 'Populares' : 'Popular'}</span>
              </button>
            </div>
          </div>

          {/* Directory Body: Disjoint Organized Groups (default) OR Filtered Flat List */}
          {isDirectoryFiltered ? (
            filteredDirectoryTools.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                  {isEs
                    ? 'No se encontraron conversores con estos filtros.'
                    : 'No converters matched the active filters.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDirectoryFilter('');
                    setSelectedCategoryId('all');
                    setPopularOnly(false);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isEs ? 'Restablecer filtros' : 'Reset filters'}
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {filteredDirectoryTools.length}{' '}
                    {filteredDirectoryTools.length === 1
                      ? isEs
                        ? 'resultado'
                        : 'match'
                      : isEs
                      ? 'resultados'
                      : 'matches'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryFilter('');
                      setSelectedCategoryId('all');
                      setPopularOnly(false);
                    }}
                    className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {isEs ? 'Limpiar filtros' : 'Clear filters'}
                  </button>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-2">
                  {filteredDirectoryTools.map((rawTool) => {
                    const loc = getLocalizedCalculator(rawTool, language);
                    const isFav = favoriteIds.includes(rawTool.id);
                    const catName = categoryTitleLookup.get(rawTool.category) || rawTool.category;
                    return (
                      <li
                        key={rawTool.id}
                        className="flex items-center justify-between gap-2 py-1 border-b border-slate-100/80 dark:border-slate-800/60 min-w-0"
                      >
                        <button
                          type="button"
                          data-testid={`directory-tool-link-${rawTool.id}`}
                          onClick={() => onSelectCalculator(rawTool.id)}
                          className="min-w-0 flex-1 text-left group cursor-pointer"
                        >
                          <span className="block text-[13px] font-medium text-[#0F172A] dark:text-slate-200 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 group-hover:underline truncate">
                            {getShortToolDisplayName(loc.name, rawTool.id)}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {catName}
                          </span>
                        </button>
                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(rawTool.id)}
                            aria-label={
                              isFav
                                ? isEs
                                  ? 'Quitar de favoritos'
                                  : 'Remove from favorites'
                                : isEs
                                ? 'Agregar a favoritos'
                                : 'Save to favorites'
                            }
                            aria-pressed={isFav}
                            className={`p-1.5 rounded-md shrink-0 cursor-pointer ${
                              isFav
                                ? 'text-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )
          ) : (
            <div className="space-y-5">
              {directoryGroups.map((group) => (
                <div
                  key={group.id}
                  data-testid={`directory-group-${group.id}`}
                  className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#11161F] p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <h3 className="text-sm sm:text-[15px] font-bold text-[#0F172A] dark:text-white">
                        {isEs ? group.titleEs : group.titleEn}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        ({group.tools.length})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectCategory(group.primaryCategoryId as CategoryId)}
                      className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>{isEs ? 'Ver categoría' : 'Category page'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
                    {group.tools.map((rawTool) => {
                      const loc = getLocalizedCalculator(rawTool, language);
                      const isFav = favoriteIds.includes(rawTool.id);
                      return (
                        <li
                          key={rawTool.id}
                          className="flex items-center justify-between gap-1.5 py-0.5 min-w-0"
                        >
                          <button
                            type="button"
                            data-testid={`directory-tool-link-${rawTool.id}`}
                            onClick={() => onSelectCalculator(rawTool.id)}
                            className="text-left text-[13px] font-medium text-slate-700 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 hover:underline truncate cursor-pointer flex-1 min-w-0"
                            title={loc.name}
                          >
                            {getShortToolDisplayName(loc.name, rawTool.id)}
                          </button>
                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(rawTool.id)}
                              aria-label={
                                isFav
                                  ? isEs
                                    ? 'Quitar de favoritos'
                                    : 'Remove from favorites'
                                  : isEs
                                  ? 'Agregar a favoritos'
                                  : 'Save to favorites'
                              }
                              aria-pressed={isFav}
                              className={`p-1 rounded shrink-0 cursor-pointer transition-colors ${
                                isFav
                                  ? 'text-amber-500'
                                  : 'text-slate-300 dark:text-slate-700 hover:text-slate-500 dark:hover:text-slate-400'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${isFav ? 'fill-amber-400' : ''}`} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

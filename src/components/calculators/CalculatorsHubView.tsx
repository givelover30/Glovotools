import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator as CalcIcon,
  Flame,
  LayoutGrid,
  RotateCcw,
  Search,
  Star,
  ArrowLeft,
  CheckSquare,
  ClipboardList,
  BarChart3
} from 'lucide-react';
import {
  CATEGORIES,
  SUBCATEGORIES
} from '../../data/calculators.ts';
import { CalculatorId, CalculatorMeta, CategoryId } from '../../types.ts';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import {
  getLocalizedCalculator,
  getLocalizedCategory,
  getLocalizedSubcategory
} from '../../i18n/esTranslations.ts';
import ToolHoverPreviewModal from '../home/ToolHoverPreviewModal.tsx';
import { useToolHoverPreview } from '../home/useToolHoverPreview.ts';
import { UiButton, UiEmptyState } from '../ui/AppPrimitives.tsx';
import { getShortToolDisplayName } from '../../utils/toolDisplayName.ts';

interface CalculatorsHubViewProps {
  hubTools: CalculatorMeta[];
  coreCategories: any[];
  onCloseHub: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  favoriteIds?: CalculatorId[];
  onToggleFavorite?: (calcId: CalculatorId) => void;
}

type DiscoveryScope = 'all' | 'popular' | 'favorites' | 'recent';

interface IndexedHubEntry {
  calc: CalculatorMeta;
  catalogIndex: number;
}

interface LocalizedIndexedHubEntry extends IndexedHubEntry {
  localized: CalculatorMeta;
  nameLower: string;
  rawNameLower: string;
  descLower: string;
  formulaLower: string;
  tagsLower: string[];
  firstChar: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export default function CalculatorsHubView({
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: CalculatorsHubViewProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<DiscoveryScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);

  const {
    hoverPreviewState,
    handleCardHoverEnter,
    handleCardHoverLeave,
    handleModalMouseEnter,
    handleModalMouseLeave,
    closePreview
  } = useToolHoverPreview();

  const recentIds = useMemo<CalculatorId[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('calctools_recent_usage');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as CalculatorId[];
      }
    } catch {}
    return [];
  }, []);

  const popularCount = useMemo(
    () => hubTools.filter((c) => Boolean(c.isPopular)).length,
    [hubTools]
  );

  const categoryTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of CATEGORIES) {
      map.set(cat.id, getLocalizedCategory(cat, language).title);
    }
    return map;
  }, [language]);

  const indexedHubCatalog = useMemo<IndexedHubEntry[]>(() => {
    return hubTools.map((calc, catalogIndex) => ({ calc, catalogIndex }));
  }, [hubTools]);

  const localizedCatalog = useMemo<LocalizedIndexedHubEntry[]>(() => {
    return indexedHubCatalog.map((entry) => {
      const localized = getLocalizedCalculator(entry.calc, language);
      const shortTitle = getShortToolDisplayName(localized.name, entry.calc.id);
      const trimmedName = shortTitle.trim();
      return {
        ...entry,
        localized: { ...localized, name: shortTitle },
        nameLower: shortTitle.toLowerCase(),
        rawNameLower: entry.calc.name.toLowerCase(),
        descLower: localized.shortDesc.toLowerCase(),
        formulaLower: (entry.calc.formula || '').toLowerCase(),
        tagsLower: (entry.calc.tags || []).map((t) => t.toLowerCase()),
        firstChar: (trimmedName.charAt(0) || 'A').toUpperCase()
      };
    });
  }, [indexedHubCatalog, language]);

  const categoryBuckets = useMemo(() => {
    const map = new Map<string, CalculatorMeta[]>();
    for (const item of localizedCatalog) {
      const catId = item.calc.category;
      const list = map.get(catId) || [];
      list.push(item.calc);
      map.set(catId, list);
    }
    return Array.from(map.entries()).map(([catId, tools]) => {
      const catMeta = CATEGORIES.find((c) => c.id === catId);
      const localizedCat = catMeta ? getLocalizedCategory(catMeta, language) : { title: catId };
      return {
        categoryId: catId,
        title: localizedCat.title,
        tools
      };
    }).sort((a, b) => b.tools.length - a.tools.length);
  }, [localizedCatalog, language]);

  const filteredHubCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return localizedCatalog.filter((item) => {
      if (scope === 'popular' && !item.calc.isPopular) return false;
      if (scope === 'favorites' && !favoriteIds.includes(item.calc.id)) return false;
      if (scope === 'recent' && !recentIds.includes(item.calc.id)) return false;

      if (selectedCategory !== 'all' && item.calc.category !== selectedCategory) {
        return false;
      }

      if (selectedLetter && item.firstChar !== selectedLetter) {
        return false;
      }

      if (!q) return true;
      return (
        item.nameLower.includes(q) ||
        item.rawNameLower.includes(q) ||
        item.descLower.includes(q) ||
        item.formulaLower.includes(q) ||
        item.calc.id.toLowerCase().includes(q) ||
        item.tagsLower.some((t) => t.includes(q))
      );
    });
  }, [localizedCatalog, searchQuery, scope, selectedCategory, selectedLetter, favoriteIds, recentIds]);

  const letterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const char of ALPHABET) {
      counts.set(char, 0);
    }
    const base = localizedCatalog.filter((item) => {
      if (scope === 'popular' && !item.calc.isPopular) return false;
      if (scope === 'favorites' && !favoriteIds.includes(item.calc.id)) return false;
      if (scope === 'recent' && !recentIds.includes(item.calc.id)) return false;
      if (selectedCategory !== 'all' && item.calc.category !== selectedCategory) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.nameLower.includes(q) ||
        item.rawNameLower.includes(q) ||
        item.descLower.includes(q) ||
        item.formulaLower.includes(q) ||
        item.calc.id.toLowerCase().includes(q) ||
        item.tagsLower.some((t) => t.includes(q))
      );
    });

    for (const item of base) {
      const char = item.firstChar;
      if (counts.has(char)) {
        counts.set(char, (counts.get(char) || 0) + 1);
      }
    }
    return counts;
  }, [localizedCatalog, scope, selectedCategory, searchQuery, favoriteIds, recentIds]);

  const groupedEntries = useMemo(() => {
    const map = new Map<string, LocalizedIndexedHubEntry[]>();
    for (const item of filteredHubCatalog) {
      const catId = item.calc.category;
      const list = map.get(catId) || [];
      list.push(item);
      map.set(catId, list);
    }
    return Array.from(map.entries()).map(([catId, entries]) => {
      const catMeta = CATEGORIES.find((c) => c.id === catId);
      const categoryTitle = catMeta ? getLocalizedCategory(catMeta, language).title : catId;
      return {
        categoryId: catId,
        categoryTitle,
        entries: entries.sort((a, b) => a.localized.name.localeCompare(b.localized.name))
      };
    }).sort((a, b) => b.entries.length - a.entries.length);
  }, [filteredHubCatalog, language]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('all');
    setSelectedLetter(null);
  };

  useEffect(() => {
    const handleHubOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'calculators') {
        handleResetFilters();
      }
    };
    window.addEventListener('calctools:hub-open', handleHubOpen);
    return () => {
      window.removeEventListener('calctools:hub-open', handleHubOpen);
    };
  }, []);

  const favoriteAddLabel = isEs ? 'Agregar a favoritos' : 'Add to favorites';
  const favoriteRemoveLabel = isEs ? 'Quitar de favoritos' : 'Remove from favorites';

  return (
    <div className="bg-background text-text-primary pb-16 transition-colors duration-200">
      {/* CALCULATORS DIRECTORY HERO HEADER - STANDARDIZED WITH HOMEPAGE HERO HEIGHT & STRUCTURE */}
      <section
        aria-labelledby="calculators-hub-heading"
        className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-white via-blue-50/30 to-white dark:from-[#0B0E11] dark:via-[#0E1514] dark:to-[#0B0E11] py-7 sm:py-9"
      >
        {/* Soft flowing gradient waves & ambient glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-500/10 dark:bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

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
              <div className="bg-white dark:bg-slate-900 border border-blue-200/60 dark:border-blue-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <CalcIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Precision Engine</div>
                    <div className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">100% Accurate</div>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-blue-200/60 dark:border-blue-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Estimates & Stats</div>
                    <div className="text-[10px] text-slate-500">Instant Results</div>
                  </div>
                </div>
              </div>
            </div>

            {/* CENTRAL CONTENT */}
            <div className="lg:col-span-6 text-center space-y-3 sm:space-y-4">
              {/* Hub Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-bold shadow-2xs">
                <CalcIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Calculators Tool Hub</span>
              </div>

              {/* Main Heading */}
              <h1
                id="calculators-hub-heading"
                className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-slate-900 dark:text-white"
              >
                Explore <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 bg-clip-text text-transparent">Calculators</span>
              </h1>

              {/* Subtitle */}
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
                Solve everyday calculations, estimates, and conversions — with a wide range of free and easy-to-use calculators.
              </p>

              {/* Single KPI Statistics Row */}
              <div className="pt-1 flex justify-center">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 shadow-xs text-left">
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <CalcIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {hubTools.length.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Calculators
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT ILLUSTRATION CARDS */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5">
              <div className="bg-white dark:bg-slate-900 border border-cyan-200/60 dark:border-cyan-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Calculation List</div>
                    <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold">Verified Formulas</div>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-blue-200/60 dark:border-blue-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Result Ready</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Zero Latency</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* SEARCH, FILTERS & A-Z NAVIGATION */}
        <section aria-label={isEs ? 'Búsqueda y filtros de calculadoras' : 'Calculator search and filters'} className="space-y-3.5">
          <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
            <div className="flex-1 min-w-0">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEs
                      ? 'Buscar calculadoras (ej. hipoteca, IMC, interés, área)...'
                      : 'Search calculators (e.g., mortgage, BMI, interest, area)...'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-main bg-surface text-text-primary text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all placeholder:text-text-tertiary"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-primary text-xs cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Scope Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  scope === 'all'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-surface-secondary dark:bg-white/10 hover:bg-surface-hover text-text-secondary border border-border-main'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isEs ? 'Todos' : 'All'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/20 text-[10px] font-mono">
                  {hubTools.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('popular')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  scope === 'popular'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-surface-secondary dark:bg-white/10 hover:bg-surface-hover text-text-secondary border border-border-main'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEs ? 'Populares' : 'Popular'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/20 text-[10px] font-mono">
                  {popularCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('favorites')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  scope === 'favorites'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-surface-secondary dark:bg-white/10 hover:bg-surface-hover text-text-secondary border border-border-main'
                }`}
              >
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>{isEs ? 'Favoritos' : 'Favorites'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/20 text-[10px] font-mono">
                  {favoriteIds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('recent')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  scope === 'recent'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-surface-secondary dark:bg-white/10 hover:bg-surface-hover text-text-secondary border border-border-main'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEs ? 'Recientes' : 'Recent'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/20 text-[10px] font-mono">
                  {recentIds.length}
                </span>
              </button>
            </div>
          </div>

          {/* Secondary Filter Row: Category Select */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                className="px-3 py-1.5 rounded-lg border border-border-main bg-surface text-text-primary text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="all">{isEs ? 'Todas las Categorías' : 'All Categories'}</option>
                {categoryBuckets.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.title} ({cat.tools.length})
                  </option>
                ))}
              </select>

              {(searchQuery.trim() !== '' || scope !== 'all' || selectedCategory !== 'all' || selectedLetter !== null) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                >
                  <span>{isEs ? 'Restablecer filtros' : 'Reset filters'}</span>
                </button>
              )}
            </div>
          </div>

          {/* A-Z ALPHABETICAL NAVIGATION BAR WITH DYNAMIC COUNTS */}
          <div className="pt-2">
            <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2 scrollbar-none border-b border-border-subtle">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className={`flex flex-col items-center justify-center min-w-[32px] sm:min-w-[36px] py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  selectedLetter === null
                    ? 'bg-emerald-600 text-white shadow-sm font-bold'
                    : 'bg-surface-secondary dark:bg-white/5 hover:bg-surface-hover text-text-secondary border border-border-subtle'
                }`}
              >
                <span className="text-[11px] leading-none">ALL</span>
                <span className="text-[9px] font-mono opacity-80 mt-1">{hubTools.length}</span>
              </button>

              {ALPHABET.map((char) => {
                const count = letterCounts.get(char) || 0;
                const isSelected = selectedLetter === char;
                const isDisabled = count === 0;

                return (
                  <button
                    key={char}
                    type="button"
                    disabled={isDisabled && !isSelected}
                    onClick={() => {
                      if (!isDisabled || isSelected) {
                        setSelectedLetter(selectedLetter === char ? null : char);
                      }
                    }}
                    className={`flex flex-col items-center justify-center min-w-[26px] sm:min-w-[32px] py-1.5 rounded-lg text-xs transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white font-bold shadow-sm'
                        : isDisabled
                        ? 'opacity-30 cursor-not-allowed bg-surface-secondary/40 text-text-tertiary border border-transparent'
                        : 'bg-surface-secondary dark:bg-white/5 hover:bg-surface-hover text-text-secondary border border-border-subtle font-medium'
                    }`}
                  >
                    <span className="text-xs leading-none">{char}</span>
                    <span className="text-[9px] font-mono tabular-nums opacity-80 mt-1">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* RESULTS & CATEGORY-GROUPED DIRECTORY (4 COLUMNS) */}
        <section aria-labelledby="calculators-results-heading" className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
            <h2 id="calculators-results-heading" className="text-xs font-semibold text-text-secondary tabular-nums">
              {filteredHubCatalog.length === 0
                ? isEs ? '0 calculadoras encontradas' : '0 matching calculators'
                : isEs
                ? `Mostrando ${filteredHubCatalog.length.toLocaleString()} calculadoras`
                : `Showing ${filteredHubCatalog.length.toLocaleString()} calculators`}
            </h2>
          </div>

          {groupedEntries.length > 0 ? (
            <div className="space-y-6">
              {groupedEntries.map(({ categoryTitle, categoryId, entries }) => (
                <div key={categoryId} className="bg-surface rounded-2xl border border-border-subtle p-4 sm:p-6 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between pb-2.5 border-b border-border-subtle">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm sm:text-base font-bold text-text-primary">
                        {categoryTitle}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-surface-secondary text-text-secondary text-xs font-semibold tabular-nums">
                        {entries.length}
                      </span>
                    </div>
                  </div>

                  {/* 4-Column Tool List */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {entries.map(({ calc: rawCalc, localized, catalogIndex }) => {
                      const shortName = getShortToolDisplayName(localized.name, rawCalc.id);
                      const isFav = favoriteIds.includes(rawCalc.id);

                      return (
                        <div
                          key={`${rawCalc.id}::${catalogIndex}`}
                          onClick={() => onSelectCalculator(rawCalc.id)}
                          onMouseEnter={(e) => handleCardHoverEnter(rawCalc, e.currentTarget.getBoundingClientRect(), categoryTitle)}
                          onMouseLeave={handleCardHoverLeave}
                          className="group bg-background/60 hover:bg-surface-hover border border-border-subtle hover:border-border-strong rounded-xl px-3 py-2.5 transition-all duration-150 flex items-center justify-between gap-3 cursor-pointer shadow-2xs"
                        >
                          <span className="text-xs font-medium text-text-primary group-hover:text-accent transition-colors truncate">
                            {shortName}
                          </span>

                          {onToggleFavorite && (
                            <button
                              type="button"
                              aria-label={isFav ? favoriteRemoveLabel : favoriteAddLabel}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(rawCalc.id);
                              }}
                              className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                                isFav
                                  ? 'text-amber-500 hover:text-amber-600 bg-amber-500/10'
                                  : 'text-text-tertiary hover:text-text-primary hover:bg-surface-secondary opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <UiEmptyState
              icon={<Search className="w-5 h-5 text-text-tertiary" />}
              title={isEs ? 'No se encontraron calculadoras' : 'No calculators found'}
              description={isEs ? 'Prueba con otro término o restablece los filtros.' : 'Try another search term or reset active filters.'}
              action={
                <UiButton variant="secondary" size="sm" onClick={handleResetFilters}>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEs ? 'Restablecer filtros' : 'Reset filters'}</span>
                </UiButton>
              }
            />
          )}
        </section>

        {hoverPreviewState && (
          <ToolHoverPreviewModal
            tool={hoverPreviewState.tool}
            categoryLabel={hoverPreviewState.categoryLabel}
            anchorRect={hoverPreviewState.anchorRect}
            isFavorite={favoriteIds.includes(hoverPreviewState.tool.id)}
            onClose={closePreview}
            onSelect={onSelectCalculator}
            onToggleFavorite={onToggleFavorite || (() => {})}
            onMouseEnter={handleModalMouseEnter}
            onMouseLeave={handleModalMouseLeave}
          />
        )}
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Flame,
  LayoutGrid,
  RotateCcw,
  Search,
  Star,
  Activity,
  ArrowLeft,
  CheckSquare,
  Target,
  BarChart3,
  Calendar,
  Layers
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

interface TrackersHubViewProps {
  hubTools: CalculatorMeta[];
  coreCategories: any[];
  onCloseHub: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  favoriteIds?: CalculatorId[];
  onToggleFavorite?: (calcId: CalculatorId) => void;
}

type DiscoveryScope = 'all' | 'popular' | 'favorites' | 'recent';
type SortOption = 'relevance' | 'most-used' | 'popular' | 'name-asc' | 'name-desc' | 'category';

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

export default function TrackersHubView({
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: TrackersHubViewProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<DiscoveryScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('most-used');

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

  const subcategoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sub of SUBCATEGORIES) {
      map.set(sub.id, getLocalizedSubcategory(sub, language).name);
    }
    return map;
  }, [language]);

  const usageCountsMap = useMemo(() => {
    const map = new Map<string, number>();
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('calctools_recent_usage_counts');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (typeof v === 'number' && Number.isFinite(v)) {
                map.set(k, v);
              }
            }
          }
        }
      } catch {}
    }
    return map;
  }, []);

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
        formulaLower: entry.calc.formula ? entry.calc.formula.toLowerCase() : '',
        tagsLower: entry.calc.tags ? entry.calc.tags.map((t) => t.toLowerCase()) : [],
        firstChar: trimmedName.charAt(0).toUpperCase()
      };
    });
  }, [indexedHubCatalog, language]);

  // Search filtered entries
  const searchMatchedEntries = useMemo<LocalizedIndexedHubEntry[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return localizedCatalog;

    const matched: LocalizedIndexedHubEntry[] = [];
    for (const entry of localizedCatalog) {
      if (
        entry.nameLower.includes(q) ||
        entry.rawNameLower.includes(q) ||
        entry.descLower.includes(q) ||
        entry.tagsLower.some((t) => t.includes(q)) ||
        entry.formulaLower.includes(q)
      ) {
        matched.push(entry);
      }
    }
    return matched;
  }, [searchQuery, localizedCatalog]);

  // Base list after search + scope + category
  const baseFilteredEntries = useMemo<LocalizedIndexedHubEntry[]>(() => {
    let entries = searchMatchedEntries;

    if (scope === 'popular') {
      entries = entries.filter(({ calc }) => Boolean(calc.isPopular));
    } else if (scope === 'favorites') {
      const favSet = new Set(favoriteIds);
      entries = entries.filter(({ calc }) => favSet.has(calc.id));
    } else if (scope === 'recent') {
      const recentOrder = new Map<string, number>();
      recentIds.forEach((id, idx) => recentOrder.set(id, idx));
      entries = entries
        .filter(({ calc }) => recentOrder.has(calc.id))
        .sort((a, b) => (recentOrder.get(a.calc.id) ?? 999) - (recentOrder.get(b.calc.id) ?? 999));
    }

    if (selectedCategory !== 'all') {
      entries = entries.filter(({ calc }) => calc.category === selectedCategory);
    }

    return entries;
  }, [searchMatchedEntries, scope, selectedCategory, favoriteIds, recentIds]);

  // Dynamic A-Z counts from baseFilteredEntries
  const letterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const letter of ALPHABET) {
      counts.set(letter, 0);
    }
    for (const entry of baseFilteredEntries) {
      const char = entry.firstChar;
      if (counts.has(char)) {
        counts.set(char, counts.get(char)! + 1);
      }
    }
    return counts;
  }, [baseFilteredEntries]);

  // Final entries after letter filter and sort
  const finalEntries = useMemo(() => {
    let entries = baseFilteredEntries;
    if (selectedLetter) {
      entries = entries.filter((entry) => entry.firstChar === selectedLetter);
    }

    const sorted = [...entries];
    sorted.sort((a, b) => {
      switch (sortOption) {
        case 'name-asc':
          return a.localized.name.localeCompare(b.localized.name);
        case 'name-desc':
          return b.localized.name.localeCompare(a.localized.name);
        case 'category': {
          const catA = categoryTitleMap.get(a.calc.category) || a.calc.category;
          const catB = categoryTitleMap.get(b.calc.category) || b.calc.category;
          return catA.localeCompare(catB) || a.localized.name.localeCompare(b.localized.name);
        }
        case 'most-used': {
          const usageA = usageCountsMap.get(a.calc.id) || (a.calc.isPopular ? 10 : 0);
          const usageB = usageCountsMap.get(b.calc.id) || (b.calc.isPopular ? 10 : 0);
          return usageB - usageA || a.catalogIndex - b.catalogIndex;
        }
        case 'popular':
          return (b.calc.isPopular ? 1 : 0) - (a.calc.isPopular ? 1 : 0) || a.catalogIndex - b.catalogIndex;
        case 'relevance':
        default:
          return a.catalogIndex - b.catalogIndex;
      }
    });
    return sorted;
  }, [baseFilteredEntries, selectedLetter, sortOption, categoryTitleMap, usageCountsMap]);

  const groupedEntries = useMemo(() => {
    const map = new Map<string, { categoryTitle: string; categoryId: string; entries: LocalizedIndexedHubEntry[] }>();
    for (const entry of finalEntries) {
      const catId = entry.calc.category;
      const catMeta = CATEGORIES.find((c) => c.id === catId);
      const catTitle = catMeta ? categoryTitleMap.get(catId) || catMeta.title : catId;
      if (!map.has(catId)) {
        map.set(catId, { categoryTitle: catTitle, categoryId: catId, entries: [] });
      }
      map.get(catId)!.entries.push(entry);
    }
    return Array.from(map.values()).sort((a, b) => a.categoryTitle.localeCompare(b.categoryTitle));
  }, [finalEntries, categoryTitleMap]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    scope !== 'all' ||
    selectedCategory !== 'all' ||
    selectedLetter !== null;

  const handleResetFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('all');
    setSelectedLetter(null);
    setSortOption('most-used');
  };

  const scopeTabs: { id: DiscoveryScope; label: string; count: number; icon: React.ElementType }[] = [
    { id: 'all', label: isEs ? 'Todos' : 'All Trackers', count: hubTools.length, icon: LayoutGrid },
    { id: 'popular', label: isEs ? 'Populares' : 'Popular', count: popularCount, icon: Flame },
    { id: 'favorites', label: isEs ? 'Favoritos' : 'Favorites', count: favoriteIds.length, icon: Star },
    { id: 'recent', label: isEs ? 'Recientes' : 'Recently Used', count: recentIds.length, icon: Clock }
  ];

  const favoriteAddLabel = isEs ? 'Guardar en favoritos' : 'Save to favorites';
  const favoriteRemoveLabel = isEs ? 'Quitar de favoritos' : 'Remove from favorites';

  return (
    <div className="bg-background text-text-primary pb-16 transition-colors duration-200">
      {/* TRACKERS DIRECTORY HERO HEADER - STANDARDIZED WITH HOMEPAGE HERO HEIGHT & STRUCTURE */}
      <section
        aria-labelledby="trackers-hub-heading"
        className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-white via-emerald-50/30 to-white dark:from-[#0B0E11] dark:via-[#0E1514] dark:to-[#0B0E11] py-7 sm:py-9"
      >
        {/* Soft flowing gradient waves & ambient glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/10 dark:bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-teal-500/10 dark:bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />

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
            {/* Left Decorative Illustration Cards */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5">
              <div className="bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Daily Goals</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">100% Completed</div>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Target Milestone</div>
                    <div className="text-[10px] text-slate-500">On Track</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Central Hero Content */}
            <div className="lg:col-span-6 text-center space-y-3 sm:space-y-4">
              {/* Hub Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold shadow-2xs">
                <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Trackers Tool Hub</span>
              </div>

              {/* Main Heading */}
              <h1
                id="trackers-hub-heading"
                className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-slate-900 dark:text-white"
              >
                Explore <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">Trackers</span>
              </h1>

              {/* Subtitle */}
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
                Monitor, measure, and track your goals, progress, finances, health, projects, and more — all in one place.
              </p>

              {/* Single KPI Statistics Row */}
              <div className="pt-1 flex justify-center">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 shadow-xs text-left">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {hubTools.length.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Trackers
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Decorative Illustration Cards */}
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5">
              <div className="bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Progress Analytics</div>
                    <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-semibold">+28% this month</div>
                  </div>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-800/60 p-3 rounded-xl shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Streak Active</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">14 Days Streak</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* SEARCH, FILTERS & A-Z NAVIGATION */}
        <section aria-label={isEs ? 'Búsqueda y filtros de rastreadores' : 'Tracker search and filters'} className="space-y-3.5">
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
                      ? 'Buscar rastreadores (ej. agua, sueño, hábitos, presupuesto)...'
                      : 'Search trackers (e.g., water, sleep, habits, budget)...'
                  }
                  className="w-full h-10 pl-10 pr-4 rounded-xl border border-border-main bg-surface text-xs text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-accent/30 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex items-center gap-2.5 shrink-0">
              <select
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="ui-select h-10 xl:w-52 text-xs font-medium"
              >
                <option value="all">
                  {isEs ? 'Todas las categorías' : 'All categories'}
                </option>
                {coreCategories.map(({ category, count }) => {
                  const localized = getLocalizedCategory(category, language);
                  return (
                    <option key={category.id} value={category.id}>
                      {localized.title} ({count})
                    </option>
                  );
                })}
              </select>

              <select
                aria-label={isEs ? 'Ordenar rastreadores' : 'Sort trackers'}
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="ui-select h-10 xl:w-44 text-xs font-medium"
              >
                <option value="most-used">{isEs ? 'Más usados' : 'Most Used'}</option>
                <option value="name-asc">{isEs ? 'Nombre (A–Z)' : 'Name (A–Z)'}</option>
                <option value="category">{isEs ? 'Categoría' : 'Category'}</option>
                <option value="popular">{isEs ? 'Más populares' : 'Most popular'}</option>
              </select>
            </div>
          </div>

          {/* Scope Tabs + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div role="tablist" className="flex flex-wrap items-center gap-1.5">
              {scopeTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = scope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setScope(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-surface-selected text-accent border border-border-selected/50'
                        : 'bg-surface text-text-secondary border border-border-main hover:bg-surface-hover hover:text-text-primary'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    <span className="text-[11px] font-normal opacity-75 tabular-nums">
                      {tab.count.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-text-secondary hover:text-status-error hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEs ? 'Restablecer filtros' : 'Reset filters'}</span>
              </button>
            )}
          </div>

          {/* A-Z Alphabetical Navigation Bar */}
          <nav
            aria-label={isEs ? 'Índice alfabético A–Z' : 'Alphabetical A–Z index'}
            className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none"
          >
            <button
              type="button"
              onClick={() => setSelectedLetter(null)}
              aria-pressed={selectedLetter === null}
              className={`flex flex-col items-center justify-center min-w-[50px] h-12 px-2 rounded-xl text-xs transition-colors shrink-0 cursor-pointer ${
                selectedLetter === null
                  ? 'bg-surface-selected text-accent border border-border-selected/60 shadow-xs'
                  : 'bg-surface text-text-secondary border border-border-main hover:bg-surface-hover hover:text-text-primary'
              }`}
            >
              <span className="font-sans font-bold text-[11px]">{isEs ? 'Todas' : 'All'}</span>
              <span className="text-[10px] tabular-nums font-semibold mt-0.5 opacity-85">
                {baseFilteredEntries.length}
              </span>
            </button>

            {ALPHABET.map((letter) => {
              const count = letterCounts.get(letter) || 0;
              const enabled = count > 0;
              const isSelected = selectedLetter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!enabled}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedLetter(isSelected ? null : letter)}
                  className={`flex flex-col items-center justify-center min-w-[38px] h-12 px-1 rounded-xl text-xs transition-colors shrink-0 ${
                    isSelected
                      ? 'bg-surface-selected text-accent border border-border-selected/60 cursor-pointer shadow-xs'
                      : enabled
                      ? 'bg-surface text-text-primary border border-border-subtle hover:border-border-strong hover:bg-surface-hover cursor-pointer'
                      : 'bg-surface-secondary/40 text-text-tertiary/40 border border-transparent cursor-not-allowed opacity-50'
                  }`}
                >
                  <span className="font-mono font-bold text-xs">{letter}</span>
                  <span className="text-[10px] tabular-nums font-semibold mt-0.5 opacity-85">
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </section>

        {/* RESULTS & CATEGORY-GROUPED DIRECTORY (4 COLUMNS) */}
        <section aria-labelledby="trackers-results-heading" className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
            <h2 id="trackers-results-heading" className="text-xs font-semibold text-text-secondary tabular-nums">
              {finalEntries.length === 0
                ? isEs ? '0 rastreadores encontrados' : '0 matching trackers'
                : isEs
                ? `Mostrando ${finalEntries.length.toLocaleString()} rastreadores`
                : `Showing ${finalEntries.length.toLocaleString()} trackers`}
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
              title={isEs ? 'No se encontraron rastreadores' : 'No trackers found'}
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

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Laptop,
  BookMarked,
  Lightbulb,
  Search,
  Globe,
  Flame,
  Star,
  ArrowLeft,
  CheckCircle,
  LayoutGrid,
  RotateCcw,
  ArrowUpDown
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

interface GuidesReferencesHubViewProps {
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

export default function GuidesReferencesHubView({
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: GuidesReferencesHubViewProps) {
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

  const authoritativeHubTools = useMemo(() => {
    return hubTools.filter((c) => c.category === 'guides-references');
  }, [hubTools]);

  const popularCount = useMemo(
    () => authoritativeHubTools.filter((c) => Boolean(c.isPopular)).length,
    [authoritativeHubTools]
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
    return authoritativeHubTools.map((calc, catalogIndex) => ({ calc, catalogIndex }));
  }, [authoritativeHubTools]);

  const localizedCatalog = useMemo<LocalizedIndexedHubEntry[]>(() => {
    return indexedHubCatalog.map((entry) => {
      const localized = getLocalizedCalculator(entry.calc, language);
      const rawName = entry.calc.name || '';
      const desc = localized.shortDesc || entry.calc.shortDesc || '';
      const formula = entry.calc.formula || '';
      const tags = entry.calc.tags || [];

      const firstChar = rawName.charAt(0).toUpperCase();

      return {
        ...entry,
        localized,
        nameLower: localized.name.toLowerCase(),
        rawNameLower: rawName.toLowerCase(),
        descLower: desc.toLowerCase(),
        formulaLower: formula.toLowerCase(),
        tagsLower: tags.map((t) => t.toLowerCase()),
        firstChar: /[A-Z]/.test(firstChar) ? firstChar : '#'
      };
    });
  }, [indexedHubCatalog, language]);

  const subcategoriesForHub = useMemo(() => {
    return SUBCATEGORIES.filter((sub) => sub.category === 'guides-references');
  }, []);

  const letterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of localizedCatalog) {
      const ch = item.firstChar;
      counts.set(ch, (counts.get(ch) || 0) + 1);
    }
    return counts;
  }, [localizedCatalog]);

  const filteredCatalog = useMemo(() => {
    let list = localizedCatalog;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (item) =>
          item.nameLower.includes(q) ||
          item.rawNameLower.includes(q) ||
          item.descLower.includes(q) ||
          item.tagsLower.some((t) => t.includes(q)) ||
          item.formulaLower.includes(q)
      );
    }

    if (scope === 'popular') {
      list = list.filter((item) => Boolean(item.calc.isPopular));
    } else if (scope === 'favorites') {
      list = list.filter((item) => favoriteIds.includes(item.calc.id));
    } else if (scope === 'recent') {
      list = list.filter((item) => recentIds.includes(item.calc.id));
    }

    if (selectedCategory !== 'all') {
      list = list.filter((item) => item.calc.subcategory === selectedCategory);
    }

    if (selectedLetter) {
      list = list.filter((item) => item.firstChar === selectedLetter);
    }

    return list;
  }, [localizedCatalog, searchQuery, scope, selectedCategory, selectedLetter, favoriteIds, recentIds]);

  const sortedCatalog = useMemo(() => {
    const arr = [...filteredCatalog];
    const getUsage = (id: string) => usageCountsMap.get(id) || 0;

    arr.sort((a, b) => {
      if (sortOption === 'most-used') {
        const diff = getUsage(b.calc.id) - getUsage(a.calc.id);
        if (diff !== 0) return diff;
        return a.localized.name.localeCompare(b.localized.name);
      }
      if (sortOption === 'popular') {
        const popA = a.calc.isPopular ? 1 : 0;
        const popB = b.calc.isPopular ? 1 : 0;
        if (popA !== popB) return popB - popA;
        return a.localized.name.localeCompare(b.localized.name);
      }
      if (sortOption === 'name-asc') {
        return a.localized.name.localeCompare(b.localized.name);
      }
      if (sortOption === 'name-desc') {
        return b.localized.name.localeCompare(a.localized.name);
      }
      if (sortOption === 'category') {
        const catA = a.calc.subcategory || '';
        const catB = b.calc.subcategory || '';
        if (catA !== catB) return catA.localeCompare(catB);
        return a.localized.name.localeCompare(b.localized.name);
      }
      return a.catalogIndex - b.catalogIndex;
    });

    return arr;
  }, [filteredCatalog, sortOption, usageCountsMap]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('all');
    setSelectedLetter(null);
    setSortOption('most-used');
  };

  const handleToolClick = (calc: CalculatorMeta) => {
    if (typeof window !== 'undefined') {
      try {
        const currentRecent = recentIds.filter((id) => id !== calc.id);
        const updatedRecent = [calc.id, ...currentRecent].slice(0, 20);
        localStorage.setItem('calctools_recent_usage', JSON.stringify(updatedRecent));

        const currentCounts = Object.fromEntries(usageCountsMap.entries());
        currentCounts[calc.id] = (currentCounts[calc.id] || 0) + 1;
        localStorage.setItem('calctools_recent_usage_counts', JSON.stringify(currentCounts));
      } catch {}
    }
    onSelectCalculator(calc.id);
  };

  return (
    <div className="min-h-screen bg-background text-text-primary pb-24 transition-colors duration-200">
      {/* HERO HEADER SECTION - STANDARDIZED WITH HOMEPAGE HERO HEIGHT & STRUCTURE */}
      <div className="relative overflow-hidden bg-gradient-to-b from-blue-50/80 via-purple-50/40 to-transparent dark:from-blue-950/30 dark:via-purple-950/10 dark:to-transparent py-7 sm:py-9 border-b border-border-main">
        {/* Soft flowing gradient waves along the bottom */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-emerald-500/10 dark:from-blue-500/5 dark:via-cyan-500/5 dark:to-emerald-500/5 pointer-events-none blur-xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={onCloseHub}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface border border-border-main text-xs font-semibold text-text-secondary hover:text-text-primary hover:bg-surface-secondary shadow-sm transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{isEs ? 'Volver al Inicio' : 'Back to Home'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* LEFT ILLUSTRATION */}
            <div className="hidden lg:flex lg:col-span-3 items-center justify-center">
              <div className="relative w-full max-w-[240px] p-4 rounded-2xl bg-gradient-to-br from-blue-100/70 via-purple-100/50 to-emerald-100/60 dark:from-blue-900/30 dark:via-purple-900/20 dark:to-emerald-950/30 border border-blue-200/50 dark:border-blue-800/40 shadow-lg backdrop-blur-md">
                <div className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-white flex items-center justify-center shadow-md">
                  <Lightbulb className="w-4 h-4" />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider">Workspace</div>
                      <div className="text-xs font-semibold text-text-primary">Docs & Guides</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface/90 border border-border-main space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
                      <BookMarked className="w-3.5 h-3.5 text-purple-600" />
                      <span>Syntax & References</span>
                    </div>
                    <div className="h-1 w-full bg-blue-100 dark:bg-blue-900/60 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-blue-600 to-cyan-500 w-4/5 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CENTRAL CONTENT */}
            <div className="lg:col-span-6 text-center space-y-3 sm:space-y-4">
              {/* Hub Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-blue-500/15 via-cyan-500/15 to-emerald-500/15 border border-blue-300/40 dark:border-blue-700/40 shadow-sm">
                <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span className="text-[11px] font-bold tracking-wide text-blue-900 dark:text-blue-200">
                  Guides & References Tool Hub
                </span>
              </div>

              {/* Main Heading */}
              <h1 className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15]">
                <span className="text-slate-900 dark:text-white">Explore </span>
                <span className="bg-gradient-to-r from-blue-600 via-cyan-600 to-emerald-600 bg-clip-text text-transparent">
                  Guides & References
                </span>
              </h1>

              {/* Subtitle */}
              <p className="max-w-2xl mx-auto text-sm sm:text-[15px] text-text-secondary leading-relaxed font-normal">
                {isEs
                  ? 'Aprende, comprende y encuentra información confiable con guías prácticas, tutoriales, referencias y herramientas de recursos — con soluciones rápidas, gratuitas y fáciles de usar.'
                  : 'Learn, understand, and find reliable information with practical guides, how-tos, references, and resource tools — with fast, free, and easy-to-use solutions.'}
              </p>

              {/* Single Dynamic KPI */}
              <div className="pt-1 flex justify-center">
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-surface border border-border-main shadow-sm">
                  <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                    <BookOpen className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left">
                    <div className="text-[11px] text-text-secondary font-medium">
                      {isEs ? 'Herramientas Registradas' : 'Registered Tools'}
                    </div>
                    <div className="text-sm font-extrabold text-text-primary">
                      {authoritativeHubTools.length} {isEs ? 'disponibles' : 'available'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT ILLUSTRATION */}
            <div className="hidden lg:flex lg:col-span-3 items-center justify-center">
              <div className="relative w-full max-w-[240px] p-4 rounded-2xl bg-gradient-to-br from-purple-100/70 via-blue-100/50 to-emerald-100/60 dark:from-purple-950/30 dark:via-blue-900/20 dark:to-emerald-900/30 border border-purple-200/50 dark:border-purple-800/40 shadow-lg backdrop-blur-md">
                <div className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-purple-600 text-white flex items-center justify-center shadow-md">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-purple-900 dark:text-purple-200 uppercase tracking-wider">Knowledge</div>
                      <div className="text-xs font-semibold text-text-primary">Global Library</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-surface/90 border border-border-main space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
                      <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                      <span>How-Tos & Glossaries</span>
                    </div>
                    <div className="h-1 w-full bg-purple-100 dark:bg-purple-900/60 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-purple-600 to-emerald-500 w-full rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>



      {/* DIRECTORY CONTROLS & CONTENT AREA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-8">
        {/* Search Bar & Scope Filters */}
        <div className="bg-surface border border-border-main rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-secondary">
              <Search className="w-5 h-5" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEs
                  ? 'Buscar herramientas de guías y referencias por nombre, palabra clave o tema (ej. how-to, glosario, tutorial, referencia...)'
                  : 'Search guides & references tools by name, keyword, or topic (e.g., how-to, glossary, tutorial, reference...)'
              }
              className="w-full pl-12 pr-4 py-3 rounded-xl bg-surface-secondary border border-border-main text-text-primary placeholder:text-text-secondary/60 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border-main">
            {/* Quick Scope Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  scope === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isEs ? 'Todas las Herramientas' : 'All Tools'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  {authoritativeHubTools.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('popular')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  scope === 'popular'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>{isEs ? 'Populares' : 'Popular'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  {popularCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('favorites')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  scope === 'favorites'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                }`}
              >
                <Star className="w-3.5 h-3.5 text-yellow-400" />
                <span>{isEs ? 'Favoritos' : 'Favorites'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  {favoriteIds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('recent')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  scope === 'recent'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEs ? 'Usados Recientemente' : 'Recently Used'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px]">
                  {recentIds.length}
                </span>
              </button>
            </div>

            {/* Sorting */}
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-text-secondary" />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                aria-label="Sort options"
                className="px-3 py-2 rounded-xl bg-surface-secondary border border-border-main text-xs font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="most-used">{isEs ? 'Más Usados' : 'Most Used'}</option>
                <option value="popular">{isEs ? 'Más Populares' : 'Most Popular'}</option>
                <option value="name-asc">{isEs ? 'Nombre (A - Z)' : 'Name (A - Z)'}</option>
                <option value="name-desc">{isEs ? 'Nombre (Z - A)' : 'Name (Z - A)'}</option>
              </select>
            </div>
          </div>

          {/* Subcategories Filter Bar */}
          {subcategoriesForHub.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border-main">
              <span className="text-xs font-bold text-text-secondary uppercase tracking-wider mr-2">
                {isEs ? 'Categoría:' : 'Category:'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-300/50'
                    : 'bg-surface-secondary text-text-secondary hover:text-text-primary border border-transparent'
                }`}
              >
                {isEs ? 'Todas las Guías y Referencias' : 'All Guides & References'} ({authoritativeHubTools.length})
              </button>
              {subcategoriesForHub.map((sub) => {
                const count = authoritativeHubTools.filter((c) => c.subcategory === sub.id).length;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedCategory(sub.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      selectedCategory === sub.id
                        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-300/50'
                        : 'bg-surface-secondary text-text-secondary hover:text-text-primary border border-transparent'
                    }`}
                  >
                    {subcategoryNameMap.get(sub.id) || sub.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* A-Z Index Navigation */}
          <div className="flex flex-wrap items-center gap-1 pt-3 border-t border-border-main">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider mr-2">
              {isEs ? 'Índice A-Z:' : 'A-Z Index:'}
            </span>
            <button
              type="button"
              onClick={() => setSelectedLetter(null)}
              className={`px-2 py-1 rounded text-xs font-semibold transition cursor-pointer ${
                selectedLetter === null
                  ? 'bg-blue-600 text-white'
                  : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
              }`}
            >
              {isEs ? 'Todos' : 'All'}
            </button>
            {ALPHABET.map((char) => {
              const count = letterCounts.get(char) || 0;
              const isDisabled = count === 0;
              const isSelected = selectedLetter === char;

              return (
                <button
                  key={char}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => setSelectedLetter(isSelected ? null : char)}
                  className={`px-2 py-1 rounded text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : isDisabled
                      ? 'bg-surface-secondary/50 text-text-secondary/30 cursor-not-allowed'
                      : 'bg-surface-secondary text-text-secondary hover:text-text-primary cursor-pointer'
                  }`}
                >
                  {char}
                </button>
              );
            })}
          </div>
        </div>

        {/* ACTIVE FILTERS CHIP BAR IF FILTERED */}
        {(searchQuery || selectedCategory !== 'all' || selectedLetter !== null || scope !== 'all') && (
          <div className="flex items-center justify-between bg-surface border border-border-main rounded-xl p-3 px-4 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-text-secondary font-medium">
                {isEs ? 'Filtros activos:' : 'Active filters:'}
              </span>
              <span className="font-bold text-text-primary">
                {sortedCatalog.length} {isEs ? 'resultados encontrados' : 'results found'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              {isEs ? 'Limpiar filtros' : 'Reset filters'}
            </button>
          </div>
        )}

        {/* TOOL DIRECTORY GRID (Desktop: 4 columns, Tablet: 2 columns, Mobile: 1 column) */}
        {sortedCatalog.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {sortedCatalog.map((item) => {
              const isFav = favoriteIds.includes(item.calc.id);
              const displayName = getShortToolDisplayName(item.localized.name);

              return (
                <div
                  key={item.calc.id}
                  onMouseEnter={(e) => handleCardHoverEnter(e, item.calc.id)}
                  onMouseLeave={handleCardHoverLeave}
                  onClick={() => handleToolClick(item.calc)}
                  className="group relative bg-surface border border-border-main rounded-2xl p-5 shadow-sm hover:shadow-xl hover:border-blue-500/50 transition-all duration-200 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10 dark:from-blue-900/40 dark:to-cyan-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-lg group-hover:scale-110 transition-transform">
                        <BookOpen className="w-5 h-5" />
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.calc.isPopular && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            <span>{isEs ? 'Popular' : 'Popular'}</span>
                          </span>
                        )}

                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(item.calc.id);
                            }}
                            aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isFav
                                ? 'text-yellow-500 bg-yellow-500/10'
                                : 'text-text-secondary hover:text-yellow-500 hover:bg-surface-secondary'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${isFav ? 'fill-yellow-500' : ''}`} />
                          </button>
                        )}
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-text-primary group-hover:text-blue-600 dark:group-hover:text-blue-400 transition mb-1.5 line-clamp-1">
                      {displayName}
                    </h3>

                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed mb-4">
                      {item.localized.shortDesc || item.calc.shortDesc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-border-main flex items-center justify-between text-xs text-text-secondary">
                    <span className="px-2.5 py-1 rounded-lg bg-surface-secondary font-medium">
                      {categoryTitleMap.get(item.calc.category) || item.calc.category}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform">
                      {isEs ? 'Abrir Guía →' : 'Open Guide →'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 bg-surface border border-border-main rounded-2xl p-8 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-text-primary">
              {isEs ? 'No se encontraron guías o referencias' : 'No guides or references found'}
            </h3>
            <p className="text-sm text-text-secondary max-w-md mx-auto">
              {isEs
                ? 'Intenta ajustar tus términos de búsqueda o filtros para encontrar la herramienta que necesitas.'
                : 'Try adjusting your search terms or filters to find the guide or reference you need.'}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold shadow-sm hover:bg-blue-700 transition cursor-pointer"
            >
              {isEs ? 'Restablecer filtros' : 'Reset all filters'}
            </button>
          </div>
        )}
      </div>

      {/* HOVER PREVIEW MODAL */}
      <ToolHoverPreviewModal
        state={hoverPreviewState}
        onMouseEnter={handleModalMouseEnter}
        onMouseLeave={handleModalMouseLeave}
        onClose={closePreview}
        allCalculators={hubTools}
        language={language}
        onSelectCalculator={onSelectCalculator}
      />
    </div>
  );
}

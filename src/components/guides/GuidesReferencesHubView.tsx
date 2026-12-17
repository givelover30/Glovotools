import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Flame,
  LayoutGrid,
  RotateCcw,
  Search,
  Star,
  ArrowLeft,
  CheckCircle,
  Lightbulb,
  Compass,
  GraduationCap,
  FileText,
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
import { UiButton } from '../ui/AppPrimitives.tsx';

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
    return hubTools;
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

  const categoryBuckets = useMemo(() => {
    const map = new Map<string, CalculatorMeta[]>();
    for (const item of localizedCatalog) {
      const cat = item.calc.subcategoryId || 'general';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(item.calc);
    }
    return Array.from(map.entries()).map(([categoryId, tools]) => {
      const sub = SUBCATEGORIES.find((s) => s.id === categoryId);
      const title = sub ? getLocalizedSubcategory(sub, language).name : categoryId;
      return { categoryId, title, tools };
    });
  }, [localizedCatalog, language]);

  const letterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const char of ALPHABET) counts.set(char, 0);
    for (const item of localizedCatalog) {
      const char = item.firstChar;
      if (counts.has(char)) {
        counts.set(char, counts.get(char)! + 1);
      }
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
      list = list.filter((item) => (item.calc.subcategoryId || 'general') === selectedCategory);
    }

    if (selectedLetter) {
      list = list.filter((item) => item.firstChar === selectedLetter);
    }

    return list;
  }, [localizedCatalog, searchQuery, scope, selectedCategory, selectedLetter, favoriteIds, recentIds]);

  const sortedFilteredHubCatalog = useMemo(() => {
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
        const catA = a.calc.subcategoryId || '';
        const catB = b.calc.subcategoryId || '';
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
  };

  useEffect(() => {
    const handleHubOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'guides-references') {
        handleResetFilters();
      }
    };
    window.addEventListener('calctools:hub-open', handleHubOpen);
    return () => {
      window.removeEventListener('calctools:hub-open', handleHubOpen);
    };
  }, []);

  const getScopeBtnClass = (active: boolean) =>
    'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ' +
    (active
      ? 'bg-emerald-600 text-white shadow-sm'
      : 'bg-surface-secondary dark:bg-slate-800 hover:bg-surface-hover text-text-secondary border border-border-main');

  return (
    <div className="bg-background text-text-primary pb-16 transition-colors duration-200">
      {/* HUB HEADER - STANDARDIZED WITH HOMEPAGE HERO HEIGHT & STRUCTURE */}
      <section
        aria-labelledby="guides-hub-heading"
        className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-[#EFF6FF] via-white to-white dark:from-[#0F172A] dark:via-[#0B0E11] dark:to-[#0B0E11]"
      >
        <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#10B981_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex items-center justify-between pb-2">
            <button
              type="button"
              onClick={onCloseHub}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-main bg-surface hover:bg-surface-hover text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEs ? 'Volver a Centros' : 'Back to Hubs'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_260px] gap-6 items-center pt-2">
            {/* Left Decorative Illustration */}
            <div className="hidden lg:flex justify-start">
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white/90 dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900 shadow-sm backdrop-blur-sm w-full space-y-2.5 relative overflow-hidden">
                <div className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-emerald-400/20" />
                <div className="flex items-center justify-between w-full text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="flex items-center gap-1.5"><BookOpen className="w-3.5 h-3.5 text-emerald-600" /> Study Workspace</span>
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                </div>
                <div className="space-y-1.5 w-full text-left text-xs">
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-blue-600" /> Digital Guides</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5 text-purple-600" /> References</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><Compass className="w-3.5 h-3.5 text-cyan-600" /> Navigation</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Central Hero Content */}
            <div className="text-center space-y-3 sm:space-y-4 max-w-2xl mx-auto px-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold text-xs shadow-xs">
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{isEs ? 'Centro de Guías y Referencias' : 'Guides & References Tool Hub'}</span>
              </div>

              <h1 id="guides-hub-heading" className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-text-primary">
                {isEs ? 'Explorar' : 'Explore'}{' '}
                <span className="bg-gradient-to-r from-blue-600 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                  {isEs ? 'Guías y Referencias' : 'Guides & References'}
                </span>
              </h1>

              <p className="text-sm sm:text-[15px] text-text-secondary max-w-2xl mx-auto leading-relaxed">
                {isEs
                  ? 'Aprende, comprende y encuentra información confiable con guías prácticas, tutoriales, referencias y recursos — con soluciones rápidas, gratuitas y fáciles de usar.'
                  : 'Learn, understand, and find reliable information with practical guides, how-tos, references, and resource tools — with fast, free, and easy-to-use solutions.'}
              </p>

              {/* Single KPI */}
              <div className="pt-1 flex justify-center">
                <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-white/90 dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900 shadow-sm">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-base sm:text-lg font-bold text-text-primary tabular-nums">
                      {hubTools.length.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-medium text-text-secondary">
                      {isEs ? 'Guías y Referencias' : 'Guides & References'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Decorative Illustration */}
            <div className="hidden lg:flex justify-end">
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white/90 dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900 shadow-sm backdrop-blur-sm w-full space-y-3 relative overflow-hidden">
                <div className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-emerald-400/20" />
                <div className="flex items-center justify-between w-full text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5 text-emerald-600" /> Knowledge Base</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900 font-mono text-emerald-800 dark:text-emerald-200">Active</span>
                </div>
                <div className="w-full bg-surface-secondary dark:bg-black p-3 rounded-xl border border-border-subtle space-y-2 text-xs">
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Guides &amp; How-Tos</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Reference Tools</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Definitions &amp; Glossaries</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Tutorials &amp; Learning</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DIRECTORY INTERFACE */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* SEARCH, FILTERS & SCOPES */}
        <section aria-label={isEs ? 'Búsqueda y filtros de guías' : 'Guides & References search and filters'} className="space-y-3.5">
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
                      ? 'Buscar guías y referencias por nombre, palabra clave o tema...'
                      : 'Search guides and references tools by name, keyword, or topic...'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-main bg-surface text-text-primary text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all placeholder:text-text-tertiary"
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
                className={getScopeBtnClass(scope === 'all')}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isEs ? 'Todos' : 'All'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-[10px] font-mono">
                  {hubTools.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('popular')}
                className={getScopeBtnClass(scope === 'popular')}
              >
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>{isEs ? 'Populares' : 'Popular'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-[10px] font-mono">
                  {popularCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('favorites')}
                className={getScopeBtnClass(scope === 'favorites')}
              >
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>{isEs ? 'Favoritos' : 'Favorites'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-[10px] font-mono">
                  {favoriteIds.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setScope('recent')}
                className={getScopeBtnClass(scope === 'recent')}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEs ? 'Recientes' : 'Recent'}</span>
                <span className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-[10px] font-mono">
                  {recentIds.length}
                </span>
              </button>
            </div>
          </div>

          {/* Secondary Filter Row: Category Select & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                className="px-3 py-1.5 rounded-lg border border-border-main bg-surface text-text-primary text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="all">{isEs ? 'Todas las Guías y Referencias' : 'All Guides & References'}</option>
                {categoryBuckets.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.title} ({cat.tools.length})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-text-secondary flex items-center gap-1 font-medium">
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{isEs ? 'Ordenar:' : 'Sort:'}</span>
              </span>
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                aria-label={isEs ? 'Opciones de ordenamiento' : 'Sorting options'}
                className="px-3 py-1.5 rounded-lg border border-border-main bg-surface text-text-primary text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="most-used">{isEs ? 'Más Usados' : 'Most Used'}</option>
                <option value="popular">{isEs ? 'Popular Primero' : 'Popular First'}</option>
                <option value="name-asc">{isEs ? 'Nombre (A - Z)' : 'Name (A - Z)'}</option>
                <option value="name-desc">{isEs ? 'Nombre (Z - A)' : 'Name (Z - A)'}</option>
                <option value="relevance">{isEs ? 'Predeterminado' : 'Default'}</option>
              </select>
            </div>
          </div>

          {/* A-Z Bar */}
          <div className="pt-1">
            <div className="flex flex-wrap items-center justify-center gap-1 p-2 rounded-xl bg-surface-secondary/60 dark:bg-surface/50 border border-border-subtle">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  selectedLetter === null
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer'
                }`}
              >
                {isEs ? 'Todos' : 'ALL'}
              </button>
              {ALPHABET.map((char) => {
                const count = letterCounts.get(char) || 0;
                const isSelected = selectedLetter === char;
                const isDisabled = count === 0 && !isSelected;
                return (
                  <button
                    key={char}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => setSelectedLetter(isSelected ? null : char)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isDisabled
                        ? 'text-text-tertiary opacity-40 cursor-not-allowed'
                        : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover cursor-pointer'
                    }`}
                  >
                    <span>{char}</span>
                    <span className="ml-0.5 text-[9px] opacity-75 tabular-nums">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ACTIVE FILTERS CHIPS & RESULTS COUNT */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 pb-1 border-b border-border-subtext">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span>
              {isEs ? 'Mostrando' : 'Showing'}{' '}
              <strong className="text-text-primary font-semibold">{sortedFilteredHubCatalog.length}</strong>{' '}
              {sortedFilteredHubCatalog.length === 1
                ? (isEs ? 'guía' : 'guide')
                : (isEs ? 'guías' : 'guides')}
            </span>
            {(searchQuery || selectedCategory !== 'all' || selectedLetter || scope !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline ml-2 cursor-pointer"
              >
                {isEs ? 'Limpiar filtros' : 'Reset filters'}
              </button>
            )}
          </div>
        </div>

        {/* TOOL GRID (4 cols desktop, 2 cols tablet, 1 col mobile) */}
        {sortedFilteredHubCatalog.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-12">
            {sortedFilteredHubCatalog.map((item) => {
              const { calc, localized } = item;
              const isFavorite = favoriteIds.includes(calc.id);
              const catTitle = categoryTitleMap.get(calc.category) || calc.category;

              return (
                <div
                  key={calc.id}
                  onMouseEnter={(e) => handleCardHoverEnter(calc, e.currentTarget.getBoundingClientRect(), catTitle)}
                  onMouseLeave={handleCardHoverLeave}
                  onClick={() => onSelectCalculator(calc.id)}
                  className="group relative flex flex-col justify-between p-5 rounded-2xl border border-border-main bg-surface hover:border-emerald-500 hover:shadow-md transition-all duration-150 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-md bg-surface-secondary dark:bg-slate-800 text-[10px] font-semibold text-text-secondary mb-0.5">
                            {catTitle}
                          </span>
                          <h3 className="text-sm sm:text-base font-bold text-text-primary group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                            {localized.name}
                          </h3>
                        </div>
                      </div>

                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(calc.id);
                          }}
                          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                          className="p-1.5 rounded-lg hover:bg-surface-secondary dark:hover:bg-slate-800 transition text-text-tertiary hover:text-amber-500 cursor-pointer"
                        >
                          <Star className={`w-4 h-4 ${isFavorite ? 'text-amber-400 fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                      {localized.shortDesc}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-1">
                      {isEs ? 'Abrir guía' : 'Open guide'} →
                    </span>
                    {calc.isPopular && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900">
                        <Flame className="w-3 h-3 text-amber-500" /> Popular
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 bg-surface border border-border-main rounded-2xl p-8 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-text-primary">
              {isEs ? 'No se encontraron guías o referencias' : 'No guides or references found'}
            </h3>
            <p className="text-sm text-text-secondary max-w-md mx-auto">
              {isEs
                ? 'Intenta ajustar tus términos de búsqueda o filtros para encontrar lo que buscas.'
                : 'Try adjusting your search terms or filters to find what you are looking for.'}
            </p>
            <UiButton
              variant="primary"
              onClick={handleResetFilters}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              {isEs ? 'Restablecer filtros' : 'Reset all filters'}
            </UiButton>
          </div>
        )}
      </div>

      {/* Tool Hover Preview Modal */}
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
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  Folder,
  FolderOpen,
  Flame,
  LayoutGrid,
  RotateCcw,
  Search,
  Star,
  ArrowLeft,
  CheckCircle,
  Settings,
  ListTodo,
  FileSpreadsheet,
  BookOpen,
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

interface OrganizersHubViewProps {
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

export default function OrganizersHubView({
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds = [],
  onToggleFavorite
}: OrganizersHubViewProps) {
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

  const sortedFilteredHubCatalog = useMemo(() => {
    const list = [...filteredHubCatalog];
    switch (sortOption) {
      case 'name-asc':
        return list.sort((a, b) => a.localized.name.localeCompare(b.localized.name));
      case 'name-desc':
        return list.sort((a, b) => b.localized.name.localeCompare(a.localized.name));
      case 'popular':
        return list.sort((a, b) => (b.calc.isPopular ? 1 : 0) - (a.calc.isPopular ? 1 : 0));
      case 'most-used': {
        return list.sort((a, b) => {
          const countA = usageCountsMap.get(a.calc.id) || 0;
          const countB = usageCountsMap.get(b.calc.id) || 0;
          if (countB !== countA) return countB - countA;
          return a.catalogIndex - b.catalogIndex;
        });
      }
      case 'category':
        return list.sort((a, b) => a.calc.category.localeCompare(b.calc.category));
      case 'relevance':
      default:
        return list.sort((a, b) => a.catalogIndex - b.catalogIndex);
    }
  }, [filteredHubCatalog, sortOption, usageCountsMap]);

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

  const handleResetFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('all');
    setSelectedLetter(null);
  };

  useEffect(() => {
    const handleHubOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'organizers') {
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
      {/* HUB HEADER */}
      <section
        aria-labelledby="organizers-hub-heading"
        className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-[#EFF6FF] via-white to-white dark:from-[#0F172A] dark:via-[#0B0E11] dark:to-[#0B0E11]"
      >
        <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#0284C7_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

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
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white/90 dark:bg-slate-900/40 border border-blue-100 dark:border-blue-900/40 shadow-sm backdrop-blur-sm w-full space-y-2.5 relative overflow-hidden">
                <div className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-emerald-400/20" />
                <div className="flex items-center justify-between w-full text-xs font-semibold text-blue-700 dark:text-blue-300">
                  <span className="flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5 text-blue-600" /> Workspace</span>
                  <Settings className="w-3.5 h-3.5 text-purple-600 animate-spin-slow" />
                </div>
                <div className="space-y-1.5 w-full text-left text-xs">
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black/25 px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><Folder className="w-3 h-3 text-amber-500" /> Documents</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black/25 px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><FileSpreadsheet className="w-3 h-3 text-cyan-600" /> Spreadsheets</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between bg-surface-secondary dark:bg-black/25 px-2.5 py-1.5 rounded-lg border border-border-subtle">
                    <span className="font-medium text-text-primary flex items-center gap-1.5"><BookOpen className="w-3 h-3 text-purple-600" /> Archives</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Central Hero Content */}
            <div className="text-center space-y-3 sm:space-y-4 max-w-2xl mx-auto px-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-semibold text-xs shadow-xs">
                <Folder className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isEs ? 'Centro de Organizadores' : 'Organizers Tool Hub'}</span>
              </div>

              <h1 id="organizers-hub-heading" className="text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-text-primary">
                {isEs ? 'Explorar' : 'Explore'}{' '}
                <span className="bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 bg-clip-text text-transparent">
                  {isEs ? 'Organizadores' : 'Organizers'}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-text-secondary max-w-2xl mx-auto leading-relaxed">
                {isEs
                  ? 'Organiza, arrange y administra tus archivos, datos, listas, proyectos y más — con organizadores rápidos, gratuitos y fáciles de usar.'
                  : 'Organize, arrange, and manage your files, data, lists, projects, and more — with fast, free, and easy-to-use organizers.'}
              </p>

              {/* Single KPI */}
              <div className="pt-1 flex justify-center">
                <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-white/90 dark:bg-slate-900/40 border border-blue-100 dark:border-blue-900/40 shadow-sm">
                  <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
                    <FolderOpen className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-base sm:text-lg font-bold text-text-primary tabular-nums">
                      {hubTools.length.toLocaleString()}
                    </div>
                    <div className="text-[11px] font-medium text-text-secondary">
                      {isEs ? 'Organizadores' : 'Organizers'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Decorative Illustration */}
            <div className="hidden lg:flex justify-end">
              <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white/90 dark:bg-slate-900/40 border border-blue-100 dark:border-blue-900/40 shadow-sm backdrop-blur-sm w-full space-y-3 relative overflow-hidden">
                <div className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-emerald-400/20" />
                <div className="flex items-center justify-between w-full text-xs font-semibold text-blue-700 dark:text-blue-300">
                  <span className="flex items-center gap-1.5"><ListTodo className="w-3.5 h-3.5 text-blue-600" /> Organization Checklist</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 font-mono text-blue-800 dark:text-blue-200">Active</span>
                </div>
                <div className="w-full bg-surface-secondary dark:bg-black/30 p-3 rounded-xl border border-border-subtle space-y-2 text-xs">
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Files &amp; Folders</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Lists &amp; Tasks</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Projects</span>
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex items-center justify-between font-medium text-text-primary">
                    <span>Data &amp; Content</span>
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
        <section aria-label={isEs ? 'Búsqueda y filtros de organizadores' : 'Organizer search and filters'} className="space-y-3.5">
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
                      ? 'Buscar organizadores (ej. archivos, listas, proyectos, datos)...'
                      : 'Search organizers (e.g., files, lists, projects, data)...'
                  }
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-main bg-surface text-text-primary text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all placeholder:text-text-tertiary"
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
                    ? 'bg-blue-600 text-white shadow-sm'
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
                    ? 'bg-blue-600 text-white shadow-sm'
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
                    ? 'bg-blue-600 text-white shadow-sm'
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
                    ? 'bg-blue-600 text-white shadow-sm'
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

          {/* Secondary Filter Row: Category Select & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                className="px-3 py-1.5 rounded-lg border border-border-main bg-surface text-text-primary text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="all">{isEs ? 'Todas las Categorías' : 'All Categories'}</option>
                {categoryBuckets.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.title} ({cat.tools.length})
                  </option>
                ))}
              </select>

              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                >
                  {isEs ? 'Ver todas' : 'Show all'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-text-secondary flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                {isEs ? 'Ordenar:' : 'Sort:'}
              </span>
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                aria-label={isEs ? 'Ordenar organizadores' : 'Sort organizers'}
                className="px-3 py-1.5 rounded-lg border border-border-main bg-surface text-text-primary text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="most-used">{isEs ? 'Más Usados' : 'Most Used'}</option>
                <option value="popular">{isEs ? 'Más Populares' : 'Popular First'}</option>
                <option value="name-asc">{isEs ? 'Nombre (A - Z)' : 'Name (A - Z)'}</option>
                <option value="name-desc">{isEs ? 'Nombre (Z - A)' : 'Name (Z - A)'}</option>
                <option value="relevance">{isEs ? 'Predeterminado' : 'Default'}</option>
              </select>
            </div>
          </div>

          {/* A-Z Bar */}
          <div className="pt-2">
            <div className="flex flex-wrap items-center justify-center gap-1 p-2 rounded-xl bg-surface-secondary/60 dark:bg-surface/50 border border-border-subtle">
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedLetter === null
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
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
                        ? 'bg-blue-600 text-white shadow-xs'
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
                ? (isEs ? 'organizador' : 'organizer')
                : (isEs ? 'organizadores' : 'organizers')}
            </span>
            {(searchQuery || selectedCategory !== 'all' || selectedLetter || scope !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline ml-2 cursor-pointer"
              >
                {isEs ? 'Restablecer filtros' : 'Reset filters'}
              </button>
            )}
          </div>
        </div>

        {/* TOOL GRID */}
        {sortedFilteredHubCatalog.length === 0 ? (
          <div className="py-12 text-center bg-surface rounded-2xl border border-border-main p-8 shadow-xs">
            <UiEmptyState
              title={isEs ? 'No se encontraron organizadores' : 'No organizers found'}
              description={
                searchQuery
                  ? (isEs ? `No hay resultados para "${searchQuery}"` : `No organizers match "${searchQuery}"`)
                  : (isEs ? 'Intenta ajustar los filtros de búsqueda.' : 'Try adjusting your search or category filters.')
              }
              action={
                <UiButton variant="primary" onClick={handleResetFilters}>
                  {isEs ? 'Ver todos los organizadores' : 'View all organizers'}
                </UiButton>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedFilteredHubCatalog.map(({ calc, localized, catalogIndex: _catalogIndex }) => {
              const isFavorite = favoriteIds.includes(calc.id);
              const catTitle = categoryTitleMap.get(calc.category) || calc.category;

              return (
                <div
                  key={calc.id}
                  onMouseEnter={(e) => handleCardHoverEnter(calc, e.currentTarget.getBoundingClientRect(), catTitle)}
                  onMouseLeave={handleCardHoverLeave}
                  onClick={() => onSelectCalculator(calc.id)}
                  className="group relative flex flex-col justify-between p-5 rounded-2xl border border-border-main bg-surface hover:border-blue-500 hover:shadow-md transition-all duration-150 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                          <Folder className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-md bg-surface-secondary dark:bg-white/10 text-[10px] font-semibold text-text-secondary mb-0.5">
                            {catTitle}
                          </span>
                          <h3 className="text-sm sm:text-base font-bold text-text-primary group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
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
                          aria-label={isFavorite ? favoriteRemoveLabel : favoriteAddLabel}
                          className="p-1.5 rounded-lg hover:bg-surface-secondary dark:hover:bg-white/10 transition text-text-tertiary hover:text-amber-500 cursor-pointer"
                        >
                          <Star className={`w-4 h-4 ${isFavorite ? 'text-amber-400 fill-amber-400' : ''}`} />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                      {localized.shortDesc}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-border-subtle flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400">
                    <span className="flex items-center gap-1">
                      {isEs ? 'Abrir organizador' : 'Open organizer'} →
                    </span>
                    {calc.isPopular && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900/40">
                        <Flame className="w-3 h-3 text-amber-500" /> Popular
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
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

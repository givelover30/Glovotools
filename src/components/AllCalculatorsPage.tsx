import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Box,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code,
  FileText,
  Flame,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag
} from 'lucide-react';
import {
  CALCULATORS,
  CATEGORIES,
  SUBCATEGORIES,
  getUniqueRegisteredToolCount
} from '../data/calculators.ts';
import { CalculatorId, CalculatorMeta, CategoryId } from '../types.ts';
import { useTranslation } from '../i18n/I18nContext.tsx';
import {
  getLocalizedCalculator,
  getLocalizedCategory,
  getLocalizedSubcategory
} from '../i18n/esTranslations.ts';
import CompactToolCard from './common/CompactToolCard.tsx';
import ToolHoverPreviewModal from './home/ToolHoverPreviewModal.tsx';
import { useToolHoverPreview } from './home/useToolHoverPreview.ts';
import DirectorySearchBar from './directory/DirectorySearchBar.tsx';
import DirectoryCategoryBrowser from './directory/DirectoryCategoryBrowser.tsx';
import { UiButton, UiEmptyState } from './ui/AppPrimitives.tsx';
import { getShortToolDisplayName } from '../utils/toolDisplayName.ts';

interface AllCalculatorsPageProps {
  onSelectCalculator: (id: CalculatorId) => void;
  onSelectCategory?: (catId: CategoryId) => void;
  onNavigateCategories?: () => void;
  searchCatalog?: (query: string) => CalculatorMeta[];
  favoriteIds: CalculatorId[];
  recentIds: CalculatorId[];
  onToggleFavorite: (id: CalculatorId) => void;
  initialSearchQuery?: string;
}

type DiscoveryScope = 'all' | 'popular' | 'favorites' | 'recent';
type SortOption = 'relevance' | 'most-used' | 'popular' | 'name-asc' | 'name-desc' | 'category';

interface IndexedCatalogEntry {
  calc: CalculatorMeta;
  catalogIndex: number;
}

interface LocalizedIndexedEntry extends IndexedCatalogEntry {
  localized: CalculatorMeta;
  nameLower: string;
  rawNameLower: string;
  descLower: string;
  formulaLower: string;
  tagsLower: string[];
  firstChar: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const ITEMS_PER_PAGE = 24;

// Pre-indexed reference preserving all 4,400 raw catalog entries without mutating or deduplicating records
const INDEXED_CATALOG: IndexedCatalogEntry[] = CALCULATORS.map((calc, catalogIndex) => ({
  calc,
  catalogIndex
}));

function buildPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function formatAuxiliaryCategoryLabel(rawId: string): string {
  return rawId
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export default function AllCalculatorsPage({
  onSelectCalculator,
  onSelectCategory,
  onNavigateCategories,
  searchCatalog,
  favoriteIds,
  recentIds,
  onToggleFavorite,
  initialSearchQuery
}: AllCalculatorsPageProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [scope, setScope] = useState<DiscoveryScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>(initialSearchQuery ? 'relevance' : 'most-used');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
      if (initialSearchQuery) {
        setSortOption('relevance');
      }
    }
  }, [initialSearchQuery]);
  const {
    hoverPreviewState,
    handleCardHoverEnter,
    handleCardHoverLeave,
    handleModalMouseEnter,
    handleModalMouseLeave,
    closePreview
  } = useToolHoverPreview();

  // Debounce fuzzy Fuse.js augmentation so typing stays instant
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDebouncedQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const uniqueActiveToolCount = useMemo(() => getUniqueRegisteredToolCount(), []);
  const popularCount = useMemo(
    () => CALCULATORS.filter((c) => Boolean(c.isPopular)).length,
    []
  );

  // Lookup maps for O(1) category & subcategory metadata resolution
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
      } catch {
        // ignore
      }
    }
    return map;
  }, []);

  // Pre-compute localized search fields once per language (preserves all 4,400 entries)
  const localizedCatalog = useMemo<LocalizedIndexedEntry[]>(() => {
    return INDEXED_CATALOG.map((entry) => {
      const localized = getLocalizedCalculator(entry.calc, language);
      const trimmedName = localized.name.trim();
      return {
        ...entry,
        localized,
        nameLower: localized.name.toLowerCase(),
        rawNameLower: entry.calc.name.toLowerCase(),
        descLower: localized.shortDesc.toLowerCase(),
        formulaLower: entry.calc.formula ? entry.calc.formula.toLowerCase() : '',
        tagsLower: entry.calc.tags ? entry.calc.tags.map((t) => t.toLowerCase()) : [],
        firstChar: trimmedName.charAt(0).toUpperCase()
      };
    });
  }, [language]);

  // Auxiliary category slugs present in raw CALCULATORS outside the 49 main CATEGORIES
  const auxiliaryCategories = useMemo(() => {
    const mainIds = new Set<string>(CATEGORIES.map((c) => c.id));
    const counts = new Map<string, number>();
    for (const calc of CALCULATORS) {
      if (!mainIds.has(calc.category)) {
        counts.set(calc.category, (counts.get(calc.category) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, count]) => ({ id, label: formatAuxiliaryCategoryLabel(id), count }));
  }, []);

  // Subcategories available for currently selected category
  const availableSubcategories = useMemo(() => {
    if (selectedCategory === 'all') return [];
    return SUBCATEGORIES.filter((s) => s.categoryId === selectedCategory)
      .map((s) => getLocalizedSubcategory(s, language))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [selectedCategory, language]);

  // Stage 1: Instant (<2ms) exact, prefix, substring, token, tag, and formula matching
  const directMatchedEntries = useMemo<LocalizedIndexedEntry[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return localizedCatalog;

    const tokens = q.split(/\s+/).filter(Boolean);
    const matched: { entry: LocalizedIndexedEntry; score: number }[] = [];

    for (const entry of localizedCatalog) {
      if (entry.nameLower === q || entry.rawNameLower === q) {
        matched.push({ entry, score: 0 });
      } else if (entry.nameLower.startsWith(q) || entry.rawNameLower.startsWith(q)) {
        matched.push({ entry, score: 10 });
      } else if (entry.nameLower.includes(q) || entry.rawNameLower.includes(q)) {
        matched.push({ entry, score: 20 });
      } else if (entry.tagsLower.some((t) => t.includes(q))) {
        matched.push({ entry, score: 30 });
      } else if (entry.descLower.includes(q) || entry.formulaLower.includes(q)) {
        matched.push({ entry, score: 40 });
      } else if (
        tokens.length > 1 &&
        tokens.every(
          (tok) =>
            entry.nameLower.includes(tok) ||
            entry.rawNameLower.includes(tok) ||
            entry.descLower.includes(tok) ||
            entry.tagsLower.some((t) => t.includes(tok))
        )
      ) {
        matched.push({ entry, score: 45 });
      }
    }

    matched.sort((a, b) => a.score - b.score || a.entry.catalogIndex - b.entry.catalogIndex);
    return matched.map((m) => m.entry);
  }, [searchQuery, localizedCatalog]);

  // Stage 2: Existing Fuse.js engine (shared instance from App.tsx) for typo-tolerant fuzzy fallback
  const fuseFallbackTools = useMemo<CalculatorMeta[]>(() => {
    const q = debouncedQuery.trim();
    if (!q || q.length < 2 || directMatchedEntries.length >= 12 || !searchCatalog) {
      return [];
    }
    return searchCatalog(q).slice(0, 60);
  }, [debouncedQuery, directMatchedEntries.length, searchCatalog]);

  // Combined search results (instant direct matches + Fuse.js typo-tolerant fallback)
  const searchMatchedEntries = useMemo<LocalizedIndexedEntry[]>(() => {
    const q = searchQuery.trim();
    if (!q) return localizedCatalog;
    if (fuseFallbackTools.length === 0 || debouncedQuery.trim() !== q) {
      return directMatchedEntries;
    }

    const seenCatalogIndexes = new Set<number>(directMatchedEntries.map((e) => e.catalogIndex));
    const fuseRank = new Map<string, number>();
    fuseFallbackTools.forEach((item, idx) => {
      if (!fuseRank.has(item.id)) fuseRank.set(item.id, idx);
    });

    const fuzzyAdditions: { entry: LocalizedIndexedEntry; rank: number }[] = [];
    for (const entry of localizedCatalog) {
      if (seenCatalogIndexes.has(entry.catalogIndex)) continue;
      const r = fuseRank.get(entry.calc.id);
      if (r !== undefined) {
        fuzzyAdditions.push({ entry, rank: r });
      }
    }
    fuzzyAdditions.sort((a, b) => a.rank - b.rank || a.entry.catalogIndex - b.entry.catalogIndex);
    return [...directMatchedEntries, ...fuzzyAdditions.map((f) => f.entry)];
  }, [searchQuery, debouncedQuery, localizedCatalog, directMatchedEntries, fuseFallbackTools]);

  // Suggestions fed to DirectorySearchBar (already ranked, instant)
  const suggestionTools = useMemo<CalculatorMeta[]>(() => {
    if (!searchQuery.trim()) return [];
    return searchMatchedEntries.map((e) => e.calc);
  }, [searchQuery, searchMatchedEntries]);

  // Base list after applying search + discovery scope + category + subcategory (before A-Z letter filter)
  const baseFilteredEntries = useMemo<LocalizedIndexedEntry[]>(() => {
    let entries = searchMatchedEntries;

    // Discovery scope filter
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
        .sort(
          (a, b) =>
            (recentOrder.get(a.calc.id) ?? 999) - (recentOrder.get(b.calc.id) ?? 999)
        );
    }

    // Category & subcategory filter
    if (selectedCategory !== 'all') {
      entries = entries.filter(({ calc }) => calc.category === selectedCategory);
      if (selectedSubcategory !== 'all') {
        entries = entries.filter(({ calc }) => calc.subcategoryId === selectedSubcategory);
      }
    }

    return entries;
  }, [
    searchMatchedEntries,
    scope,
    selectedCategory,
    selectedSubcategory,
    favoriteIds,
    recentIds
  ]);

  // Available A-Z letters derived from current filtered dataset
  const availableLetters = useMemo(() => {
    const letters = new Set<string>();
    for (const entry of baseFilteredEntries) {
      if (/[A-Z]/.test(entry.firstChar)) {
        letters.add(entry.firstChar);
      }
    }
    return letters;
  }, [baseFilteredEntries]);

  // Dynamic alphabetical tool counts calculated from baseFilteredEntries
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

  // Apply alphabetical letter filter and active sort order
  const finalEntries = useMemo(() => {
    let entries = baseFilteredEntries;
    if (selectedLetter) {
      entries = entries.filter((entry) => entry.firstChar === selectedLetter);
    }

    // Preserve search relevance order when searching unless user picked an explicit sort
    if (searchQuery.trim() && sortOption === 'relevance') {
      return entries;
    }
    if (scope === 'recent' && !searchQuery.trim() && sortOption === 'popular') {
      return entries;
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
          return (
            (b.calc.isPopular ? 1 : 0) - (a.calc.isPopular ? 1 : 0) ||
            a.catalogIndex - b.catalogIndex
          );
        case 'relevance':
        default:
          return a.catalogIndex - b.catalogIndex;
      }
    });
    return sorted;
  }, [baseFilteredEntries, selectedLetter, sortOption, searchQuery, scope, categoryTitleMap]);

  const groupedEntries = useMemo(() => {
    const map = new Map<string, { categoryTitle: string; categoryId: string; entries: LocalizedIndexedEntry[] }>();
    for (const entry of finalEntries) {
      const catId = entry.calc.category;
      const catMeta = CATEGORIES.find((c) => c.id === catId);
      const catTitle = catMeta ? categoryTitleMap.get(catId) || catMeta.title : formatAuxiliaryCategoryLabel(catId);
      if (!map.has(catId)) {
        map.set(catId, { categoryTitle: catTitle, categoryId: catId, entries: [] });
      }
      map.get(catId)!.entries.push(entry);
    }
    return Array.from(map.values()).sort((a, b) => a.categoryTitle.localeCompare(b.categoryTitle));
  }, [finalEntries, categoryTitleMap]);

  // Keep page within valid bounds when filters narrow results
  const totalPages = Math.max(1, Math.ceil(finalEntries.length / ITEMS_PER_PAGE));
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const paginatedEntries = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return finalEntries.slice(start, start + ITEMS_PER_PAGE);
  }, [finalEntries, currentPage]);

  const startIndex = finalEntries.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endIndex = Math.min(currentPage * ITEMS_PER_PAGE, finalEntries.length);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    scope !== 'all' ||
    selectedCategory !== 'all' ||
    selectedSubcategory !== 'all' ||
    selectedLetter !== null;

  const handleResetFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('all');
    setSelectedSubcategory('all');
    setSelectedLetter(null);
    setSortOption('popular');
    setCurrentPage(1);
  };

  const handleQueryChange = (q: string) => {
    setSearchQuery(q);
    if (q.trim() && sortOption === 'popular') {
      setSortOption('relevance');
    } else if (!q.trim() && sortOption === 'relevance') {
      setSortOption('popular');
    }
    setCurrentPage(1);
  };

  const handleOpenGlobalSearch = () => {
    window.dispatchEvent(new CustomEvent('calctools:open-search'));
  };

  const scopeTabs: { id: DiscoveryScope; label: string; count: number; icon: React.ElementType }[] = [
    { id: 'all', label: isEs ? 'Todas' : 'All Tools', count: CALCULATORS.length, icon: LayoutGrid },
    { id: 'popular', label: isEs ? 'Populares' : 'Popular', count: popularCount, icon: Flame },
    { id: 'favorites', label: isEs ? 'Favoritos' : 'Favorites', count: favoriteIds.length, icon: Star },
    { id: 'recent', label: isEs ? 'Recientes' : 'Recently Used', count: recentIds.length, icon: Clock }
  ];

  const suggestedKeywords = isEs
    ? ['hipoteca', 'bmi', 'porcentaje', 'pdf', 'conversor']
    : ['mortgage', 'bmi', 'percentage', 'pdf', 'converter'];

  const pageNumbers = useMemo(
    () => buildPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const favoriteAddLabel = isEs ? 'Guardar en favoritos' : 'Save to favorites';
  const favoriteRemoveLabel = isEs ? 'Quitar de favoritos' : 'Remove from favorites';

  return (
    <div className="bg-background text-text-primary pb-16 transition-colors duration-200">
      {/* BREADCRUMB */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2 flex items-center gap-2 text-xs text-text-secondary">
        <a href="/" onClick={(e) => { e.preventDefault(); window.location.href = '/'; }} className="flex items-center gap-1 hover:text-text-primary transition-colors cursor-pointer">
          <Home className="w-3.5 h-3.5" />
          <span>Home</span>
        </a>
        <span>›</span>
        <button onClick={() => { if (onNavigateCategories) onNavigateCategories(); }} className="hover:text-text-primary transition-colors cursor-pointer">
          Categories
        </button>
        <span>›</span>
        <span className="text-text-primary font-semibold">All Tools</span>
      </div>

      {/* REFERENCE-MATCHED HERO HEADER */}
      <section
        aria-labelledby="directory-page-heading"
        className="relative overflow-hidden border-b border-border-subtle bg-gradient-to-b from-white via-slate-50/60 to-white dark:from-[#0B0E11] dark:via-[#0E1514] dark:to-[#0B0E11] py-7 sm:py-9"
      >
        {/* Ambient background glow waves */}
        <div className="absolute top-1/2 -left-20 w-80 h-80 bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 -right-20 w-80 h-80 bg-purple-500/10 dark:bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Floating tool icon cards on desktop */}
        <div className="hidden lg:block absolute top-4 left-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-2xl shadow-lg transform -rotate-6">
          <Calculator className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        </div>
        <div className="hidden lg:block absolute top-8 left-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-2xl shadow-lg transform rotate-6">
          <FileText className="w-4 h-4 text-rose-500" />
        </div>
        <div className="hidden lg:block absolute bottom-4 left-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-2xl shadow-lg transform -rotate-3">
          <Code className="w-4 h-4 text-indigo-500" />
        </div>

        <div className="hidden lg:block absolute top-4 right-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-2xl shadow-lg transform rotate-6">
          <ImageIcon className="w-5 h-5 text-emerald-500" />
        </div>
        <div className="hidden lg:block absolute top-10 right-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-2xl shadow-lg transform -rotate-6">
          <ArrowLeftRight className="w-4 h-4 text-amber-500" />
        </div>
        <div className="hidden lg:block absolute bottom-4 right-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-2xl shadow-lg transform rotate-3">
          <ShieldCheck className="w-4 h-4 text-blue-500" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-100 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 text-xs font-semibold shadow-2xs">
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Complete Tools Directory</span>
          </div>

          {/* Title */}
          <h1 id="directory-page-heading" className="text-3xl sm:text-5xl font-extrabold tracking-tight text-text-primary">
            Explore <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 dark:from-blue-400 dark:via-indigo-400 dark:to-purple-400 bg-clip-text text-transparent">All Tools</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Find and launch calculators, converters, generators, checkers, planners, trackers, and PDF utilities — all in one place.
          </p>

          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-3xl mx-auto pt-1">
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 shadow-2xs flex items-center gap-2.5 text-left">
              <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Box className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-base font-bold text-text-primary tabular-nums leading-tight">{uniqueActiveToolCount.toLocaleString()}</div>
                <div className="text-[10px] font-medium text-text-secondary leading-none mt-0.5">Unique Tools</div>
              </div>
            </div>

            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 shadow-2xs flex items-center gap-2.5 text-left">
              <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Layers className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-base font-bold text-text-primary tabular-nums leading-tight">{CALCULATORS.length.toLocaleString()}</div>
                <div className="text-[10px] font-medium text-text-secondary leading-none mt-0.5">Catalog Entries</div>
              </div>
            </div>

            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 shadow-2xs flex items-center gap-2.5 text-left">
              <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <LayoutGrid className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-base font-bold text-text-primary tabular-nums leading-tight">{CATEGORIES.length}</div>
                <div className="text-[10px] font-medium text-text-secondary leading-none mt-0.5">Categories</div>
              </div>
            </div>

            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 shadow-2xs flex items-center gap-2.5 text-left">
              <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Tag className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="text-base font-bold text-text-primary tabular-nums leading-tight">{SUBCATEGORIES.length}</div>
                <div className="text-[10px] font-medium text-text-secondary leading-none mt-0.5">Subcategories</div>
              </div>
            </div>
          </div>

        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* 2. COMPACT SEARCH, DISCOVERY FILTERS & SORT BAR */}
        <section aria-label={isEs ? 'Búsqueda y filtros del directorio' : 'Directory search and filters'} className="space-y-3.5">
          {/* Primary Search + Sort + Category Row */}
          <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
            <DirectorySearchBar
              query={searchQuery}
              onQueryChange={handleQueryChange}
              language={language}
              toolSuggestions={suggestionTools}
              categories={CATEGORIES}
              categoryTitleMap={categoryTitleMap}
              onSelectCalculator={onSelectCalculator}
              onSelectCategoryRoute={onSelectCategory}
              placeholder={
                isEs
                  ? 'Buscar por nombre, palabra clave o fórmula (ej. hipoteca, bmi, pdf)...'
                  : 'Search by name, keyword, or formula (e.g., mortgage, bmi, pdf)...'
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:flex items-center gap-2.5 shrink-0">
              {/* Category Select (All 49 Categories + Auxiliary) */}
              <select
                aria-label={isEs ? 'Filtrar por categoría' : 'Filter by category'}
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setSelectedSubcategory('all');
                  setCurrentPage(1);
                }}
                className="ui-select h-10 xl:w-52 text-xs font-medium"
              >
                <option value="all">
                  {isEs ? `Todas las categorías (${CATEGORIES.length})` : `All categories (${CATEGORIES.length})`}
                </option>
                <optgroup label={isEs ? 'Categorías principales (49)' : 'Core categories (49)'}>
                  {[...CATEGORIES]
                    .sort((a, b) =>
                      getLocalizedCategory(a, language).title.localeCompare(
                        getLocalizedCategory(b, language).title
                      )
                    )
                    .map((cat) => {
                      const localized = getLocalizedCategory(cat, language);
                      return (
                        <option key={cat.id} value={cat.id}>
                          {localized.title} ({cat.count})
                        </option>
                      );
                    })}
                </optgroup>
                {auxiliaryCategories.length > 0 && (
                  <optgroup label={isEs ? 'Colecciones adicionales' : 'Additional collections'}>
                    {auxiliaryCategories.map((aux) => (
                      <option key={aux.id} value={aux.id}>
                        {aux.label} ({aux.count})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {/* Subcategory Select (Shown dynamically when category has subcategories) */}
              {selectedCategory !== 'all' && availableSubcategories.length > 0 && (
                <select
                  aria-label={isEs ? 'Filtrar por subcategoría' : 'Filter by subcategory'}
                  value={selectedSubcategory}
                  onChange={(e) => {
                    setSelectedSubcategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="ui-select h-10 xl:w-48 text-xs font-medium"
                >
                  <option value="all">
                    {isEs
                      ? `Todas las subcategorías (${availableSubcategories.length})`
                      : `All subcategories (${availableSubcategories.length})`}
                  </option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.count})
                    </option>
                  ))}
                </select>
              )}

              {/* Sort Select */}
              <select
                aria-label={isEs ? 'Ordenar herramientas' : 'Sort tools'}
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value as SortOption);
                  setCurrentPage(1);
                }}
                className="ui-select h-10 xl:w-44 text-xs font-medium"
              >
                {searchQuery.trim() && (
                  <option value="relevance">
                    {isEs ? 'Más relevantes' : 'Best match'}
                  </option>
                )}
                <option value="most-used">{isEs ? 'Más usados' : 'Most Used'}</option>
                <option value="name-asc">{isEs ? 'Nombre (A–Z)' : 'Name (A–Z)'}</option>
                <option value="category">{isEs ? 'Categoría' : 'Category'}</option>
                <option value="popular">{isEs ? 'Más populares' : 'Most popular'}</option>
              </select>
            </div>
          </div>

          {/* Scope Tabs + Reset Action */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              role="tablist"
              aria-label={isEs ? 'Filtros de descubrimiento' : 'Discovery filters'}
              className="flex flex-wrap items-center gap-1.5"
            >
              {scopeTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = scope === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setScope(tab.id);
                      setCurrentPage(1);
                    }}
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

          {/* Responsive A–Z Alphabetical Navigation (Horizontally scrollable strip with letter + count cells) */}
          <nav
            aria-label={isEs ? 'Índice alfabético A–Z' : 'Alphabetical A–Z index'}
            className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedLetter(null);
                setCurrentPage(1);
              }}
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
                  onClick={() => {
                    setSelectedLetter(isSelected ? null : letter);
                    setCurrentPage(1);
                  }}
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

        {/* 3. RESULTS COUNT & TOOL GRID */}
        <section aria-labelledby="directory-results-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
            <h2 id="directory-results-heading" className="text-xs font-semibold text-text-secondary tabular-nums">
              {finalEntries.length === 0
                ? isEs
                  ? '0 herramientas encontradas'
                  : '0 matching tools'
                : isEs
                ? `Mostrando ${startIndex.toLocaleString()}–${endIndex.toLocaleString()} de ${finalEntries.length.toLocaleString()} herramientas`
                : `Showing ${startIndex.toLocaleString()}–${endIndex.toLocaleString()} of ${finalEntries.length.toLocaleString()} tools`}
            </h2>
          </div>

          {groupedEntries.length > 0 ? (
            <div className="space-y-6">
              {groupedEntries.map(({ categoryTitle, categoryId, entries }) => (
                <div key={categoryId} className="bg-surface rounded-2xl border border-border-subtle p-4 sm:p-6 space-y-3.5 shadow-xs">
                  {/* Category Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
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
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <UiEmptyState
              icon={
                scope === 'favorites' ? (
                  <Star className="w-5 h-5 text-text-tertiary" />
                ) : scope === 'recent' ? (
                  <Clock className="w-5 h-5 text-text-tertiary" />
                ) : (
                  <Search className="w-5 h-5 text-text-tertiary" />
                )
              }
              title={
                searchQuery.trim()
                  ? isEs
                    ? `No hay herramientas para "${searchQuery.trim()}"`
                    : `No tools matched "${searchQuery.trim()}"`
                  : scope === 'favorites'
                  ? isEs
                    ? 'Aún no tienes herramientas favoritas'
                    : 'No favorite tools saved yet'
                  : scope === 'recent'
                  ? isEs
                    ? 'No hay herramientas usadas recientemente'
                    : 'No recently used tools'
                  : isEs
                  ? 'No se encontraron herramientas con estos filtros'
                  : 'No tools match your current filters'
              }
              description={
                searchQuery.trim()
                  ? isEs
                    ? 'Prueba con una búsqueda diferente o elige una sugerencia popular:'
                    : 'Try another search term, clear active filters, or pick a quick suggestion below:'
                  : scope === 'favorites'
                  ? isEs
                    ? 'Pulsa el icono de estrella en cualquier tarjeta para guardarla aquí.'
                    : 'Click the star icon on any tool card to pin it to your favorites.'
                  : isEs
                  ? 'Restablece los filtros activos para explorar todo el catálogo.'
                  : 'Reset active filters to browse the full catalog.'
              }
              action={
                <div className="space-y-3">
                  {searchQuery.trim() && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {suggestedKeywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => handleQueryChange(kw)}
                          className="px-2.5 py-1 rounded-lg border border-border-main bg-surface hover:border-accent text-xs font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        >
                          {kw}
                        </button>
                      ))}
                    </div>
                  )}
                  <div>
                    <UiButton variant="secondary" size="sm" onClick={handleResetFilters}>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isEs ? 'Restablecer filtros' : 'Reset all filters'}</span>
                    </UiButton>
                  </div>
                </div>
              }
            />
          )}
        </section>

        {/* 4. COMPACT 49-CATEGORY BROWSER (Links directly to existing /calculators/:slug routes) */}
        {onSelectCategory && (
          <div className="pt-4 border-t border-border-subtle">
            <DirectoryCategoryBrowser
              categories={CATEGORIES}
              language={language}
              onSelectCategoryRoute={onSelectCategory}
              onNavigateAllCategories={onNavigateCategories}
            />
          </div>
        )}
        {hoverPreviewState && (
          <ToolHoverPreviewModal
            tool={hoverPreviewState.tool}
            categoryLabel={hoverPreviewState.categoryLabel}
            anchorRect={hoverPreviewState.anchorRect}
            isFavorite={favoriteIds.includes(hoverPreviewState.tool.id)}
            onClose={closePreview}
            onSelect={onSelectCalculator}
            onToggleFavorite={onToggleFavorite}
            onMouseEnter={handleModalMouseEnter}
            onMouseLeave={handleModalMouseLeave}
          />
        )}
      </div>
    </div>
  );
}

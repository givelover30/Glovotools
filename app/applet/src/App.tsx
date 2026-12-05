import React, { useState } from 'react';
import { I18nProvider, useTranslation } from './i18n/I18nContext.tsx';
import { CATEGORIES, ALL_CALCULATORS } from './data/calculators.ts';
import { CalculatorId, CategoryId } from './types.ts';
import CategoriesPage from './pages/CategoriesPage.tsx';
import { Moon, Sun, Home, Layers, Bookmark } from 'lucide-react';

function MainApp() {
  const { language, setLanguage } = useTranslation();
  const isEs = language === 'es';
  const [darkMode, setDarkMode] = useState(false);
  const [activeHub, setActiveHub] = useState<string>('guides-references');
  const [favoriteIds, setFavoriteIds] = useState<CalculatorId[]>([]);
  const [selectedCalc, setSelectedCalc] = useState<CalculatorId | null>(null);

  const toggleFavorite = (id: CalculatorId) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const activeHubRecord = CATEGORIES.find((c) => c.id === activeHub) || CATEGORIES.find(c => c.id === 'guides-references') || CATEGORIES[10];

  return (
    <div className={`${darkMode ? 'dark' : ''} min-h-screen bg-background text-text-primary transition-colors duration-200`}>
      {/* GLOBAL NAVIGATION */}
      <header className="sticky top-0 z-40 border-b border-border-main bg-surface/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveHub('guides-references')}
              className="flex items-center gap-2.5 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-md group-hover:scale-105 transition-transform">
                G
              </div>
              <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                Glovotools
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold text-text-secondary">
              <button
                type="button"
                onClick={() => setActiveHub('guides-references')}
                className={`px-3 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  activeHub === 'guides-references'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold'
                    : 'hover:bg-surface-secondary hover:text-text-primary'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>{isEs ? 'Guías y Referencias' : 'Guides & References'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveHub('organizers')}
                className={`px-3 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  activeHub === 'organizers'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold'
                    : 'hover:bg-surface-secondary hover:text-text-primary'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isEs ? 'Organizadores' : 'Organizers'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveHub('editors')}
                className={`px-3 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                  activeHub === 'editors'
                    ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold'
                    : 'hover:bg-surface-secondary hover:text-text-primary'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{isEs ? 'Editores' : 'Editors'}</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLanguage(isEs ? 'en' : 'es')}
              className="px-2.5 py-1.5 rounded-lg border border-border-main bg-surface hover:bg-surface-secondary text-xs font-semibold text-text-secondary cursor-pointer"
            >
              {isEs ? 'EN' : 'ES'}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-border-main bg-surface hover:bg-surface-secondary text-text-secondary hover:text-text-primary cursor-pointer transition"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-purple-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main>
        {selectedCalc ? (
          <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
            <h1 className="text-3xl font-bold">Tool Execution View: {selectedCalc}</h1>
            <p className="text-text-secondary">Running tool calculation engine and interface...</p>
            <button
              type="button"
              onClick={() => setSelectedCalc(null)}
              className="px-4 py-2 rounded-xl bg-purple-600 text-white text-sm font-semibold cursor-pointer"
            >
              Back to Hub
            </button>
          </div>
        ) : (
          <CategoriesPage
            activeHubRecord={activeHubRecord}
            hubTools={ALL_CALCULATORS}
            coreCategories={CATEGORIES}
            onCloseHub={() => setActiveHub('editors')}
            onSelectCategory={(catId: CategoryId) => setActiveHub(catId)}
            onSelectCalculator={(calcId: CalculatorId) => setSelectedCalc(calcId)}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <MainApp />
    </I18nProvider>
  );
}

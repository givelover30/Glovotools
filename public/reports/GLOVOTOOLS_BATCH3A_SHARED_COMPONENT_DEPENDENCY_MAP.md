# GLOVOTOOLS BATCH 3A SHARED COMPONENT DEPENDENCY MAP

## 1. Shared Component Inventory & Consumers
- **`CalculatorPageLayout.tsx`**:
  - Source Path: `/src/components/calculator/CalculatorPageLayout.tsx`
  - Consumer Files: `src/components/CalculatorView.tsx`, dedicated workspace routers.
  - Unique Tools Consuming: 2772
  - Localized Properties: Breadcrumbs, disclaimers, action chrome, print headers.
  - Remaining English: None.
  - Evidence Reference: `src/components/calculator/CalculatorPageLayout.tsx`

- **`CalculatorHeader.tsx`**:
  - Source Path: `/src/components/calculator/CalculatorHeader.tsx`
  - Consumer Files: `src/components/CalculatorView.tsx`.
  - Unique Tools Consuming: 2772
  - Localized Properties: Tool title, description, category badge, favorite button.
  - Remaining English: None.
  - Evidence Reference: `src/components/calculator/CalculatorHeader.tsx`

- **`RelatedCalculators.tsx`**:
  - Source Path: `/src/components/calculator/RelatedCalculators.tsx`
  - Consumer Files: `src/components/CalculatorView.tsx`.
  - Unique Tools Consuming: 2772
  - Localized Properties: Related tool cards using `getLocalizedCalculator`.
  - Remaining English: None.
  - Evidence Reference: `src/components/calculator/RelatedCalculators.tsx`

- **`CompactToolCard.tsx`**:
  - Source Path: `/src/components/common/CompactToolCard.tsx`
  - Consumer Files: `HomePage.tsx`, `AllCalculatorsPage.tsx`, `CategoriesPage.tsx`, `Favorites.tsx`, `RecentlyUsed.tsx`.
  - Unique Tools Consuming: All catalog cards (2772 tools across 45+ mount points).
  - Localized Properties: Tool name, short description, category label, badges.
  - Remaining English: None.
  - Evidence Reference: `src/components/common/CompactToolCard.tsx`

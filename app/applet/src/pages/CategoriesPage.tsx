import React from 'react';
import { CalculatorMeta, CategoryId, CalculatorId } from '../types.ts';
import EditorsHubView from '../components/editors/EditorsHubView.tsx';
import OrganizersHubView from '../components/organizers/OrganizersHubView.tsx';
import GuidesReferencesHubView from '../components/guides/GuidesReferencesHubView.tsx';

interface CategoriesPageProps {
  activeHubRecord: { id: string; title: string; description: string; hubType?: string };
  hubTools: CalculatorMeta[];
  coreCategories: any[];
  onCloseHub: () => void;
  onSelectCategory: (catId: CategoryId) => void;
  onSelectCalculator: (calcId: CalculatorId) => void;
  favoriteIds?: CalculatorId[];
  onToggleFavorite?: (calcId: CalculatorId) => void;
}

export default function CategoriesPage({
  activeHubRecord,
  hubTools,
  coreCategories,
  onCloseHub,
  onSelectCategory,
  onSelectCalculator,
  favoriteIds,
  onToggleFavorite
}: CategoriesPageProps) {
  const hubId = activeHubRecord?.id || activeHubRecord?.hubType;

  if (hubId === 'guides-references') {
    return (
      <GuidesReferencesHubView
        hubTools={hubTools}
        coreCategories={coreCategories}
        onCloseHub={onCloseHub}
        onSelectCategory={onSelectCategory}
        onSelectCalculator={onSelectCalculator}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
      />
    );
  }

  if (hubId === 'organizers') {
    return (
      <OrganizersHubView
        hubTools={hubTools}
        coreCategories={coreCategories}
        onCloseHub={onCloseHub}
        onSelectCategory={onSelectCategory}
        onSelectCalculator={onSelectCalculator}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
      />
    );
  }

  return (
    <EditorsHubView
      hubTools={hubTools}
      coreCategories={coreCategories}
      onCloseHub={onCloseHub}
      onSelectCategory={onSelectCategory}
      onSelectCalculator={onSelectCalculator}
      favoriteIds={favoriteIds}
      onToggleFavorite={onToggleFavorite}
    />
  );
}

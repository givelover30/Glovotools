import { TRANSLATIONS, Language } from './translations.ts';
import { ES_CALCULATOR_OVERRIDES } from './esTranslations.ts';

export function hasRealTranslation(calculatorId: string, locale: string): boolean {
  if (!calculatorId) return false;
  const l = locale === 'zh-CN' ? 'zh' : locale;
  if (l === 'en') return true;

  if (l === 'es') {
    const override = ES_CALCULATOR_OVERRIDES[calculatorId];
    return Boolean(override && override.name && override.description);
  }

  const dict = TRANSLATIONS[l as Language] || TRANSLATIONS[locale] || {};
  const titleKey = `tool.${calculatorId}.title`;
  const descKey = `tool.${calculatorId}.desc`;

  const title = dict[titleKey];
  const desc = dict[descKey];
  return Boolean(title && title.trim() !== '' && desc && desc.trim() !== '');
}

export function hasCategoryRealTranslation(categoryId: string, locale: string): boolean {
  if (!categoryId) return false;
  const l = locale === 'zh-CN' ? 'zh' : locale;
  if (l === 'en') return true;

  const dict = TRANSLATIONS[l as Language] || TRANSLATIONS[locale] || {};
  const catKey = `cat.${categoryId}`;
  return Boolean(dict[catKey] && dict[catKey].trim() !== '');
}

export function hasSubcategoryRealTranslation(subcategoryId: string, locale: string): boolean {
  if (!subcategoryId) return false;
  const l = locale === 'zh-CN' ? 'zh' : locale;
  if (l === 'en') return true;

  const dict = TRANSLATIONS[l as Language] || TRANSLATIONS[locale] || {};
  const subKey = `subcat.${subcategoryId}`;
  return Boolean(dict[subKey] && dict[subKey].trim() !== '');
}

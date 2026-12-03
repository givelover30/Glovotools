import { CalculatorMeta, CategoryMeta } from '../types.ts';
import { getLocalizedCalculator } from '../i18n/esTranslations.ts';
import { resolveToolPageVariant } from '../components/calculator/toolPageVariant.ts';
import { hasRealTranslation } from '../i18n/hasRealTranslation.ts';

export interface ToolSeoResult {
  title: string;
  description: string;
}

export function getToolSeo(
  calculator: CalculatorMeta,
  category?: CategoryMeta,
  locale: string = 'en'
): ToolSeoResult {
  const isEs = locale === 'es';
  const isTranslated = hasRealTranslation(calculator.id, locale);
  const localizedCalc = isTranslated ? (isEs ? getLocalizedCalculator(calculator, 'es') : calculator) : calculator;

  const rawName = isTranslated ? (localizedCalc.name || calculator.name) : calculator.name;
  const rawShortDesc = isTranslated ? (localizedCalc.shortDesc || calculator.shortDesc || '') : (calculator.shortDesc || '');

  const variant = resolveToolPageVariant(calculator);

  // Suffix selection avoiding duplicate trailing words (Rule A)
  let suffixEn = 'Free Online Calculator';
  let suffixEs = 'Calculadora Online Gratis';

  if (variant === 'document-utility') {
    suffixEn = 'Free Online PDF Tool';
    suffixEs = 'Herramienta PDF Online Gratis';
  } else if (variant === 'converter') {
    suffixEn = 'Free Online Converter';
    suffixEs = 'Conversor Online Gratis';
  } else if (variant === 'workspace') {
    suffixEn = 'Free Online Utility';
    suffixEs = 'Utilidad Online Gratis';
  }

  const nameLower = rawName.toLowerCase();
  if (nameLower.endsWith('calculator')) {
    suffixEn = isEs ? 'Online Gratis' : 'Free Online';
    suffixEs = 'Online Gratis';
  } else if (nameLower.endsWith('converter')) {
    suffixEn = isEs ? 'Online Gratis' : 'Free Online';
    suffixEs = 'Online Gratis';
  } else if (nameLower.endsWith('generator')) {
    suffixEn = isEs ? 'Online Gratis' : 'Free Online';
    suffixEs = 'Online Gratis';
  }

  const brand = 'Glovotools';
  let title = `${rawName} – ${isEs ? suffixEs : suffixEn} | ${brand}`;

  // Keep title under ~60 chars; drop suffix before brand if too long
  if (title.length > 65) {
    title = `${rawName} | ${brand}`;
  }

  // Description building (Rule B)
  let description = rawShortDesc;
  const descLen = description.length;

  if (descLen < 110) {
    const descLower = description.toLowerCase();
    let benefit = '';
    const catStr = String(calculator.category || '');

    if (variant === 'document-utility') {
      if (!descLower.includes('browser') && !descLower.includes('navegador')) {
        benefit = isEs
          ? ' Gratis, privado y en tu navegador sin subir archivos.'
          : ' Free, private, and runs in your browser, so your files are never uploaded.';
      }
    } else if (catStr.includes('financial') || catStr.includes('business') || catStr.includes('tax')) {
      benefit = isEs
        ? ' Compara escenarios con desgloses precisos al instante.'
        : ' Compare scenarios with instant payment and cost breakdowns.';
    } else if (catStr.includes('converter')) {
      benefit = isEs
        ? ' Obtén conversiones precisas al instante sin registro.'
        : ' Get fast and accurate conversions instantly.';
    } else if (catStr.includes('health') || catStr.includes('fitness')) {
      benefit = isEs
        ? ' Obtén estimaciones claras para tu bienestar al instante.'
        : ' Get clear wellness estimates instantly.';
    } else {
      benefit = isEs
        ? ' Obtén resultados rápidos y precisos al instante.'
        : ' Get fast and accurate results instantly in your browser.';
    }

    // Append benefit if it doesn't duplicate existing words and keeps under 155 chars
    if (benefit) {
      const candidate = description.endsWith('.') ? `${description}${benefit}` : `${description}.${benefit}`;
      if (candidate.length <= 155) {
        description = candidate;
      }
    }
  }

  // Ensure length constraint
  if (description.length > 155) {
    description = description.slice(0, 152) + '...';
  }

  return {
    title,
    description
  };
}

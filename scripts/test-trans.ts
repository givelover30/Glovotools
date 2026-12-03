import { TRANSLATIONS } from '../src/i18n/translations.ts';
import { ES_CALCULATOR_OVERRIDES } from '../src/i18n/esTranslations.ts';
import { CALCULATORS } from '../src/data/calculators.ts';

for (const locale of ['es', 'fr', 'pt-BR', 'de', 'it', 'ja', 'zh-CN', 'pl']) {
  const dict = TRANSLATIONS[locale] || {};
  let count = 0;
  const toolIds: string[] = [];
  for (const calc of CALCULATORS) {
    const titleKey = 'tool.' + calc.id + '.title';
    const descKey = 'tool.' + calc.id + '.desc';
    const hasTitle = Boolean(dict[titleKey] || (locale === 'es' && ES_CALCULATOR_OVERRIDES[calc.id]?.name));
    const hasDesc = Boolean(dict[descKey] || (locale === 'es' && ES_CALCULATOR_OVERRIDES[calc.id]?.description));
    if (hasTitle && hasDesc) {
      count++;
      toolIds.push(calc.id);
    }
  }
  console.log(locale, count);
}

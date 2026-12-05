import { CalculatorMeta, CategoryMeta } from '../types.ts';

export function getLocalizedCalculator(calc: CalculatorMeta, _lang: string): CalculatorMeta {
  return calc;
}

export function getLocalizedCategory(cat: CategoryMeta, _lang: string): CategoryMeta {
  return cat;
}

export function getLocalizedSubcategory(sub: { id: string; name: string; category: string }, _lang: string) {
  return sub;
}

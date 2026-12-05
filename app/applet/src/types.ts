export type CategoryId = string;
export type CalculatorId = string;

export interface CalculatorMeta {
  id: CalculatorId;
  name: string;
  category: CategoryId;
  subcategory?: string;
  shortDesc: string;
  icon?: string;
  isPopular?: boolean;
  formula?: string;
  tags?: string[];
}

export interface CategoryMeta {
  id: CategoryId;
  title: string;
  description: string;
  icon: string;
  hubType?: string;
}

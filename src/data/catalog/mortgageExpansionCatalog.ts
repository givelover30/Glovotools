import { CalculatorMeta } from '../../types.ts';

export const MORTGAGE_EXPANSION_METADATA: CalculatorMeta[] = [
  {
    id: 'va-mortgage-calc',
    name: 'VA Mortgage Calculator',
    shortDesc: 'Calculate VA loan payments including VA funding fee, no monthly PMI, and amortization',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    tags: ['finance', 'va', 'mortgage', 'funding-fee', 'military', 'home-loan'],
    formula: 'Total PMT = P&I + Tax + Insurance + HOA',
    isPopular: true,
    iconName: 'ShieldCheck',
    iconColor: '#7C3AED',
    iconBg: '#FAF5FF'
  },
  {
    id: 'usda-mortgage-calc',
    name: 'USDA Rural Development Mortgage Calculator',
    shortDesc: 'Calculate USDA rural housing loan payments with upfront guarantee and annual fees',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    tags: ['finance', 'usda', 'mortgage', 'rural', 'guarantee-fee', 'home-loan'],
    formula: 'Total PMT = P&I + Monthly Annual Fee + Tax + Insurance + HOA',
    isPopular: false,
    iconName: 'Sprout',
    iconColor: '#7C3AED',
    iconBg: '#FAF5FF'
  },
  {
    id: 'canadian-mortgage-calc',
    name: 'Canadian Mortgage Calculator',
    shortDesc: 'Calculate Canadian mortgage payments with semi-annual compounding and accelerated frequencies',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    tags: ['finance', 'canada', 'mortgage', 'semi-annual', 'cmhc', 'accelerated'],
    formula: 'Effective r from (1 + r_semi/2)^2 = (1 + r_eff)^12 - 1',
    isPopular: true,
    iconName: 'Home',
    iconColor: '#7C3AED',
    iconBg: '#FAF5FF'
  },
  {
    id: 'jumbo-mortgage-calc',
    name: 'Jumbo Mortgage Calculator & Conforming Limit Checker',
    shortDesc: 'Analyze jumbo loans against FHFA conforming limits for 2025 and 2026',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    tags: ['finance', 'jumbo', 'mortgage', 'fhfa', 'conforming-limit', 'high-balance'],
    formula: 'Classification based on FHFA limits for 2025/2026',
    isPopular: true,
    iconName: 'Coins',
    iconColor: '#7C3AED',
    iconBg: '#FAF5FF'
  },
  {
    id: 'mortgage-affordability-wizard',
    name: 'Home Affordability & Qualification Wizard',
    shortDesc: 'Calculate maximum affordable home purchase price, total monthly housing commitment (PITI + HOA + MI), and DTI qualification benchmarks across Conventional, FHA, VA, and USDA loan programs.',
    category: 'financial',
    subcategoryId: 'loans-mortgages',
    tags: ['finance', 'mortgage', 'affordability', 'wizard', 'dti', 'home-loan', 'conventional', 'fha', 'va', 'usda'],
    formula: 'H_max = min(I_gross * d_front, I_gross * d_back - D_other); solve P where H(P) <= H_max',
    isPopular: true,
    iconName: 'Home',
    iconColor: '#7C3AED',
    iconBg: '#FAF5FF'
  }
];

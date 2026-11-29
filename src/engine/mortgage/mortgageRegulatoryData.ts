/**
 * Official Mortgage Regulatory Data & Versioned Schedules
 * Source: HUD Handbook 4000.1 / HUD Mortgage Letter 2023-05 / VA Circulars / USDA HB-1-3555
 */
export interface FhaMipRule {
  effectiveDate: string;
  source: string;
  standardThreshold: number; // e.g. $726,200 for 2024
  ufmipRatePct: number; // 1.75%
}

export const FHA_REGULATORY_DATA_2023: FhaMipRule = {
  effectiveDate: '2023-03-20',
  source: 'HUD Mortgagee Letter 2023-05 / HUD Handbook 4000.1',
  standardThreshold: 726200,
  ufmipRatePct: 1.75
};

export function lookupFhaAnnualMipPct(
  baseLoanAmount: number,
  initialLtvPct: number,
  loanTermYears: number,
  mipThresholdAmount = 726200
): number {
  const isHighBalance = baseLoanAmount > mipThresholdAmount;

  if (loanTermYears > 15) {
    if (!isHighBalance) {
      return initialLtvPct <= 95 ? 0.50 : 0.55;
    } else {
      return initialLtvPct <= 95 ? 0.70 : 0.75;
    }
  } else {
    // Term <= 15 years
    if (!isHighBalance) {
      return initialLtvPct <= 90 ? 0.15 : 0.40;
    } else {
      if (initialLtvPct <= 78) return 0.15;
      if (initialLtvPct <= 90) return 0.40;
      return 0.65;
    }
  }
}

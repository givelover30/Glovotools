# GLOVOTOOLS — MEX-06: JUMBO MORTGAGE CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-06`  
**Architecture Decision:** **EXTEND `loan-mortgage`** (mode `'jumbo'`; optional SEO route `/calculator/jumbo-loan-calc` delegating to `<LoanCalculator initialMode="jumbo" />`)  
**Readiness Certification:** **`READY WITH DOCUMENTED ASSUMPTIONS`** — Official 2025 & 2026 FHFA Conforming Loan Limits verified (`fhfa.gov` / `freddiemac.com`); ships with configurable FHFA dataset (1–4 units, Baseline vs. High-Cost Ceiling) plus manual custom county limit override to avoid heavyweight 3,200-county datasets or external APIs.

---

## 1. Purpose & Domain Scope
Provide a dedicated **Jumbo Mortgage Calculator** that:
- Evaluates whether a mortgage exceeds the **FHFA Conforming Loan Limit** for the selected **Year (`2026` default or `2025`)**, **Unit Count (`1`–`4` units)**, and **Area Tier (`baseline` vs. `high-cost` vs. `custom`)**.
- Quantifies the **Excess Above Conforming Limit**, **Loan-to-Value (LTV)**, and **Jumbo Classification** (`'conforming' | 'high-balance-conforming' | 'jumbo'`).
- Computes full monthly **P&I + PITI + HOA** payments, total interest, total loan cost, and an optional **Piggyback / Conforming Cap Split Comparison** (showing how much extra down payment would bring the first mortgage down to the conforming limit; second-lien/HELOC split modeling is explicitly deferred to a future enhancement phase).

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `homePrice` | `currency` | `$` | `1200000` | `1000` | `100000000` | Yes | Purchase price. |
| `downPaymentMode` | `select` | `'percent' \| 'amount'` | `'percent'` | — | — | Yes | Percent or currency amount. |
| `downPaymentPct` | `percentage` | `%` | `20` | `0` | `99.99` | Conditional | Jumbo lenders often require 10–20%+ down (advisory badge if `< 20%`). |
| `downPaymentAmount` | `currency` | `$` | `240000` | `0` | `< homePrice` | Conditional | Leaves `loanAmount > 0`. |
| `annualInterestRate` | `percentage` | `% APR` | `6.75` | `0` | `50` | Yes | Jumbo APR (0% safe). |
| `loanTermYears` | `integer` | `years` | `30` | `1` | `40` | Yes | Standard presets: `15`, `20`, `30`. |
| `limitYear` | `select` | `'2026' \| '2025'` | `'2026'` | — | — | Yes | Selects official FHFA dataset year. |
| `propertyUnits` | `select` | `1 \| 2 \| 3 \| 4` | `1` | `1` | `4` | Yes | 1-unit to 4-unit residential property. |
| `locationTier` | `select` | `'baseline' \| 'high-cost' \| 'custom'` | `'baseline'` | — | — | Yes | Contiguous US baseline vs. High-Cost / AK / HI / GU / VI ceiling vs. Custom County Limit. |
| `customConformingLimit` | `currency` | `$` | `832750` | `100000` | `10000000` | Conditional | Required only when `locationTier === 'custom'`. |
| `annualPropertyTax` | `currency` | `$/yr` | `14400` | `0` | `1000000` | No | Optional escrow. |
| `annualHomeInsurance` | `currency` | `$/yr` | `3600` | `0` | `500000` | No | Optional escrow. |
| `monthlyHoa` | `currency` | `$/mo` | `0` | `0` | `50000` | No | Optional HOA dues. |

---

## 3. Official FHFA Conforming Loan Limit Dataset (Verified)

```ts
export const FHFA_CONFORMING_LIMITS = {
  2026: {
    baseline: { 1: 832750, 2: 1066250, 3: 1288800, 4: 1601750 },
    highCost: { 1: 1249125, 2: 1599375, 3: 1933200, 4: 2402625 }
  },
  2025: {
    baseline: { 1: 806500, 2: 1032650, 3: 1248150, 4: 1551250 },
    highCost: { 1: 1209750, 2: 1548975, 3: 1872225, 4: 2326875 }
  }
} as const;
```

---

## 4. Output Fields & Formulas

- **Primary Metric:** `totalMonthlyPayment` (`monthlyPI + monthlyTax + monthlyInsurance + monthlyHoa`)
- **Secondary Metrics:**
  - `loanAmount` (`homePrice - downPaymentAmount`)
  - `applicableConformingLimit` (from FHFA table or `customConformingLimit`)
  - `classification`:
    - If `loanAmount <= baselineLimit`: `'conforming'`
    - Else if `loanAmount <= applicableConformingLimit`: `'high-balance-conforming'` (when `locationTier === 'high-cost'` or `'custom'`)
    - Else: `'jumbo'`
  - `isJumbo: boolean` (`loanAmount > applicableConformingLimit`)
  - `excessOverLimit` (`Math.max(0, loanAmount - applicableConformingLimit)`)
  - `ltvPct` (`(loanAmount / homePrice) * 100`)
  - `monthlyPI` (`solvePeriodicPayment(loanAmount, r, n)`)
  - `totalInterestPaid` (`(monthlyPI * n) - loanAmount`)
  - `totalLoanCost` (`monthlyPI * n`)
  - `additionalDownNeededForConforming` (`excessOverLimit` — exact dollar increase in down payment to drop into conforming status)

---

## 5. Units, Precision, Rounding & Formatting
- Monetary values rounded via `PrecisionEngine.roundFinancial()`.
- Uses `useCurrency()` in UI with a USD advisory indicator for FHFA statutory limits if a non-USD currency is active.

---

## 6. Edge Cases, Validation & Limitations
- **`annualInterestRate === 0`:** Safe linear division `loanAmount / n`.
- **`loanAmount <= applicableConformingLimit`:** Calculator still computes exact payment and displays a clean non-error status badge (`Conforming Loan — Below $832,750 limit by $X`).
- **Low Down Payment on Jumbo (`ltvPct > 80%`):** Surfaces an informational lending-standards notice (most jumbo lenders require `10%–20%` down and strong cash reserves; PMI is uncommon on true jumbos).
- **Limitations:** Does not perform ZIP/county geocoding; intermediate high-cost counties between 100% and 150% of baseline should use `locationTier = 'custom'`.

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/mortgagePrograms.ts` (`FHFA_CONFORMING_LIMITS`, `calculateJumboLoan`).
- **Contract & UI:** Integrated into `loan-mortgage` (`calculatorContracts.ts:410`) and `LoanCalculator.tsx` under `'jumbo'` mode tab.
- **Details & i18n:** Add `loan.jumbo.*` keys to `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native TS, zero external APIs or keys.

---

## 8. Verification Reference Case (Computed Deterministically)
- **Inputs:** `homePrice = $1,200,000`, `downPaymentPct = 20%` (`$240,000`), `annualInterestRate = 6.75%`, `loanTermYears = 30`, `limitYear = '2026'`, `propertyUnits = 1`, `locationTier = 'baseline'`, `$0` tax/ins/HOA.
- **Expected:** `loanAmount = $960,000.00`, `applicableConformingLimit = $832,750.00`, `isJumbo = true`, `classification = 'jumbo'`, `excessOverLimit = $127,250.00`, `ltvPct = 80.00%`, `monthlyPI = $6,226.54`, `totalInterestPaid = $1,281,555.02`.

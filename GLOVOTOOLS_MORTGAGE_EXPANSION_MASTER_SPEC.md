# GLOVOTOOLS — MORTGAGE EXPANSION MASTER TECHNICAL SPECIFICATION
**Phase:** Phase 1 — Technical Specification & Implementation Readiness  
**Status:** READ-ONLY SPECIFICATION (No code, contracts, routes, or dictionaries modified)  
**Target Platform:** Glovotools Web Application (React + TypeScript + Vite Client-Side Deterministic Engine)

---

## 1. Executive Summary

This document defines the unified technical architecture, regulatory source matrix, engine-reuse strategy, risk register, implementation sequence, and readiness certification for eight mortgage calculator enhancements (`MEX-01` through `MEX-08`) on the Glovotools platform.

### 1.1 Codebase Baseline & Audit Gap Disclosure
Prior audit filenames referenced in the brief (`GLOVOTOOLS_MORTGAGE_CANONICAL_ID_AUDIT_REPORT.md` and `GLOVOTOOLS_MORTGAGE_COMPETITIVE_AUDIT_REPORT.md`) are **not present on disk** in the current workspace snapshot. In strict compliance with read-only source verification rules, all counts, IDs, contracts, and behaviors in this specification were verified directly against the live codebase:

- **Catalog Totals (`src/data/calculators.ts`):** `4,404` raw catalog entries, `4,379` unique calculator IDs, `53` categories, `493` subcategories, and `436` explicit contracts in `ALL_REGISTERED_CONTRACTS` (`src/engine/contracts/allContracts.ts`).
- **Existing Explicit Mortgage / Home-Loan Engines & Components Verified in Source:**
  1. `loan-mortgage` — Explicit contract (`src/engine/contracts/calculatorContracts.ts:410`), dedicated React UI (`src/components/calculators/LoanCalculator.tsx`), `explicit-tested` (`src/engine/test-suite.ts:266`, `src/audit/oracles/financial_oracles.ts:5`).
  2. `amortization-schedule-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:61`), `explicit-tested`.
  3. `debt-to-income-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:105`), `explicit-tested`.
  4. `refinance-mortgage-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:147`), `explicit-tested`.
  5. `extra-payment-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:185`), `explicit-tested`.
  6. `balloon-payment-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:312`), `explicit-tested` (`financial_oracles.ts:152`). **Critical finding for MEX-07:** already exists, but lacks interest-only balloon mode, non-monthly frequencies, `totalInterest`, schedule array, custom UI, and crashes/returns `NaN` when `interestRate === 0`.
  7. `biweekly-mortgage-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:353`), `explicit-tested` (uses heuristic multipliers for `yearsSaved`/`interestSaved`).
  8. `interest-only-loan-calc` — Explicit contract (`src/engine/contracts/batch4_financial.ts:397`), `explicit-tested` (lacks zero-rate guard).
  9. `mortgage-payment-calc` — Explicit contract (`src/engine/contracts/batch11_expansion_batch1.ts:166`), `explicit-untested`.
  10. `rent-vs-buy-calc` — Explicit contract (`src/engine/contracts/batch11_expansion_batch1.ts:261`), `explicit-untested`. **Critical finding for MEX-04:** already exists as a 3-input heuristic (`estimatedEquity = totalMortgagePaid * 0.48`) without appreciation, taxes, maintenance, opportunity cost, closing/selling costs, or break-even year.
  11. `advanced-mortgage-refinance-calc` — Dedicated React UI (`src/components/calculators/AdvancedRefinanceCalculator.tsx`), no explicit contract (`explicit-untested`).
  12. `reverse-mortgage-calc` — Dedicated React UI (`src/components/calculators/ReverseMortgageCalculator.tsx`), no explicit contract (`explicit-untested`).
  13. `heloc-calc` — Dedicated React UI (`src/components/calculators/HelocCalculator.tsx`), no explicit contract (`explicit-untested`).
- **Generic-Fallback Mortgage Catalog Entries (no domain-specific contract or UI, hitting `CalculationRegistry` generic fallback):**
  `mortgage-rate-change-simulator`, `mortgage-offer-comparator`, `mortgage-refinance-break-even-optimizer`, `mortgage-prepayment-monte-carlo-simulator`, `mortgage-biweekly-vs-monthly-payoff-calculator`, `biweekly-mortgage-acceleration-interest-savings`, `re-mortgage-points-discount-break-even-calc`, `financial-amortization-chart-generator`, `re-construction-loan-interest-draw-schedule`, `re-debt-service-coverage-ratio-dscr-calc`.

### 1.2 Core Architectural Findings
1. **UI vs. Contract Split on `loan-mortgage`:** `CalculatorView.tsx:257` routes `loan-mortgage` to `LoanCalculator.tsx`, which implements amortization math **inline in React state** (`LoanCalculator.tsx:79-142`) rather than calling `CalculationExecutor.execute('loan-mortgage', ...)`. Meanwhile, `test-suite.ts:266` and `AuditRunner` execute the contract in `calculatorContracts.ts:410`. All extensions (`MEX-01`, `MEX-02`, `MEX-03`, `MEX-05`, `MEX-06`) MUST keep pure deterministic math inside shared TypeScript engine modules called by BOTH contracts (for `CalculationExecutor` / `AuditRunner`) AND React UI components (for interactive schedules, mode tabs, presets, and locale/currency formatting).
2. **Localization & Formatting Boundary:**
   - `src/i18n/esTranslations.ts` and `src/i18n/translations.ts` provide UI copy; `src/i18n/CurrencyContext.tsx` supplies 18 currencies (`USD`, `CAD`, `EUR`, etc.); `ResultFormatter` currently hardcodes `'en-US'` `Intl.NumberFormat` (`src/engine/ResultFormatter.ts:15,42,52,93`) while `src/i18n/formatters.ts` provides locale-aware `formatLocalizedNumber`/`formatLocalizedCurrency`.
   - **Rule:** Calculation engines MUST NEVER return hardcoded English display prose as calculation outputs (only typed numeric fields, structured enums/codes, and schema keys). UI components and `formatResult` map keys through i18n dictionaries.
3. **Zero External Dependencies / Zero Paid APIs:** All 8 specs operate 100% deterministically in browser JavaScript/TypeScript with zero runtime network requests, zero API keys, and zero paid services.

---

## 2. Summary of the Eight Mortgage Enhancements (`MEX-01` – `MEX-08`)

| Code | Enhancement | Integration Strategy | Canonical ID(s) | Readiness Status |
| :--- | :--- | :--- | :--- | :--- |
| **MEX-01** | FHA Loan Calculator | Extend `loan-mortgage` (`fha` mode) + optional dedicated alias/slug or preset route | `loan-mortgage` (extend) / optional `fha-loan-calc` alias | `READY FOR IMPLEMENTATION` |
| **MEX-02** | VA Loan Calculator | Extend `loan-mortgage` (`va` mode) + optional dedicated alias/slug | `loan-mortgage` (extend) / optional `va-loan-calc` alias | `READY FOR IMPLEMENTATION` |
| **MEX-03** | USDA Loan Calculator | Extend `loan-mortgage` (`usda` mode) + optional dedicated alias/slug | `loan-mortgage` (extend) / optional `usda-loan-calc` alias | `READY FOR IMPLEMENTATION` |
| **MEX-04** | Rent vs. Buy Calculator | **Upgrade existing `rent-vs-buy-calc`** with NEW standalone calculation engine module + dedicated React UI | `rent-vs-buy-calc` (replace heuristic with new standalone engine) | `READY WITH DOCUMENTED ASSUMPTIONS` |
| **MEX-05** | Canadian Mortgage Calculator | Extend `loan-mortgage` (`canada` compounding/frequency mode) + optional dedicated alias/slug | `loan-mortgage` (extend) / optional `canadian-mortgage-calc` alias | `READY FOR IMPLEMENTATION` |
| **MEX-06** | Jumbo Mortgage Calculator | Extend `loan-mortgage` (`jumbo` mode with FHFA limit evaluator) + optional dedicated alias/slug | `loan-mortgage` (extend) / optional `jumbo-loan-calc` alias | `READY WITH DOCUMENTED ASSUMPTIONS` |
| **MEX-07** | Balloon Loan Calculator | **Extend existing `balloon-payment-calc`** (and share core with `interest-only-loan-calc` / `loan-mortgage`) + add dedicated React UI | `balloon-payment-calc` (extend canonical contract + add UI) | `READY FOR IMPLEMENTATION` |
| **MEX-08** | Land Loan Calculator | **NEW standalone calculation engine** + NEW catalog entry + NEW React UI | `land-loan-calc` (new) | `READY WITH DOCUMENTED ASSUMPTIONS` |

> **Routing & SEO Note on `loan-mortgage` Extensions:** Extending `loan-mortgage` via a `mortgageProgram` / `mode` selector (`standard` | `fha` | `va` | `usda` | `canadian` | `jumbo`) satisfies the single canonical engine rule and avoids duplicating amortization math. If marketing/SEO landing URLs (e.g., `/calculator/fha-loan-calc`) are desired in Phase 2+, they MUST route to `<LoanCalculator initialMode="fha" />` and share the identical `loan-mortgage` calculation engine rather than duplicating formulas. **Preservation rule:** Default `loan-mortgage` behavior (`mode = 'standard'`, `downPayment = 0`, `monthlyTaxInsurance = 0`) MUST remain 100% backward-compatible with all existing tests and oracles.

---

## 3. Target Architecture & Shared Engine Reuse Strategy

### 3.1 Proposed Pure-TS Engine Module Layout (Phase 2 Target — Not Yet Created)
```text
src/engine/mortgage/
  mortgageMath.ts          // Shared periodic rate conversion (US monthly, Canadian semi-annual, periodic),
                           // zero-rate-safe PMT, balance after k periods, full amortization schedule generator,
                           // average annual scheduled UPB helper (HUD/USDA)
  mortgagePrograms.ts      // Pure functions & regulatory tables for FHA (MEX-01), VA (MEX-02),
                           // USDA (MEX-03), Canadian/CMHC (MEX-05), Jumbo/FHFA (MEX-06)
  balloonLoanEngine.ts     // Pure balloon & interest-only-balloon solver (MEX-07)
  rentVsBuyEngine.ts       // Standalone multi-year cashflow & opportunity-cost simulation engine (MEX-04)
  landLoanEngine.ts        // Standalone raw/improved/construction-ready land loan engine (MEX-08)
```

### 3.2 Shared Core Functions in `mortgageMath.ts`
1. `solvePeriodicRate(annualRatePct, compounding: 'monthly' | 'semi-annual' | 'periodic', paymentsPerYear)`:
   - US standard / periodic: $r = \frac{\text{APR}}{100 \times k}$
   - Canadian *Interest Act*: $r = \left(1 + \frac{\text{APR}}{200}\right)^{2/k} - 1$
   - Zero-rate guard: returns `0` when `annualRatePct <= 0`.
2. `solvePeriodicPayment(principal, periodicRate, totalPeriods)`:
   - If `principal <= 0 || totalPeriods <= 0`, returns `0`.
   - If `periodicRate === 0`, returns `principal / totalPeriods`.
   - Otherwise returns $\frac{P \cdot r (1 + r)^N}{(1 + r)^N - 1}$.
3. `solveBalanceAfterPeriods(principal, periodicRate, payment, kPeriods)`:
   - If `kPeriods <= 0`, returns `principal`.
   - If `periodicRate === 0`, returns `Math.max(0, principal - payment * kPeriods)`.
   - Otherwise returns $\max\left(0,\; P(1 + r)^k - \text{PMT}\frac{(1 + r)^k - 1}{r}\right)$.
4. `computeAverageScheduledBalanceForYear(principal, periodicRate, payment, yearIndex, periodsPerYear)`:
   - Computes exact 12-month (or `periodsPerYear`) scheduled unpaid principal balance average using the midpoint of opening and closing balances across each period in `yearIndex` (`(startBal + endBal) / 2` averaged over the year, per HUD 4000.1 / USDA HB-1-3555 schedule conventions).

---

## 4. Formula & Regulatory Source Matrix

| Enhancement | Governing Rules & Formulas | Authoritative Source & Effective Status |
| :--- | :--- | :--- |
| **MEX-01 (FHA)** | UFMIP `1.75%` of Base Loan; Annual MIP `0.15%`–`0.75%` by term (`>15y` vs `<=15y`), LTV (`<=90%`, `<=95%`, `>95%`, `<=78%`), and Base Loan (`<=$726,200` vs `>$726,200`); Duration: `11 yrs` if initial LTV `<=90%`, else life of loan. | **HUD Mortgagee Letter 2023-05** (issued Feb 22, 2023; effective March 20, 2023), *HUD Handbook 4000.1 Appendix 1.0* (`hud.gov`). `$726,200` MIP tier cutoff verified active in Appendix 1.0 guidelines (exposed as configurable override). |
| **MEX-02 (VA)** | Funding Fee Purchase/Construction: First-time `<5%`: `2.15%`, Subsequent `<5%`: `3.30%`, `5%–<10%`: `1.50%`, `>=10%`: `1.25%`; IRRRL: `0.50%`; Cash-Out: `2.15%` / `3.30%`; Exempt: `0.00%`. | **U.S. Department of Veterans Affairs (VA Circular 26-23-06)** (`va.gov`), effective **April 7, 2023 through November 14, 2031**. |
| **MEX-03 (USDA)** | Upfront Guarantee Fee `1.00%` (when financed: $\text{Total} = \frac{\text{Base}}{1 - f}$); Annual Fee `0.35%` on average scheduled UPB for life of loan, billed monthly. | **USDA Rural Development SFH Guaranteed Loan Program** (`7 CFR § 3555`, `HB-1-3555 Chapter 16`, `rd.usda.gov`). |
| **MEX-04 (Rent vs. Buy)** | Monthly cashflow & wealth parity: Buyer net equity = $\text{HomeValue}(H)(1 - c_{\text{sell}}) - \text{Balance}(H)$ vs. Renter portfolio starting at initial cash outlay ($\text{DP} + C_{\text{buy}} - \text{Deposit}$) plus net monthly outflow differential compounded at investment return. | Standard institutional Rent-vs-Buy discounted/compounded cashflow model (eliminates double-counting opportunity cost; tax itemization optional & off by default). |
| **MEX-05 (Canadian)** | Semi-annual compounding: $r_k = (1 + i_{\text{nom}}/2)^{2/k} - 1$; Accelerated bi-weekly = $\text{PMT}_{12}/2$ (26/yr); Accelerated weekly = $\text{PMT}_{12}/4$ (52/yr); Optional CMHC insurance (`4.00%` / `3.10%` / `2.80%`, `+0.20%` 30yr surcharge, `<CAD $1.5M` cap). | **Interest Act (R.S.C., 1985, c. I-15) Section 6**, **Financial Consumer Agency of Canada (FCAC)** (`canada.ca`), **CMHC** (`cmhc-schl.gc.ca`). |
| **MEX-06 (Jumbo)** | Conforming vs. Jumbo classification against FHFA limits: **2026** Baseline 1–4 unit (`$832,750` / `$1,066,250` / `$1,288,800` / `$1,601,750`), High-Cost ceiling (`$1,249,125` / `$1,599,375` / `$1,933,200` / `$2,402,625`); **2025** Baseline (`$806,500`–`$1,551,250`), High-Cost (`$1,209,750`–`$2,326,875`). | **Federal Housing Finance Agency (FHFA)** (`fhfa.gov`, `freddiemac.com`) 2025 & 2026 Conforming Loan Limit Values. |
| **MEX-07 (Balloon)** | Fixed periodic payment on amortization period $N$, lump-sum balloon due at $K < N$: $B_K = P(1+r)^K - \text{PMT}\frac{(1+r)^K - 1}{r}$, OR Interest-Only balloon: $\text{PMT} = P \cdot r$, $B_K = P$. | Standard fixed-income / commercial & residential balloon amortization mathematics; extends existing `balloon-payment-calc` (`batch4_financial.ts:312`). |
| **MEX-08 (Land Loan)** | Lot-type risk tiers (Raw Land / Improved Lot / Construction-Ready), LTV, amortizing or balloon maturity, optional Construction Roll-In Phase estimator. | Configurable industry underwriting heuristics (documented explicitly as lender-dependent benchmarks, NOT statutory limits). |

---

## 5. Dependency Analysis & Recommended Implementation Sequence

### 5.1 Dependency Graph
1. **Foundation (`mortgageMath.ts`):** Must be implemented first; zero dependencies beyond `PrecisionEngine`.
2. **Tier 1 — `loan-mortgage` Extensions (`MEX-01`, `MEX-02`, `MEX-03`, `MEX-05`, `MEX-06`):**
   - Depend on `mortgageMath.ts`.
   - Implement `mortgagePrograms.ts` -> update `loan-mortgage` contract (`calculatorContracts.ts:410`) with backward-compatible optional `mode` parameter -> upgrade `LoanCalculator.tsx` to call the pure engine functions and expose program tabs/modes -> add `calculatorDetails.ts` and `esTranslations.ts` entries.
3. **Tier 2 — Existing Contract Upgrades (`MEX-07`, `MEX-04`):**
   - `MEX-07`: Fix `0%` rate bug and extend `balloon-payment-calc` in `batch4_financial.ts:312` + create `BalloonLoanCalculator.tsx` + register in `CalculatorView.tsx` & `toolPageVariant.ts` & `toolStatus.ts`.
   - `MEX-04`: Build `rentVsBuyEngine.ts` -> upgrade `rent-vs-buy-calc` contract in `batch11_expansion_batch1.ts:261` (with backward-compatible defaults when called with legacy 3 fields, or full schema migration with unit-test alignment) -> create `RentVsBuyCalculator.tsx` -> register in `CalculatorView.tsx` & `toolPageVariant.ts` & `toolStatus.ts`.
4. **Tier 3 — New Standalone Tool (`MEX-08`):**
   - Build `landLoanEngine.ts` -> register contract `land-loan-calc` -> add metadata in `src/data/catalog/` & `calculators.ts` -> add `calculatorDetails.ts` entry -> create `LandLoanCalculator.tsx` -> wire `CalculatorView.tsx`, `toolPageVariant.ts`, `toolStatus.ts`, `esTranslations.ts`.
5. **Tier 4 — Oracles, Test Suite & Multilingual Sync:**
   - Add automated assertions to `src/engine/test-suite.ts` and `src/audit/oracles/financial_oracles.ts`.
   - Sync `ES_UI_STRINGS`, `ES_CALCULATOR_OVERRIDES`, `TRANSLATIONS`, and `calculatorDetails.ts`.

---

## 6. Risk Register

| ID | Risk | Severity | Mitigation |
| :--- | :--- | :--- | :--- |
| **R-01** | Breaking existing `loan-mortgage` tests (`test-suite.ts:266`, `financial_oracles.ts:5`) or `LoanCalculator` snapshot behavior | **High** | Default `mode = 'standard'`; preserve existing `principal`/`rate`/`years` contract inputs and exact return keys (`monthlyPayment`, `totalRepaid`, `totalInterest`, `principal`). |
| **R-02** | Division-by-zero / `NaN` in `balloon-payment-calc` (`batch4_financial.ts:334-335`) and `interest-only-loan-calc` (`batch4_financial.ts:421`) when `interestRate === 0` | **High** | Centralize all PMT and balance math in `mortgageMath.ts` with explicit `r === 0` branches; add 0%-rate regression tests. |
| **R-03** | Double-counting opportunity cost or ignoring selling costs in `MEX-04` Rent vs. Buy | **High** | Use single consistent monthly cashflow delta model (Section 4 & MEX-04 Spec); default standard tax deduction off unless user enables itemization. |
| **R-04** | Regulatory rate/limit drift (FHFA limits change yearly; VA fee table sunsets Nov 14, 2031; FHA/USDA annual notices) | **Medium** | Externalize regulatory tables into versioned config objects with `effectiveDate` metadata AND expose editable rate/limit override inputs in UI. |
| **R-05** | `rent-vs-buy-calc` schema mismatch with callers passing only the old 3 fields (`monthlyRent`, `monthlyMortgage`, `yearsStaying`) | **Medium** | Make new comprehensive fields optional with deterministic defaults or provide clean adapter validation if legacy signature is detected during migration. |
| **R-06** | Spanish & non-EN localization leaks or untranslated new field labels (`EngineCalculatorView` uses `translateTerm`, custom components need `useTranslation()`) | **Medium** | Enforce strict separation of engine numeric codes from UI i18n keys; add `ES_UI_STRINGS`, `ES_TERM_MAP`, and `ES_CALCULATOR_OVERRIDES` entries before release. |
| **R-07** | Currency mismatch on US-specific programs (FHA/VA/USDA) or Canadian (`CAD`) when global currency is set to `EUR`/`MXN` | **Low-Med** | Use US regulatory dollar thresholds in USD when evaluating statutory FHA/FHFA/CMHC brackets, display clear currency badges (`USD` / `CAD` advisory note when global currency differs), and respect `useCurrency()` formatting for all monetary outputs. |

---

## 7. Testing & Certification Strategy

1. **Deterministic Unit & Oracle Verification:** Every formula branch (standard, 0% interest, financed vs. cash fees, annual MIP drop-off at Year 11, accelerated bi-weekly payoff, Rent vs. Buy crossover vs. non-crossover, balloon amortizing vs. IO, land roll-in) verified against independent reference calculations in `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md`.
2. **Contract Integration (`CalculationExecutor`):** Schema validation, domain validation (rejection of invalid terms, LTV exceeding program ceiling where enforced, balloon >= amort term), and `PrecisionEngine` rounding checks.
3. **Regression Protection:** Re-run full 155+ test suite, `AuditRunner` (`financial_oracles.ts`), and `npm run build` + `npm run lint`.
4. **Browser QA:** Desktop (1440px) & mobile (375px), light/dark themes, EN & ES routes (`/en/...`, `/es/...`), print/PDF table output, and copy summary actions.

---

## 8. Outstanding Questions & Assumptions

1. **County-Level FHFA Limits (`MEX-06`):** Glovotools runs 100% client-side with zero paid APIs. Storing all ~3,200 U.S. counties is unnecessary bloat unless desired; therefore, `MEX-06` ships with official 2025/2026 Baseline + High-Cost Ceiling tiers by unit count (1–4) plus a Custom County Limit override input. *Question for Product:* Should county ZIP lookup be deferred indefinitely to preserve zero-API/lightweight bundle size? (Recommended: Yes.)
2. **Dedicated SEO URLs vs. Single `loan-mortgage` Page (`MEX-01`, `02`, `03`, `05`, `06`):** Extending `loan-mortgage` is the canonical engine decision. *Question for Product:* Should we also register thin catalog/SEO entry routes (e.g., `/calculator/fha-loan-calc`) that render `<LoanCalculator initialMode="fha" />`? (Spec supports both cleanly without duplicating calculation code.)
3. **Canadian CMHC Insurance Default Mode (`MEX-05`):** Should CMHC high-ratio default insurance calculation be enabled automatically when down payment `< 20%` (with a toggle to disable/override)? (Recommended: Enabled with visible toggle and provincial PST disclaimer.)
4. **Land Loan Benchmarks (`MEX-08`):** Because land loan down-payment and rate norms vary widely by lender/credit union, `MEX-08` treats LTV limits as advisory warnings + preset defaults rather than hard validation blockers (only LTV > 100% or <= 0% is blocked).

---

## 9. Readiness Certification Summary

| Spec ID | Calculator | Final Certification | Blocking Issues? |
| :--- | :--- | :--- | :--- |
| **MEX-01** | FHA Loan Calculator | **READY FOR IMPLEMENTATION** | None. HUD ML 2023-05 rates & rules verified. |
| **MEX-02** | VA Loan Calculator | **READY FOR IMPLEMENTATION** | None. VA Circular 26-23-06 rates & exemptions verified. |
| **MEX-03** | USDA Loan Calculator | **READY FOR IMPLEMENTATION** | None. USDA HB-1-3555 1.00% / 0.35% rules & financing formula verified. |
| **MEX-04** | Rent vs. Buy Calculator | **READY WITH DOCUMENTED ASSUMPTIONS** | None blocking; requires confirming deprecation/upgrade of legacy 3-input `rent-vs-buy-calc` heuristic and tax deduction default (`off`). |
| **MEX-05** | Canadian Mortgage Calculator | **READY FOR IMPLEMENTATION** | None. *Interest Act* semi-annual compounding, FCAC accelerated math, & CMHC rates verified. |
| **MEX-06** | Jumbo Mortgage Calculator | **READY WITH DOCUMENTED ASSUMPTIONS** | None blocking; uses official 2025/2026 FHFA Baseline & High-Cost Ceilings + manual custom county limit input (no external ZIP/county API). |
| **MEX-07** | Balloon Loan Calculator | **READY FOR IMPLEMENTATION** | None. Canonical `balloon-payment-calc` contract identified; zero-rate bug and IO/frequency extensions fully specified. |
| **MEX-08** | Land Loan Calculator | **READY WITH DOCUMENTED ASSUMPTIONS** | None blocking; lot-tier LTVs & construction roll-in rates are configurable industry heuristics rather than statutory rules. |

# GLOVOTOOLS — MORTGAGE EXPANSION: PHASE 2 PRE-IMPLEMENTATION READINESS GATE

**Audit Type:** Independent Read-Only Technical, Contract, Financial, Regulatory & Architectural Audit  
**Scope:** Phase 1 Specifications & QA Test Plan (`MEX-01` through `MEX-08`) vs. Live Glovotools Codebase  
**Overall Phase 2 Decision:** **`CONDITIONAL GO`** (Safe to implement once the explicit architectural, schema, and regression conditions below are enforced)  
**Workspace Mutation Check:** **READ-ONLY** — Zero source files, contracts, dictionaries, routes, or tests were modified during this audit.

---

## 1. Executive Summary

An independent technical, mathematical, regulatory, and architectural audit was conducted across all ten Phase 1 deliverables for the Glovotools Mortgage Expansion (`MEX-01` through `MEX-08`) and verified directly against the live codebase, test runners, and primary government/regulatory publications.

### Key Conclusions
1. **Mathematical & Regulatory Soundness (Verified):** All core formulas across HUD Mortgagee Letter 2023-05 (`MEX-01`), VA Circular 26-23-06 (`MEX-02`), USDA 7 CFR § 3555 / HB-1-3555 (`MEX-03`), institutional Rent-vs-Buy wealth parity (`MEX-04`), Canadian *Interest Act* Section 6 / FCAC / CMHC Dec 2024 rules (`MEX-05`), 2025–2026 FHFA Conforming Loan Limits (`MEX-06`), Balloon/Interest-Only amortization (`MEX-07`), and Land Loan / Construction Roll-In (`MEX-08`) match authoritative regulatory rules and deterministic reference math. Every reference case (`FHA-01`–`LND-04`) reproduced identically in independent calculation runs.
2. **Pre-Existing Baseline Findings Uncovered:**
   - The Vitest suite passes (`21/21` files, `155/155` tests) and `npm run lint` (`tsc --noEmit`) passes with 0 errors.
   - However, `npx tsx src/engine/test-suite.ts` currently **fails 1 of 83 assertions (`82/83`)** because `src/engine/test-suite.ts:221` asserts `report.metadataTotal === 4400`, whereas the live catalog (`src/data/calculators.ts`) already contains **`4,404` raw entries (`4,379` unique IDs)**. `tests/stage22.regression.ts:93-94` likewise hardcodes `4400` / `4375`. Adding `land-loan-calc` (`MEX-08`) or optional SEO URL routes will require updating or decoupling these hardcoded assertions.
   - Live contract probing confirmed that `balloon-payment-calc` (`batch4_financial.ts:334-335`) produces **`NaN`** at `0%` rate when invoked directly and fails schema validation (`RANGE_OUT_OF_BOUNDS`, `min: 0.1`) via `CalculationExecutor.execute`. Sibling `interest-only-loan-calc` (`batch4_financial.ts:420`) also returns **`NaN`** at `0%` rate.
3. **Critical Architectural & Compatibility Conditions Identified:**
   - **`LoanCalculator.tsx` vs. `loan-mortgage` `$0.02` Rounding Divergence:** `LoanCalculator.tsx:88-95` computes `totalPayment` using an *unrounded* float `monthlyPayment` (asserted by `src/tests/loanCurrency.test.tsx:62-64` as `$568,861.22` / `$318,861.22`), whereas `loan-mortgage` contract (`calculatorContracts.ts:438-440`) rounds `monthlyPayment` first via `FormulaEngine.loanMonthlyPayment()`, producing `$568,861.20` / `$318,861.20`. Unifying both without separating unrounded UI/schedule math from rounded contract outputs will break `loanCurrency.test.tsx`.
   - **Schema Validation Ordering Trap (`CalculationExecutor.ts:72-94`):** `ValidationEngine.validateSchema` executes *before* `contract.validate()` and `contract.calculate()`. Marking mode-specific or conditional inputs as `required: true` in `inputSchema.fields` will break `loan-mortgage` backward compatibility, `calculatorWorkspaceMassPhase4B.test.ts`, `MEX-04` legacy payloads, `MEX-02` IRRRL (`VA-05`), and `MEX-07` Interest-Only mode.
   - **Optional SEO Routes (`App.tsx:111-116`):** Thin SEO aliases (e.g., `/calculator/fha-loan-calc`) cannot route to `<LoanCalculator initialMode="..." />` unless also added to `CALCULATORS`, which increases catalog counts and triggers 9-language localization and sitemap obligations.
   - **Global Scope Gaps:** `CurrencyContext.tsx` supports 18 currencies (covering 15 of the 18 target markets, missing Costa Rica `CRC`, Uruguay `UYU`, and Panama `PAB` distinction), while `ResultFormatter.ts` hardcodes `'en-US'` formatting and non-US/non-CA conventions (EU `APRC`/`TAE`, inflation-indexed LatAm units like `UF`/`UVR`/`UDI`) are out of scope for Phase 2.

---

## 2. Documents & Source Artifacts Inspected

### 2.1 Phase 1 Specification & Test Plan Artifacts (10/10 Read in Full)
1. `GLOVOTOOLS_MORTGAGE_EXPANSION_MASTER_SPEC.md` (169 lines)
2. `GLOVOTOOLS_MEX01_FHA_SPEC.md` (203 lines)
3. `GLOVOTOOLS_MEX02_VA_SPEC.md` (172 lines)
4. `GLOVOTOOLS_MEX03_USDA_SPEC.md` (165 lines)
5. `GLOVOTOOLS_MEX04_RENT_BUY_SPEC.md` (126 lines)
6. `GLOVOTOOLS_MEX05_CANADIAN_SPEC.md` (169 lines)
7. `GLOVOTOOLS_MEX06_JUMBO_SPEC.md` (98 lines)
8. `GLOVOTOOLS_MEX07_BALLOON_SPEC.md` (151 lines)
9. `GLOVOTOOLS_MEX08_LAND_LOAN_SPEC.md` (159 lines)
10. `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md` (110 lines)

### 2.2 Live Codebase, Contracts, Oracles, UI, Routing & Tests Inspected
- **Engine & Contracts:** `src/engine/CalculationExecutor.ts`, `src/engine/CalculationRegistry.ts`, `src/engine/ValidationEngine.ts`, `src/engine/FormulaEngine.ts`, `src/engine/PrecisionEngine.ts`, `src/engine/ResultFormatter.ts`, `src/engine/toolStatus.ts`, `src/engine/contracts/allContracts.ts`, `src/engine/contracts/calculatorContracts.ts` (`loan-mortgage`), `src/engine/contracts/batch4_financial.ts` (`balloon-payment-calc`, `interest-only-loan-calc`, `biweekly-mortgage-calc`, etc.), `src/engine/contracts/batch11_expansion_batch1.ts` (`mortgage-payment-calc`, `rent-vs-buy-calc`).
- **UI & Routing:** `src/components/calculators/LoanCalculator.tsx`, `src/components/calculators/AdvancedRefinanceCalculator.tsx`, `src/components/CalculatorView.tsx`, `src/components/calculator/EngineCalculatorView.tsx`, `src/components/calculator/CalculatorPageLayout.tsx`, `src/components/calculator/CalculatorChart.tsx`, `src/components/calculator/toolPageVariant.ts`, `src/App.tsx`, `scripts/generate-sitemap.ts`.
- **Catalog, Details & Localization:** `src/data/calculators.ts`, `src/data/calculatorDetails.ts`, `src/data/catalog/batch4_financial.ts`, `src/data/catalog/batch11_expansion_batch1.ts`, `src/i18n/CurrencyContext.tsx`, `src/i18n/formatters.ts`, `src/i18n/translations.ts`, `src/i18n/esTranslations.ts`, `src/i18n/ptTranslations.ts`, `src/i18n/catalogLocalization.ts`.
- **Tests & Oracles Executed/Inspected (Read-Only):** `src/audit/AuditRunner.ts`, `src/audit/oracles/financial_oracles.ts`, `src/engine/test-suite.ts`, `tests/stage22.regression.ts`, `src/tests/loanCurrency.test.tsx`, `src/tests/currency.test.ts`, `src/tests/calculatorWorkspacePhase4B.test.ts`, `src/tests/calculatorWorkspaceMassPhase4B.test.ts`, `src/tests/catalogLocalizationPhase4A.test.ts`, `src/tests/languagePhase5C.test.ts`, `src/tests/seoPhase5B.test.ts`.

---

## 3. Existing Engine Preservation Assessment

### 3.1 Live Baseline Verification Results
| Check / Suite | Outcome (Live Run) | Exact Finding |
| :--- | :--- | :--- |
| `npx vitest run` | **PASS (`21/21` files, `155/155` tests)** | All currency, router, localization, SEO, PDF, and workspace mass tests pass. |
| `npm run lint` (`tsc --noEmit`) | **PASS (`0` errors)** | Clean TypeScript compilation. |
| `npx tsx src/engine/test-suite.ts` | **FAIL (`82/83` passed, `1` failed)** | **Pre-existing failure** at `src/engine/test-suite.ts:221`: asserts `report.metadataTotal === 4400`, while `CALCULATORS.length === 4404` (`4,379` unique IDs). |
| `tests/stage22.regression.ts` | **AT RISK (Inspected)** | `tests/stage22.regression.ts:93-94` hardcodes `CALCULATORS.length === 4400` and `uniqueTools.length === 4375`. |
| `AuditRunner.executeFullAudit()` | **PASS (Loan/Balloon)** | `loan-mortgage` (`$300k @ 6%, 30yr -> $1,798.65`) and `balloon-payment-calc` (`$250k @ 6.5%, 30yr/7yr -> $226,040.61` vs `228000 ± 5000`) pass under current inputs. |

### 3.2 Existing Mortgage Engines & Preservation Constraints
1. **`loan-mortgage` Contract (`src/engine/contracts/calculatorContracts.ts:410-456`):**
   - Inputs: `principal` (`default: 300000`), `rate` (`default: 6.0`, `min: 0`), `years` (`default: 30`, `min: 1`).
   - Returns `{ monthlyPayment, totalRepaid, totalInterest, principal }`.
   - **Preservation Rule:** Standard mode (`mode` omitted or `'standard'`) MUST preserve identical inputs, outputs, and `FormulaEngine.loanMonthlyPayment()` rounding (`monthlyPayment: 1580.17`, `totalRepaid: 568861.2`, `totalInterest: 318861.2` for `250k / 6.5% / 30y`) so `test-suite.ts:266` and `financial_oracles.ts:5` remain unchanged.
2. **`LoanCalculator.tsx` (`src/components/calculators/LoanCalculator.tsx:16-142`):**
   - **CRITICAL FINDING — `$0.02` Rounding Split:** `LoanCalculator.tsx:88-95` keeps `monthlyPayment` as an unrounded float (`1580.1700587...`) when computing `totalPayment = monthlyPayment * 360` (`$568,861.22`) and `totalInterest = totalPayment - principal` (`$318,861.22`).
   - `src/tests/loanCurrency.test.tsx:62-64` **explicitly asserts** `$1,580.17`, `$318,861.22`, and `$568,861.22` across currencies!
   - **Condition:** When refactoring `LoanCalculator.tsx` to call shared `src/engine/mortgage/mortgageMath.ts`, `mortgageMath.ts` must return unrounded `monthlyPayment` (or separate unrounded UI totals) for `LoanCalculator.tsx`'s standard mode while leaving `loan-mortgage` contract's `FormulaEngine.loanMonthlyPayment()` rounding intact for contract callers.
   - Also preserve `LoanCalculator.tsx` default props (`initialTermYears = '1'`, `loanAmount = '250000'`, `interestRate = '6.5'`) so `loanCurrency.test.tsx` renders identically.
3. **Sibling Mortgage Contracts & Standalone Components:**
   - `balloon-payment-calc` (`batch4_financial.ts:312-349`): Verified live that `calculate({ loanAmount: 250000, interestRate: 0, amortYears: 30, balloonYear: 7 })` returns `{ pmt: NaN, balloon: NaN, regularPaid: NaN }`, while `CalculationExecutor.execute(...)` blocks `interestRate: 0` at schema validation (`min: 0.1`).
   - `interest-only-loan-calc` (`batch4_financial.ts:397-434`): Verified live that `calculate({ loanAmount: 250000, interestRate: 0, ioYears: 5, totalYears: 30 })` also returns `{ ioPMT: NaN, amortPMT: NaN, paymentJump: NaN }` (`min: 0.1` in schema). Should share `mortgageMath.ts` zero-rate fix in Phase 2.
   - `biweekly-mortgage-calc` (`batch4_financial.ts:353-393`): Uses heuristic multipliers (`years * 0.22`, `yearsSaved * 0.7`) and has an oracle in `financial_oracles.ts:171`. **Do NOT alter `biweekly-mortgage-calc`** during Phase 2 (`MEX-05` uses exact simulation cleanly inside `loan-mortgage` `'canadian'` mode without colliding with `biweekly-mortgage-calc`).
   - `mortgage-payment-calc` (`batch11_expansion_batch1.ts:166-214`): Explicit-untested contract (`homePrice`, `downPayment`, `annualInterestRate`, `loanTermYears`). Left untouched; `min: 0.1` note applies if ever extended.
   - Standalone custom UIs (`AdvancedRefinanceCalculator.tsx`, `ReverseMortgageCalculator.tsx`, `HelocCalculator.tsx`, `RentalCashFlowCalculator.tsx`): Completely decoupled from `LoanCalculator.tsx` and unaffected.

---

## 4. Shared Engine Architecture Findings

### 4.1 Data-Flow Comparison: Existing vs. Proposed Architecture

#### Existing Architecture (Split Inline UI vs. Contract Paths)
```text
  [User in Browser]
         |
         +--> CalculatorView.tsx (line 257)
         |       |-- 'loan-mortgage' ---------> LoanCalculator.tsx (INLINE math, unrounded float totals, fullSchedule)
         |       |-- 'balloon-payment-calc' --> EngineCalculatorView.tsx --> CalculationExecutor.execute('balloon-payment-calc')
         |       +-- 'rent-vs-buy-calc' ------> EngineCalculatorView.tsx --> CalculationExecutor.execute('rent-vs-buy-calc')
         |
         +--> Tests / AuditRunner / Mass Phase 4B
                 |-- CalculationExecutor.execute(id, inputs)
                 |      1. ValidationEngine.validateSchema(contract.inputSchema)  <-- RUNS FIRST!
                 |      2. contract.validate(inputs)
                 |      3. contract.calculate(inputs) --> FormulaEngine / inline math
                 |      4. contract.formatResult(data, inputs)
                 +-- contract.calculate(inputs) directly (bypasses schema validation!)
```

#### Proposed Phase 2 Architecture (Unified Pure-TS Shared Engine)
```text
                         src/engine/mortgage/
            +---------------------------------------------+
            | mortgageMath.ts (rate conversion, 0%-safe   |
            |   PMT, balance@k, avg scheduled UPB)        |
            +------+----------------+----------------+----+
                   |                |                |
       +-----------+      +---------+------+         +-----------+
       v                  v                v                     v
mortgagePrograms.ts   balloonLoanEngine  rentVsBuyEngine   landLoanEngine
(FHA/VA/USDA/CA/JMB)  (MEX-07 + IO fix)    (MEX-04)          (MEX-08)
       |                  |                |                     |
       +--------+---------+--------+-------+---------------------+
                |                  |
                v                  v
     CalculationContracts     Dedicated React UIs (CUSTOM_UI_TOOL_IDS)
     (CalculationExecutor,    - LoanCalculator.tsx (modes: standard|fha|va|usda|canadian|jumbo)
      AuditRunner, MassTest)  - BalloonLoanCalculator.tsx
                              - RentVsBuyCalculator.tsx
                              - LandLoanCalculator.tsx
```

### 4.2 Architectural Findings & Required Safeguards
1. **Mass Localization & Default Schema Test (`src/tests/calculatorWorkspaceMassPhase4B.test.ts`):**
   - Loops over all 436+ contracts in `ALL_REGISTERED_CONTRACTS`, extracts `defaultValue` from every field in `contract.inputSchema.fields`, calls `contract.calculate(sampleInputs)` and `contract.formatResult(result, sampleInputs)`, and asserts non-empty labels across all 9 languages.
   - **Implication:** Every modified (`loan-mortgage`, `rent-vs-buy-calc`, `balloon-payment-calc`) and new (`land-loan-calc`) contract MUST provide valid `defaultValue` entries for all `inputSchema.fields` and ensure `formatResult()` executes cleanly with schema defaults across all 9 locales without throwing or returning empty strings.
2. **Schema Validation vs. Conditional Validation (`ValidationEngine.ts:201-250`, `CalculationExecutor.ts:72-94`):**
   - `ValidationEngine.validateSchema` checks `field.required` and `min`/`max` unconditionally *before* `contract.validate()` runs.
   - **Critical Architectural Rule:** Do NOT mark mode-specific or conditional inputs (`downPaymentAmount`, `downPaymentPct`, `refiExistingLoanBalance`, `amortYears` on balloon, `customConformingLimit`, `landloan` roll-in fields) as `required: true` in `inputSchema.fields`. Mark only universally required fields `required: true` and enforce conditional requirements inside `contract.validate(inputs)`.
   - Additionally, `ValidationEngine.validateRange` checks `min`/`max` whenever a non-empty value is present (`ValidationEngine.ts:214,241`). Therefore, defaults for unused conditional fields must sit inside `[min, max]` (e.g., `refiExistingLoanBalance` default `350000` within `[1000, 25000000]`) or be omitted from UI payloads when inactive.
3. **Chart Suppression & Native Workspace Shell (`CalculatorPageLayout.tsx:171-201`, `CalculatorChart.tsx:8-12`):**
   - Adding `rent-vs-buy-calc`, `balloon-payment-calc`, and `land-loan-calc` to `PHASE4_NATIVE_WORKSPACE_IDS` (`toolPageVariant.ts:39`) and `CUSTOM_UI_TOOL_IDS` (`toolStatus.ts:40`) bypasses `EngineCalculatorView` and the redundant outer panel, allowing inline charts and amortization tables without double-card nesting.
4. **Optional SEO Routes (`App.tsx:111-116`, `scripts/generate-sitemap.ts`):**
   - `parseUrlPath` rejects `/calculator/:id` with `not-found` unless `calcId` exists in `CALCULATORS`. Thin SEO aliases (`/calculator/fha-loan-calc`, etc.) are therefore NOT purely router-level aliases; adding them modifies `CALCULATORS`, `generate-sitemap.ts`, `AllCalculatorsPage`, and 9-language catalog localization tests. Deferring dedicated SEO slugs until after Phase 2 core engine & UI stabilization (or treating them as a deliberate separate catalog step) is strongly recommended.

---

## 5. Contract Compatibility Findings (`MEX-04` & `MEX-07`)

### 5.1 `MEX-04` — `rent-vs-buy-calc` (`src/engine/contracts/batch11_expansion_batch1.ts:261-302`)
| Aspect | Existing Contract | `MEX-04` Proposed Spec | Compatibility Verdict |
| :--- | :--- | :--- | :--- |
| **Input Schema** | 3 required fields: `monthlyRent` (`2200`), `monthlyMortgage` (`2600`), `yearsStaying` (`7`) | 20 fields (`homePrice`, `downPaymentPct`, `interestRate`, `loanTermYears`, `horizonYears`, `homeAppreciationPct`, `monthlyRent`, `rentGrowthPct`, `investmentReturnPct` marked `Required: Yes`, plus 11 optional/conditional) | **BREAKING** if new fields are `required: true` in `inputSchema` |
| **Return Object** | `{ totalRentPaid, totalMortgagePaid, estimatedEquity, financialDifference }` | `{ netBuyingAdvantageAtHorizon, verdict, breakEvenYear, buyerNetEquityAtHorizon, renterNetWealthAtHorizon, ... , yearlyComparison }` | **BREAKING** unless legacy aliases are preserved or callers migrate |
| **Oracle / Test Usage** | No entry in `financial_oracles.ts` or `test-suite.ts`; tested generically by `calculatorWorkspaceMassPhase4B.test.ts` | New `RVB-01`..`RVB-03` tests in `test-suite.ts` / Vitest | Safe to upgrade **if** schema & adapter rules below are followed |
| **Metadata / Localization** | Missing from `calculatorDetails.ts`, `ES_CALCULATOR_OVERRIDES`, `CUSTOM_UI_TOOL_IDS`, `PHASE4_NATIVE_WORKSPACE_IDS` | Must add all four | Required in Phase 2 |

**Root Cause of `MEX-04` Compatibility Trap:** `GLOVOTOOLS_MEX04_RENT_BUY_SPEC.md:106` proposes *"a thin compatibility adapter... if `CalculationExecutor.execute('rent-vs-buy-calc', { monthlyRent, monthlyMortgage, yearsStaying })` is called with the old 3-field payload"*. Because `CalculationExecutor.ts:72-74` runs `ValidationEngine.validateSchema` **before** `contract.validate()` or `contract.calculate()`, marking `homePrice`, `downPaymentPct`, `interestRate`, `loanTermYears`, `horizonYears`, `homeAppreciationPct`, `rentGrowthPct`, and `investmentReturnPct` as `required: true` in `inputSchema` **makes a legacy adapter unreachable** (`REQUIRED_FIELD_MISSING`).  
**Required Fix:** Either:
- **(Recommended)** Make the new `inputSchema.fields` `required: false` (with full defaults), detect legacy 3-field calls vs. full calls inside `contract.validate()` (requiring either `monthlyMortgage` + `yearsStaying` OR the full MEX-04 required set), compute via `rentVsBuyEngine.ts`, and include legacy key aliases (`totalRentPaid`, `totalMortgagePaid`, `estimatedEquity`, `financialDifference`) if legacy callers are supported; **OR**
- Explicitly treat `rent-vs-buy-calc` as an intentional breaking schema v2 upgrade (no legacy 3-field support) and update contract metadata cleanly.

### 5.2 `MEX-07` — `balloon-payment-calc` (`src/engine/contracts/batch4_financial.ts:312-349`)
| Aspect | Existing Contract | `MEX-07` Proposed Spec | Compatibility Verdict |
| :--- | :--- | :--- | :--- |
| **Input Schema** | `loanAmount` (`min: 1000`), `interestRate` (`min: 0.1`), `amortYears` (`required: true`, `min: 5, max: 40`), `balloonYear` (`min: 1, max: 20`) | Adds `repaymentType`, `paymentFrequency`, `includeRefinanceEstimate`, `refinanceRatePct`, `refinanceTermYears`; lowers `interestRate.min` to `0`, `loanAmount.min` to `100`, `amortYears` `1..50` (conditional), `balloonYear` `1..40` | **COMPATIBLE** with 3 mandatory schema adjustments |
| **Return Object** | `{ pmt, balloon, regularPaid }` (unrounded floats) | Adds `principalPaidBeforeBalloon`, `totalInterestPaid`, `totalLoanCost`, `totalPeriods`, `estimatedRefiMonthlyPayment`, `schedule` (rounded via `roundFinancial`) | **COMPATIBLE** (`pmt`, `balloon`, `regularPaid` preserved) |
| **Oracle (`financial_oracles.ts:152`)** | Tests `{ loanAmount: 250000, interestRate: 6.5, amortYears: 30, balloonYear: 7 }` expecting `228000 ± 5000` (`226040.61` passes) | Matches `BAL-01` (`balloon: 226040.61`) | **100% COMPATIBLE** |
| **Metadata / Localization** | Missing from `calculatorDetails.ts`, `ES_CALCULATOR_OVERRIDES`, `CUSTOM_UI_TOOL_IDS`, `PHASE4_NATIVE_WORKSPACE_IDS` | Must add all four | Required in Phase 2 |

**Specific Compatibility Constraints for `MEX-07`:**
1. `interestRate.min` in `inputSchema` MUST change from `0.1` to `0` (otherwise `CalculationExecutor.execute` rejects `BAL-04` at `0%` rate).
2. `amortYears` MUST be `required: false` in `inputSchema` and conditionally validated inside `contract.validate()` only when `(inputs.repaymentType ?? 'amortizing') === 'amortizing'`, and `calculateBalloonLoan()` must guard `amortYears ?? balloonYear` in the `'interest-only'` branch so `amortYears = undefined` never propagates `NaN`.
3. `balloonYear.max` must expand from `20` to `40` and `amortYears` from `[5, 40]` to `[1, 50]`.

---

## 6. Financial & Regulatory Verification Findings

All regulatory rules were independently verified against official publications via web search and tested mathematically:

| Module | Official Source Verified | Verification Outcome & Discrepancies / Gaps Found |
| :--- | :--- | :--- |
| **MEX-01 (FHA)** | **HUD Mortgagee Letter 2023-05** (`hud.gov`, effective March 20, 2023) | **VERIFIED:** UFMIP `1.75%`; `$726,200` cutoff; `>15yr` MIP (`0.50%`/`0.55%`/`0.70%`/`0.75%`); `<=15yr` MIP (`0.15%`/`0.40%`/`0.65%` including `<=78%` `0.15%` high-balance bracket); 11-year drop-off at initial LTV `<= 90%`; average scheduled base UPB method.<br>**Gaps/Notes:** (a) Spec should document that real FHA lender binders may truncate/round UFMIP to whole dollars (`±$1` vs exact `1.75%`), and that pre-May 31, 2009 Streamline/Section 247 exceptions are out of scope. (b) `downPaymentAmount` vs `downPaymentPct` must not conflict when switching modes. |
| **MEX-02 (VA)** | **VA Circular 26-23-06** (`va.gov`, active Apr 7, 2023 – Nov 14, 2031) | **VERIFIED:** Purchase `<5%` (`2.15%`/`3.30%`), `5%–<10%` (`1.50%`), `>=10%` (`1.25%`); IRRRL `0.50%` flat; Cash-Out `2.15%`/`3.30%`; Exempt `0.00%`.<br>**Defect Found in Spec:** `GLOVOTOOLS_MEX02_VA_SPEC.md:26` marks `homePrice` `Required: Yes` even for `'irrrl'` and `'cashout'`, yet Test Plan `VA-05` omits `homePrice`. `homePrice` MUST be conditional (`required: false` in schema, required only when `vaLoanPurpose === 'purchase'`). |
| **MEX-03 (USDA)** | **USDA 7 CFR § 3555 / HB-1-3555** (`rd.usda.gov`) | **VERIFIED:** `1.00%` upfront fee (`Base / (1 - f)` algebraic financing) and `0.35%` annual fee on average scheduled UPB for life of loan.<br>**Minor Note:** `calculateUsdaLoan()` should explicitly guard `fUp >= 1` defensively in pure TS even though schema caps at `10%`. |
| **MEX-04 (Rent vs. Buy)** | Standard institutional wealth-parity cashflow model | **VERIFIED:** Single liquid portfolio eliminates double-counting opportunity cost; tax deduction defaults `false` (sound post-TCJA).<br>**Ambiguities Found in Spec:** (a) Spec Section 2 notes say `"applied to current year home value"` while pseudocode & `RVB-01` apply property tax/maintenance to **beginning-of-year `HomeValue_{y-1}`** (end-of-year appreciation). Phase 2 must follow pseudocode (`HomeValue_{y-1}`). (b) Line 52 leaves `breakEvenYear` search bound ambiguous (`Math.max(horizonYears, 30)` vs `horizonYears`); must search strictly `1..horizonYears` so `RVB-02` reliably returns `null` when never reached within `horizonYears`. (c) Optional tax toggle ignores standard deduction & `$10k` SALT cap (must display disclaimer when enabled). |
| **MEX-05 (Canadian)** | **Interest Act (R.S.C., 1985, c. I-15) s. 6**, **FCAC** (`canada.ca`), **CMHC** (`cmhc-schl.gc.ca`) | **VERIFIED:** Semi-annual rate conversion `(1 + r_nom/2)^(2/k) - 1`; regular vs accelerated bi-weekly (`PMT_12 / 2`) & weekly (`PMT_12 / 4`); Dec 2024 CMHC `< $1.5M` insured cap, `4.00%`/`3.10%`/`2.80%` tiers, `+0.20%` 30-year surcharge.<br>**Gap Found:** Under Dec 2024 CMHC rules, 30-year insured amortizations require buyer eligibility (first-time buyer or new build); spec lacks an eligibility notice/toggle, and does not collect ON/QC/SK provincial sales tax (PST) on CMHC premiums (already noted in Section 6 limitations). |
| **MEX-06 (Jumbo)** | **FHFA 2025 & 2026 Conforming Loan Limits** (`fhfa.gov`, `freddiemac.com`) | **VERIFIED:** 2026 1–4 unit Baseline (`$832,750`, `$1,066,250`, `$1,288,800`, `$1,601,750`) and 150% High-Cost Ceilings (`$1,249,125`, `$1,599,375`, `$1,933,200`, `$2,402,625`), plus 2025 Baseline (`$806,500`) and Ceiling (`$1,209,750`).<br>**Internal Spec Mismatch:** Section 1 (`GLOVOTOOLS_MEX06_JUMBO_SPEC.md:12`) mentions *"modeling an optional second-lien/HELOC rate"*, but Sections 2 & 4 define zero inputs or formulas for a second lien (only `additionalDownNeededForConforming`). Remove second-lien prose from Section 1 or specify the optional fields explicitly before coding. |
| **MEX-07 (Balloon)** | Standard fixed-income & commercial/residential amortization math | **VERIFIED:** `BAL-01`–`BAL-04` exact, `0%` rate safe, IO balloon exact. Non-monthly frequencies use `APR / periodsPerYear` (disclose periodic compounding convention for bi-weekly/quarterly). |
| **MEX-08 (Land Loan)** | Configurable industry underwriting heuristics | **VERIFIED:** Lot-tier benchmarks (`65%` raw, `75%` improved, `80%` construction-ready) appropriately treated as advisory warnings rather than statutory blockers.<br>**Gaps Found:** (a) Spec lacks validation that `monthsUntilConstruction <= balloonYears * 12` when `hasBalloon === true`. (b) `LND-03` construction roll-in (`428,283.59 = 78,283.59 + 350,000`) assumes construction IO interest (`$14,875.00`) is paid out-of-pocket rather than rolled into the permanent loan—must be stated clearly in UI assumptions. |

---

## 7. Test Plan Verification Findings

Every single numeric reference test case in `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md` (`FHA-01`–`LND-04`, 30 cases) was **independently computed** via deterministic Node.js verification. No Phase 2 tests have been executed yet (`NOT EXECUTED (PENDING PHASE 2 IMPLEMENTATION)`).

### 7.1 Deterministic Math Audit Results
- **FHA (`FHA-01`–`FHA-04`):** `FHA-01` (`base: 386000`, `ufmip: 6755`, `total: 392755`, `mPI: 2482.48`, `y1Mip: 175.94`, `totalMo: 2658.42`), `FHA-02` (`mPI: 3741.22`, `yearlySchedule[11].monthlyMip: 0.00`), `FHA-03` (`0.75%`, `30yr`), `FHA-04` (`1000.00`) — **ALL MATCH TO `$0.00`**.
- **VA (`VA-01`–`VA-05`):** `VA-01` (`2449.76`), `VA-02` (`2477.34`), `VA-03` (`2398.20`), `VA-04` (`2312.47`), `VA-05` (`1750.00` / `351750.00`) — **ALL MATCH TO `$0.00`**.
- **USDA (`USDA-01`–`USDA-03`):** `USDA-01` (`303030.30`, `mPI: 1816.82`, `y1Fee: 87.85`, `totalMo: 1904.67`), `USDA-02` (`1798.65`), `USDA-03` (`1000.00`) — **ALL MATCH TO `$0.00`**.
- **Rent vs. Buy (`RVB-01`–`RVB-03`):** `RVB-01` (`breakEvenYear: 3`, Y1 `-23740.58`, Y3 `+4587.51`, Y10 `buyEq: 288777.53`, `port: 134710.34`, `adv: +154067.19`), `RVB-02` (`breakEvenYear: null`, Y15 `buyEq: 447459.65`, `port: 471135.33`, `adv: -23675.68`), `RVB-03` (`mPI: 0`, `initialCashRequiredBuy: 309000.00`) — **ALL MATCH TO `$0.00`**.
- **Canadian (`CA-01`–`CA-04`):** `CA-01` (`5.0625%`, `2908.02`, `442537.54`), `CA-02` (`1340.68`), `CA-03` (`1454.01`, `425841.49`, `21.50` / `559` periods, `interestSavedVsMonthly: 60435.86`), `CA-04` (`4.20%`, `15960.00`, `395960.00`) — **ALL MATCH TO `$0.00`**.
- **Jumbo (`JMB-01`–`JMB-03`):** `JMB-01` (`960000`, `832750`, `127250`, `6226.54`, `1281555.02`), `JMB-02` (`high-balance-conforming`), `JMB-03` (`conforming`) — **ALL MATCH TO `$0.00`**.
- **Balloon (`BAL-01`–`BAL-04`):** `BAL-01` (`1580.17`, `226040.61`, `108774.90`), `BAL-02` (`1354.17`, `250000.00`, `113750.00`), `BAL-03` (`4748.81`, `225908.81`, `108875.36`), `BAL-04` (`694.44`, `191666.67`, `0.00`) — **ALL MATCH TO `$0.00`**.
- **Land Loan (`LND-01`–`LND-03`):** `LND-01` (`97500`, `960.12`, `77438.06`, `37545.32`), `LND-02` (`0.00`, `75321.79`), `LND-03` (`1019.15`, `78283.59`, `14875.00`, `428283.59`, `2707.04`) — **ALL MATCH TO `$0.00`**.

### 7.2 Test Plan Gaps & Fixture Defects Requiring Correction
1. **Incomplete Negative/Partial Test Inputs:** Four test rows in `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md` omit required inputs that `CalculationExecutor` will reject with `REQUIRED_FIELD_MISSING` before reaching the intended assertion:
   - `VA-05` omits `homePrice` (valid only if `homePrice` is made conditional).
   - `CA-04` omits `nominalAnnualRatePct`, `termYears`, and `paymentFrequency`.
   - `BAL-05` omits `loanAmount` and `interestRate` (would trigger `REQUIRED_FIELD_MISSING` instead of `RANGE_OUT_OF_BOUNDS`).
   - `LND-04` omits `annualInterestRate`, `amortYears`, and `hasBalloon`.
2. **Missing Regression & Coverage Additions:** The test plan should explicitly include:
   - A `loan-mortgage` `LoanCalculator.tsx` `loanCurrency.test.tsx` regression assertion guaranteeing `$318,861.22` / `$568,861.22` parity.
   - A `calculatorWorkspaceMassPhase4B.test.ts` pass check across all 9 languages.
   - A `0%`-rate unit test for sibling `interest-only-loan-calc` when sharing `mortgageMath.ts`.
   - `MEX-04` test case with `includeTaxSavings: true` and `pmiRatePct > 0` (LTV > 80% PMI drop-off at 78% LTV).

---

## 8. Implementation Dependencies

1. **Shared Foundation (`src/engine/mortgage/mortgageMath.ts`):** Must be built first; zero dependencies outside `PrecisionEngine.ts`.
2. **Domain Engine Modules (`mortgagePrograms.ts`, `balloonLoanEngine.ts`, `rentVsBuyEngine.ts`, `landLoanEngine.ts`):** Depend on `mortgageMath.ts`.
3. **Hardcoded Catalog Count Tests (`src/engine/test-suite.ts:221`, `tests/stage22.regression.ts:93-94`):** Must be reconciled before adding `land-loan-calc` (`MEX-08`) or any optional catalog routes, because `4400`/`4375` assertions already lag the live `4404`/`4379` catalog.
4. **Contracts (`calculatorContracts.ts`, `batch4_financial.ts`, `batch11_expansion_batch1.ts`, `allContracts.ts`):** Must update schemas safely (`required: false` on conditional/program fields) and register `land-loan-calc`.
5. **UI & Shell Registries:** `LoanCalculator.tsx` (expanded modes), `BalloonLoanCalculator.tsx`, `RentVsBuyCalculator.tsx`, `LandLoanCalculator.tsx`, plus wiring in `CalculatorView.tsx`, `toolPageVariant.ts` (`PHASE4_NATIVE_WORKSPACE_IDS`), and `toolStatus.ts` (`CUSTOM_UI_TOOL_IDS`, `TESTED_PASSING_TOOL_IDS`).
6. **Documentation & 9-Language i18n:** `calculatorDetails.ts`, `translations.ts`, `esTranslations.ts` (`ES_UI_STRINGS`, `ES_CALCULATOR_OVERRIDES`), `ptTranslations.ts`, and `catalogLocalization.ts`.
7. **Zero External Dependencies / Zero Paid APIs:** Confirmed 100% deterministic client-side TypeScript; `package.json` requires zero new npm packages.

---

## 9. Global Architecture Gaps (18 Target Markets)

Evaluation across **US, CA, UK, AU, DE, FR, ES, DO, MX, BR, AR, CO, CL, PE, EC, PA, CR, UY**:

| Dimension | Current Codebase & Spec Coverage | Identified Global Architecture Gaps |
| :--- | :--- | :--- |
| **1. Country-Program Applicability** | • **US:** `MEX-01` (FHA), `MEX-02` (VA), `MEX-03` (USDA), `MEX-06` (Jumbo/FHFA).<br>• **CA:** `MEX-05` (semi-annual compounding + CMHC).<br>• **Global General:** `loan-mortgage` standard, `MEX-04` (Rent vs. Buy), `MEX-07` (Balloon), `MEX-08` (Land Loan). | • **UK & AU:** No Stamp Duty / LMI / offset-account modeling; AU fortnightly (`26/yr`) and UK monthly compounding work via `loan-mortgage` / `MEX-05`/`MEX-07` conventions, though labeled "Canadian".<br>• **DE, FR, ES (Eurozone):** Lack **APRC / TAE** effective-rate disclosure (`Directive 2014/17/EU`), French *taux d'usure* / *assurance emprunteur*, German *Tilgungsplan* (`Anfängliche Tilgung` % input), and Spanish *TAE* / *ITP-AJD* closing taxes.<br>• **LatAm (`MX, BR, AR, CO, CL, PE, DO, EC, PA, CR, UY`):** No inflation-indexed mortgage units (**Chile `UF`**, **Colombia `UVR`**, **Mexico `UDI` / `INFONAVIT VSM`**), **Brazil `SAC` vs `PRICE`** amortization toggle (`TR` correction), or high-inflation nominal rate presets (`AR`, `BR`, `CO`, `DO`). |
| **2. Currency Coverage (`CurrencyContext.tsx:32-51`)** | 18 currencies supported: `USD` (US, EC, PA), `CAD` (CA), `GBP` (UK), `AUD` (AU), `EUR` (DE, FR, ES), `DOP` (DO), `MXN` (MX), `BRL` (BR), `ARS` (AR), `COP` (CO), `CLP` (CL), `PEN` (PE). | **3 Target Countries Lack Native Currency Codes:**<br>• **Costa Rica (`CRC` — Colón):** Missing from `SUPPORTED_CURRENCIES`.<br>• **Uruguay (`UYU` — Peso Uruguayo):** Missing from `SUPPORTED_CURRENCIES`.<br>• **Panama (`PAB` — Balboa / `USD`):** `USD` is legal tender for mortgages, so `USD` works functionally, though `PAB` is absent.<br>• **Statutory Threshold Conflict:** Evaluating US FHA (`$726,200`), FHFA Jumbo (`$832,750`), or CA CMHC (`$1,500,000`) when global currency is `DOP`, `MXN`, `COP`, or `CLP` (e.g., `CLP 400,000` is ~$420 USD) breaks threshold comparisons unless UI displays explicit `USD`/`CAD` statutory labels and prevents silent currency-unit confusion. |
| **3. Number & Currency Formatting (`ResultFormatter.ts` vs `formatters.ts`)** | `ResultFormatter.ts:15,42,52,93` hardcodes `'en-US'` `Intl.NumberFormat` (asserted by `currency.test.ts` and `loanCurrency.test.tsx`). `src/i18n/formatters.ts` exists with `LOCALE_MAP` for `es-ES`, `fr-FR`, `de-DE`, `pt-BR`, etc., but is not wired into `ResultFormatter` or `LoanCalculator.tsx`. | Spanish (`ES`, LatAm), French, German, Italian, Polish, and Brazilian Portuguese users see US comma-decimal (`$1,580.17` / `€1,580.17`) rather than locale-native formatting (`1.580,17 €`), and `EUR` / `DOP` / LatAm symbols follow `en-US` Intl conventions (`DOP 1,580.17`). Must NOT change `ResultFormatter` without updating `currency.test.ts` and `loanCurrency.test.tsx`. |
| **4. 9-Language Localization (`translations.ts`, `esTranslations.ts`, `ptTranslations.ts`, `catalogLocalization.ts`)** | `SUPPORTED_LOCALES` covers `en, es, fr, de, it, ja, zh-CN, pl, pt-BR` (note: `LANGUAGE_DEFAULT_CURRENCIES` maps `es -> USD`, `pt -> BRL`). Only `en`, `es`, and `pt-BR` have full UI dictionaries (`translations.ts`, `esTranslations.ts`, `ptTranslations.ts`); `fr, de, it, ja, zh-CN, pl` rely heavily on `catalogLocalization.ts` term maps. | All new mode names, field labels, validation messages, `calculatorDetails.ts` sections, and `ES_CALCULATOR_OVERRIDES` entries (`rent-vs-buy-calc`, `balloon-payment-calc`, `land-loan-calc`) must be authored cleanly for `en` and `es` (and `pt-BR` / `catalogLocalization` `TERM_TRANSLATIONS` updated so `calculatorWorkspaceMassPhase4B.test.ts` passes across all 9 locales without untranslated English leaks). |

---

## 10. Critical & High-Priority Risks

| ID | Risk | Severity | Evidence / Source | Required Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | `LoanCalculator.tsx` vs. `loan-mortgage` `$0.02` rounding conflict breaks `loanCurrency.test.tsx` or `test-suite.ts` | **CRITICAL** | `LoanCalculator.tsx:88-95` vs `calculatorContracts.ts:438-440` vs `loanCurrency.test.tsx:62-64` | Keep `FormulaEngine.loanMonthlyPayment()` rounding for `loan-mortgage` standard contract output, while exposing unrounded `solvePeriodicPayment()` in `mortgageMath.ts` for `LoanCalculator.tsx` and schedule loops. |
| **R-02** | `ValidationEngine.validateSchema` runs before `contract.validate()` and rejects conditional/mode inputs (`MEX-01`–`08`, `VA-05`, `MEX-04`, `MEX-07`) | **CRITICAL** | `CalculationExecutor.ts:72-94`, `ValidationEngine.ts:201-250`, `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md:28` | Mark all conditional/program-specific fields `required: false` in `inputSchema.fields`; implement conditional validation in `contract.validate()`. |
| **R-03** | Hardcoded `4400` / `4375` catalog counts already failing `test-suite.ts` (`82/83`) and block `MEX-08` / SEO routes | **HIGH** | `src/engine/test-suite.ts:221`, `tests/stage22.regression.ts:93-94`, live `CALCULATORS.length = 4404` | Reconcile `test-suite.ts` and `stage22.regression.ts` count assertions dynamically (or update baseline cleanly in Phase 2) before registering `land-loan-calc`. |
| **R-04** | `rent-vs-buy-calc` (`MEX-04`) breaking schema change breaks legacy 3-field callers or fails `calculatorWorkspaceMassPhase4B.test.ts` | **HIGH** | `batch11_expansion_batch1.ts:261-302`, `MEX-04` Section 2 & 6 | Either implement optional schema fields + legacy 3-field validation/output adapter, or explicitly approve v2 schema replacement with valid schema defaults. |
| **R-05** | Unfixed `0%` rate `NaN` defect in `balloon-payment-calc` and sibling `interest-only-loan-calc` | **HIGH** | Live probe on `batch4_financial.ts:334-335,420` returned `NaN` | Centralize PMT and balance math in `mortgageMath.ts` with `r === 0` branches; lower `interestRate.min` to `0`; fix both contracts. |
| **R-06** | `MEX-06` internal spec contradiction (second-lien piggyback mentioned in Sec. 1, absent in Sec. 2/4) & `MEX-04` `breakEvenYear` / `HomeValue` timing ambiguity | **MEDIUM-HIGH** | `GLOVOTOOLS_MEX06_JUMBO_SPEC.md:12`, `GLOVOTOOLS_MEX04_RENT_BUY_SPEC.md:52,81,87` | Resolve specification ambiguities explicitly before coding `mortgagePrograms.ts` and `rentVsBuyEngine.ts`. |
| **R-07** | Incomplete negative/edge test payloads (`VA-05`, `CA-04`, `BAL-05`, `LND-04`) & missing `calculatorDetails` / `esTranslations` entries | **MEDIUM** | `GLOVOTOOLS_MORTGAGE_EXPANSION_TEST_PLAN.md:28,53,72,81`, `calculatorDetails.ts`, `esTranslations.ts` | Complete test payloads in Phase 2 test files; add `calculatorDetails.ts`, `ES_CALCULATOR_OVERRIDES`, and 9-locale coverage before merge. |

---

## 11. Recommended Implementation Sequence

1. **Step 0 — Pre-Implementation Cleanup & Baseline Reconciliation:**
   - Decide `MEX-04` contract strategy (legacy-compatible adapter with `required: false` vs. explicit v2 schema replacement) and resolve `MEX-06` Section 1 second-lien prose mismatch.
   - Reconcile pre-existing `4400` vs `4404` assertion failure in `src/engine/test-suite.ts:221` (and `tests/stage22.regression.ts:93-94`).
2. **Step 1 — Shared Math Core (`src/engine/mortgage/mortgageMath.ts`):**
   - Implement `solvePeriodicRate`, `solvePeriodicPayment` (0%-safe), `solveBalanceAfterPeriods`, `computeAverageScheduledBalanceForYear`, and full amortization schedule builder.
   - Unit-test against `0%` rate and `LoanCalculator` (`$318,861.22` / `$568,861.22`) compatibility.
3. **Step 2 — Balloon & Interest-Only Stabilization (`MEX-07` + sibling fix):**
   - Implement `src/engine/mortgage/balloonLoanEngine.ts`, fix `balloon-payment-calc` and `interest-only-loan-calc` (`0%` `NaN` fix, schema `min: 0`, `amortYears` conditional), add `BalloonLoanCalculator.tsx`, `calculatorDetails.ts`, `esTranslations.ts`, and `BAL-01`–`BAL-05` tests.
4. **Step 3 — `loan-mortgage` Program Extensions (`MEX-01`, `MEX-02`, `MEX-03`, `MEX-05`, `MEX-06`):**
   - Implement `src/engine/mortgage/mortgagePrograms.ts` with versioned regulatory tables (HUD ML 2023-05, VA Circular 26-23-06, USDA HB-1-3555, CMHC Dec 2024, FHFA 2025/2026).
   - Extend `loan-mortgage` contract (`required: false` for program fields; preserve default `'standard'` behavior) and upgrade `LoanCalculator.tsx` with program tabs (`Standard | FHA | VA | USDA | Canadian | Jumbo`).
   - Defer separate SEO catalog slugs (`/calculator/fha-loan-calc`, etc.) to a dedicated post-launch SEO batch unless explicitly requested.
5. **Step 4 — Rent vs. Buy Upgrade (`MEX-04`):**
   - Implement `src/engine/mortgage/rentVsBuyEngine.ts` (strictly `HomeValue_{y-1}` carry-cost timing, `1..horizonYears` break-even scan), upgrade `rent-vs-buy-calc`, build `RentVsBuyCalculator.tsx`, and wire `calculatorDetails.ts` + i18n.
6. **Step 5 — New Land Loan Tool (`MEX-08`):**
   - Implement `src/engine/mortgage/landLoanEngine.ts` (with `monthsUntilConstruction <= balloonYears * 12` check and out-of-pocket construction IO disclosure), register `land-loan-calc` in catalog + `ALL_REGISTERED_CONTRACTS` + `LandLoanCalculator.tsx` + `calculatorDetails.ts` + 9-language i18n.
7. **Step 6 — Verification Gate & Real-Browser QA:**
   - Run full Vitest suite (`155+` plus all new `MEX-01`–`08` tests), `src/engine/test-suite.ts`, `AuditRunner`, `npm run lint`, and `npm run build` (including `generate-sitemap.ts`), followed by desktop/mobile real-browser verification in `/en/` and `/es/` across light/dark themes and print/PDF outputs.

---

## 12. Final Readiness Decision

### 12.1 Per-Module Certification Matrix

| Module | Calculator | Classification | Mandatory Conditions Before / During Implementation |
| :--- | :--- | :--- | :--- |
| **MEX-01** | FHA Loan Calculator | **`APPROVED WITH CONDITIONS`** | Preserve `loan-mortgage` standard contract & `LoanCalculator.tsx` `$0.02` rounding parity; keep FHA inputs `required: false` in `inputSchema`; add `esTranslations` / `calculatorDetails`; defer or catalog-register optional SEO slug. |
| **MEX-02** | VA Loan Calculator | **`APPROVED WITH CONDITIONS`** | Same `loan-mortgage` schema preservation rules; fix `homePrice` to conditional (`required: false` for IRRRL/Cash-Out so `VA-05` passes). |
| **MEX-03** | USDA Loan Calculator | **`APPROVED WITH CONDITIONS`** | Same `loan-mortgage` schema preservation rules; add defensive `fUp < 1` guard in `calculateUsdaLoan()`. |
| **MEX-04** | Rent vs. Buy Calculator | **`APPROVED WITH CONDITIONS`** | Resolve breaking `rent-vs-buy-calc` schema vs. legacy 3-field adapter (`required: false` if adapter kept); lock `breakEvenYear` to `1..horizonYears` and `HomeValue_{y-1}` timing; add `calculatorDetails`, `ES_CALCULATOR_OVERRIDES`, and UI registrations. |
| **MEX-05** | Canadian Mortgage Calculator | **`APPROVED WITH CONDITIONS`** | Same `loan-mortgage` schema preservation rules; add CMHC 30-yr eligibility notice (first-time buyer/new build) and complete `CA-04` test fixture inputs. |
| **MEX-06** | Jumbo Mortgage Calculator | **`APPROVED WITH CONDITIONS`** | Same `loan-mortgage` schema preservation rules; reconcile Section 1 second-lien/HELOC prose mismatch against Sections 2/4 schema; keep `customConformingLimit` `required: false`. |
| **MEX-07** | Balloon Loan Calculator | **`APPROVED WITH CONDITIONS`** | Lower `interestRate.min` to `0`, raise `balloonYear.max` to `40`, make `amortYears` `required: false` in schema (guard in IO branch), preserve `{ pmt, balloon, regularPaid }` keys, fix sibling `interest-only-loan-calc` `0%` bug, complete `BAL-05` fixture, add `calculatorDetails`/i18n/UI registrations. |
| **MEX-08** | Land Loan Calculator | **`APPROVED WITH CONDITIONS`** | Reconcile hardcoded `4400`/`4375` catalog count assertions (`test-suite.ts:221`, `stage22.regression.ts:93`); make conditional roll-in/DP fields `required: false`; validate `monthsUntilConstruction <= balloonYears * 12`; disclose out-of-pocket construction IO; complete `LND-04` fixture and full 9-language catalog registration. |

### 12.2 Overall Phase 2 Gate Decision

**DECISION: `CONDITIONAL GO`**

No mathematical, regulatory, or licensing blockers prevent implementing `MEX-01` through `MEX-08`. All 8 specifications are 100% client-side deterministic TypeScript, require zero new packages or paid APIs, and produced exact agreement across all 30 independently computed reference test cases. Phase 2 implementation is authorized **on condition that** Step 0 schema/contract/count reconciliations and the per-module conditions above are applied strictly as engineered constraints.

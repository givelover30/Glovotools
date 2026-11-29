# GLOVOTOOLS — GAP-01 DISCOVERY
## Existing Functionality Discovery Report (Verified Live-Source Audit)

> **Status**: Read-only specification correction — no source files modified.  
> **Scope**: Authoritative live-code inspection of reusable calculation engines, contracts, UI primitives, routing, localization, and test infrastructure for **GAP-01 (`mortgage-affordability-wizard`)**.

---

### 1. Executive Summary
GLOVOTOOLS currently registers **27 mortgage-related calculator entries** backed by **24 distinct mathematical calculation engines** across US conventional, FHA, VA, USDA, Jumbo, Canadian, refinance, extra-payment, HELOC, reverse mortgage, DTI, and professional real estate tools. However, live-source inspection confirms **no existing tool or engine computes reverse home affordability** (maximum affordable loan amount and maximum purchase price from buyer income, debts, down payment, property taxes, insurance, HOA, and mortgage insurance/program rules) or guides prospective buyers through a multi-stage affordability and qualification workflow.

Additionally, prior GAP-01 notes overstated or mischaracterized several existing capabilities (for example, `FormulaEngine.loanPayment` return signature, `EngineCalculatorView` suitability for multi-step conditional UI, and `I18nContext` 9-language fallback behavior). This document records the verified capabilities, exact signatures, reuse decisions, and constraints observed directly in the repository.

---

### 2. Verified Existing Capabilities Inventory

#### 2.1 Core Mathematical & Amortization Primitives
1. **`MortgageMath` (`src/engine/mortgage/mortgageMath.ts`)**
   - **Classification**: **Existing & Directly Reusable (Primary P&I Primitive)**.
   - **Verified Signatures**:
     - `MortgageMath.solvePeriodicRate(annualRatePct: number, compounding: CompoundingFrequency = 'monthly', paymentsPerYear = 12): number` (`lines 43–66`) — returns unrounded periodic rate; explicitly handles `annualRatePct <= 0` returning `0`.
     - `MortgageMath.solvePeriodicPayment(principal: number, periodicRate: number, totalPeriods: number): number` (`lines 72–96`) — returns **unrounded full-precision** monthly P&I payment; handles `principal === 0 || totalPeriods === 0` returning `0`, and `periodicRate === 0` returning `principal / totalPeriods`; throws `MortgageMathError` on negative or non-finite inputs.
   - **Why Prefer Over `FormulaEngine.loanPayment` Inside Reverse Solver**: Because `solvePeriodicPayment` returns full unrounded floating-point precision, it preserves strict continuity and monotonicity during iterative/bisection reverse solving without 2-decimal rounding stair-step artifacts.

2. **`FormulaEngine.loanPayment` & `FormulaEngine.loanMonthlyPayment` (`src/engine/FormulaEngine.ts:435–449`)**
   - **Classification**: **Existing; Secondary Parity Reference Only (Not Suitable Inside Reverse-Solver Loop)**.
   - **Verified Signatures**:
     - `FormulaEngine.loanPayment(principal: number, annualRatePct: number, years: number): { monthlyPayment: number }` (`lines 435–439`).
     - `FormulaEngine.loanMonthlyPayment(principal: number, annualRatePct: number, totalMonths: number): number` (`lines 441–449`).
   - **Correction to Prior Discovery**: `FormulaEngine.loanPayment` returns **only** `{ monthlyPayment: number }` — it does **not** return `totalPayment` or `totalInterest`, nor does it compute taxes, insurance, PMI, or HOA. Furthermore, `loanMonthlyPayment` calls `PrecisionEngine.roundFinancial(payment)` (`line 448`), which introduces 2-decimal quantization discontinuities if called inside a numerical root/bisection solver.

3. **`PrecisionEngine` (`src/engine/PrecisionEngine.ts:1–68`)**
   - **Classification**: **Existing & Reusable for Final Output Formatting/Rounding**.
   - **Verified Methods**:
     - `PrecisionEngine.isValidNumber(value: unknown): value is number` — checks `typeof value === 'number' && Number.isFinite(value) && !Number.isNaN(value)`.
     - `PrecisionEngine.roundTo(value: number, decimals: number): number` — `Math.round((value + Number.EPSILON) * factor) / factor`.
     - `PrecisionEngine.roundFinancial(value: number): number` — delegates to `roundTo(value, 2)`.
     - `PrecisionEngine.clean(value: number): number` — strips IEEE-754 noise via `Number(Math.round(Number(value + 'e+12')) + 'e-12')`. *Verified caveat*: `clean()` returns `NaN` for values already stringified in JS scientific notation (`|x| < 1e-6`), so it should only be applied to currency/rate magnitudes well above `1e-6` or guarded before use.

4. **`ValidationEngine` & `CalculationExecutor` (`src/engine/ValidationEngine.ts`, `src/engine/CalculationExecutor.ts`)**
   - **Classification**: **Existing & Reusable**.
   - **Verified Behavior**:
     - `CalculationExecutor.executeContract` (`lines 39–132`) automatically intercepts `NaN`/`Infinity` values across all `rawInputs`, runs `ValidationEngine.validateSchema(contract.inputSchema, rawInputs)`, then runs `contract.validate(inputs)` if schema validation passed, and wraps `contract.calculate` and `contract.formatResult`.
     - `ValidationEngine.validateSchema` (`lines 206–254`) skips optional empty fields and validates `required`, `min`, `max`, `integer`, `percentage`, and numeric type checks.

5. **`ResultFormatter` (`src/engine/ResultFormatter.ts:1–96`)**
   - **Classification**: **Existing & Reusable**.
   - **Verified Behavior**: Formats currency via `Intl.NumberFormat('en-US', { style: 'currency', currency })` using `activeCurrency`, percentages, and decimals. Note: custom React UI components typically consume `useCurrency().formatCurrency` from `src/i18n/CurrencyContext.tsx`, while `CalculationContract.formatResult` uses `ResultFormatter.formatCurrency` (after `EngineCalculatorView` or callers call `ResultFormatter.setActiveCurrency`).

---

#### 2.2 Existing DTI & Specialized Mortgage Engines

1. **Debt-to-Income Calculator (`debt-to-income-calc`, `src/engine/contracts/batch4_financial.ts:110–149`)**
   - **Classification**: **Existing — Insufficient for GAP-01 (Reference Only)**.
   - **Verified Behavior & Gaps**:
     - Inputs: `monthlyIncome` (`min: 500`, default `7500`), `mortgageRent` (`min: 0`, default `1800`), `otherDebts` (`min: 0`, default `600`).
     - `validate: () => []` — contains **no** zero-income guard inside `calculate` if invoked directly bypassing `CalculationExecutor`.
     - Computes only forward ratios: `frontEnd = (mortgageRent / monthlyIncome) * 100` and `backEnd = ((mortgageRent + otherDebts) / monthlyIncome) * 100`.
     - Hardcodes English status strings (`'Favorable (Under 36%)'`, `'Moderate (36% - 43%)'`, `'High Risk (Above 43%)'`) directly inside `calculate()`.
     - **Missing**: No reverse affordability calculation, no PITI/PMI/HOA decomposition, no program-specific ratios (FHA/VA/USDA), no down payment or cash-at-closing model.

2. **Standard Mortgage Contract (`loan-mortgage`, `src/engine/contracts/calculatorContracts.ts:410–456`) & Custom Component (`src/components/calculators/LoanCalculator.tsx`)**
   - **Classification**: **Existing — Link Target & UI Pattern Reference (Not Directly Reusable as Engine)**.
   - **Verified Gaps**: `LoanCalculator.tsx` calculates forward P&I amortization (with optional simple flat dollar down payment subtracted from loan amount and optional flat monthly tax/insurance escrow). It uses hardcoded English labels rather than `useTranslation()`.

3. **Specialized Government & Conforming Engines (`src/engine/mortgage/`)**
   - **FHA (`MortgageFhaEngine` in `mortgageFhaEngine.ts` + `mortgageRegulatoryData.ts`)**:
     - Implements UFMIP (`1.75%`, `FHA_REGULATORY_DATA_2023`, effective `2023-03-20`, standard threshold `$726,200`), `lookupFhaAnnualMipPct(baseLoanAmount, initialLtvPct, loanTermYears, mipThresholdAmount)` returning `0.15%–0.75%` based on term (`<=15` vs `>15`), LTV tiers (`78%`, `90%`, `95%`), and balance threshold, plus `11_years` vs `life_of_loan` MIP duration (`initialLtvPct <= 90`).
     - Uses Year-1 average base balance over 12 months for `year1MonthlyMip`.
   - **VA (`MortgageVaEngine` in `mortgageVaEngine.ts`)**:
     - Implements `MortgageVaEngine.lookupFundingFeePct(purpose, usage, downPaymentPct, isExempt)` (`0%` exempt; `1.25%` for `>=10%` down; `1.50%` for `>=5%` down; `2.15%` first / `3.30%` subsequent for `<5%` down), `monthlyPmi: 0`, and optional financing of the funding fee. Explicitly guards `downPaymentPct = input.homePrice > 0 ? (downPaymentAmount / input.homePrice) * 100 : 0` (`line 60`) against division by zero.
   - **USDA (`MortgageUsdaEngine` in `mortgageUsdaEngine.ts`)**:
     - Implements upfront guarantee fee financed via gross-up `totalLoan = baseLoan / (1 - fUp)` (`line 51–53`, default `1.0%`) and Year-1 monthly annual fee (`0.35%` default) on average scheduled balance.
   - **Jumbo & FHFA Conforming Limits (`MortgageJumboEngine` in `mortgageJumboEngine.ts`)**:
     - Exports `FHFA_CONFORMING_LIMITS` for `2025` (`$806,500` baseline / `$1,209,750` high-cost 1-unit) and `2026` (`$832,750` baseline / `$1,249,125` high-cost 1-unit, plus 2–4 unit tiers) — US USD (`$`) statutory limits only.
     - **Reuse Value for GAP-01**: Directly reusable for optional Conventional vs. High-Balance Conforming vs. Jumbo loan classification warning when solved affordable loan exceeds FHFA conforming limits in USD.
   - **Location Tax/Insurance Lookup & Currency Behavior**:
     - Live-source inspection confirms **no county, ZIP, or state property-tax or homeowners-insurance lookup dataset/API exists** in the codebase; all existing mortgage contracts accept manually entered estimates.
     - `CurrencyContext` (`src/i18n/CurrencyContext.tsx`) formats currency symbols/codes for display only and does **not** perform FX conversion or adjust US regulatory thresholds (`$726,200` FHA / `$832,750` FHFA).

---

#### 2.3 UI Framework, Routing, Registration & Localization Architecture

1. **Workspace Dispatch (`src/components/CalculatorView.tsx`)**
   - **Verified Mechanism**: Tools with custom UIs are explicitly matched in `switch (calculator.id)` (`lines 238–701`) using `React.lazy(...)` imports (e.g., `loan-mortgage` -> `<LoanCalculator />`, `advanced-mortgage-refinance-calc` -> `<AdvancedRefinanceCalculator />`). Unmatched IDs fall through to `<EngineCalculatorView calculator={calculator} />` (`line 700`).
   - **Why `EngineCalculatorView` Cannot Host GAP-01**: `EngineCalculatorView.tsx` renders a single flat list of `contract.inputSchema.fields` with no multi-step stage progression, no conditional field visibility (e.g., hiding PMI rate when VA/USDA or LTV <= 80%, toggling annual vs. monthly income or `%` vs. `$` down payment), and no live scenario adjustment controls in the results view. Furthermore, `EngineCalculatorView` translates labels only via `translateTerm(..., language)` from `src/i18n/esTranslations.ts`.
   - **Layout Flag (`src/components/calculator/toolPageVariant.ts`)**: Custom Phase 4+ workspaces must add their tool ID to `PHASE4_NATIVE_WORKSPACE_IDS` so `bareWorkspace` renders cleanly without double outer cards.

2. **Contract, Catalog & Status Registration Touchpoints**
   - `src/engine/contracts/allContracts.ts`: Aggregates all `CalculationContract[]` into `ALL_REGISTERED_CONTRACTS`.
   - `src/data/calculators.ts` + `src/data/catalog/*`: Aggregates `CalculatorMeta[]` into `CALCULATORS` (category `'financial'`, subcategoryId `'loans-mortgages'`).
   - `src/data/calculatorDetails.ts`: Stores methodology, formula LaTeX, worked examples, assumptions, limitations, disclaimer, and FAQs rendered below the interactive workspace by `CalculatorPageLayout`.
   - `src/engine/toolStatus.ts`: Tracks `CUSTOM_UI_TOOL_IDS` (`line 40+`) and `TESTED_PASSING_TOOL_IDS` (`line 258+`).

3. **Localization Architecture (`src/i18n/`)**
   - **9 Supported UI Locales (`src/i18n/translations.ts:13–23`)**: `en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl` (`TRANSLATIONS['zh-CN'] = TRANSLATIONS.zh`).
   - **Critical Verified Limitation (`src/i18n/translations.ts:554–565`)**: If any key in `TRANSLATIONS[lang]` is missing or empty, `translations.ts` fills it at module load from `TRANSLATIONS.es[k] || TRANSLATIONS.en[k]`. Likewise, `getLocalizedTool` (`src/i18n/catalogLocalization.ts:296–352`) relies on `tool.<id>.title` and `tool.<id>.desc` keys in `TRANSLATIONS` (or falls back to basic English-word replacement via `TERM_TRANSLATIONS`).
   - **Implication**: Unlike `LoanCalculator.tsx` (which hardcodes English), GAP-01 **must** define explicit native translations in all 9 languages for every wizard field, option, warning, educational disclaimer, and catalog entry so non-English locales never fall back to Spanish or English.

---

### 3. Summary of Reuse vs. New Construction

| Capability | Decision | Source Reference | Notes / Constraints |
| :--- | :--- | :--- | :--- |
| Periodic rate & unrounded P&I formula | **Reuse** | `src/engine/mortgage/mortgageMath.ts` | Use `solvePeriodicRate` and `solvePeriodicPayment` inside solver. |
| 2-decimal output rounding | **Reuse** | `src/engine/PrecisionEngine.ts` | Use `roundFinancial` on output fields only; do not round inside bisection. |
| Input validation & executor pipeline | **Reuse** | `src/engine/ValidationEngine.ts`, `CalculationExecutor.ts` | Enforce schema + custom cross-field `validate()` rules. |
| FHA/VA/USDA regulatory fee/MIP rules | **Reuse** | `mortgageRegulatoryData.ts`, `mortgageVaEngine.ts`, `mortgageFhaEngine.ts`, `mortgageUsdaEngine.ts` | Reuse lookup functions & parameters; cite effective dates & update obligation. |
| Conforming / Jumbo threshold detection | **Reuse** | `FHFA_CONFORMING_LIMITS` in `mortgageJumboEngine.ts` | Surface advisory badge if Conventional loan exceeds 2025/2026 FHFA limit. |
| Affordability reverse-solver & DTI budget engine | **Build New** | Proposed `mortgageAffordabilityEngine.ts` | No existing engine performs constrained reverse purchase-price solving. |
| Multi-step guided wizard UI | **Build New** | Proposed `MortgageAffordabilityWizard.tsx` | Reuse `ToolInputPanel`, `ToolResultsPanel`, `ToolMetricTile`, `ToolBreakdownList`, `ToolFieldGroup` primitives. |
| Full 9-language UI + catalog strings | **Build New** | `src/i18n/translations.ts` (+ modular translation map) | Must provide all 9 locales explicitly to avoid Spanish/English fallback. |

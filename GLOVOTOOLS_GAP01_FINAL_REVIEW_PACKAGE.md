# GLOVOTOOLS — GAP-01 FINAL REVIEW PACKAGE
# Complete Corrected Specifications & Readiness Review for Home Affordability & Qualification Wizard

> **Package Scope**: Verbatim combined archive of all five corrected GAP-01 specification documents and the three GAP-01 readiness/feasibility correction reports.  
> **Status**: Read-only specification review package — no application source code modified; implementation not yet authorized.

## Table of Contents
1. [Document 1: Existing Functionality Discovery](#document-1-existing-functionality-discovery) (`GLOVOTOOLS_GAP01_EXISTING_FUNCTIONALITY_DISCOVERY.md`)
2. [Document 2: Product Requirements](#document-2-product-requirements) (`GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`)
3. [Document 3: Technical Architecture](#document-3-technical-architecture) (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`)
4. [Document 4: UX Screen Specification](#document-4-ux-screen-specification) (`GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`)
5. [Document 5: Implementation and Test Plan](#document-5-implementation-and-test-plan) (`GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`)
6. [Document 6: Specification Correction Report](#document-6-specification-correction-report) (`GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md`)
7. [Document 7: Final Readiness Correction Report](#document-7-final-readiness-correction-report) (`GLOVOTOOLS_GAP01_FINAL_READINESS_CORRECTION_REPORT.md`)
8. [Document 8: Final Fixed-Cost Feasibility Correction Report](#document-8-final-fixed-cost-feasibility-correction-report) (`GLOVOTOOLS_GAP01_FINAL_FIXED_COST_FEASIBILITY_CORRECTION_REPORT.md`)

---

## DOCUMENT 1: EXISTING FUNCTIONALITY DISCOVERY
*Source file: `GLOVOTOOLS_GAP01_EXISTING_FUNCTIONALITY_DISCOVERY.md`*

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

---


## DOCUMENT 2: PRODUCT REQUIREMENTS
*Source file: `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`*

# GLOVOTOOLS — GAP-01 PRODUCT REQUIREMENTS
## Home Affordability & Qualification Wizard Product Specification

> **Status**: Read-only specification correction — implementation not yet authorized.  
> **Target Tool ID**: `mortgage-affordability-wizard` (Category: `financial`, Subcategory: `loans-mortgages`).

---

### 1. Objectives & Product Scope
GAP-01 introduces a dedicated, client-side **Home Affordability & Qualification Wizard** (`mortgage-affordability-wizard`) to close the #1 functional gap identified in the GLOVOTOOLS Mortgage Suite Audit.

- **Initial MVP Jurisdiction & Base Currency**: Designed for **United States (`US`) residential mortgages** denominated in **USD (`$`)** (monthly compounding, US PITI + HOA + Conventional PMI / FHA / VA / USDA structures). US regulatory thresholds (`FHA_REGULATORY_DATA_2023`, `FHFA_CONFORMING_LIMITS`) apply strictly to USD US loans; if a user selects a non-USD currency via the global currency switcher, formatting updates for display only and US USD statutory thresholds are suppressed or explicitly labeled as USD-only benchmarks.

Prospective buyers will be guided across six structured stages (Stages A–F) to answer three core questions:
1. **How much home can I afford under my chosen budget or target DTI ratio?** (Maximum affordable purchase price, maximum loan amount, and cash-constrained ceiling if cash reserves are provided.)
2. **What is the full estimated monthly housing commitment?** (Principal & interest, property taxes, homeowners insurance, HOA dues, and applicable PMI/MIP/USDA annual fee.)
3. **How do my debt ratios and loan assumptions compare against common educational benchmarks and configurable program assumptions?** (Conventional, FHA, VA, and USDA educational comparison without claiming underwriting approval.)

---

### 2. User Journey Stages (Stages A–F)

#### Stage A — Buyer Financial Profile
- **Income Input**: Gross household income entered in either **Annual** or **Monthly** mode (automatically normalized to Gross Monthly Income $I_{\text{gross}}$), plus optional secondary/co-borrower monthly gross income.
- **Recurring Monthly Debt Obligations**: Itemized or combined recurring non-housing monthly debt payments: auto loans, student loans, minimum credit card payments, and other installment/recurring obligations (alimony/child support/personal loans), summed into $D_{\text{other}}$.
- **Down Payment & Available Cash**:
  - Down payment mode toggle: **Percentage (`%`)** of purchase price or **Fixed Cash Amount (`$`)**.
  - Optional **Total Cash Available for Closing** (to evaluate whether available cash caps purchase price below the income/DTI ceiling) and optional **Estimated Closing Cost Rate (`%`)** or fixed amount.

#### Stage B — Property & Purchase Expenses
- **Manual Property Expense Estimates (MVP Scope)**: GAP-01 MVP does **not** perform automatic county, ZIP, or state tax/insurance lookups. Property taxes and homeowners insurance are **manually entered user estimates** pre-filled with editable illustrative US defaults.
- **Property Taxes**: Annual property tax entered either as an **Annual Effective Rate (`%` of purchase price)** (price-dependent, default `1.20%`) or a **Fixed Annual Dollar Amount (`$`)**.
- **Homeowners Insurance**: Entered either as a **Fixed Annual Dollar Amount (`$`)** (default `$1,500/yr`) or an **Annual Rate (`%` of purchase price)**.
- **HOA / Condo Dues**: Monthly HOA fee (`$/mo`, default `$0`).
- **Property Unit Count (Advisory)**: Optional `1–4` units selector (used solely for US USD FHFA Conforming vs. High-Balance vs. Jumbo advisory classification via `FHFA_CONFORMING_LIMITS`).

#### Stage C — Loan Program & Mortgage Assumptions
- **Loan Program Selection**:
  - `conventional` (default)
  - `fha`
  - `va`
  - `usda`
- **Core Loan Terms**:
  - **Annual Mortgage Interest Rate (Note Rate %)**: Default `6.50%`, supports `0%` boundary. Calculated from the mortgage note rate (not Truth-in-Lending APR, which incorporates financed fees/points/MI).
  - **Loan Term**: Years (`15`, `20`, `30`, or `10–40` configurable; default `30`).
- **Program-Specific & Configurable Down-Payment Assumptions** (conditionally displayed based on selected program):
  - **Configurable Educational Down-Payment Assumption**: Conventional (`3.0%` illustrative default) and FHA (`3.5%` illustrative default) minimum down-payment floors are **configurable educational assumptions** — not universal qualification rules. Users may adjust or disable this assumption (e.g., to `0%` for down-payment assistance or custom scenarios), and UI copy explicitly notes eligibility limitations (e.g., Conventional `3%` down generally applies only to eligible 1-unit primary-residence/first-time or income-qualified programs, while repeat/multi-unit/jumbo loans typically require `5%–25%+`; FHA `3.5%` generally requires FICO `>= 580`, whereas `500–579` typically requires `10%`).
  - **Conventional**: Annual PMI rate (`%`, default `0.55%` when LTV > 80%; waived automatically when LTV <= 80%), plus optional FHFA limit tier (`baseline` vs `high-cost`) for USD Jumbo threshold notice.
  - **FHA**: Finance UFMIP (`1.75%`, default `true`), MIP threshold tier (`standard` `$726,200` USD or custom), configurable minimum down-payment assumption (`3.5%` default).
  - **VA**: Usage (`first` vs `subsequent`), funding fee exemption (`isFundingFeeExempt`), finance funding fee (default `true`).
  - **USDA**: Upfront guarantee fee (`1.00%` default, financed via gross-up), annual fee (`0.35%` default).
- **DTI Target Mode**:
  - **Preset Benchmarks**:
    - *Conservative Educational (28% / 36%)*
    - *Program Guideline Preset* (auto-populates program reference benchmarks: Conventional `28% / 36%` or `28% / 45%` flexible, FHA `31% / 43%`, VA `41%` back-end only, USDA `29% / 41%`)
    - *Custom Target Ratios* (user-editable front-end % and back-end %, plus toggle to enforce or ignore front-end cap).

#### Stage D — Affordability Analysis (Live Computation Summary)
- Displays **Estimated Maximum Affordable Purchase Price ($P_{\max}$)** and **Estimated Maximum Base & Total Loan Amount ($L_{\max}$)** — OR an explicit **No Feasible Purchase (`$0.00` Sentinel)** warning card when `feasiblePurchasePrice === false` (debt-exhausted or fixed housing costs exceeding budget), OR an explicit *Upper Bound Exceeded* notice if affordability exceeds the `$100,000,000` solver ceiling (never displaying `$100M` as a solved maximum).
- Displays the **Limiting Factor** (`Front-End DTI Cap`, `Back-End DTI Cap`, `Educational Down-Payment Assumption Cap`, `Available Cash Cap`, `Debt-Exhausted`, `Fixed Costs Exceed Housing Budget`, or `Solver Upper-Bound Exceeded`).
- Displays **Maximum Allowable Monthly Housing Budget ($H_{\max}$)** **separately** from **Estimated Total Monthly Housing Payment ($H(P_{\max})$)** (showing `Monthly Budget Headroom` when $H(P_{\max}) < H_{\max}$, or explicit **`Fixed-Cost Budget Overage` (`$H(0) - H_{\max}$`)** whenever `feasiblePurchasePrice === false` and non-loan fixed costs exceed the monthly budget), alongside the full monthly payment breakdown (Principal & Interest, Property Taxes, Homeowners Insurance, PMI/MIP/Annual Fee, HOA Dues).
- Displays **Estimated Cash Required at Closing** (Down Payment + Closing Costs + Non-Financed Upfront Program Fee, if applicable) and compares it against Available Cash if entered.

#### Stage E — Qualification & Benchmark Assessment
- **DTI Visual Gauges**: Front-End Housing Ratio ($\text{DTI}_{\text{front}}$) and Back-End Total Debt Ratio ($\text{DTI}_{\text{back}}$) plotted against the selected benchmark thresholds.
- **Educational Classification** (clearly labeled as *Estimated Benchmark Status — Not Underwriting Approval*):
  - `Within Conservative Benchmark` (feasible purchase price; Front-End <= target & Back-End <= 36%)
  - `Within Extended / Program Benchmark` (feasible purchase price; 36% < Back-End <= program/custom limit)
  - `No Feasible Purchase — Debt-Exhausted` (`maxHousingBudget <= 0` because existing monthly debts equal or exceed the back-end DTI limit)
  - `No Feasible Purchase — Fixed Costs Exceed Budget` (`H(0) > maxHousingBudget` because fixed property taxes, homeowners insurance, and HOA dues exceed the allowable monthly housing budget even at a `$0` loan)
  - `Exceeds Target Benchmark` (feasible or constrained scenarios where solved/existing ratios exceed benchmark thresholds)
- **Program Indicators & Eligibility Limitations**:
  - Conventional PMI trigger indicator (`LTV <= 80%` PMI-free vs `LTV > 80%` PMI active), configurable `3%` down-payment assumption eligibility note (1-unit primary/first-time or income-qualified limits), and US USD FHFA Conforming vs. High-Balance vs. Jumbo advisory flag.
  - FHA configurable `3.5%` down-payment assumption check (noting FICO >= 580 eligibility vs 10% below 580), UFMIP inclusion, and `11-year` vs `life-of-loan` MIP indicator.
  - VA `0%` down payment assumption (subject to eligible military service/entitlement and VA residual income verification), funding fee tier lookup, and no-monthly-PMI indicator.
  - USDA `0%` down payment assumption and guarantee/annual fee notice (subject to USDA rural property eligibility and household income limits).

#### Stage F — Results, What-If Scenarios & Recommendations
- **Interactive "What-If" Scenario Adjustments**: Live sliders/quick-toggles right on the results screen for **Annual Mortgage Interest Rate ($\pm 1\%$)**, **Down Payment**, **Target DTI Preset**, and **Monthly Debt Reduction** showing instant delta on Maximum Purchase Price and Estimated Monthly Housing Payment.
- **Recommended Comfort Range**: Presents a prudent price comparison where **Conservative Comfort Purchase Price ($P_{\text{comfort}}$)** is solved by **re-running the affordability solver at `85%` of `maxHousingBudget` ($0.85 \times H_{\max}$)** — never by taking $0.85 \times P_{\max}$ or equating monthly budget with purchase price — alongside **Target Budget ($100\%$ of $H_{\max}$)**.
- **Cross-Tool Deep Links**: Direct navigation to existing GLOVOTOOLS calculators (`loan-mortgage`, `fha-mortgage-calc`, `va-mortgage-calc`, `usda-mortgage-calc`, `jumbo-mortgage-calc`, `debt-to-income-calc`, `extra-payment-mortgage-calc`).
- **Print & Copy Support**: Clean print summary and clipboard export aligned with GLOVOTOOLS `ToolResultsPanel`.

---

### 3. Qualification, Mathematical & Regulatory Safeguards (Mandatory)

To prevent misleading financial guidance and maintain audit compliance, GAP-01 **must** enforce the following safeguards:

1. **Strict Separation of Ratio Sources**:
   - The UI and documentation must explicitly distinguish between:
     - **(a) User-Selected Target Ratios**: Custom front-end / back-end limits entered or overridden by the user.
     - **(b) General Educational Rules of Thumb**: E.g., the classic `28% / 36%` conventional budgeting rule and `43%` Qualified Mortgage reference benchmark.
     - **(c) Program-Specific Guideline Benchmarks**: FHA (`31% / 43%` standard automated/manual reference, up to higher ratios only with compensating factors), VA (`41%` back-end DTI benchmark + residual income requirement not modeled here), USDA (`29% / 41%` standard guideline).
2. **Explicit Non-Underwriting & Non-Pre-Approval Disclaimer**:
   - Every Stage E and Stage F screen and printable summary must display a prominent educational notice stating:
     - Results are **mathematical estimates for educational budgeting only** and **do not constitute lender pre-qualification, pre-approval, credit underwriting, or a loan commitment**.
     - Actual lender qualification depends on credit score, verified tax returns/W-2s, compensating factors, residual income (especially VA), automated underwriting systems (DU/LP/TOTAL), local property/HOA assessments, and USDA geographic/household income caps.
3. **Regulatory Data Versioning & Maintenance Requirements**:
   - Any hardcoded program thresholds reused or referenced by GAP-01 must store **explicit regulatory metadata** (`effectiveDate`, `source`, `versionYear`) following `src/engine/mortgage/mortgageRegulatoryData.ts` (`FHA_REGULATORY_DATA_2023`, effective `2023-03-20`) and `src/engine/mortgage/mortgageJumboEngine.ts` (`FHFA_CONFORMING_LIMITS` for `2025` and `2026`).
   - Specifically:
     - FHA UFMIP (`1.75%`), annual MIP tiers, and `$726,200` USD balance threshold must cite HUD Mortgagee Letter 2023-05 / HUD Handbook 4000.1.
     - FHFA conforming limits (`$832,750` / `$1,249,125` USD in 2026) must cite FHFA 2025/2026 announcements and require annual Q1 review.
     - VA funding fee schedules, USDA guarantee/annual fees, and educational minimum down-payment assumptions must allow user override so users are never locked into stale statutory defaults or rigid qualification assumptions.
     - **Jurisdiction & Currency Guard**: US regulatory limits (`$726,200`, `$832,750`, etc.) must **never** be implied to govern non-USD currencies or non-US mortgage jurisdictions.
4. **Precision, Feasibility Sentinel & Solver Upper-Bound Guarantees**:
   - All monetary outputs must be rounded using `PrecisionEngine.roundFinancial` (`2` decimals), while internal reverse-solving uses unrounded `MortgageMath.solvePeriodicPayment` to guarantee smooth convergence.
   - **Conditional Budget Invariant**: For genuinely feasible solved purchase prices (`feasiblePurchasePrice === true && !upperBoundExceeded`), `H(P_solved) <= H_max + 0.01` must strictly hold. When no feasible purchase exists (`H_max <= 0` debt-exhausted or `H(0) > H_max` fixed-cost-exhausted), the engine returns `feasiblePurchasePrice: false` with a `$0` purchase-price sentinel and explicitly reports `totalMonthlyHousing = H(0)` and `fixedCostOverage = H(0) - H_max` without concealing the overage or presenting it as an affordable result.
   - If affordability exceeds the solver search ceiling (`$100,000,000`), the engine must return an explicit `upperBoundExceeded: true` status and **never** report the artificial search ceiling as the user's true maximum affordable price.
5. **Client-Side Privacy & Localization**:
   - 100% browser-local execution; zero income/debt data sent to external APIs.
   - 100% native UI and disclaimer coverage across all 9 supported languages (`en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl`).

---


## DOCUMENT 3: TECHNICAL ARCHITECTURE
*Source file: `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`*

# GLOVOTOOLS — GAP-01 TECHNICAL ARCHITECTURE
## Home Affordability & Qualification Wizard — Mathematical & Technical Specification

> **Status**: Read-only specification correction — no source files, engines, contracts, registries, or translations have been created or modified.

---

### 1. Exact Mathematical Specification

> **MVP Jurisdiction & Base Currency**: United States (`US`) residential mortgage model denominated in **USD (`$`)**. Regulatory thresholds (`$726,200` FHA, `$832,750` / `$1,249,125` 2026 FHFA conforming limits) apply solely to US USD mortgages. Property taxes and homeowners insurance are manually entered user estimates (no geo/ZIP tax lookup in MVP).

#### 1.1 Variable Definitions & Canonical Units

| Symbol | Variable Name | Units | Constraints / Domain |
| :--- | :--- | :--- | :--- |
| $I_{\text{gross}}$ | Gross Monthly Income | `currency / month` | $> 0$ (if annual mode: $I_{\text{ann}} / 12$; plus optional co-borrower monthly income) |
| $D_{\text{other}}$ | Total Non-Housing Monthly Debts | `currency / month` | $\ge 0$ (auto + student + credit cards + other) |
| $d_{\text{front}}$ | Target Front-End DTI Ratio | `decimal` ($\% / 100$) | $0 < d_{\text{front}} \le 1.0$ |
| $d_{\text{back}}$ | Target Back-End DTI Ratio | `decimal` ($\% / 100$) | $0 < d_{\text{back}} \le 1.0$, and $d_{\text{back}} \ge d_{\text{front}}$ when front-end cap is enforced |
| $r_{\text{ann}}$ | Annual Mortgage Interest Rate (Note Rate) | `%` | $0 \le r_{\text{ann}} \le 50$ (mortgage note rate, **not** Truth-in-Lending APR) |
| $r_m$ | Monthly Periodic Interest Rate | `decimal` | $r_m = \frac{r_{\text{ann}}}{100 \times 12}$ (via `MortgageMath.solvePeriodicRate(r_ann, 'monthly', 12)`) |
| $T$ | Loan Term | `years` | Integer $1 \le T \le 50$ (standard `15`, `20`, `30`) |
| $N$ | Total Monthly Payments | `months` | $N = 12 \cdot T$ |
| $P$ | Candidate / Solved Purchase Price | `currency` | $P \ge 0$ (`0` sentinel when `feasiblePurchasePrice === false`; `null` when `upperBoundExceeded === true`) |
| $DP(P)$ | Down Payment Amount | `currency` | If $P \le 0$: $0$; else Percent mode: $P \cdot \frac{dp_{\%}}{100}$; Dollar mode: $\min(P, DP_{\$})$ |
| $L_{\text{base}}(P)$ | Base Loan Principal | `currency` | $\max(0, P - DP(P))$ (`0` when $P \le 0$) |
| $L_{\text{total}}(P)$ | Financed Loan Principal | `currency` | $L_{\text{base}}(P) + \text{FinancedUpfrontFee}(P)$ (or USDA gross-up; `0` when $P \le 0$) |
| $\text{LTV}(P)$ | Initial Loan-to-Value Ratio | `%` | $\frac{L_{\text{base}}(P)}{P} \times 100$ if $P > 0$, else $0$ |
| $\tau_{\text{ann}}, T_{\text{ann}}$ | Property Tax Rate / Fixed Annual Tax | `%` / `currency/yr` | $\ge 0$ |
| $\iota_{\text{ann}}, I_{\text{ann}}$ | Home Insurance Rate / Fixed Annual Ins. | `%` / `currency/yr` | $\ge 0$ |
| $M_{\text{hoa}}$ | Monthly HOA Dues | `currency / month` | $\ge 0$ |
| $p_{\text{pmi}}$ | Conventional Annual PMI Rate | `%` | $\ge 0$ (applied only if program = `conventional` and $\text{LTV}(P) > 80\%$) |
| $c_{\%}, CC_{\$}$ | Estimated Closing Costs | `%` of $P$ or `currency` | $\ge 0$ (default $3.0\%$) |

---

#### 1.2 Core Formulas (All 12 Required Outputs)

1. **Gross Monthly Income ($I_{\text{gross}}$)**:
   $$I_{\text{gross}} = \begin{cases} \frac{I_{\text{annual}}}{12} + I_{\text{coborrower,mo}}, & \text{if } \text{incomeMode} = \text{'annual'} \\ I_{\text{monthly}} + I_{\text{coborrower,mo}}, & \text{if } \text{incomeMode} = \text{'monthly'} \end{cases}$$

2. **Front-End DTI ($\text{DTI}_{\text{front}}$)** (given total monthly housing payment $H$):
   $$\text{DTI}_{\text{front}}(\%) = \frac{H}{I_{\text{gross}}} \times 100$$

3. **Back-End DTI ($\text{DTI}_{\text{back}}$)** (given $H$ and $D_{\text{other}}$):
   $$\text{DTI}_{\text{back}}(\%) = \frac{H + D_{\text{other}}}{I_{\text{gross}}} \times 100$$

4. **Maximum Allowable Monthly Housing Budget ($H_{\max}$)**:
   $$H_{\text{cap,front}} = I_{\text{gross}} \cdot d_{\text{front}}, \qquad H_{\text{cap,back}} = I_{\text{gross}} \cdot d_{\text{back}} - D_{\text{other}}$$
   $$H_{\max} = \begin{cases} \max\left(0,\; \min(H_{\text{cap,front}}, H_{\text{cap,back}})\right), & \text{if } \text{enforceFrontEndCap} = \text{true} \\ \max\left(0,\; H_{\text{cap,back}}\right), & \text{if } \text{enforceFrontEndCap} = \text{false} \end{cases}$$
   *Edge case (Debt-Exhausted)*: If $H_{\text{cap,back}} \le 0$ (existing debts $D_{\text{other}} \ge I_{\text{gross}} \cdot d_{\text{back}}$), then $H_{\max} = 0$, `feasiblePurchasePrice = false`, `feasibilityStatus = 'debt-exhausted'`, `bindingConstraint = 'debt-exhausted'`, and the solver returns zero-price sentinel values $P_{\max} = 0$, $L_{\max,\text{base}} = 0$, $L_{\max,\text{total}} = 0$. Any positive $H(0)$ is reported explicitly as `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(H(0))` rather than concealed.

5. **Monthly Principal and Interest ($M_{\text{PI}}$)**:
   Using `MortgageMath.solvePeriodicPayment(L_total, r_m, N)` (unrounded during solver iterations; rounded via `PrecisionEngine.roundFinancial` only for outputs):
   $$k(r_m, N) = \begin{cases} \frac{1}{N}, & r_m = 0 \\ \frac{r_m (1 + r_m)^N}{(1 + r_m)^N - 1}, & r_m > 0 \end{cases}, \qquad M_{\text{PI}}(L_{\text{total}}) = \begin{cases} 0, & L_{\text{total}} \le 0 \text{ or } N \le 0 \\ L_{\text{total}} \cdot k(r_m, N), & \text{otherwise} \end{cases}$$

6. **Monthly Property Taxes ($M_{\text{tax}}$)**:
   $$M_{\text{tax}}(P) = \begin{cases} \frac{P \cdot (\tau_{\text{ann}} / 100)}{12}, & \text{if } \text{taxMode} = \text{'rate'} \\ \frac{T_{\text{ann}}}{12}, & \text{if } \text{taxMode} = \text{'amount'} \end{cases}$$

7. **Monthly Homeowners Insurance ($M_{\text{ins}}$)**:
   $$M_{\text{ins}}(P) = \begin{cases} \frac{I_{\text{ann}}}{12}, & \text{if } \text{insuranceMode} = \text{'amount'} \\ \frac{P \cdot (\iota_{\text{ann}} / 100)}{12}, & \text{if } \text{insuranceMode} = \text{'rate'} \end{cases}$$

8. **Monthly HOA Dues ($M_{\text{hoa}}$)**:
   $$M_{\text{hoa}} = \text{monthlyHoa} \quad (\text{independent of } P)$$

9. **Monthly PMI / Mortgage Insurance / Guarantee Fee ($M_{\text{mi}}$) & Financed Principal ($L_{\text{total}}$)**:
   - **Conventional**:
     - $L_{\text{total}}(P) = L_{\text{base}}(P)$
     - $M_{\text{mi}}(P) = \begin{cases} \frac{L_{\text{base}}(P) \cdot (p_{\text{pmi}} / 100)}{12}, & \text{if } \text{LTV}(P) > 80\% \\ 0, & \text{if } \text{LTV}(P) \le 80\% \end{cases}$
   - **FHA** (delegating exact fee/MIP rules to `lookupFhaAnnualMipPct` / `MortgageFhaEngine`):
     - $\text{UFMIP}(P) = L_{\text{base}}(P) \cdot 0.0175$ (`FHA_REGULATORY_DATA_2023.ufmipRatePct = 1.75`)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee} \;?\; L_{\text{base}}(P) + \text{UFMIP}(P) : L_{\text{base}}(P)$
     - Annual MIP rate $m_{\text{fha}}(P) = \text{lookupFhaAnnualMipPct}(L_{\text{base}}(P), \text{LTV}(P), T, \text{mipThreshold})$
     - Year-1 Monthly MIP $M_{\text{mi}}(P)$ matches `MortgageFhaEngine.calculate` Year-1 average base balance calculation (eliminating discrepancy between GAP-01 and `fha-mortgage-calc`).
   - **VA** (delegating fee lookup to `MortgageVaEngine.lookupFundingFeePct` with explicit zero-price guard):
     - $dp_{\%}(P) = \begin{cases} \frac{DP(P)}{P} \times 100, & P > 0 \\ 0, & P \le 0 \end{cases}$ (matches `mortgageVaEngine.ts:60` zero-price guard, preventing `0/0 = NaN`)
     - $f_{\text{va}}(P) = \begin{cases} \text{MortgageVaEngine.lookupFundingFeePct}(\text{'purchase'}, \text{vaUsage}, dp_{\%}(P), \text{isExempt}), & P > 0 \\ 0, & P \le 0 \end{cases}$
     - $\text{FundingFee}(P) = L_{\text{base}}(P) \cdot (f_{\text{va}}(P) / 100)$ (`0` when $P \le 0$)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee} \;?\; L_{\text{base}}(P) + \text{FundingFee}(P) : L_{\text{base}}(P)$
     - $M_{\text{mi}}(P) = 0$ (VA loans never charge monthly PMI)
   - **USDA** (matching `MortgageUsdaEngine`):
     - $f_{\text{up}} = \text{upfrontGuaranteeFeePct} / 100$ (default `0.01`)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee and } f_{\text{up}} < 1 \;?\; \frac{L_{\text{base}}(P)}{1 - f_{\text{up}}} : L_{\text{base}}(P)$
     - Year-1 Monthly Annual Fee $M_{\text{mi}}(P)$ matches `MortgageUsdaEngine.calculate` Year-1 average scheduled balance calculation (`annualFeePct = 0.35%` default; returns `0` when $P \le 0$).

10. **Total Monthly Housing Cost Evaluator ($H(P)$), Zero-Price Safety ($H(0)$) & Feasibility Regimes**:
    $$H(P) = M_{\text{PI}}(L_{\text{total}}(P)) + M_{\text{tax}}(P) + M_{\text{ins}}(P) + M_{\text{hoa}} + M_{\text{mi}}(P)$$
    - **Guaranteed Safe $H(0)$ Across All Four Programs**: At $P = 0$, $DP(0) = 0$, $L_{\text{base}}(0) = 0$, $L_{\text{total}}(0) = 0$, $\text{LTV}(0) = 0$, $dp_{\%}(0) = 0$, $M_{\text{PI}}(0) = 0$, $M_{\text{mi}}(0) = 0$, $M_{\text{tax,rate}}(0) = 0$, and $M_{\text{ins,rate}}(0) = 0$, guaranteeing finite non-`NaN` and non-`Infinity`:
      $$H(0) = C_{\text{fixed}} = M_{\text{tax,fixed}} + M_{\text{ins,fixed}} + M_{\text{hoa}} \ge 0$$
    - **Explicit Three-Way Feasibility Classification**:
      1. **Debt-Exhausted (`feasibilityStatus = 'debt-exhausted'`)**: $H_{\text{cap,back}} \le 0$ ($H_{\max} = 0$). No feasible purchase exists (`feasiblePurchasePrice = false`, `bindingConstraint = 'debt-exhausted'`, `maxPurchasePrice = 0` sentinel, `maxBaseLoan = 0`, `maxTotalLoan = 0`). Fixed costs at zero price are reported unhidden: `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(H(0))`, with warnings `['DEBT_EXHAUSTED']` plus `'FIXED_COSTS_EXCEED_BUDGET'` whenever $H(0) > 0$.
      2. **Fixed Costs Exceed Budget (`feasibilityStatus = 'fixed-costs-exceed-budget'`)**: $H_{\max} > 0$ yet $H(0) > H_{\max}$. Even with a `$0` mortgage balance, non-loan fixed housing expenses (fixed tax, fixed insurance, and HOA) exceed `maxHousingBudget`. No feasible purchase exists (`feasiblePurchasePrice = false`, `bindingConstraint = 'fixed-costs-exceed-budget'`, `maxPurchasePrice = 0` sentinel, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(H(0))`, `fixedCostOverage = roundFinancial(H(0) - H_{\max})`, warning `'FIXED_COSTS_EXCEED_BUDGET'`).
      3. **Genuinely Feasible Solved Purchase (`feasibilityStatus = 'feasible'`)**: $H_{\max} > 0$ and $H(0) \le H_{\max}$ (and `!upperBoundExceeded`). A valid non-negative purchase price $P_{\max}$ is solved (`feasiblePurchasePrice = true`, `fixedCostOverage = 0`), and the global feasibility invariant **`totalMonthlyHousing <= maxHousingBudget + 0.01`** strictly holds. *(When $H(100{,}000{,}000) \le H_{\max}$ with no lower cash/DP cap, `feasibilityStatus = 'upper-bound-exceeded'`, `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, and `maxPurchasePrice = null`.)*

11. **Maximum Affordable Purchase Price ($P_{\max}$) & Maximum Affordable Loan Amount ($L_{\max}$)**:
    - Define solver safety search ceiling: `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`$100,000,000`).
    - **No-Feasible-Purchase Gate**: If $H_{\max} \le 0$ or $H(0) > H_{\max}$, immediately emit the zero-price sentinel result ($P_{\max} = 0$, $L_{\max,\text{base}} = 0$, $L_{\max,\text{total}} = 0$, `feasiblePurchasePrice = false`, `totalMonthlyHousing = roundFinancial(H(0))`, `fixedCostOverage = roundFinancial(Math.max(0, H(0) - H_max))`). The `totalMonthlyHousing <= maxHousingBudget + 0.01` invariant is explicitly **not applicable** to no-feasible-purchase sentinel results.
    - **Upper-Bound-Exceeded Check**: Otherwise, if $H(\text{MAX\_SOLVER\_PRICE\_CEILING}) \le H_{\max}$ (and no lower cash/down-payment cap applies), the solver **must halt and return**:
      - `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, `feasibilityStatus = 'upper-bound-exceeded'`
      - `bindingConstraint = 'upper-bound-exceeded'`
      - `maxPurchasePrice = null`, `maxBaseLoan = null`, `maxTotalLoan = null`
      - `warnings: ['SOLVER_UPPER_BOUND_EXCEEDED']`
      - Never return `$100,000,000` as a true solved affordable maximum.
    - Otherwise, DTI-constrained maximum purchase price:
      $$P_{\max,\text{DTI}} = \sup\left\{ P \in [0,\; 100{,}000{,}000) \;:\; H(P) \le H_{\max} \right\}$$
    - **Configurable Educational Down-Payment Assumption Cap** (active in fixed-dollar mode only when `enforceEducationalMinDownPayment === true` and `minDownPaymentAssumptionPct > 0`, e.g., illustrative defaults `3.0%` Conventional / `3.5%` FHA — user-overridable down to `0%`):
      $$P_{\max,\text{DP}} = \begin{cases} \frac{DP_{\$}}{\text{minDownPaymentAssumptionPct} / 100}, & \text{if } \text{downPaymentMode} = \text{'amount'},\; \text{enforceEducationalMinDownPayment},\; \text{minDownPaymentAssumptionPct} > 0 \\ +\infty, & \text{otherwise} \end{cases}$$
    - Optional available-cash ceiling (active when `capByAvailableCash = true` with `totalCashAvailable`):
      $$P_{\max,\text{cash}} = \sup\left\{ P \ge 0 \;:\; C_{\text{close}}(P) \le \text{totalCashAvailable} \right\}$$
      *(Note: if `downPaymentMode === 'amount'` and `totalCashAvailable < DP_$`, validation flags `downPaymentAmount <= totalCashAvailable` or caps effective cash down at `min(DP_$, P)` inside `C_close(P)`.)*
    - Final solved purchase price (when `upperBoundExceeded === false`, floored to exact cent so `H(P_max) <= H_max` holds after rounding):
      $$P_{\max} = \frac{\lfloor 100 \cdot \min(P_{\max,\text{DTI}}, P_{\max,\text{DP}}, P_{\max,\text{cash}}) \rfloor}{100}$$
    - Corresponding maximum base loan & total financed loan:
      $$L_{\max,\text{base}} = \text{PrecisionEngine.roundFinancial}\big(L_{\text{base}}(P_{\max})\big), \quad L_{\max,\text{total}} = \text{PrecisionEngine.roundFinancial}\big(L_{\text{total}}(P_{\max})\big)$$

12. **Estimated Cash Required at Closing ($C_{\text{close}}$)**:
    $$C_{\text{close}}(P_{\max}) = DP(P_{\max}) + \text{ClosingCosts}(P_{\max}) + \text{UpfrontCashFee}(P_{\max})$$
    where:
    $$\text{ClosingCosts}(P) = \begin{cases} P \cdot (c_{\%} / 100), & \text{if } \text{closingCostMode} = \text{'percent'} \\ CC_{\$}, & \text{if } \text{closingCostMode} = \text{'amount'} \end{cases}$$
    $$\text{UpfrontCashFee}(P) = \begin{cases} 0, & \text{if } \text{financeUpfrontFee} = \text{true or program} = \text{'conventional'} \\ \text{UpfrontFee}(P), & \text{if } \text{financeUpfrontFee} = \text{false} \end{cases}$$

#### 1.3 Budget vs. Payment Separation, Overage & Conservative Comfort Formula
1. **Distinct Monthly Metrics**:
   - `maxHousingBudget` ($H_{\max}$): Maximum monthly housing budget permitted by the user's income, debts, and DTI target.
   - `totalMonthlyHousing` ($H(P_{\max})$): Actual estimated monthly housing cost at the solved purchase price $P_{\max}$ (or $H(0)$ fixed cost total when `feasiblePurchasePrice === false`).
   - `budgetHeadroom`: $\text{PrecisionEngine.roundFinancial}\big(\max(0,\; H_{\max} - H(P_{\max}))\big)$ (non-zero whenever a PMI cliff, available-cash ceiling, or educational down-payment cap restricts $P_{\max}$ below the DTI-only ceiling).
   - `fixedCostOverage`: $\text{PrecisionEngine.roundFinancial}\big(\max(0,\; H(0) - H_{\max})\big)$ (reported explicitly whenever `feasiblePurchasePrice === false` and $H(0) > H_{\max}$; `0` whenever `feasiblePurchasePrice === true`).
2. **Conservative Comfort Purchase Price ($P_{\text{comfort}}$)**:
   - When `feasiblePurchasePrice === false`: `conservativeComfortPrice = 0` (no feasible purchase exists at `85%` of $H_{\max}$ either).
   - When `feasiblePurchasePrice === true`: Computed by **re-running the full reverse affordability solver** using $H_{\text{comfort}} = 0.85 \times H_{\max}$ as the housing budget input (subject to the same down-payment, available-cash, and $H(0) \le H_{\text{comfort}}$ feasibility checks), **never** by multiplying $0.85 \times P_{\max}$ (because fixed HOA/insurance/tax costs and PMI thresholds create non-linear price scaling). If $H(0) > H_{\text{comfort}}$, `conservativeComfortPrice = 0` and `conservativeComfortFeasible = false`.

---

### 2. Reverse-Solving Algorithm & Discontinuity Handling

#### 2.1 Why a Simple Closed-Form Formula Is Insufficient
A linear closed-form formula works **only** when down payment is expressed as a fixed `%` **and** mortgage insurance / upfront fee rates do not jump across price thresholds. It breaks down when:
1. **Fixed-dollar down payment ($DP_{\$}$)** causes $\text{LTV}(P) = (P - DP_{\$}) / P$ to rise dynamically with $P$.
2. **Conventional 80% LTV PMI Threshold**: Crossing $P^*_{\text{PMI}} = 5 \cdot DP_{\$}$ adds a sudden step jump $+\frac{0.80 \cdot P^* \cdot (p_{\text{pmi}}/100)}{12}$ to monthly housing cost.
3. **FHA Balance & LTV Step Tiers**: Crossing $L_{\text{base}} = \$726{,}200$ jumps annual MIP by `+20 bps`, and crossing $\text{LTV} = 95\%$ (or $90\%$ on 15-yr) jumps annual MIP by `+5 to +25 bps`.
4. **VA Down Payment Step Tiers**: In fixed-dollar mode, as $P$ rises above $10 \cdot DP_{\$}$ ($\text{dp\%} < 10\%$) or $20 \cdot DP_{\$}$ ($\text{dp\%} < 5\%$), the VA funding fee steps up (`1.25% -> 1.50% -> 2.15%/3.30%`).

#### 2.2 Monotonicity Property & Cliff-Safe Bisection Algorithm
**Theorem (Piecewise Monotonicity)**: For all four programs (`conventional`, `fha`, `va`, `usda`), as $P$ increases:
- $L_{\text{base}}(P)$ is non-decreasing;
- $\text{LTV}(P)$ is non-decreasing (hence PMI trigger and FHA/VA fee tiers only step **upward** as $P$ rises);
- $M_{\text{tax}}(P)$ and $M_{\text{ins}}(P)$ are non-decreasing;
- Therefore $H(P)$ is **piecewise-continuous and strictly increasing for $P > DP_{\$}$ (or $P \ge 0$ in `%` mode), with strictly positive upward jump discontinuities**.

**Algorithm (`solveMaxPurchasePrice`)**:
1. **Closed-Form Fast Path Check**:
   - Compute $C_{\text{fixed}} = H(0)$ (monthly HOA + any fixed annual tax/insurance / 12).
   - **No-Feasible-Purchase Gate**:
     - If $H_{\max} \le 0$: halt immediately with `feasiblePurchasePrice = false`, `feasibilityStatus = 'debt-exhausted'`, `bindingConstraint = 'debt-exhausted'`, `maxPurchasePrice = 0`, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(C_fixed)`, `fixedCostOverage = roundFinancial(C_fixed)`, and warnings `['DEBT_EXHAUSTED']` (+ `'FIXED_COSTS_EXCEED_BUDGET'` if $C_{\text{fixed}} > 0$).
     - Else if $C_{\text{fixed}} > H_{\max}$: halt immediately with `feasiblePurchasePrice = false`, `feasibilityStatus = 'fixed-costs-exceed-budget'`, `bindingConstraint = 'fixed-costs-exceed-budget'`, `maxPurchasePrice = 0`, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(C_fixed)`, `fixedCostOverage = roundFinancial(C_fixed - H_max)`, and warning `['FIXED_COSTS_EXCEED_BUDGET']`.
   - For `conventional` with `downPaymentMode === 'percent'` (where LTV is invariant wrt $P$), closed-form and bisection yield identical results:
     $$A_{\text{price}} = (1 - dp) k(r_m, N) + \frac{\tau_{\text{price}}}{12} + \frac{\iota_{\text{price}}}{12} + (1 - dp)\cdot \mathbf{1}_{\text{LTV}>80}\cdot\frac{p_{\text{pmi}}}{1200}$$
     If $A_{\text{price}} \le 0$ or $\frac{H_{\max} - C_{\text{fixed}}}{A_{\text{price}}} \ge \text{MAX\_SOLVER\_PRICE\_CEILING}$, apply the same Upper-Bound Ceiling Gate as Step 2 (unless a lower cash/down-payment cap applies); otherwise $P_{\max,\text{DTI}} = \frac{H_{\max} - C_{\text{fixed}}}{A_{\text{price}}}$.
2. **General Monotonic Bracketed Bisection (All Programs & Fixed-Dollar Mode)**:
   - Set `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`$100,000,000`).
   - **Zero-Price Feasibility Gate**: Evaluate $H(0) = C_{\text{fixed}}$. If $H_{\max} \le 0$ or $H(0) > H_{\max}$, return immediately via the No-Feasible-Purchase Gate above (safe finite `0`-price sentinel across all 4 programs, zero `NaN`/`Infinity`, explicit `fixedCostOverage`).
   - **Upper-Bound Ceiling Gate**: Evaluate $H(\text{MAX\_SOLVER\_PRICE\_CEILING})$. If $H(\text{MAX\_SOLVER\_PRICE\_CEILING}) \le H_{\max}$:
     - When an active lower ceiling ($P_{\max,\text{DP}}$ or $P_{\max,\text{cash}}$) is `< MAX_SOLVER_PRICE_CEILING`, verify that constrained price directly against $H(P_{\text{cap}}) \le H_{\max}$ (no `$100M` overflow occurs for that constrained result).
     - Otherwise, **halt immediately** and return `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, `feasibilityStatus = 'upper-bound-exceeded'`, `bindingConstraint = 'upper-bound-exceeded'`, `maxPurchasePrice = null`, `maxBaseLoan = null`, `maxTotalLoan = null`, and warning `'SOLVER_UPPER_BOUND_EXCEEDED'` — **never** returning `$100,000,000` as the solved maximum.
   - Set $P_{\text{low}} = 0$.
   - In fixed-dollar mode, first check $P = DP_{\$}$ (where $L_{\text{base}} = 0$): if $H(DP_{\$}) \le H_{\max}$ and $DP_{\$} < \text{MAX\_SOLVER\_PRICE\_CEILING}$, advance $P_{\text{low}} = DP_{\$}$; otherwise search $[0, \min(DP_{\$}, \text{MAX\_SOLVER\_PRICE\_CEILING})]$.
   - Find upper bracket $P_{\text{high}} \le \text{MAX\_SOLVER\_PRICE\_CEILING}$ starting at $\min(\text{MAX\_SOLVER\_PRICE\_CEILING},\; \max(100{,}000,\; 2 \cdot DP_{\$}))$ and doubling ($P_{\text{high}} \leftarrow \min(\text{MAX\_SOLVER\_PRICE\_CEILING},\; 2 \cdot P_{\text{high}})$) until $H(P_{\text{high}}) > H_{\max}$.
   - Execute **64 iterations of bisection**:
     ```ts
     for (let iter = 0; iter < 64; iter++) {
       if (P_high - P_low < 1e-4) break;
       const P_mid = (P_low + P_high) / 2;
       if (H(P_mid) <= H_max) {
         P_low = P_mid;
       } else {
         P_high = P_mid;
       }
     }
     ```
   - **Cliff Discontinuity Behavior**: If $H_{\max}$ falls strictly inside a jump gap $[H(P^*),\, \lim_{P\to P^{*+}} H(P)]$, every probe $P_{\text{mid}} > P^*$ fails $H(P_{\text{mid}}) \le H_{\max}$ and pulls $P_{\text{high}} \to P^*$, while every probe $P_{\text{mid}} \le P^*$ advances $P_{\text{low}} \to P^*$. Thus $P_{\text{low}}$ converges directly to the exact cliff boundary $P^*$ (e.g. $5 \cdot DP_{\$}$ where $\text{LTV} = 80.00\%$ and $\text{PMI} = \$0$) without overshooting into the infeasible PMI zone!
   - **Post-Solve Floor & Verification**: Set $P_{\text{floored}} = \lfloor P_{\text{low}} \times 100 \rfloor / 100$. Verify $H(P_{\text{floored}}) \le H_{\max}$; if floating-point boundary epsilon occurs, decrement by `$0.01` once.
3. **Final Rounding & Feasibility Invariant**:
   - Round all output currency components (`maxPurchasePrice`, `maxBaseLoan`, `maxTotalLoan`, `downPaymentAmount`, `maxHousingBudget`, `monthlyPI`, `monthlyTax`, `monthlyInsurance`, `monthlyMi`, `monthlyHoa`, `totalMonthlyHousing`, `budgetHeadroom`, `fixedCostOverage`, `conservativeComfortPrice`, `estimatedClosingCosts`, `estimatedCashRequiredAtClosing`) via `PrecisionEngine.roundFinancial` (preserving `null` when `upperBoundExceeded === true`).
   - Round percentages (`frontEndDtiPct`, `backEndDtiPct`, `ltvPct`) to 2 decimal places (`PrecisionEngine.roundTo(x, 2)`).
   - **Global Invariant Rule**: Whenever `feasiblePurchasePrice === true && !upperBoundExceeded`, `totalMonthlyHousing <= maxHousingBudget + 0.01` **must** hold. Whenever `feasiblePurchasePrice === false` (`feasibilityStatus === 'debt-exhausted' | 'fixed-costs-exceed-budget'`), `maxPurchasePrice = 0` is a zero-price sentinel and `totalMonthlyHousing = roundFinancial(H(0))` may strictly exceed `maxHousingBudget`, with `fixedCostOverage > 0` explicitly emitted.

---

### 3. Module Architecture, Contract & Repository Integration

#### 3.1 Proposed File Map (Future Implementation Targets)
1. **New Pure Engine**: `/src/engine/mortgage/mortgageAffordabilityEngine.ts`
   - Exports `MortgageAffordabilityEngine.calculate(input: AffordabilityInput): AffordabilityResult`.
   - Imports `MortgageMath` (`src/engine/mortgage/mortgageMath.ts`), `PrecisionEngine` (`src/engine/PrecisionEngine.ts`), `lookupFhaAnnualMipPct` (`src/engine/mortgage/mortgageRegulatoryData.ts`), `MortgageFhaEngine`, `MortgageVaEngine`, `MortgageUsdaEngine`, and `FHFA_CONFORMING_LIMITS` (`src/engine/mortgage/mortgageJumboEngine.ts`).
2. **New Calculation Contract**: `/src/engine/contracts/mortgageAffordabilityBatch.ts`
   - Exports `MORTGAGE_AFFORDABILITY_CONTRACTS: CalculationContract[]` containing `mortgage-affordability-wizard`.
   - Implements full `inputSchema`, `validate()` (cross-field checks: non-positive gross income, negative debts, negative note rate, `backEndDtiPct < frontEndDtiPct` when enforced, `downPaymentAmount > totalCashAvailable` when `capByAvailableCash` is active, and configurable educational down-payment assumption check only when `enforceEducationalMinDownPayment === true`), `calculate()`, and `formatResult()` (returning `NUMERICAL_OVERFLOW` or explicit `"Exceeds $100M Model Limit"` formatted notice when `upperBoundExceeded === true`).
   - Registered in `src/engine/contracts/allContracts.ts`.
3. **New Catalog Metadata & Details**:
   - Metadata added to `src/data/catalog/mortgageExpansionCatalog.ts` (aggregated into `CALCULATORS` in `src/data/calculators.ts`).
   - Methodology, LaTeX formula, worked example, assumptions, limitations, disclaimer, and FAQs added to `src/data/calculatorDetails.ts`.
4. **Custom Multi-Stage Wizard UI**: `/src/components/calculator/MortgageAffordabilityWizard.tsx`
   - Reuses `ToolSplitWorkspace`, `ToolInputPanel`, `ToolResultsPanel`, `ToolMetricTile`, `ToolBreakdownList`, `ToolFieldGroup`, `ToolPresetBar` from `src/components/calculator/ToolWorkspacePrimitives.tsx`.
   - Uses `useTranslation()` and `useCurrency()` contexts (respecting active currency & locale).
   - Wired via `React.lazy(...)` in `src/components/CalculatorView.tsx` (`case 'mortgage-affordability-wizard':`), added to `PHASE4_NATIVE_WORKSPACE_IDS` in `src/components/calculator/toolPageVariant.ts`, and added to `CUSTOM_UI_TOOL_IDS` (and post-verification `TESTED_PASSING_TOOL_IDS`) in `src/engine/toolStatus.ts`.

#### 3.2 State Management & Data Flow
- Wizard manages `currentStage: 1 | 2 | 3 | 4 | 5 | 6` and unified `AffordabilityInput` state in `MortgageAffordabilityWizard.tsx`.
- Stage progression validates only the active stage's fields (`ValidationEngine` + `contract.validate` subset) before advancing, while users can jump freely back to earlier stages or adjust live "What-If" sliders in Stage F without losing inputs.
- Calculation executes deterministically via `CalculationExecutor.execute('mortgage-affordability-wizard', inputs)` inside `useMemo`, recording history via `CalculationHistoryService` upon completion.

#### 3.3 9-Language Localization Architecture
- Because `src/i18n/translations.ts:554–565` falls back missing keys in `fr`, `de`, `it`, `ja`, `zh-CN`, `pl`, and `pt-BR` to Spanish (`es`) or English (`en`), GAP-01 **must** add a dedicated translation dictionary (e.g., `src/i18n/affordabilityTranslations.ts`) merged into `TRANSLATIONS` for **all 9 locales** (`en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl`), covering:
  - `tool.mortgage-affordability-wizard.title` and `tool.mortgage-affordability-wizard.desc` (used by `getLocalizedTool` in `src/i18n/catalogLocalization.ts`),
  - All wizard stage labels, field labels, tooltips, validation error messages, qualification badge strings, program names, and educational disclaimers.
- Engine outputs must return **structured enum codes** (e.g. `qualificationStatus`, `bindingConstraint`, `conformingStatus`, `warnings: AffordabilityWarningCode[]`) rather than hardcoded English strings so the UI renders clean localized text in all 9 languages.

---


## DOCUMENT 4: UX SCREEN SPECIFICATION
*Source file: `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`*

# GLOVOTOOLS — GAP-01 UX SCREEN SPECIFICATION
## Home Affordability & Qualification Wizard — Field & Screen Specification

> **Status**: Read-only specification correction — UI component not yet implemented.  
> **MVP Jurisdiction & Base Currency**: United States (`US`) residential mortgage model (`USD $`). Non-USD currency selections format display figures only and display a notice that US program guidelines and USD statutory thresholds (`FHFA` / `FHA`) apply only to US USD mortgages.

---

### 1. Wizard Layout, Navigation & Responsive Behavior
- **Desktop (`>= 1024px`)**: Uses `ToolSplitWorkspace` two-column layout on Stages A–C (left: active stage inputs inside `ToolInputPanel`; right: live preview card inside `ToolResultsPanel` updating in real time as valid inputs change) and full-width summary/analysis grid on Stages D–F with `Reset` and `Clear` controls.
- **Mobile (`< 1024px`)**: Single-column stacked workspace; sticky top compact progress stepper (`Step X of 6: [Stage Name]`), collapsible live budget summary pill at the bottom, and full-width touch-friendly `Back` / `Next` action bar (`min-h-[44px]`).
- **6-Stage Stepper**:
  1. **Stage A**: Buyer Financial Profile
  2. **Stage B**: Property & Expenses
  3. **Stage C**: Loan & DTI Assumptions
  4. **Stage D**: Affordability Analysis
  5. **Stage E**: Qualification & Benchmarks
  6. **Stage F**: Scenarios & Recommendations
- **Navigation Rules**:
  - Users can click any previously completed stage or step backward (`Back`) without losing state.
  - Advancing (`Next`) validates all visible required fields in the current stage; invalid fields scroll into view and highlight with `border-status-error` and inline translated error text.

---

### 2. Field-by-Field Specification (Stages A–C)

#### Stage A — Buyer Financial Profile

| Field Key | UI Label | Type | Req | Default | Unit | Validation Rules | Conditional Display | Help / Tooltip Text |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `incomeMode` | Income Entry Mode | `radio` (`annual` \| `monthly`) | Yes | `'annual'` | — | Must be `'annual'` or `'monthly'` | Always | Choose whether to enter pre-tax annual salary or gross monthly income. |
| `annualIncome` | Gross Annual Income | `currency` | Cond. | `120000` | `currency/yr` | Required if `incomeMode === 'annual'`; `> 0` (when combined with co-borrower) | `incomeMode === 'annual'` | Pre-tax yearly household earnings before deductions. |
| `monthlyIncome` | Gross Monthly Income | `currency` | Cond. | `10000` | `currency/mo` | Required if `incomeMode === 'monthly'`; `> 0` (when combined with co-borrower) | `incomeMode === 'monthly'` | Pre-tax monthly household earnings. |
| `coBorrowerMonthlyIncome` | Co-Borrower Monthly Income | `currency` | No | `0` | `currency/mo` | `>= 0`; combined $I_{\text{gross}} > 0$ | Optional toggle (`Add Co-Borrower`) | Optional additional borrower pre-tax monthly income. |
| `debtEntryMode` | Debt Entry Mode | `radio` (`total` \| `itemized`) | Yes | `'total'` | — | `'total'` or `'itemized'` | Always | Enter combined monthly debts or itemize by loan type. |
| `monthlyDebts` | Total Other Monthly Debts | `currency` | Cond. | `500` | `currency/mo` | `>= 0` | `debtEntryMode === 'total'` | Minimum monthly payments on car loans, student loans, cards, and personal loans. |
| `autoLoanDebt` | Auto Loans | `currency` | No | `0` | `currency/mo` | `>= 0` | `debtEntryMode === 'itemized'` | Monthly car loan/lease payments. |
| `studentLoanDebt` | Student Loans | `currency` | No | `0` | `currency/mo` | `>= 0` | `debtEntryMode === 'itemized'` | Required monthly student loan payment. |
| `creditCardDebt` | Credit Card Minimums | `currency` | No | `0` | `currency/mo` | `>= 0` | `debtEntryMode === 'itemized'` | Sum of minimum monthly payments across credit cards. |
| `otherInstallmentDebt` | Other Recurring Debts | `currency` | No | `0` | `currency/mo` | `>= 0` | `debtEntryMode === 'itemized'` | Alimony, child support, or personal installment loans. |
| `downPaymentMode` | Down Payment Type | `radio` (`percent` \| `amount`) | Yes | `'percent'` | — | `'percent'` or `'amount'` | Always | Percentage scales with home price; fixed amount models exact cash down. |
| `downPaymentPct` | Down Payment (%) | `percentage` | Cond. | `20` | `%` | `0 <= x <= 95` (educational floor optional) | `downPaymentMode === 'percent'` | Putting 20%+ down on a Conventional loan eliminates monthly PMI. |
| `downPaymentAmount` | Down Payment ($) | `currency` | Cond. | `60000` | `currency` | `>= 0`; `<= totalCashAvailable` if cash cap enabled | `downPaymentMode === 'amount'` | Cash earmarked specifically for down payment. |
| `capByAvailableCash` | Cap Price by Total Cash Available? | `checkbox` | No | `false` | — | Boolean | Always | Enable to enforce a ceiling using total cash available for down payment + closing costs. |
| `totalCashAvailable` | Total Cash Available | `currency` | Cond. | `100000` | `currency` | `>= 0`; `>= downPaymentAmount` in `$` mode | `capByAvailableCash === true` | Total liquid funds available for down payment, closing costs, and cash fees. |

---

#### Stage B — Property & Purchase Expenses
> *Note: Property taxes and homeowners insurance are manually entered user estimates (location/ZIP tax lookup is not included in MVP).*

| Field Key | UI Label | Type | Req | Default | Unit | Validation Rules | Conditional Display | Help / Tooltip Text |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `taxMode` | Property Tax Mode | `radio` (`rate` \| `amount`) | Yes | `'rate'` | — | `'rate'` or `'amount'` | Always | Rate mode scales property tax proportionally with solved home price. |
| `annualPropertyTaxRatePct` | Annual Property Tax Rate (Est.) | `percentage` | Cond. | `1.20` | `% / yr` | `0 <= x <= 10` | `taxMode === 'rate'` | Manual estimate; typical US effective property tax rates range from 0.4% to 2.5% annually. |
| `annualPropertyTaxAmount` | Annual Property Tax ($, Est.) | `currency` | Cond. | `4800` | `currency/yr` | `>= 0` | `taxMode === 'amount'` | Manually entered fixed yearly property tax estimate. |
| `insuranceMode` | Home Insurance Mode | `radio` (`amount` \| `rate`) | Yes | `'amount'` | — | `'amount'` or `'rate'` | Always | Fixed annual premium or percentage of home price. |
| `annualHomeInsurance` | Annual Home Insurance (Est.) | `currency` | Cond. | `1500` | `currency/yr` | `>= 0` | `insuranceMode === 'amount'` | Manually entered annual hazard/homeowners policy premium estimate. |
| `annualHomeInsuranceRatePct` | Annual Insurance Rate (Est.) | `percentage` | Cond. | `0.40` | `% / yr` | `0 <= x <= 5` | `insuranceMode === 'rate'` | Manually entered percentage of home price per year. |
| `monthlyHoa` | Monthly HOA / Condo Dues | `currency` | No | `0` | `currency/mo` | `>= 0` | Always | Monthly homeowners or condo association fee (included in housing DTI). |
| `closingCostMode` | Closing Costs Mode | `radio` (`percent` \| `amount`) | No | `'percent'` | — | `'percent'` or `'amount'` | Always (Advanced toggle) | Used to estimate cash required at closing (does not affect monthly DTI). |
| `closingCostPct` | Est. Closing Costs (%) | `percentage` | No | `3.0` | `%` | `0 <= x <= 15` | `closingCostMode === 'percent'` | Buyer closing costs typically range from 2% to 5% of purchase price. |
| `closingCostAmount` | Est. Closing Costs ($) | `currency` | No | `9000` | `currency` | `>= 0` | `closingCostMode === 'amount'` | Fixed closing cost dollar estimate. |
| `propertyUnits` | Property Units (FHFA Advisory) | `select` (`1` \| `2` \| `3` \| `4`) | No | `1` | `units` | `1..4` | Conventional & `currency === 'USD'` | Used only to check US USD FHFA Conforming vs. High-Balance vs. Jumbo limits. |

---

#### Stage C — Loan Program & DTI Assumptions

| Field Key | UI Label | Type | Req | Default | Unit | Validation Rules | Conditional Display | Help / Tooltip Text |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `loanProgram` | Loan Program | `select` | Yes | `'conventional'` | — | `'conventional' \| 'fha' \| 'va' \| 'usda'` | Always | Selects program fee/PMI rules and benchmark DTI presets. |
| `annualInterestRate` | Annual Mortgage Interest Rate (Note Rate) | `percentage` | Yes | `6.50` | `%` | `0 <= x <= 50` | Always | Expected annual mortgage note rate used for P&I amortization (not Truth-in-Lending APR). Supports 0% boundary. |
| `loanTermYears` | Loan Term | `select` / `integer` | Yes | `30` | `years` | Integer `1 <= x <= 50` (presets `15, 20, 30`) | Always | Repayment horizon; shorter terms raise monthly P&I and reduce affordable price. |
| `enforceEducationalMinDownPayment` | Apply Educational Min Down-Payment Assumption? | `checkbox` | No | `true` | — | Boolean | `loanProgram === 'conventional' \|\| loanProgram === 'fha'` | Optional educational guideline cap (not a universal qualification rule; uncheck to model custom/DPA scenarios). |
| `minDownPaymentAssumptionPct` | Educational Min Down-Payment Assumption | `percentage` | No | `3.0` (Conv) / `3.5` (FHA) | `%` | `0 <= x <= 95` | `enforceEducationalMinDownPayment === true` | Illustrative baseline only; actual lender down-payment requirements depend on credit score, occupancy, and program rules. |
| `annualPmiRatePct` | Annual PMI Rate | `percentage` | Cond. | `0.55` | `% / yr` | `0 <= x <= 5` | `loanProgram === 'conventional'` | Applied automatically whenever LTV exceeds 80%; waived at <= 80% LTV. |
| `locationTier` | FHFA Conforming Limit Tier (USD) | `select` | No | `'baseline'` | — | `'baseline' \| 'high-cost'` | `loanProgram === 'conventional' && currency === 'USD'` | Determines whether solved USD loan exceeds 2026 US baseline ($832,750) or high-cost ($1,249,125) limit. |
| `financeUpfrontFee` | Finance Upfront Fee? | `checkbox` | No | `true` | — | Boolean | `loanProgram !== 'conventional'` | Finances FHA UFMIP, VA Funding Fee, or USDA Guarantee Fee into loan principal instead of paying cash at closing. |
| `vaUsage` | VA Entitlement Usage | `select` | Cond. | `'first'` | — | `'first' \| 'subsequent'` | `loanProgram === 'va'` | Affects VA funding fee rate when down payment is under 5%. |
| `isFundingFeeExempt` | VA Funding Fee Exempt? | `checkbox` | No | `false` | — | Boolean | `loanProgram === 'va'` | Veterans receiving VA disability compensation are generally exempt from the funding fee. |
| `usdaAnnualFeePct` | USDA Annual Fee Rate | `percentage` | No | `0.35` | `% / yr` | `0 <= x <= 3` | `loanProgram === 'usda'` | Standard USDA annual guarantee fee rate (editable override). |
| `dtiPreset` | DTI Target Benchmark | `select` | Yes | `'conservative-28-36'` | — | `'conservative-28-36' \| 'program-benchmark' \| 'custom'` | Always | Select educational rule of thumb (28/36), program reference ratio, or custom targets. |
| `frontEndDtiPct` | Target Front-End DTI | `percentage` | Yes | `28` | `%` | `1 <= x <= 100` | Always (editable when `'custom'`) | Share of gross monthly income allocated to housing (PITI + HOA + MI). |
| `backEndDtiPct` | Target Back-End DTI | `percentage` | Yes | `36` | `%` | `1 <= x <= 100`; `>= frontEndDtiPct` if enforced | Always (editable when `'custom'`) | Share of gross monthly income allocated to housing plus all other monthly debts. |
| `enforceFrontEndCap` | Enforce Front-End Cap? | `checkbox` | No | `true` | — | Boolean | Always (`false` default for VA preset) | When unchecked, maximum budget is constrained solely by Back-End DTI. |

---

### 3. Results Hierarchy & Stages D–F Presentation

#### Stage D — Affordability Analysis
- **Hero Metrics (`ToolResultsPanel` + `ToolMetricTile`)**:
  1. **Estimated Maximum Affordable Purchase Price** (`maxPurchasePrice`, formatted via `useCurrency().formatCurrency`) — **State-Gated Display**:
     - When `feasiblePurchasePrice === true && !upperBoundExceeded`: displays solved price `$P_{\max}$` with positive `"Feasible Budget"` badge.
     - When `feasiblePurchasePrice === false`: displays **`No Feasible Purchase ($0.00 Sentinel)`** warning badge instead of normal `"Affordable Purchase Price"` framing, explicitly flagging that `$0.00` is a no-feasibility sentinel rather than an affordable home purchase.
     - When `upperBoundExceeded === true`: displays `"Exceeds $100,000,000 Model Limit"` notice (never `$100,000,000` as a solved price).
  2. **Estimated Maximum Loan Amount** (`maxBaseLoan`, plus note if `maxTotalLoan` differs due to financed UFMIP/VA/USDA fees; `— / $0.00 (No Borrowing Capacity)` when `feasiblePurchasePrice === false`).
  3. **Maximum Allowable Monthly Housing Budget** (`maxHousingBudget` = $H_{\max}$, paired with `bindingConstraint` pill: *Front-End DTI Limit*, *Back-End DTI Limit*, *Educational Down-Payment Assumption Cap*, *Available Cash Cap*, *Debt-Exhausted*, *Fixed Costs Exceed Budget*, or *Upper-Bound Exceeded*).
  4. **Estimated Total Monthly Housing Payment** (`totalMonthlyHousing` = $H(P_{\max})$, or fixed non-loan $H(0)$ when `feasiblePurchasePrice === false`), displayed **separately** from `maxHousingBudget`:
     - When `feasiblePurchasePrice === true` and $H(P_{\max}) < H_{\max}$: displays a positive **`Monthly Budget Headroom`** tile (`$H_{\max} - H(P_{\max})$`).
     - When `feasiblePurchasePrice === false` and $H(0) > H_{\max}$: displays a highlighted red **`Fixed-Cost Budget Overage`** tile (`+$fixedCostOverage/mo over $H_{\max}$ budget`, e.g., `+$150.00/mo`) explaining that fixed HOA/insurance/tax obligations exceed the allowable monthly housing budget even at a `$0` mortgage.
  5. **Estimated Cash Required at Closing** (`estimatedCashRequiredAtClosing` = Down Payment + Est. Closing Costs + Upfront Cash Fee if unfinanced; displays `$0.00 — Not Applicable` when `feasiblePurchasePrice === false`).
- **Monthly Housing Payment Breakdown (`ToolBreakdownList` + visual stacked bar)**:
  - Principal & Interest ($M_{\text{PI}}$)
  - Property Taxes ($M_{\text{tax}}$)
  - Homeowners Insurance ($M_{\text{ins}}$)
  - PMI / FHA MIP / USDA Annual Fee ($M_{\text{mi}}$ — displays `$0.00` with *"Waived (LTV <= 80%)"* or *"Not applicable (VA)"* subtitle when zero)
  - HOA Dues ($M_{\text{hoa}}$)

#### Stage E — Qualification & Benchmark Assessment
- **DTI Gauges**: Dual horizontal progress bars showing solved `frontEndDtiPct` and `backEndDtiPct` against the chosen target thresholds and educational reference markers (`28%`, `36%`, `43%`).
- **Status Badges (Neutral Educational Language — Zero Approval Claims)**:
  - *Green (`optimal`)*: `"Within Conservative Benchmark (<= 28% / <= 36%)"` (`feasiblePurchasePrice === true`)
  - *Amber (`extended`)*: `"Within Extended / Program Benchmark"` (`feasiblePurchasePrice === true`, above `28/36` but within selected program/custom limit)
  - *Red (`debt-exhausted`)*: `"No Feasible Purchase — Existing Debts Exhaust Housing Budget"` (`maxHousingBudget <= 0`, `feasiblePurchasePrice === false`)
  - *Red (`fixed-costs-exceed-budget`)*: `"No Feasible Purchase — Fixed Housing Costs Exceed Budget"` (`H(0) > maxHousingBudget`, `feasiblePurchasePrice === false`, explicitly showing `fixedCostOverage`)
- **Program Indicators & Eligibility Limitations**:
  - **Conventional**: Shows exact LTV %, PMI status, configurable `3%` down-payment assumption limitation note (typically restricted to eligible 1-unit primary/first-time or income-qualified programs vs `5%–25%+` otherwise), and US USD FHFA Conforming vs. High-Balance vs. Jumbo classification badge (suppressed with USD-only note when `currency !== 'USD'`).
  - **FHA**: Shows UFMIP (`1.75%`), Year-1 MIP rate, MIP duration (`11 years` vs `Life of Loan`), and configurable `3.5%` educational down-payment assumption note (noting HUD FICO >= 580 vs 10% below 580 eligibility rules).
  - **VA**: Shows VA Funding Fee rate & amount, `$0` PMI note, and mandatory **VA Eligibility & Residual Income Reminder** (noting eligible military service/entitlement and regional residual income verification are not modeled by DTI alone).
  - **USDA**: Shows Guarantee/Annual fee summary and **USDA Rural Area & Household Income Limit Reminder**.
- **Mandatory Non-Approval Disclaimer Banner** (rendered prominently on Stages E, F, and Print output):
  > *"Educational Estimate Only — Not a Pre-Approval: These calculations are mathematical estimates based on your inputs, manual tax/insurance estimates, and general reference ratios. Actual mortgage qualification, note rates, and loan approval require formal underwriting by a licensed lender, credit review, asset verification, and property appraisal."*

#### Stage F — Scenarios & Recommendations
- **Live What-If Controls**: Inline sliders/steppers directly above the Stage F comparison cards:
  - Annual Mortgage Note Rate (`-1.0%` to `+1.0%` quick adjust or slider)
  - Extra Down Payment (`+$0` to `+$50,000` or `%` adjust)
  - Monthly Debt Paydown (`-$0` to `-$500/mo`)
  - Displays side-by-side *Baseline* vs. *Adjusted* Max Purchase Price and Estimated Monthly Housing Payment.
- **Recommended Comfort Price Comparison**:
  - When `feasiblePurchasePrice === false`: replaces the comparison prices with a clear `"No Feasible Baseline"` notice directing the user to Stage F What-If debt/income sliders or Stage B fixed expense inputs (never presenting `$0.00` as a "Conservative Comfort" home price).
  - When `feasiblePurchasePrice === true`:
    - *Conservative Comfort Purchase Price*: Computed by **re-solving affordability at `85%` of `maxHousingBudget`** ($H_{\text{comfort}} = 0.85 \times H_{\max}$), **never** by multiplying $P_{\max}$ by `0.85` or conflating monthly budget with purchase price. Displays both $H_{\text{comfort}}$ and solved $P_{\text{comfort}}$ (or `"Fixed Costs Exceed 85% Comfort Budget"` if $H(0) > H_{\text{comfort}}$).
    - *Target Budget Purchase Price*: Solved at `100%` of `maxHousingBudget` ($P_{\max}$).
    - *Cash-Flow Stress Note*: Shows estimated monthly housing total with `+1.0%` note-rate buffer.
- **Cross-Tool Deep Links**: Buttons routing directly via `onSelectCalculator(id)` to `loan-mortgage`, `fha-mortgage-calc`, `va-mortgage-calc`, `usda-mortgage-calc`, `jumbo-mortgage-calc`, and `debt-to-income-calc`.

---

### 4. Empty, Loading, Error & Boundary States
- **Empty State (`ToolResultsPanel state="empty"`)**: Displayed if required income or note-rate fields are cleared (`""`), prompting the user to complete Stage A/C inputs without throwing runtime errors.
- **Validation Error State (`state="error"`)**: Inline field errors (`role="alert"`) + summary banner preventing advance on invalid ranges (`income <= 0`, `negative debts`, `backEndDtiPct < frontEndDtiPct` when enforced, `downPaymentAmount > totalCashAvailable` when cash cap enabled, or `downPaymentPct < minDownPaymentAssumptionPct` when educational floor toggle is enabled).
- **No-Feasible-Purchase Boundary States (`feasiblePurchasePrice === false`)**:
  - **Debt-Exhausted State (`feasibilityStatus === 'debt-exhausted'`)**: When `monthlyDebts >= grossMonthlyIncome * (backEndDtiPct / 100)`, `state="ready"` replaces normal affordable-home hero copy with an explicit **"No Feasible Purchase (`$0.00` Sentinel) — Debt-Exhausted"** alert card. If fixed non-loan expenses ($H(0)$, e.g., insurance/HOA) are `> 0`, it also prominently surfaces `totalMonthlyHousing = $H(0)` and `Fixed-Cost Budget Overage = +$H(0)/mo` alongside remediation tips (pay down recurring debt, extend DTI target, reduce HOA/insurance estimates, or add co-borrower income).
  - **Fixed-Costs-Exceed-Budget State (`feasibilityStatus === 'fixed-costs-exceed-budget'`)**: When `maxHousingBudget > 0` yet `H(0) > maxHousingBudget`, `state="ready"` renders an explicit **"No Feasible Purchase (`$0.00` Sentinel) — Fixed Costs Exceed Housing Budget"** alert card displaying `maxHousingBudget`, `totalMonthlyHousing = $H(0)`, and `fixedCostOverage = $(H(0) - maxHousingBudget)/mo` so fixed HOA/insurance/tax costs exceeding the budget are never misread as an affordable result.
- **Upper-Bound-Exceeded Boundary State**: When `upperBoundExceeded === true` (affordability exceeds `$100,000,000`), renders an explicit `"Exceeds $100,000,000 Search Ceiling"` informational card without displaying `$100,000,000` as a solved maximum purchase price.
- **Loading State**: `React.lazy` fallback (`t('msg.loading')`) handled by `CalculatorView.tsx` `<Suspense>`.

---


## DOCUMENT 5: IMPLEMENTATION AND TEST PLAN
*Source file: `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`*

# GLOVOTOOLS — GAP-01 IMPLEMENTATION AND TEST PLAN
## Home Affordability & Qualification Wizard — Execution & Verification Plan

> **Status**: Read-only specification correction — implementation is **not** authorized and **no GAP-01 tests have been executed**. All test fixtures below define required acceptance criteria for future implementation.

---

### 1. Phased Implementation Plan (Post-Approval Roadmap)

1. **Phase 1 — Pure Calculation Engine (`/src/engine/mortgage/mortgageAffordabilityEngine.ts`)**:
   - Implement `MortgageAffordabilityEngine.calculate(input: AffordabilityInput): AffordabilityResult`.
   - Reuse `MortgageMath.solvePeriodicRate` and `MortgageMath.solvePeriodicPayment` (`src/engine/mortgage/mortgageMath.ts`), `PrecisionEngine.roundFinancial` (`src/engine/PrecisionEngine.ts`), `lookupFhaAnnualMipPct` (`src/engine/mortgage/mortgageRegulatoryData.ts`), `MortgageFhaEngine`, `MortgageVaEngine.lookupFundingFeePct`, `MortgageUsdaEngine`, and `FHFA_CONFORMING_LIMITS` (`src/engine/mortgage/mortgageJumboEngine.ts`).
   - Implement cliff-safe monotonic bisection reverse solver supporting `%` and fixed-`$` down payments, price-dependent taxes/insurance, Conventional 80% LTV PMI cliff, FHA/VA tier jumps, zero-price $H(0)$ safety across all 4 programs (including `P > 0` guard for VA `dp_%`), explicit three-way feasibility classification (`feasible`, `debt-exhausted`, `fixed-costs-exceed-budget`) with `feasiblePurchasePrice` and `fixedCostOverage`, explicit `MAX_SOLVER_PRICE_CEILING = 100_000_000` overflow handling (`upperBoundExceeded: true`, never returning `$100M` as true max), configurable educational down-payment assumptions, cash-at-closing caps, and `conservativeComfortPrice` solved at `0.85 * maxHousingBudget`.
2. **Phase 2 — Contract, Catalog, Details & Registry Wiring**:
   - Create `src/engine/contracts/mortgageAffordabilityBatch.ts` defining `mortgage-affordability-wizard` `CalculationContract` (`inputSchema`, `validate`, `calculate`, `formatResult`, `formulaMeta`).
   - Register in `src/engine/contracts/allContracts.ts`.
   - Add catalog metadata in `src/data/catalog/mortgageExpansionCatalog.ts` (automatically aggregated into `CALCULATORS` in `src/data/calculators.ts`) and methodology/FAQs/disclaimers in `src/data/calculatorDetails.ts`.
3. **Phase 3 — 9-Language Dictionary & Custom Multi-Stage Wizard UI**:
   - Create `src/i18n/affordabilityTranslations.ts` with complete native translations for all 9 locales (`en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl`), including `tool.mortgage-affordability-wizard.title` and `tool.mortgage-affordability-wizard.desc`, and merge into `TRANSLATIONS` in `src/i18n/translations.ts`.
   - Create `src/components/calculator/MortgageAffordabilityWizard.tsx` using `ToolWorkspacePrimitives.tsx` + `useTranslation()` + `useCurrency()`.
   - Wire lazy-loaded route in `src/components/CalculatorView.tsx`, add `'mortgage-affordability-wizard'` to `PHASE4_NATIVE_WORKSPACE_IDS` in `src/components/calculator/toolPageVariant.ts`, and update `CUSTOM_UI_TOOL_IDS` in `src/engine/toolStatus.ts`.
4. **Phase 4 — Automated Verification & Regression Suite**:
   - Author unit, contract, discontinuity, localization, and regression tests in `src/tests/mortgageAffordability.test.ts` (Vitest).
   - Add `'mortgage-affordability-wizard'` to `TESTED_PASSING_TOOL_IDS` in `src/engine/toolStatus.ts` only after all tests pass.

---

### 2. Planned Numerical Test Fixtures & Expected Outputs (Vitest)

> **Precision & Global Solver Invariant Policy**: Monetary results checked with `toBeCloseTo(expected, 1)` (`±$0.05`) or exact `PrecisionEngine.roundFinancial` match (`±$0.01` where specified). **Conditional Budget Invariant**: For genuinely feasible solved-price results (`feasiblePurchasePrice === true && !upperBoundExceeded`), `totalMonthlyHousing <= maxHousingBudget + 0.01` **must** hold. For zero-price sentinel results where no feasible purchase exists (`feasiblePurchasePrice === false`, i.e., `maxHousingBudget <= 0` debt-exhausted or `H(0) > maxHousingBudget`), that invariant is **not applicable**; instead, the engine must explicitly expose `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(Math.max(0, H(0) - maxHousingBudget))` without concealing fixed-cost overages.

#### Fixture 1 — Standard Conventional Purchase (20% Down, No PMI, Front-End DTI Binding)
- **Inputs**:
  - `incomeMode: 'annual'`, `annualIncome: 120000` ($I_{\text{gross}} = 10{,}000.00$/mo)
  - `monthlyDebts: 500`
  - `dtiPreset: 'conservative-28-36'`, `frontEndDtiPct: 28`, `backEndDtiPct: 36`, `enforceFrontEndCap: true`
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.5`, `loanTermYears: 30`
  - `downPaymentMode: 'percent'`, `downPaymentPct: 20`
  - `taxMode: 'rate'`, `annualPropertyTaxRatePct: 1.2`
  - `insuranceMode: 'amount'`, `annualHomeInsurance: 1800` ($150.00$/mo)
  - `monthlyHoa: 100`, `closingCostMode: 'percent'`, `closingCostPct: 3.0`
- **Expected Outputs**:
  - `grossMonthlyIncome`: `$10,000.00`
  - `frontEndHousingCap`: `$2,800.00`; `backEndHousingCap`: `$3,100.00`; `maxHousingBudget`: `$2,800.00` (`bindingConstraint: 'front-end'`)
  - `maxPurchasePrice`: **`$421,032.18`**
  - `maxBaseLoan`: **`$336,825.74`** (`downPaymentAmount`: **`$84,206.44`**, `ltvPct: 80.00%`)
  - `monthlyPI`: **`$2,128.97`**, `monthlyTax`: **`$421.03`**, `monthlyInsurance`: **`$150.00`**, `monthlyHoa`: **`$100.00`**, `monthlyMi`: **`$0.00`**
  - `totalMonthlyHousing`: **`$2,800.00`**
  - `frontEndDtiPct`: **`28.00%`**, `backEndDtiPct`: **`33.00%`**, `budgetHeadroom`: **`$0.00`**
  - `conservativeComfortPrice` (re-solved at $H_{\text{comfort}} = 0.85 \times 2{,}800 = \$2{,}380.00$): **`$351,685.70`** *(verifies non-linear re-solve vs. naive $0.85 \times P_{\max} = \$357{,}877.35$)*
  - `estimatedClosingCosts`: **`$12,630.97`**, `estimatedCashRequiredAtClosing`: **`$96,837.40`** (tolerance `±$0.02` due to component sum rounding)

#### Fixture 2 — Conventional Purchase with Active PMI (10% Down, LTV = 90%)
- **Inputs**:
  - `incomeMode: 'monthly'`, `monthlyIncome: 10000`, `monthlyDebts: 400`, `frontEndDtiPct: 28`, `backEndDtiPct: 36`, `enforceFrontEndCap: true`
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.0`, `loanTermYears: 30`
  - `downPaymentMode: 'percent'`, `downPaymentPct: 10`, `annualPmiRatePct: 0.50`
  - `taxMode: 'rate'`, `annualPropertyTaxRatePct: 1.0`
  - `insuranceMode: 'amount'`, `annualHomeInsurance: 1200` ($100.00$/mo), `monthlyHoa: 0`
- **Expected Outputs**:
  - `maxHousingBudget`: `$2,800.00` (`bindingConstraint: 'front-end'`)
  - `maxPurchasePrice`: **`$408,825.29`**, `maxBaseLoan`: **`$367,942.76`** (`ltvPct: 90.00%`)
  - `monthlyPI`: **`$2,206.00`**, `monthlyTax`: **`$340.69`**, `monthlyInsurance`: **`$100.00`**, `monthlyMi`: **`$153.31`**
  - `totalMonthlyHousing`: **`$2,800.00`**

#### Fixture 3 — PMI 80% LTV Discontinuity Cliff (Fixed-Dollar Down Payment)
- **Purpose**: Verifies the reverse solver handles the discontinuous upward jump at $P^* = 5 \cdot DP_{\$}$ without overshooting into an infeasible PMI-active price.
- **Inputs**:
  - `incomeMode: 'monthly'`, `monthlyIncome: 7500`, `monthlyDebts: 0`
  - `frontEndDtiPct: 26` ($H_{\max} = \$1{,}950.00$), `backEndDtiPct: 36`, `enforceFrontEndCap: true`
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.5`, `loanTermYears: 30`
  - `downPaymentMode: 'amount'`, `downPaymentAmount: 60000`, `annualPmiRatePct: 0.80`
  - `taxMode: 'rate'`, `annualPropertyTaxRatePct: 1.2`, `insuranceMode: 'amount'`, `annualHomeInsurance: 1200` ($100$/mo), `monthlyHoa: 0`
- **Boundary Arithmetic**:
  - At $P^* = \$300{,}000.00$ ($\text{LTV} = 80.00\%$, PMI `$0`): $H(300{,}000) = \$1{,}916.96 \le \$1{,}950.00$.
  - At $P = \$300{,}000.01$ ($\text{LTV} > 80.00\%$, PMI jumps `+$160.00/mo`): $H(300{,}000.01) = \$2{,}076.96 > \$1{,}950.00$.
- **Expected Outputs**:
  - `maxPurchasePrice`: **`$300,000.00`**, `maxBaseLoan`: **`$240,000.00`**, `ltvPct`: **`80.00%`**
  - `monthlyMi`: **`$0.00`**, `totalMonthlyHousing`: **`$1,916.96`** (`<= $1,950.00`)

#### Fixture 4 — Back-End DTI Binding (High Non-Housing Debt)
- **Inputs**:
  - `monthlyIncome: 7500`, `monthlyDebts: 1100`, `frontEndDtiPct: 28`, `backEndDtiPct: 36`, `enforceFrontEndCap: true`
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.5`, `loanTermYears: 30`, `downPaymentMode: 'percent'`, `downPaymentPct: 20`
  - `annualPropertyTaxRatePct: 1.2`, `annualHomeInsurance: 1200`, `monthlyHoa: 50`
- **Expected Outputs**:
  - `frontEndHousingCap`: `$2,100.00`; `backEndHousingCap`: `$1,600.00`; `maxHousingBudget`: **`$1,600.00`** (`bindingConstraint: 'back-end'`)
  - `maxPurchasePrice`: **`$239,410.46`**, `maxBaseLoan`: **`$191,528.36`**
  - `monthlyPI`: **`$1,210.59`**, `monthlyTax`: **`$239.41`**, `monthlyInsurance`: `$100.00`, `monthlyHoa`: `$50.00`
  - `frontEndDtiPct`: **`21.33%`**, `backEndDtiPct`: **`36.00%`**

#### Fixture 5 — Zero Percent (`0%`) Interest Rate Boundary
- **Inputs**:
  - `monthlyIncome: 8000`, `monthlyDebts: 0`, `frontEndDtiPct: 28`, `backEndDtiPct: 36` ($H_{\max} = \$2{,}240.00$)
  - `annualInterestRate: 0`, `loanTermYears: 20` ($N = 240$), `downPaymentMode: 'percent'`, `downPaymentPct: 20`
  - `annualPropertyTaxRatePct: 0`, `annualHomeInsurance: 240` ($20$/mo), `monthlyHoa: 0`
- **Expected Outputs**:
  - `monthlyPI`: **`$2,220.00`**, `maxBaseLoan`: **`$532,800.00`**, `maxPurchasePrice`: **`$666,000.00`**

#### Fixture 6 — FHA Purchase (3.5% Down, 1.75% Financed UFMIP, 0.55% Year-1 MIP)
- **Inputs**:
  - `monthlyIncome: 9000`, `monthlyDebts: 400`, `loanProgram: 'fha'`, `frontEndDtiPct: 31`, `backEndDtiPct: 43`, `enforceFrontEndCap: true` ($H_{\max} = \$2{,}790.00$)
  - `downPaymentMode: 'percent'`, `downPaymentPct: 3.5`, `financeUpfrontFee: true`
  - `annualInterestRate: 6.25`, `loanTermYears: 30`
  - `annualPropertyTaxRatePct: 1.2`, `annualHomeInsurance: 1500` ($125$/mo), `monthlyHoa: 50`
- **Expected Outputs**:
  - `maxPurchasePrice`: **`$349,347.79`**, `maxBaseLoan`: **`$337,120.62`**, `maxTotalLoan` (incl. 1.75% UFMIP): **`$343,020.23`**
  - `monthlyPI`: **`$2,112.03`**, `monthlyMi` (Year-1 MIP at 0.55%): **`$153.62`**, `monthlyTax`: **`$349.35`**, `totalMonthlyHousing`: **`$2,790.00`**
  - **Cross-Engine Parity Check**: Passing `homePrice: 349347.79` into `MortgageFhaEngine.calculate(...)` matches `totalMonthlyPayment`, `monthlyPI`, and `year1MonthlyMip` within `±$0.02`.

#### Fixture 7 — VA Purchase (0% Down, First-Time Use, 2.15% Financed Funding Fee, Back-End 41% Only)
- **Inputs**:
  - `monthlyIncome: 8500`, `monthlyDebts: 500`, `loanProgram: 'va'`, `vaUsage: 'first'`, `isFundingFeeExempt: false`, `financeUpfrontFee: true`
  - `backEndDtiPct: 41`, `enforceFrontEndCap: false` ($H_{\max} = \$2{,}985.00$)
  - `downPaymentMode: 'percent'`, `downPaymentPct: 0`, `annualInterestRate: 6.0`, `loanTermYears: 30`
  - `annualPropertyTaxRatePct: 1.0`, `annualHomeInsurance: 1200` ($100$/mo), `monthlyHoa: 0`
- **Expected Outputs**:
  - `maxPurchasePrice`: **`$414,646.02`**, `maxBaseLoan`: **`$414,646.02`**, `upfrontFeeAmount`: **`$8,914.89`**, `maxTotalLoan`: **`$423,560.91`**
  - `monthlyPI`: **`$2,539.46`**, `monthlyMi`: **`$0.00`**, `monthlyTax`: **`$345.54`**, `totalMonthlyHousing`: **`$2,985.00`**
  - `frontEndDtiPct`: **`35.12%`**, `backEndDtiPct`: **`41.00%`**

#### Fixture 8 — VA Zero-Price Handling, All-Program $H(0)$ Safety & Fixed-Cost Budget Overage
- **Purpose**: Verifies zero-price evaluation $H(0)$ never produces `0/0 = NaN` or `Infinity` in VA `dp_%(P)` or any other program (`conventional`, `fha`, `va`, `usda`), and verifies the solver returns `maxPurchasePrice: 0` as an explicit no-feasible-purchase sentinel while reporting `totalMonthlyHousing = H(0)` and `fixedCostOverage` unhidden when existing debts exhaust the budget.
- **Part A (Direct $H(0)$ Evaluation Across All 4 Programs)**:
  - Inputs: `homePrice = 0`, `downPaymentMode = 'amount'`, `downPaymentAmount = 50000`, `annualPropertyTaxRatePct = 1.2`, `annualHomeInsurance = 1200` (`$100/mo`), `monthlyHoa = 50`, `annualInterestRate = 6.5`, `loanTermYears = 30`.
  - Expected across `'conventional' | 'fha' | 'va' | 'usda'`: `H(0) = $150.00`, `downPaymentPct = 0`, `ltvPct = 0`, `upfrontFeeAmount = 0`, `monthlyPI = 0`, `monthlyMi = 0` (`Number.isFinite(H(0)) === true`, zero `NaN` or `Infinity`).
- **Part B (VA Affordability Solve Forced to `$0` No-Feasible-Purchase Sentinel with Fixed Costs `> $0`)**:
  - Inputs: `monthlyIncome: 5000`, `monthlyDebts: 2100`, `loanProgram: 'va'`, `backEndDtiPct: 41`, `enforceFrontEndCap: false` ($H_{\text{cap,back}} = 2050 - 2100 = -50 \implies H_{\max} = 0$), `downPaymentMode: 'amount'`, `downPaymentAmount: 25000`, `annualInterestRate: 6.0`, `loanTermYears: 30`, `annualHomeInsurance: 1200` (`$100.00/mo`), `monthlyHoa: 50`.
  - Expected Outputs:
    - `feasiblePurchasePrice`: **`false`**
    - `feasibilityStatus`: **`'debt-exhausted'`**
    - `bindingConstraint`: **`'debt-exhausted'`** *(zero-price sentinel: no feasible home purchase exists; not an affordable `$0` home)*
    - `upperBoundExceeded`: **`false`**
    - `maxHousingBudget`: **`0`** (`$0.00`)
    - `maxPurchasePrice`: **`0`** *(no-feasible-purchase sentinel)*, `maxBaseLoan`: **`0`**, `maxTotalLoan`: **`0`**, `conservativeComfortPrice`: **`0`**
    - `downPaymentPct`: **`0`**, `upfrontFeeAmount`: **`0`**, `monthlyPI`: **`0`**, `monthlyMi`: **`0`**
    - `monthlyInsurance`: **`100`**, `monthlyHoa`: **`50`**
    - `totalMonthlyHousing`: **`150`** (`H(0) = $150.00`, unhidden fixed monthly cost)
    - `fixedCostOverage`: **`150`** (`H(0) - maxHousingBudget = $150.00`; global `totalMonthlyHousing <= maxHousingBudget + 0.01` invariant explicitly **not applicable** because `feasiblePurchasePrice === false`)
    - `warnings`: includes **`'DEBT_EXHAUSTED'`** and **`'FIXED_COSTS_EXCEED_BUDGET'`**
    - **Safety Assertion**: Every numeric output satisfies `Number.isFinite(val) && !Number.isNaN(val)` (zero `NaN` or `Infinity`).

#### Fixture 9 — Solver Search Ceiling Exceeded (`>$100,000,000`)
- **Purpose**: Verifies the solver detects affordability exceeding `MAX_SOLVER_PRICE_CEILING = 100_000_000` and never returns the `$100,000,000` ceiling as a solved affordable purchase price.
- **Inputs**:
  - `monthlyIncome: 3000000` (`$36,000,000/yr`), `monthlyDebts: 0`, `frontEndDtiPct: 28`, `backEndDtiPct: 36`, `enforceFrontEndCap: true` ($H_{\max} = \$840{,}000.00$)
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.5`, `loanTermYears: 30`
  - `downPaymentMode: 'percent'`, `downPaymentPct: 20`
  - `taxMode: 'rate'`, `annualPropertyTaxRatePct: 1.2`, `insuranceMode: 'amount'`, `annualHomeInsurance: 1200` (`$100.00/mo`), `monthlyHoa: 0`
- **Boundary Arithmetic at `$100,000,000`**:
  - $L_{\text{base}} = \$80{,}000{,}000$, $M_{\text{PI}} = \$505{,}654.42$, $M_{\text{tax}} = \$100{,}000.00$, $M_{\text{ins}} = \$100.00 \implies H(100{,}000{,}000) = \$605{,}754.42 \le \$840{,}000.00$ (unbounded theoretical price $\approx \$138.68\text{M}$).
- **Expected Outputs**:
  - `maxHousingBudget`: **`$840,000.00`**
  - `upperBoundExceeded`: **`true`**
  - `bindingConstraint`: **`'upper-bound-exceeded'`**
  - `maxPurchasePrice`: **`null`**, `maxBaseLoan`: **`null`**, `maxTotalLoan`: **`null`** (explicitly asserts `result.maxPurchasePrice !== 100000000`)
  - `warnings`: includes **`'SOLVER_UPPER_BOUND_EXCEEDED'`**

#### Fixture 10 — Fixed-Dollar Down Payment Combined with Available-Cash Constraint
- **Purpose**: Verifies fixed-dollar down payment + closing-cost cash ceiling overrides a higher DTI ceiling, and verifies `maxHousingBudget` is reported separately from `totalMonthlyHousing` with exact `budgetHeadroom`.
- **Inputs**:
  - `monthlyIncome: 10000`, `monthlyDebts: 300`, `frontEndDtiPct: 28`, `backEndDtiPct: 36`, `enforceFrontEndCap: true` ($H_{\max} = \$2{,}800.00$)
  - `loanProgram: 'conventional'`, `annualInterestRate: 6.5`, `loanTermYears: 30`, `annualPmiRatePct: 0.55`
  - `downPaymentMode: 'amount'`, `downPaymentAmount: 60000`, `enforceEducationalMinDownPayment: true`, `minDownPaymentAssumptionPct: 3.0`
  - `capByAvailableCash: true`, `totalCashAvailable: 67500`, `closingCostMode: 'percent'`, `closingCostPct: 3.0`
  - `annualPropertyTaxRatePct: 1.2`, `annualHomeInsurance: 1500` (`$125.00/mo`), `monthlyHoa: 100`
- **Boundary Arithmetic**:
  - DTI-only maximum price: $P_{\max,\text{DTI}} = \$383{,}305.77$ (would require $\$60{,}000 + 3\% \times \$383{,}305.77 = \$71{,}499.17 > \$67{,}500$).
  - Educational 3% down-payment assumption cap: $P_{\max,\text{DP}} = \$60{,}000 / 0.03 = \$2{,}000{,}000.00$.
  - Available-cash closing equation: $\$60{,}000 + 0.03 \cdot P \le \$67{,}500 \implies P_{\max,\text{cash}} = \$250{,}000.00$.
- **Expected Outputs**:
  - `maxHousingBudget`: **`$2,800.00`**
  - `maxPurchasePrice`: **`$250,000.00`** (`bindingConstraint: 'cash-available'`)
  - `maxBaseLoan`: **`$190,000.00`**, `downPaymentAmount`: **`$60,000.00`**, `ltvPct`: **`76.00%`** (`monthlyMi: $0.00`)
  - `monthlyPI`: **`$1,200.93`**, `monthlyTax`: **`$250.00`**, `monthlyInsurance`: **`$125.00`**, `monthlyHoa`: **`$100.00`**
  - `totalMonthlyHousing`: **`$1,675.93`** (`< maxHousingBudget`)
  - `budgetHeadroom`: **`$1,124.07`**
  - `estimatedClosingCosts`: **`$7,500.00`**, `estimatedCashRequiredAtClosing`: **`$67,500.00`** (`<= totalCashAvailable`)

---

### 3. Validation, Error, Regression & Localization Test Matrix

| Category | Test Case | Expected Result |
| :--- | :--- | :--- |
| **Input Validation** | `annualIncome <= 0` (and `coBorrowerMonthlyIncome === 0`), or `NaN` / `Infinity` | `CalculationExecutor.execute` returns `success: false` with field-level `CalculationError`. |
| **Input Validation** | Negative `monthlyDebts`, negative `annualInterestRate`, or `loanTermYears: 0` | Rejected cleanly by `ValidationEngine` / `contract.validate`; no `Infinity` or division by zero. |
| **Educational DP Assumption** | Conventional with `downPaymentPct: 1.0` and `enforceEducationalMinDownPayment: false` vs `true` | Allowed cleanly when `enforceEducationalMinDownPayment: false`; capped/flagged only when user enables educational assumption (`true`). |
| **Cash Consistency** | `capByAvailableCash: true`, `downPaymentMode: 'amount'`, `downPaymentAmount: 70000`, `totalCashAvailable: 60000` | Rejected cleanly by `validate()` (`downPaymentAmount` exceeds `totalCashAvailable`). |
| **DTI Consistency** | `enforceFrontEndCap: true` and `backEndDtiPct < frontEndDtiPct` | Rejected with clear cross-field validation error on `backEndDtiPct`. |
| **Debt-Exhausted Edge** | `monthlyIncome: 5000`, `monthlyDebts: 2000`, `backEndDtiPct: 36` ($H_{\text{cap,back}} = -200$), `annualHomeInsurance: 1200`, `monthlyHoa: 50` | `success: true`, `feasiblePurchasePrice: false`, `feasibilityStatus: 'debt-exhausted'`, `maxHousingBudget: 0`, `maxPurchasePrice: 0` (sentinel), `totalMonthlyHousing: 150`, `fixedCostOverage: 150`, `bindingConstraint: 'debt-exhausted'`. |
| **Fixed Costs > Positive Budget** | `monthlyIncome: 5000`, `monthlyDebts: 1700`, `backEndDtiPct: 36` ($H_{\max} = 100$), `annualHomeInsurance: 1200`, `monthlyHoa: 100` ($H(0) = 200$) | `success: true`, `feasiblePurchasePrice: false`, `feasibilityStatus: 'fixed-costs-exceed-budget'`, `maxHousingBudget: 100`, `maxPurchasePrice: 0` (sentinel), `totalMonthlyHousing: 200`, `fixedCostOverage: 100`, `bindingConstraint: 'fixed-costs-exceed-budget'`, warning `'FIXED_COSTS_EXCEED_BUDGET'`. |
| **Precision Rounding & Feasible Invariant** | Verify all returned monetary fields have `<= 2` decimal digits (`PrecisionEngine.roundFinancial`) and `H(P_solved) <= H_max + 0.01` holds whenever `feasiblePurchasePrice === true && !upperBoundExceeded` | Verified across 100 randomized feasible + boundary parameter combinations. |
| **Cross-Engine Parity** | Feed solved `maxPurchasePrice` into `MortgageFhaEngine`, `MortgageVaEngine`, `MortgageUsdaEngine`, and `MortgageMath` | Monthly P&I and Year-1 MIP/fee match within `±$0.05`. |
| **Existing Suite Regression** | Re-run existing `mortgageMath.test.ts`, `fhaMortgage.test.ts`, `vaMortgage.test.ts`, `usdaMortgage.test.ts`, `jumboMortgage.test.ts`, `canadianMortgage.test.ts`, `loanCurrency.test.tsx`, `routerPhase5A.test.ts` | Zero regressions in `loan-mortgage`, `debt-to-income-calc`, or existing 27 mortgage calculators. |
| **9-Language Localization** | Verify `TRANSLATIONS[lang]` contains **distinct non-empty native keys** (not silently falling back to `es`/`en` via `translations.ts:554–565`) for all 9 locales (`en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl`) plus `getLocalizedTool` coverage | 100% key coverage across all 9 locales verified by unit test. |

---


## DOCUMENT 6: SPECIFICATION CORRECTION REPORT
*Source file: `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md`*

# GLOVOTOOLS — GAP-01 SPECIFICATION CORRECTION REPORT
## Final Technical and Mathematical Readiness Review

> **Review Mode**: Strict Read-Only Specification Review.  
> **Application Code Status**: Unmodified. No calculation engines, contracts, tool IDs, catalog entries, translations, tests, or configurations were created or altered. Implementation and deployment remain unauthorized pending approval of this specification package.

---

### 1. Summary of Material Corrections Made

| Area | Prior Specification Deficiency | Correction Applied in Updated Specifications |
| :--- | :--- | :--- |
| **`FormulaEngine.loanPayment` Signature & Rounding** | Prior discovery assumed `FormulaEngine.loanPayment` could serve directly as the core affordability engine without noting its return type or 2-decimal rounding behavior. | Verified `src/engine/FormulaEngine.ts:435–449`: `loanPayment` returns **only** `{ monthlyPayment: number }` and delegates to `loanMonthlyPayment`, which calls `PrecisionEngine.roundFinancial` (`line 448`). Specified `MortgageMath.solvePeriodicPayment` (`src/engine/mortgage/mortgageMath.ts:72–96`) for unrounded internal solver iterations and `PrecisionEngine.roundFinancial` strictly on final outputs (`GLOVOTOOLS_GAP01_EXISTING_FUNCTIONALITY_DISCOVERY.md`, `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`). |
| **Missing Mathematical Specification** | Prior specs listed outputs conceptually without formulas, units, rounding rules, or edge cases. | Defined all 12 mathematical equations (`I_gross`, `DTI_front`, `DTI_back`, `H_max`, `M_PI`, `M_tax`, `M_ins`, `M_hoa`, `M_mi`, `L_max`, `P_max`, `C_close`) with explicit units, **Annual Mortgage Interest Rate (Note Rate)** clarification (including `0%` Note Rate boundary), three-way feasibility distinction (`feasible`, `debt-exhausted`, `fixed-costs-exceed-budget`) with zero-price `$H(0)$` safety across all 4 programs (including `P > 0` guard on VA `dp_%`), `budgetHeadroom`, `fixedCostOverage`, conditional budget invariant (`totalMonthlyHousing <= maxHousingBudget + 0.01` only when `feasiblePurchasePrice === true && !upperBoundExceeded`), and `Conservative Comfort` solved at $0.85 \times H_{\max}$ (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`). |
| **Missing Reverse-Solving Algorithm & Discontinuity / Ceiling Handling** | Prior specs mentioned a "reverse solver" with no algorithm, PMI cliff handling, or ceiling overflow safeguard. | Documented both the closed-form analytical baseline (for constant-LTV `%` down payment) and the 64-iteration **monotonic bracketed bisection solver** covering fixed-dollar down payments, price-dependent taxes/insurance, the **Conventional 80% LTV PMI cliff ($P^* = 5 \cdot DP_{\$}$)**, FHA MIP LTV/balance tiers, VA down-payment fee tiers, optional cash-at-closing caps, and explicit `MAX_SOLVER_PRICE_CEILING = 100_000_000` overflow handling (`upperBoundExceeded: true`, `maxPurchasePrice: null`, never returning `$100M` as true max) (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`). |
| **Qualification, Down-Payment & Jurisdiction Safeguards** | Prior specs blended user assumptions, universal `3%/3.5%` down-payment rules, and US limits without currency/location scope. | Established strict separation between user-selected DTI targets, educational rules of thumb (`28/36`, `43%`), and program benchmarks (FHA `31/43`, VA `41%` back-end + residual income note, USDA `29/41`); converted Conv `3%` / FHA `3.5%` into **configurable educational down-payment assumptions** with explicit eligibility caveats; defined **United States (`US`) / `USD ($)`** MVP jurisdiction with manual property tax/insurance entry and US-only FHFA/FHA threshold guards; mandated explicit non-underwriting/non-pre-approval disclaimers on Stages E, F, and Print output (`GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`, `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`). |
| **UI Dispatch & Registration Accuracy** | Prior architecture omitted how `CalculatorView.tsx`, `EngineCalculatorView.tsx`, `toolPageVariant.ts`, `calculatorDetails.ts`, and `toolStatus.ts` actually dispatch and render tools. | Verified `EngineCalculatorView.tsx` only renders flat schemas and uses `esTranslations.ts` `translateTerm()`. Specified a custom lazy-loaded `MortgageAffordabilityWizard.tsx` wired in `CalculatorView.tsx`, registered in `PHASE4_NATIVE_WORKSPACE_IDS` (`toolPageVariant.ts`), `CUSTOM_UI_TOOL_IDS` (`toolStatus.ts`), `allContracts.ts`, `mortgageExpansionCatalog.ts`, and `calculatorDetails.ts` (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`). |
| **9-Language Localization Gap** | Prior specs assumed `I18nContext` automatically handles all 9 languages cleanly. | Verified `src/i18n/translations.ts:554–565` silently backfills missing keys in `fr`, `de`, `it`, `ja`, `zh-CN`, `pl`, and `pt-BR` with Spanish/English strings, and `LoanCalculator.tsx` hardcodes English. Specified a dedicated 9-language translation module (`affordabilityTranslations.ts`) merged into `TRANSLATIONS`, plus enum-coded engine statuses rather than hardcoded English strings (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`). |
| **Field-by-Field UX & Results Consistency** | Prior UX spec lacked field definitions, validation rules, budget-vs-payment separation, and boundary states. | Added complete field-by-field tables for Stages A–C (using Note Rate terminology and configurable educational DP fields), Stage D separation of `maxHousingBudget` ($H_{\max}$) vs `totalMonthlyHousing` ($H(P_{\max})$ or unhidden $H(0)$) + `Monthly Budget Headroom` / `Fixed-Cost Budget Overage`, Stage E eligibility caveats & distinct no-feasible-purchase vs. feasible status badges, Stage F `Conservative Comfort` solved at $0.85 \times H_{\max}$ (suppressed when `feasiblePurchasePrice === false`), and Upper-Bound-Exceeded / Debt-Exhausted / Fixed-Costs-Exceed-Budget boundary states (`GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`). |
| **Test Plan & Numerical Fixtures** | Prior test plan had 4 high-level bullets with no expected numerical outputs or boundary/discontinuity/i18n tests. | Added **10 verified numerical and boundary test fixtures** (Conventional 20%, Conventional 10% w/ PMI, PMI 80% LTV cliff discontinuity, Back-End DTI binding, `0%` Note Rate boundary, FHA 3.5% w/ UFMIP+MIP, VA 0% w/ funding fee, VA zero-price `$H(0)$` safety & `$0` no-feasible-purchase sentinel with unhidden `$150` `totalMonthlyHousing` / `fixedCostOverage`, `>$100M` solver ceiling overflow, and fixed-dollar DP + available-cash cap), conditional invariant policy, fixed-costs > budget test row, cross-engine parity checks, regression suite list, and 9-language assertions—explicitly marked as unexecuted future acceptance criteria (`GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`). |

---

### 2. Remaining Open Product Decisions (Non-Blocking, Defaulted in Spec)
1. **Default Closing Cost Percentage (`3.0%`) vs. Regional Presets**: The specification defaults closing costs to `3.0%` of purchase price (user-editable `%` or `$`), while property taxes and homeowners insurance are manually entered user estimates for the US/USD MVP. Product owners may optionally tune defaults or add state-level property tax lookup tables in a later phase.
2. **Conventional PMI Rate Default (`0.55%`) vs. Credit-Score Tiering**: The specification uses an editable `0.55%` annual PMI default rather than asking for user credit scores to avoid implying credit-pull underwriting; product owners should confirm if optional credit-tier PMI presets are desired later.
3. **Single-Program Execution vs. Side-by-Side 4-Program Matrix**: The specification models one primary selected loan program per calculation with Stage F What-If controls and cross-tool links; a simultaneous 4-program comparison table can be layered cleanly on top of `MortgageAffordabilityEngine.calculate` if desired.

---

### 3. Final Readiness Conclusion

**Assessment: `Ready for implementation specification approval`**

All five GAP-01 specification documents and the final readiness correction deliverables have been aligned against verified live repository source code, exact mathematical formulas and discontinuity/ceiling-safe reverse-solving algorithms are specified, mandatory regulatory/jurisdiction/non-approval safeguards are defined, and 10 verifiable numerical and boundary acceptance fixtures are documented. **No application source code has been modified and no GAP-01 tests have been executed**; this package is ready for formal review and implementation authorization.

---


## DOCUMENT 7: FINAL READINESS CORRECTION REPORT
*Source file: `GLOVOTOOLS_GAP01_FINAL_READINESS_CORRECTION_REPORT.md`*

# GLOVOTOOLS — GAP-01 FINAL READINESS CORRECTION REPORT
## Strict Read-Only Mode — No Implementation

> **Review Mode**: Strict Read-Only Specification Correction.  
> **Application Code Status**: Unmodified. No application source files, calculation engines, contracts, tool IDs, catalog metadata, translations, tests, or configurations were created, altered, or executed. Implementation and deployment remain unauthorized.

---

### 1. Summary of Six Final Readiness Corrections

| # | Readiness Issue | Resolution & Specification Changes Applied | Updated Specification Documents |
| :--- | :--- | :--- | :--- |
| **1** | **Reverse Solver Upper Bound (`>$100,000,000`)** | Defined `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`$100,000,000`). Both the closed-form analytical baseline and the bracketed bisection solver now explicitly test $H(100{,}000{,}000) \le H_{\max}$ (when not capped lower by available cash or educational down-payment limits). If exceeded, the engine halts immediately and returns `upperBoundExceeded: true`, `bindingConstraint: 'upper-bound-exceeded'`, `maxPurchasePrice: null`, `maxBaseLoan: null`, `maxTotalLoan: null`, and warning `'SOLVER_UPPER_BOUND_EXCEEDED'`. Never returns `$100,000,000` as a solved affordable price. Added UI boundary card and **Fixture 9**. | `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`, `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` |
| **2** | **VA Zero-Price Handling, All-Program $H(0)$ Safety & Fixed-Cost Feasibility Sentinel** | Added explicit `P > 0` guards on $DP(P)$, $\text{LTV}(P)$, and VA down-payment percentage $dp_{\%}(P) = P > 0 ? \min(100, DP(P)/P \times 100) : 0$, plus $L_{\text{base}}(0) = 0$ and $F_{\text{up}}(0) = 0$, preventing `0/0 = NaN` in VA funding-fee tier lookups. Documented verified live guard in `src/engine/mortgage/mortgageVaEngine.ts:60` and proved $H(0) = M_{\text{ins}}(0) + M_{\text{hoa}}$ is strictly finite across all four loan programs (`conventional`, `fha`, `va`, `usda`). Added three-way feasibility classification (`feasible`, `debt-exhausted`, `fixed-costs-exceed-budget`) with `feasiblePurchasePrice: false`, `fixedCostOverage`, and conditional budget invariant scoping (`totalMonthlyHousing <= maxHousingBudget + 0.01` applies only when `feasiblePurchasePrice === true && !upperBoundExceeded`). Updated **Fixture 8** (Parts A & B). | `GLOVOTOOLS_GAP01_EXISTING_FUNCTIONALITY_DISCOVERY.md`, `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`, `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md`, `GLOVOTOOLS_GAP01_FINAL_FIXED_COST_FEASIBILITY_CORRECTION_REPORT.md` |
| **3** | **Minimum Down-Payment Assumptions (Non-Universal Rules)** | Replaced mandatory enforcement of Conventional `3%` and FHA `3.5%` minimums with user-configurable educational assumption controls (`enforceEducationalMinDownPayment`, `minDownPaymentAssumptionPct`). Documented program eligibility caveats (Conventional `3%` limited to eligible 1-unit primary-residence / first-time or income-qualified programs vs `5%–25%+` for repeat/multi-unit/jumbo; FHA `3.5%` generally `FICO >= 580` vs `10%` for `500–579`; VA entitlement/residual income; USDA rural/income limits) and reinforced non-approval disclaimers. | `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`, `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` |
| **4** | **Interest-Rate Terminology (`Note Rate` vs. `APR`)** | Replaced `APR` / `APR %` terminology across requirements, formulas, field labels, tooltips, test fixtures, and reports with **Annual Mortgage Interest Rate (Note Rate)**, explicitly clarifying that P&I calculations use the mortgage note rate rather than Truth-in-Lending APR (which folds in financed fees, points, and mortgage insurance). | All 5 core GAP-01 specification documents + `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` |
| **5** | **Jurisdiction, Currency & Manual Tax/Insurance Scope** | Explicitly scoped the initial MVP to **United States (`US`)** residential lending conventions with base currency **`USD ($)`**. Clarified that property taxes and homeowners insurance are **manually entered user estimates** (no geographic/ZIP-code lookup table or external tax API in MVP), verified `CurrencyContext` formats display symbols/rates without converting US statutory thresholds, and restricted FHFA/FHA USD dollar limit badges (`$726,200`, `$832,750`, `$1,249,125`) from implying applicability to other currencies or jurisdictions. | All 5 core GAP-01 specification documents + `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` |
| **6** | **Results-Screen Consistency (`maxHousingBudget` vs. `totalMonthlyHousing` & Conservative Comfort)** | Separated **Max Monthly Housing Budget** ($H_{\max}$) from **Estimated Monthly Payment at Max Purchase Price** ($H(P_{\max})$) and added **Monthly Budget Headroom** ($\max(0, H_{\max} - H(P_{\max}))$) for cases where cash or down-payment caps bind below DTI (`totalMonthlyHousing < maxHousingBudget`). Defined **Conservative Comfort Purchase Price ($P_{\text{comfort}}$)** strictly by re-running the full reverse affordability solver at $0.85 \times H_{\max}$ (verified on Fixture 1: $P_{\text{comfort}} = \$351{,}685.70$ at $H_{\text{comfort}} = \$2{,}380.00$, avoiding the `+$6,191.65` error of naive $0.85 \times P_{\max} = \$357{,}877.35$). Added **Fixture 10** covering fixed-dollar down payment + available-cash cap separation. | `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`, `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` |

---

### 2. Summary of Three Newly Added Numerical & Boundary Test Fixtures

All new fixtures in `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md` are future acceptance criteria (unexecuted in read-only mode) and have been arithmetically verified:

1. **Fixture 8 — VA Zero-Price Handling, All-Program $H(0)$ Safety & Fixed-Cost Budget Overage**
   - **Part A ($H(0)$ evaluation across `'conventional' | 'fha' | 'va' | 'usda'`)**: With `homePrice = 0`, `downPaymentAmount = 50000`, `annualHomeInsurance = 1200`, `monthlyHoa = 50`: asserts `H(0) = $150.00`, `downPaymentPct = 0`, `ltvPct = 0`, `upfrontFeeAmount = 0`, `monthlyPI = 0`, `monthlyMi = 0`, `Number.isFinite(H(0)) === true`, and zero `NaN` / `Infinity`.
   - **Part B (VA debt-exhausted solve forced to `$0` no-feasible-purchase sentinel with `$150` unhidden fixed costs)**: With `monthlyIncome: 5000`, `monthlyDebts: 2100`, `va` (`41%` DTI cap -> $H_{\max} = 0$), `annualHomeInsurance: 1200`, `monthlyHoa: 50`: asserts `feasiblePurchasePrice: false`, `feasibilityStatus: 'debt-exhausted'`, `bindingConstraint: 'debt-exhausted'`, `maxHousingBudget: 0`, `maxPurchasePrice: 0` (sentinel), `totalMonthlyHousing: 150`, `fixedCostOverage: 150`, `downPaymentPct: 0`, `upfrontFeeAmount: 0`, `warnings` containing `'DEBT_EXHAUSTED'` and `'FIXED_COSTS_EXCEED_BUDGET'`, and zero `NaN` / `Infinity`.
2. **Fixture 9 — Solver Search Ceiling Exceeded (`>$100,000,000`)**
   - With `monthlyIncome: 3000000`, `monthlyDebts: 0`, `28/36` ($H_{\max} = \$840{,}000.00$), `conventional`, `6.5%` Note Rate, `30yr`, `20%` down, `1.2%` tax, `$1200/yr` ins: $H(100{,}000{,}000) = \$605{,}754.42 \le \$840{,}000.00$ (unbounded price $\approx \$138.68\text{M}$).
   - Asserts `upperBoundExceeded: true`, `bindingConstraint: 'upper-bound-exceeded'`, `maxPurchasePrice: null`, `maxBaseLoan: null`, `maxTotalLoan: null`, `warnings: ['SOLVER_UPPER_BOUND_EXCEEDED']`, and `result.maxPurchasePrice !== 100000000`.
3. **Fixture 10 — Fixed-Dollar Down Payment Combined with Available-Cash Constraint**
   - With `monthlyIncome: 10000`, `monthlyDebts: 300` ($H_{\max} = \$2{,}800.00$), `6.5%` Note Rate, `30yr`, `downPaymentAmount: 60000`, `capByAvailableCash: true`, `totalCashAvailable: 67500`, `closingCostPct: 3.0`: DTI cap (`$383,305.77`) is overridden by the cash equation $\$60{,}000 + 0.03 P \le \$67{,}500 \implies P_{\max} = \$250{,}000.00$ (`bindingConstraint: 'cash-available'`).
   - Asserts `maxBaseLoan: $190,000.00`, `ltvPct: 76.00%`, `monthlyMi: $0.00`, `monthlyPI: $1,200.93`, `monthlyTax: $250.00`, `monthlyInsurance: $125.00`, `monthlyHoa: $100.00`, `maxHousingBudget: $2,800.00`, `totalMonthlyHousing: $1,675.93`, `budgetHeadroom: $1,124.07`, `estimatedClosingCosts: $7,500.00`, and `estimatedCashRequiredAtClosing: $67,500.00`.

Also added Stage F **Conservative Comfort** re-solve parity check on Fixture 1 ($H_{\text{comfort}} = 0.85 \times \$2{,}800.00 = \$2{,}380.00 \implies P_{\text{comfort}} = \$351{,}685.70$).

---

### 3. Cross-Document Consistency Verification

- Audited all five core GAP-01 specification documents and `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md` to confirm:
  - Zero remaining references where `APR` is conflated with mortgage note rate calculations.
  - Zero remaining rules asserting Conventional `3%` or FHA `3.5%` down payments as universal qualification rules.
  - Uniform `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`upperBoundExceeded: true`, `maxPurchasePrice: null`), VA zero-price `P > 0` safety, explicit three-way feasibility distinction (`feasible`, `debt-exhausted`, `fixed-costs-exceed-budget`) with conditional budget invariant (`totalMonthlyHousing <= maxHousingBudget + 0.01` scoped strictly to feasible solved prices), `US` / `USD ($)` MVP scope, `maxHousingBudget` vs `totalMonthlyHousing` separation, and `P_comfort` solved at `0.85 * H_max`.
- Regenerated `GLOVOTOOLS_GAP01_FINAL_REVIEW_PACKAGE.md` verbatim across all updated GAP-01 deliverables.

---

### 4. Final Readiness Assessment

**Assessment: `Ready for implementation specification approval`**

All six final readiness review findings have been resolved across the GAP-01 specification documents, with explicit mathematical definitions, boundary safeguards, regulatory/jurisdiction limits, UI consistency guarantees, and **10** verified numerical/boundary acceptance fixtures. **No application source code, registries, contracts, translations, or tests were modified or executed; implementation remains unstarted pending formal authorization.**

---


## DOCUMENT 8: FINAL FIXED-COST FEASIBILITY CORRECTION REPORT
*Source file: `GLOVOTOOLS_GAP01_FINAL_FIXED_COST_FEASIBILITY_CORRECTION_REPORT.md`*

# GLOVOTOOLS — GAP-01 FINAL FIXED-COST FEASIBILITY CORRECTION REPORT
## Strict Read-Only Documentation Only

> **Mode**: Strict Read-Only Documentation Correction.  
> **Application Code Status**: Unmodified. No application source files, calculation engines, contracts, catalog entries, tool IDs, translations, tests, or configurations were created, modified, or executed. Implementation and deployment remain unauthorized.

---

### 1. Problem Corrected

In `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, **Fixture 8 Part B** modeled a debt-exhausted VA borrower (`monthlyIncome = $5,000`, `monthlyDebts = $2,100`, `41%` DTI cap $\implies H_{\max} = \$0.00$) with non-loan fixed housing expenses (`annualHomeInsurance = $1,200` = `$100/mo` and `monthlyHoa = $50/mo`, giving $H(0) = \$150.00$) and `maxPurchasePrice = $0`.

Because $H(0) = \$150.00 > H_{\max} = \$0.00$, the blanket statement in the test plan claiming:
> `solver invariant totalMonthlyHousing <= maxHousingBudget + 0.01 verified on every fixture`

could not hold for zero-price sentinel cases where no feasible purchase price exists.

---

### 2. Exact Corrections Applied

1. **Three-Way Feasibility Regime Distinction** (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`):
   - **Debt-Exhausted (`feasibilityStatus: 'debt-exhausted'`, `feasiblePurchasePrice: false`)**: Existing non-housing debts equal or exceed the back-end DTI allowance ($H_{\text{cap,back}} \le 0 \implies H_{\max} = 0$). Solver returns the zero-price sentinel (`maxPurchasePrice: 0`, `maxBaseLoan: 0`, `maxTotalLoan: 0`, `conservativeComfortPrice: 0`), `bindingConstraint: 'debt-exhausted'`, and exposes `totalMonthlyHousing = roundFinancial(H(0))` alongside `fixedCostOverage = roundFinancial(H(0))` (plus `'DEBT_EXHAUSTED'`, and `'FIXED_COSTS_EXCEED_BUDGET'` whenever $H(0) > 0$).
   - **Fixed Costs Exceed Available Budget (`feasibilityStatus: 'fixed-costs-exceed-budget'`, `feasiblePurchasePrice: false`)**: `maxHousingBudget > 0`, yet non-loan fixed housing expenses (fixed property tax, fixed homeowners insurance, HOA dues) already exceed `maxHousingBudget` at $P = 0$ ($H(0) > H_{\max}$). Solver returns the zero-price sentinel (`maxPurchasePrice: 0`, `maxBaseLoan: 0`, `maxTotalLoan: 0`, `conservativeComfortPrice: 0`), `bindingConstraint: 'fixed-costs-exceed-budget'`, `totalMonthlyHousing = roundFinancial(H(0))`, `fixedCostOverage = roundFinancial(H(0) - H_{\max})`, and warning `'FIXED_COSTS_EXCEED_BUDGET'`.
   - **Genuinely Feasible Solved Purchase Price (`feasibilityStatus: 'feasible'`, `feasiblePurchasePrice: true`)**: $H_{\max} > 0$ and $H(0) \le H_{\max}$ (with `!upperBoundExceeded`). A valid affordable purchase price $P_{\max}$ is solved, `fixedCostOverage: 0`, and `totalMonthlyHousing <= maxHousingBudget + 0.01` holds. *(When affordability exceeds `$100,000,000` with no lower cap, `feasibilityStatus: 'upper-bound-exceeded'`, `upperBoundExceeded: true`, `feasiblePurchasePrice: true`, and `maxPurchasePrice: null`.)*

2. **Conditional Global Solver Invariant** (`GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`, `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`, `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`):
   - Scoped `totalMonthlyHousing <= maxHousingBudget + 0.01` strictly to **genuinely feasible solved-price results** (`feasiblePurchasePrice === true && !upperBoundExceeded`).
   - Explicitly excluded zero-price sentinel results (`feasiblePurchasePrice === false`) from that invariant and mandated reporting unhidden `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(Math.max(0, H(0) - maxHousingBudget))` instead of clamping or masking the `$150` fixed-cost overage.

3. **Updated Fixture 8 Expectations & Added Fixed-Costs > Budget Test Row** (`GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`):
   - Preserved **Part A** ($H(0) = \$150.00$, `downPaymentPct = 0`, `upfrontFeeAmount = 0`, zero `NaN` / `Infinity` across `'conventional' | 'fha' | 'va' | 'usda'`).
   - Updated **Part B** expected outputs explicitly:
     - `feasiblePurchasePrice: false`
     - `feasibilityStatus: 'debt-exhausted'`
     - `bindingConstraint: 'debt-exhausted'` (no-feasible-purchase sentinel interpretation)
     - `upperBoundExceeded: false`
     - `maxHousingBudget: 0`
     - `maxPurchasePrice: 0` (zero-price sentinel), `maxBaseLoan: 0`, `maxTotalLoan: 0`, `conservativeComfortPrice: 0`
     - `downPaymentPct: 0`, `upfrontFeeAmount: 0`, `monthlyPI: 0`, `monthlyMi: 0`
     - `monthlyInsurance: 100`, `monthlyHoa: 50`
     - `totalMonthlyHousing: 150` ($H(0)$ fixed cost total, unhidden)
     - `fixedCostOverage: 150` (explicit overage above `$0` budget; global `<= maxHousingBudget + 0.01` invariant explicitly not applicable)
     - `warnings`: includes `'DEBT_EXHAUSTED'` and `'FIXED_COSTS_EXCEED_BUDGET'`
     - All numeric outputs verified `Number.isFinite(val) && !Number.isNaN(val)` (zero `NaN` or `Infinity`).
   - Added a dedicated **Fixed Costs > Positive Budget** row in Section 3 (`H_max = 100`, `H(0) = 200` $\implies$ `feasiblePurchasePrice: false`, `feasibilityStatus: 'fixed-costs-exceed-budget'`, `maxPurchasePrice: 0`, `totalMonthlyHousing: 200`, `fixedCostOverage: 100`).

4. **UX Distinction Between Zero-Price Sentinel & Normal Affordable Results** (`GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`):
   - Stage D gates Hero Tile #1 on `feasiblePurchasePrice === false`, replacing positive purchase framing with a **`No Feasible Purchase ($0.00 Sentinel)`** warning badge, and renders a highlighted red **`Fixed-Cost Budget Overage`** tile whenever $H(0) > H_{\max}$.
   - Stage E separates red `debt-exhausted` and `fixed-costs-exceed-budget` badges from feasible benchmark statuses.
   - Stage F suppresses `Conservative Comfort` / `Target Budget` comparison cards when `feasiblePurchasePrice === false` (rendering `"No Feasible Baseline"` instead of displaying `$0.00` as a comfort purchase price).
   - Section 4 explicitly documents both **Debt-Exhausted** and **Fixed-Costs-Exceed-Budget** boundary cards.

---

### 3. Documents Updated

1. `GLOVOTOOLS_GAP01_TECHNICAL_ARCHITECTURE.md`
2. `GLOVOTOOLS_GAP01_IMPLEMENTATION_AND_TEST_PLAN.md`
3. `GLOVOTOOLS_GAP01_PRODUCT_REQUIREMENTS.md`
4. `GLOVOTOOLS_GAP01_UX_SCREEN_SPECIFICATION.md`
5. `GLOVOTOOLS_GAP01_SPECIFICATION_CORRECTION_REPORT.md`
6. `GLOVOTOOLS_GAP01_FINAL_READINESS_CORRECTION_REPORT.md`
7. `GLOVOTOOLS_GAP01_FINAL_FIXED_COST_FEASIBILITY_CORRECTION_REPORT.md` *(newly created)*
8. `GLOVOTOOLS_GAP01_FINAL_REVIEW_PACKAGE.md` *(regenerated verbatim across all 8 GAP-01 documents)*

---

### 4. Final Readiness Assessment

**Assessment: `Ready for implementation specification approval`**

All mathematical invariants, zero-price sentinel conditions (`debt-exhausted` vs. `fixed-costs-exceed-budget`), unhidden fixed-cost overage outputs, Stage D–F UX differentiations, and **Fixture 8 Part B** expectations are now mutually consistent across the entire GAP-01 specification package. **No application source code, engines, contracts, catalogs, translations, or tests were modified or executed; implementation remains unstarted pending formal authorization.**

---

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

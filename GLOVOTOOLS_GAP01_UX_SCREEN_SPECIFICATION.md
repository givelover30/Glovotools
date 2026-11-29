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

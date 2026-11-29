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

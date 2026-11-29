# GLOVOTOOLS — MEX-08: LAND LOAN CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-08`  
**Architecture Decision:** **NEW standalone calculation engine** (`src/engine/mortgage/landLoanEngine.ts`) + NEW contract (`land-loan-calc`) + NEW catalog entry + NEW React UI (`LandLoanCalculator.tsx`)  
**Readiness Certification:** **`READY WITH DOCUMENTED ASSUMPTIONS`** — Amortization and optional balloon/construction roll-in math are exact; lot-type LTV tiers and typical rate/term presets are explicitly documented as **configurable industry underwriting heuristics** rather than statutory limits.

---

## 1. Purpose & Domain Scope
Land loans (raw land, improved lots, and construction-ready parcels) have fundamentally different financing terms than standard residential home mortgages: higher required down payments, shorter amortization terms, higher interest rates, frequent 3–7 year balloon maturities, and optional transitions into construction-to-permanent financing.

This calculator models:
1. **Three Lot Classifications (with editable heuristic defaults):**
   - `raw-land`: Unimproved acreage (no utilities/roads). Typical benchmark max LTV `50%–65%` (default down payment `35%`, default rate `8.5%`, default amort `15 yrs`).
   - `improved-lot`: Subdivided lot with road access & utilities stubbed. Typical benchmark max LTV `65%–75%` (default down payment `25%`, default rate `7.75%`, default amort `15 yrs`).
   - `construction-ready`: Permitted/shovel-ready parcel with build plans. Typical benchmark max LTV `75%–80%` (default down payment `20%`, default rate `7.25%`, default amort `20 yrs`).
2. **Amortizing vs. Balloon Maturity:** Optional balloon due in `balloonYears` (e.g., 5 years) while amortizing over `amortYears` (e.g., 15 years).
3. **Optional Construction Roll-In Phase:** Estimates remaining land balance at construction start, average-draw interest-only construction financing cost during build months, combined permanent loan balance (`landBalanceAtStart + constructionCost`), and permanent post-construction monthly P&I.

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `landType` | `select` | `'raw-land' \| 'improved-lot' \| 'construction-ready'` | `'raw-land'` | — | — | Yes | Applies preset hint & benchmark LTV advisory range. |
| `landPurchasePrice` | `currency` | `$` | `150000` | `1000` | `100000000` | Yes | Parcel price. |
| `downPaymentMode` | `select` | `'percent' \| 'amount'` | `'percent'` | — | — | Yes | Percent or currency amount. |
| `downPaymentPct` | `percentage` | `%` | `35` | `0` | `99.99` | Conditional | Advisory warning if LTV exceeds lot-type benchmark. |
| `downPaymentAmount` | `currency` | `$` | `52500` | `0` | `< landPurchasePrice` | Conditional | Leaves `landLoanAmount > 0`. |
| `annualInterestRate` | `percentage` | `% APR` | `8.5` | `0` | `50` | Yes | Zero-rate safe. |
| `amortYears` | `integer` | `years` | `15` | `1` | `30` | Yes | Amortization schedule length. |
| `hasBalloon` | `checkbox` | `boolean` | `true` | — | — | Yes | Enables balloon maturity modeling. |
| `balloonYears` | `integer` | `years` | `5` | `1` | `<= amortYears` | Conditional | Required if `hasBalloon === true`. |
| `closingCosts` | `currency` | `$` | `3500` | `0` | `5000000` | No | Upfront lender/title/survey costs (paid in cash). |
| `annualPropertyTax` | `currency` | `$/yr` | `1200` | `0` | `500000` | No | Annual raw land tax. |
| `includeConstructionRollIn` | `checkbox` | `boolean` | `false` | — | — | No | Enables Phase 2 construction roll-in estimator. |
| `monthsUntilConstruction` | `integer` | `months` | `12` | `0` | `<= amortYears*12` | Conditional | Land payments made before construction loan pays off lot. |
| `constructionBudget` | `currency` | `$` | `350000` | `0` | `50000000` | Conditional | Hard/soft construction cost. |
| `constructionMonths` | `integer` | `months` | `12` | `1` | `36` | Conditional | Build duration. |
| `constructionRatePct` | `percentage` | `% APR` | `8.5` | `0` | `50` | Conditional | Interest-only draw rate during construction. |
| `avgDrawUtilizationPct` | `percentage` | `%` | `50` | `10` | `100` | Conditional | Average % of construction budget drawn over build (`50%` standard linear draw). |
| `permanentRatePct` | `percentage` | `% APR` | `6.5` | `0` | `50` | Conditional | Post-construction permanent mortgage rate. |
| `permanentTermYears` | `integer` | `years` | `30` | `5` | `40` | Conditional | Post-construction permanent mortgage term. |

---

## 3. Output Fields

- **Primary Metric:** `monthlyLandPaymentPI` (Monthly Principal & Interest on Land Loan)
- **Secondary Metrics:**
  - `landLoanAmount` (`landPurchasePrice - downPaymentAmount`)
  - `ltvPct` (`(landLoanAmount / landPurchasePrice) * 100`)
  - `ltvAdvisoryStatus`: `'within_typical_range' | 'above_typical_range'` (compares against configurable lot benchmark: `65%` raw, `75%` improved, `80%` construction-ready)
  - `monthlyPropertyTax` (`annualPropertyTax / 12`)
  - `totalMonthlyHoldingCost` (`monthlyLandPaymentPI + monthlyPropertyTax`)
  - `balloonBalanceDue` (`0` if `!hasBalloon`, else remaining balance at `balloonYears * 12`)
  - `totalInterestToBalloonOrPayoff` (if `hasBalloon`, `monthlyPI * k + balloon - landLoan`; else `monthlyPI * n - landLoan`)
  - `totalCashAtClosing` (`downPaymentAmount + closingCosts`)
- **Construction Roll-In Outputs (when `includeConstructionRollIn === true`):**
  - `landBalanceAtConstructionStart`
  - `estimatedConstructionInterestIO` (`constructionBudget * (avgDrawUtilizationPct / 100) * (constructionRatePct / 100 / 12) * constructionMonths`)
  - `combinedPermanentLoanAmount` (`landBalanceAtConstructionStart + constructionBudget`)
  - `estimatedPermanentMonthlyPI`

---

## 4. Exact Mathematical Formulas & Pseudocode

```ts
export const LAND_TYPE_BENCHMARKS = {
  'raw-land': { typicalMaxLtvPct: 65, defaultDownPct: 35, defaultRatePct: 8.5, defaultAmortYears: 15 },
  'improved-lot': { typicalMaxLtvPct: 75, defaultDownPct: 25, defaultRatePct: 7.75, defaultAmortYears: 15 },
  'construction-ready': { typicalMaxLtvPct: 80, defaultDownPct: 20, defaultRatePct: 7.25, defaultAmortYears: 20 }
} as const;

export function calculateLandLoan(input: LandLoanInput): LandLoanResult {
  const dpAmount = input.downPaymentMode === 'percent'
    ? input.landPurchasePrice * (input.downPaymentPct / 100)
    : input.downPaymentAmount;
  const loanAmount = Math.max(0, input.landPurchasePrice - dpAmount);
  const ltvPct = (loanAmount / input.landPurchasePrice) * 100;
  const benchmark = LAND_TYPE_BENCHMARKS[input.landType];

  const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
  const n = input.amortYears * 12;
  const monthlyPI = solvePeriodicPayment(loanAmount, r, n);

  const balloonBalanceDue = input.hasBalloon
    ? solveBalanceAfterPeriods(loanAmount, r, monthlyPI, input.balloonYears * 12)
    : 0;

  const totalInterest = input.hasBalloon
    ? monthlyPI * (input.balloonYears * 12) + balloonBalanceDue - loanAmount
    : monthlyPI * n - loanAmount;

  let rollIn = undefined;
  if (input.includeConstructionRollIn) {
    const landBalAtStart = solveBalanceAfterPeriods(loanAmount, r, monthlyPI, input.monthsUntilConstruction);
    const estConstIO = input.constructionBudget
      * (input.avgDrawUtilizationPct / 100)
      * (input.constructionRatePct / 100 / 12)
      * input.constructionMonths;
    const permLoan = landBalAtStart + input.constructionBudget;
    const permRate = input.permanentRatePct > 0 ? input.permanentRatePct / 100 / 12 : 0;
    const permPI = solvePeriodicPayment(permLoan, permRate, input.permanentTermYears * 12);
    rollIn = {
      landBalanceAtConstructionStart: roundFinancial(landBalAtStart),
      estimatedConstructionInterestIO: roundFinancial(estConstIO),
      combinedPermanentLoanAmount: roundFinancial(permLoan),
      estimatedPermanentMonthlyPI: roundFinancial(permPI)
    };
  }

  return {
    landLoanAmount: roundFinancial(loanAmount),
    ltvPct: roundTo(ltvPct, 2),
    ltvAdvisoryStatus: ltvPct <= benchmark.typicalMaxLtvPct ? 'within_typical_range' : 'above_typical_range',
    monthlyLandPaymentPI: roundFinancial(monthlyPI),
    monthlyPropertyTax: roundFinancial(input.annualPropertyTax / 12),
    totalMonthlyHoldingCost: roundFinancial(monthlyPI + input.annualPropertyTax / 12),
    balloonBalanceDue: roundFinancial(balloonBalanceDue),
    totalInterestToBalloonOrPayoff: roundFinancial(totalInterest),
    totalCashAtClosing: roundFinancial(dpAmount + input.closingCosts),
    rollIn
  };
}
```

---

## 5. Units, Precision, Rounding & Formatting
- Monetary outputs rounded with `PrecisionEngine.roundFinancial()`.
- LTV and rates rounded to 2 decimal places.
- Uses `useCurrency()` in UI.

---

## 6. Edge Cases, Validation & Limitations
- **`annualInterestRate === 0`:** Safe linear division; balloon balance reduces linearly.
- **`balloonYears > amortYears`:** Hard validation error (`Balloon maturity cannot exceed amortization term`).
- **LTV above lot benchmark (e.g., 10% down on Raw Land = 90% LTV):** Produces non-blocking advisory warning (`ltvAdvisoryStatus = 'above_typical_range'`), allowing scenario exploration.
- **Limitations:** Land lending terms depend heavily on local credit unions, Farm Credit lenders, and zoning/perc-test status; construction interest draw estimate uses an average utilization ratio rather than an itemized milestone draw calendar.

---

## 7. Architectural Mapping
- **Engine:** New `src/engine/mortgage/landLoanEngine.ts`.
- **Contract:** New contract `land-loan-calc` registered in `ALL_REGISTERED_CONTRACTS` (`category: 'real-estate'`, `subcategoryId: 'mortgages-loans'`, or `'financial'`/`'loans-mortgages'` — recommended `'real-estate'` / `'mortgages-loans'` with `land`, `lot`, `mortgage` tags so search surfaces it in both hubs).
- **UI:** New `src/components/calculators/LandLoanCalculator.tsx`, wired in `CalculatorView.tsx`, `PHASE4_NATIVE_WORKSPACE_IDS`, `CUSTOM_UI_TOOL_IDS`.
- **Details & i18n:** Add `calculatorDetails.ts['land-loan-calc']` + `landLoan.*` keys in `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native TS, zero external APIs or keys.

---

## 8. Verification Reference Cases (Computed Deterministically)
1. **Standard Raw Land + Balloon:** `landPurchasePrice = $150,000`, `downPaymentPct = 35%` (`$52,500`), `annualInterestRate = 8.5%`, `amortYears = 15`, `hasBalloon = true`, `balloonYears = 5`, `closingCosts = $0`, `annualPropertyTax = $0` → `landLoanAmount = $97,500.00`, `ltvPct = 65.00%`, `monthlyLandPaymentPI = $960.12`, `balloonBalanceDue = $77,438.06`, `totalInterestToBalloonOrPayoff = $37,545.32`.
2. **Same Loan, No Balloon (Full 15yr Amort):** `balloonBalanceDue = $0.00`, `totalInterestToBalloonOrPayoff = $75,321.79`.
3. **Construction Roll-In Example:** `landPurchasePrice = $120,000`, `downPayment = $36,000` (`loan = $84,000`), `8.0%` / `10yr`, `monthsUntilConstruction = 12`, `constructionBudget = $350,000`, `constructionMonths = 12`, `constructionRatePct = 8.5%`, `avgDrawUtilizationPct = 50%`, `permanentRatePct = 6.5%`, `permanentTermYears = 30` → `monthlyLandPaymentPI = $1,019.15`, `landBalanceAtConstructionStart = $78,283.59`, `estimatedConstructionInterestIO = $14,875.00`, `combinedPermanentLoanAmount = $428,283.59`, `estimatedPermanentMonthlyPI = $2,707.04`.

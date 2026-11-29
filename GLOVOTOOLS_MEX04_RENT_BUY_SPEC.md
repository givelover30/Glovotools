# GLOVOTOOLS — MEX-04: RENT VS. BUY CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-04`  
**Architecture Decision:** **NEW standalone calculation engine** (`src/engine/mortgage/rentVsBuyEngine.ts`) upgrading existing heuristic contract `rent-vs-buy-calc` (`src/engine/contracts/batch11_expansion_batch1.ts:261`) + **NEW dedicated React UI** (`RentVsBuyCalculator.tsx`)  
**Readiness Certification:** **`READY WITH DOCUMENTED ASSUMPTIONS`** — Financial methodology is deterministic and fully specified; requires product sign-off on replacing the legacy 3-field heuristic contract (`monthlyRent`, `monthlyMortgage`, `yearsStaying`) with the full model (with backward-compatible fallback adapter if legacy inputs are passed).

---

## 1. Purpose & Domain Scope
Replace the existing oversimplified heuristic in `rent-vs-buy-calc` (`estimatedEquity = totalMortgagePaid * 0.48`) with a rigorous, institutional-grade **Rent vs. Buy Wealth & Cash-Flow Simulation Engine**:
- Monthly amortization of the purchase mortgage (principal vs. interest, remaining loan balance at any horizon `H`).
- Home price appreciation (`homeAppreciationPct`) and selling transaction costs (`sellingCostPct`).
- Ownership carrying costs: property tax (growing with home value), homeowners insurance, maintenance (`maintenancePct` of home value/yr), HOA fees, and optional PMI when LTV > 80%.
- Rental costs: monthly rent escalating annually (`rentGrowthPct`), renter's insurance, and refundable security deposit.
- **Opportunity Cost Without Double Counting:** Models a single liquid investment portfolio for the renter starting with the buyer's upfront cash advantage (`downPayment + buyingClosingCosts - refundableSecurityDeposit`), compounded monthly at `investmentReturnPct / 12`, plus/minus each month's net cash-flow difference `(buyerMonthlyOutflow - renterMonthlyOutflow)`.
- Optional itemized mortgage-interest & property-tax benefit toggle (default `false`, avoiding inflated tax-benefit bias post-TCJA standard deduction).
- Identifies the exact **Break-Even Year** where Buyer Net Wealth (`NetHomeEquity`) exceeds Renter Net Wealth (`InvestmentPortfolio + SecurityDeposit`).

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `homePrice` | `currency` | `$` | `400000` | `1000` | `50000000` | Yes | Purchase price. |
| `downPaymentPct` | `percentage` | `%` | `20` | `0` | `100` | Yes | `100%` models cash purchase cleanly. |
| `interestRate` | `percentage` | `% APR` | `6.0` | `0` | `30` | Yes | Mortgage APR (0% supported). |
| `loanTermYears` | `integer` | `years` | `30` | `1` | `40` | Yes | Amortization term. |
| `horizonYears` | `integer` | `years` | `10` | `1` | `40` | Yes | Planned holding period (`H`). |
| `buyingClosingCostPct` | `percentage` | `%` | `3.0` | `0` | `15` | No | Upfront buyer closing costs (% of `homePrice`). |
| `sellingCostPct` | `percentage` | `%` | `6.0` | `0` | `15` | No | Agent commission & transfer costs at sale. |
| `propertyTaxRatePct` | `percentage` | `%/yr` | `1.1` | `0` | `10` | No | Annual rate applied to current year home value. |
| `homeInsuranceAnnual` | `currency` | `$/yr` | `1500` | `0` | `100000` | No | Annual homeowner's insurance. |
| `maintenanceRatePct` | `percentage` | `%/yr` | `1.0` | `0` | `10` | No | Annual maintenance/capex (% of current home value). |
| `monthlyHoa` | `currency` | `$/mo` | `0` | `0` | `20000` | No | Monthly HOA / condo dues. |
| `pmiRatePct` | `percentage` | `%/yr` | `0.5` | `0` | `5` | No | Applied on original loan until scheduled LTV `<= 78%` if initial LTV `> 80%`. |
| `homeAppreciationPct` | `percentage` | `%/yr` | `4.0` | `-20` | `25` | Yes | Annual home appreciation rate. |
| `monthlyRent` | `currency` | `$/mo` | `2600` | `0` | `500000` | Yes | Initial monthly rent. |
| `rentGrowthPct` | `percentage` | `%/yr` | `3.5` | `-10` | `25` | Yes | Annual rent escalation. |
| `rentersInsuranceMonthly` | `currency` | `$/mo` | `20` | `0` | `5000` | No | Monthly renter's insurance. |
| `securityDepositMonths` | `decimal` | `months` | `0` | `0` | `6` | No | Refundable deposit held during tenancy (returned at `H` without compounding). |
| `investmentReturnPct` | `percentage` | `%/yr` | `5.5` | `-20` | `30` | Yes | Expected annual return on renter's invested cash/savings. |
| `includeTaxSavings` | `checkbox` | `boolean` | `false` | — | — | No | Optional marginal tax deduction toggle. |
| `marginalTaxRatePct` | `percentage` | `%` | `22` | `0` | `60` | Conditional | Used only if `includeTaxSavings === true` (capped by SALT/interest rules note). |

---

## 3. Output Fields

- **Primary Metric:** `netBuyingAdvantageAtHorizon` (`buyerNetWealth(H) - renterNetWealth(H)`; positive = Buying ahead, negative = Renting ahead)
- **Recommendation Enum:** `verdict: 'buy' | 'rent' | 'neutral'` (`|diff| < 1000` -> `'neutral'`)
- **Secondary Metrics:**
  - `breakEvenYear` — `number | null` (first year `1..40` where `buyerNetWealth >= renterNetWealth`, checked up to `Math.max(horizonYears, 30)` or within `horizonYears` explicitly labeled)
  - `buyerNetEquityAtHorizon` — `projectedHomeValue(H) * (1 - sellingCostPct) - remainingMortgageBalance(H)`
  - `renterNetWealthAtHorizon` — `investmentPortfolio(H) + securityDeposit`
  - `initialCashRequiredBuy` — `downPayment + buyingClosingCosts`
  - `monthlyMortgagePI` — Monthly P&I
  - `totalBuyerCashOutflow` — Cumulative buyer cash spent over `H` years (upfront + monthly P&I + tax/ins/maint/HOA/PMI - tax savings)
  - `totalRenterCashOutflow` — Cumulative rent + renter's insurance over `H` years
  - `projectedHomeValueAtHorizon`
  - `remainingLoanBalanceAtHorizon`
- **Year-by-Year Schedule (`yearlyComparison[1..horizonYears]`):**
  `year`, `homeValue`, `remainingBalance`, `buyerAnnualOutflow`, `renterAnnualOutflow`, `buyerNetWealth`, `renterNetWealth`, `buyAdvantage`

---

## 4. Exact Mathematical Formulas & Pseudocode

### 4.1 Cash-Flow & Opportunity Cost Parity (No Double Counting)
At $t = 0$:
- $\text{Loan}_0 = \text{HomePrice} \times (1 - d)$
- $\text{BuyUpfront} = \text{HomePrice} \times d + \text{HomePrice} \times c_{\text{buy}}$
- $\text{Deposit} = \text{Rent}_0 \times m_{\text{dep}}$
- $\text{RenterPortfolio}_0 = \text{BuyUpfront} - \text{Deposit}$ (can be negative only if `Deposit > BuyUpfront`, handled symmetrically)

For each year $y = 1 \dots H$ and month $m = 1 \dots 12$:
- $\text{Interest}_m = \text{Bal} \times r_{\text{mo}}$
- $\text{Principal}_m = \min(\text{Bal},\; \text{PMT} - \text{Interest}_m)$ (zero after loan pays off)
- $\text{Bal} \leftarrow \max(0, \text{Bal} - \text{Principal}_m)$
- $\text{PMI}_m = (\text{InitialLTV} > 80\% \;\land\; \text{Bal} / \text{HomePrice} > 0.78) \;?\; \frac{\text{Loan}_0 \times r_{\text{pmi}}}{12} : 0$
- $\text{TaxSavings}_m = \text{includeTaxSavings} \;?\; (\text{Interest}_m + \frac{\text{PropTax}_y}{12}) \times \tau_{\text{marg}} : 0$
- $\text{BuyOut}_m = \text{ActualPmt}_m + \frac{\text{PropTax}_y}{12} + \frac{\text{HomeIns}}{12} + \frac{\text{Maint}_y}{12} + \text{HOA} + \text{PMI}_m - \text{TaxSavings}_m$
- $\text{RentOut}_m = \text{Rent}_y + \text{RentersIns}$
- $\text{Diff}_m = \text{BuyOut}_m - \text{RentOut}_m$
- $\text{RenterPortfolio} \leftarrow \text{RenterPortfolio} \times (1 + \frac{r_{\text{inv}}}{12}) + \text{Diff}_m$

At end of each year $y$:
- $\text{HomeValue}_y \leftarrow \text{HomeValue}_{y-1} \times (1 + g_{\text{home}})$
- $\text{Rent}_{y+1} \leftarrow \text{Rent}_y \times (1 + g_{\text{rent}})$
- $\text{BuyerNetWealth}_y = \text{HomeValue}_y \times (1 - c_{\text{sell}}) - \text{Bal}$
- $\text{RenterNetWealth}_y = \text{RenterPortfolio} + \text{Deposit}$
- $\text{BuyAdvantage}_y = \text{BuyerNetWealth}_y - \text{RenterNetWealth}_y$

---

## 5. Units, Precision, Rounding & Formatting
- Yearly step compounding for home value & rent growth; monthly step compounding for mortgage amortization and investment portfolio.
- Monetary totals rounded via `PrecisionEngine.roundFinancial()` at output boundary.
- Negative `netBuyingAdvantageAtHorizon` formatted clearly as a signed currency (`-$23,740.58`) alongside a localized verdict badge (`Buying ahead by ...` vs `Renting ahead by ...`).

---

## 6. Edge Cases, Validation & Limitations
- **`downPaymentPct === 100` (All-Cash Purchase):** `loanAmount = 0`, `monthlyPI = 0`, `remainingBalance = 0`. Opportunity cost is captured completely via `BuyUpfront = homePrice * (1 + buyingClosingCostPct)` invested by the renter.
- **`interestRate === 0`:** Handled cleanly via `loanAmount / (loanTermYears * 12)`.
- **Never Breaks Even (`breakEvenYear === null`):** If `investmentReturnPct` significantly outperforms leveraged home appreciation (e.g., 7% vs 3.5% appreciation and low rent), `breakEvenYear` returns `null` and UI renders `"Not reached within {H} years"`.
- **Legacy Contract Backward Compatibility:** If `CalculationExecutor.execute('rent-vs-buy-calc', { monthlyRent, monthlyMortgage, yearsStaying })` is called with the old 3-field payload, a thin compatibility adapter derives approximate `homePrice` (`downPaymentPct = 20%`, `6.5%` rate) OR tests are updated alongside `batch11_expansion_batch1.ts`.
- **Limitations:** Assumes constant annual appreciation, rent growth, and investment return (no stochastic volatility or capital gains tax on renter portfolio liquidation). Itemized tax benefit toggle is simplified and ignores standard-deduction threshold and `$10,000` SALT cap unless noted in assumptions.

---

## 7. Architectural Mapping
- **Engine:** New file `src/engine/mortgage/rentVsBuyEngine.ts`.
- **Contract:** Replace heuristic in `src/engine/contracts/batch11_expansion_batch1.ts:261` (`rent-vs-buy-calc`).
- **UI:** New `src/components/calculators/RentVsBuyCalculator.tsx` wired in `CalculatorView.tsx`, `toolPageVariant.ts`, and `toolStatus.ts` (`CUSTOM_UI_TOOL_IDS`).
- **Details & i18n:** Add full `calculatorDetails.ts['rent-vs-buy-calc']` entry + `rentVsBuy.*` keys in `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native deterministic TS, zero external APIs or keys.

---

## 8. Verification Reference Case (Computed Deterministically)
- **Inputs:** `homePrice = $400,000`, `downPaymentPct = 20%` (`$80,000`), `interestRate = 6.0%`, `loanTermYears = 30`, `buyingClosingCostPct = 3%` (`$12,000`), `sellingCostPct = 6%`, `propertyTaxRatePct = 1.1%`, `homeInsuranceAnnual = $1,500`, `maintenanceRatePct = 1.0%`, `monthlyHoa = $0`, `homeAppreciationPct = 4.0%`, `monthlyRent = $2,600`, `rentGrowthPct = 3.5%`, `rentersInsuranceMonthly = $20`, `investmentReturnPct = 5.5%`, `includeTaxSavings = false`, `horizonYears = 10`.
- **Expected:**
  - **Year 1:** `homeValue = $416,000.00`, `remBal = $316,070.36`, `buyerNetEquity = $74,969.64`, `renterNetWealth = $98,710.22`, `buyAdvantage = -$23,740.58`.
  - **Year 3 (Break-Even Year):** `homeValue = $449,945.60`, `remBal = $307,469.02`, `buyerNetEquity = $115,479.84`, `renterNetWealth = $110,892.33`, `buyAdvantage = +$4,587.51`.
  - **Year 10:** `homeValue = $592,097.71`, `remBal = $267,794.32`, `buyerNetEquity = $288,777.53`, `renterNetWealth = $134,710.34`, `buyAdvantage = +$154,067.19`.

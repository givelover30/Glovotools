# GLOVOTOOLS — MEX-02: VA LOAN CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-02`  
**Architecture Decision:** **EXTEND `loan-mortgage`** (mode `'va'`; optional SEO route `/calculator/va-loan-calc` delegating to `<LoanCalculator initialMode="va" />`)  
**Readiness Certification:** **`READY FOR IMPLEMENTATION`** — Official VA Circular 26-23-06 Funding Fee matrix, financing rules, and exemptions verified against `va.gov`; zero blockers.

---

## 1. Purpose & Domain Scope
Provide an accurate **U.S. Department of Veterans Affairs (VA) Guaranteed Home Loan** calculator supporting:
- **0% minimum down payment** (100% base LTV financing).
- Official **VA Funding Fee schedule** (effective April 7, 2023 – November 14, 2031 per **VA Circular 26-23-06**):
  - **Loan Type:** Purchase / Construction vs. IRRRL (Streamline Refinance) vs. Cash-Out Refinance
  - **Service Usage:** First-time VA loan use vs. Subsequent use
  - **Down Payment Tier (Purchase):** `< 5%`, `5% to < 10%`, `>= 10%`
  - **Funding Fee Exemption:** Service-connected disability compensation, eligible active/retired rating, DIC surviving spouse, or Purple Heart recipient (`0.00%` fee)
- Option to **finance the VA funding fee** into the total loan amount or pay in cash at closing.
- **No monthly PMI/MIP** (distinguishing VA from Conventional and FHA).

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Validation & Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `vaLoanPurpose` | `select` | `'purchase' \| 'irrrl' \| 'cashout'` | `'purchase'` | — | — | Yes | Determines funding fee lookup branch. |
| `homePrice` | `currency` | `$` | `400000` | `1000` | `25000000` | Yes | Home purchase price or appraised value (for refi). |
| `downPaymentMode` | `select` | `'percent' \| 'amount'` | `'percent'` | — | — | Conditional | Used when `vaLoanPurpose === 'purchase'`. |
| `downPaymentPct` | `percentage` | `%` | `0` | `0` | `99.99` | Conditional | `0%` allowed on VA loans. |
| `downPaymentAmount` | `currency` | `$` | `0` | `0` | `< homePrice` | Conditional | Must leave `baseLoanAmount > 0`. |
| `refiExistingLoanBalance` | `currency` | `$` | `350000` | `1000` | `25000000` | Conditional | Used as `baseLoanAmount` when `vaLoanPurpose !== 'purchase'`. |
| `vaUsage` | `select` | `'first' \| 'subsequent'` | `'first'` | — | — | Yes | First-time vs. subsequent VA entitlement use. |
| `isFundingFeeExempt` | `checkbox` | `boolean` | `false` | — | — | Yes | If `true`, overrides fee rate to `0.00%`. |
| `financeFundingFee` | `checkbox` | `boolean` | `true` | — | — | Yes | If `true`, adds `fundingFeeAmount` to `totalLoanAmount`. |
| `annualInterestRate` | `percentage` | `% APR` | `6.0` | `0` | `50` | Yes | Zero-rate safe. |
| `loanTermYears` | `integer` | `years` | `30` | `1` | `30` | Yes | Presets: `15`, `20`, `25`, `30`. |
| `annualPropertyTax` | `currency` | `$/yr` | `4800` | `0` | `500000` | No | Optional escrow. |
| `annualHomeInsurance` | `currency` | `$/yr` | `1500` | `0` | `200000` | No | Optional escrow. |
| `monthlyHoa` | `currency` | `$/mo` | `0` | `0` | `50000` | No | Optional HOA dues. |
| `fundingFeeOverridePct` | `percentage` | `%` | `null` | `0` | `10` | No | Optional manual override (`null` = auto-lookup). |

---

## 3. Output Fields

- **Primary Metric:** `totalMonthlyPayment` (`monthlyPI + monthlyTax + monthlyInsurance + monthlyHoa`; note `monthlyPmi = 0`)
- **Secondary Metrics:**
  - `monthlyPI` — Principal & Interest on `totalLoanAmount`
  - `baseLoanAmount` — `homePrice - downPaymentAmount` (Purchase) or `refiExistingLoanBalance` (Refi)
  - `fundingFeeRatePct` — Applied VA Funding Fee rate (`0.00%`, `0.50%`, `1.25%`, `1.50%`, `2.15%`, or `3.30%`)
  - `fundingFeeAmount` — `baseLoanAmount * (fundingFeeRatePct / 100)`
  - `totalLoanAmount` — `baseLoanAmount + (financeFundingFee ? fundingFeeAmount : 0)`
  - `downPaymentAmount` — Dollars put down
  - `downPaymentPct` — Percentage put down
  - `totalInterestPaid` — `(monthlyPI * n) - totalLoanAmount`
  - `totalLoanCost` — `monthlyPI * n`
  - `cashAtClosingExclOtherCosts` — `downPaymentAmount + (financeFundingFee ? 0 : fundingFeeAmount)`

---

## 4. Exact Mathematical Formulas & Pseudocode

### 4.1 Official VA Funding Fee Schedule (VA Circular 26-23-06: Apr 7, 2023 – Nov 14, 2031)
- If `isFundingFeeExempt === true` → **`0.00%`**
- Else if `vaLoanPurpose === 'irrrl'` → **`0.50%`** (flat regardless of usage)
- Else if `vaLoanPurpose === 'cashout'`:
  - `vaUsage === 'first'` → **`2.15%`**
  - `vaUsage === 'subsequent'` → **`3.30%`**
- Else (`vaLoanPurpose === 'purchase'`):
  - `downPaymentPct < 5`:
    - `vaUsage === 'first'` → **`2.15%`**
    - `vaUsage === 'subsequent'` → **`3.30%`**
  - `downPaymentPct >= 5 && downPaymentPct < 10` → **`1.50%`** (both first & subsequent)
  - `downPaymentPct >= 10` → **`1.25%`** (both first & subsequent)

### 4.2 TypeScript Pseudocode
```ts
export function lookupVaFundingFeePct(
  purpose: 'purchase' | 'irrrl' | 'cashout',
  usage: 'first' | 'subsequent',
  downPaymentPct: number,
  isExempt: boolean
): number {
  if (isExempt) return 0;
  if (purpose === 'irrrl') return 0.50;
  if (purpose === 'cashout') return usage === 'first' ? 2.15 : 3.30;
  if (downPaymentPct >= 10) return 1.25;
  if (downPaymentPct >= 5) return 1.50;
  return usage === 'first' ? 2.15 : 3.30;
}

export function calculateVaLoan(input: VaLoanInput): VaLoanResult {
  let downPaymentAmount = 0;
  let downPaymentPct = 0;
  let baseLoan = 0;

  if (input.vaLoanPurpose === 'purchase') {
    downPaymentAmount = input.downPaymentMode === 'percent'
      ? input.homePrice * (input.downPaymentPct / 100)
      : input.downPaymentAmount;
    downPaymentPct = input.homePrice > 0 ? (downPaymentAmount / input.homePrice) * 100 : 0;
    baseLoan = Math.max(0, input.homePrice - downPaymentAmount);
  } else {
    baseLoan = input.refiExistingLoanBalance;
  }

  const feeRatePct = input.fundingFeeOverridePct ?? lookupVaFundingFeePct(
    input.vaLoanPurpose,
    input.vaUsage,
    downPaymentPct,
    input.isFundingFeeExempt
  );
  const fundingFeeAmount = baseLoan * (feeRatePct / 100);
  const totalLoan = input.financeFundingFee ? baseLoan + fundingFeeAmount : baseLoan;

  const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
  const n = input.loanTermYears * 12;
  const monthlyPI = r === 0
    ? totalLoan / n
    : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  const monthlyTax = input.annualPropertyTax / 12;
  const monthlyIns = input.annualHomeInsurance / 12;
  const totalMonthlyPayment = monthlyPI + monthlyTax + monthlyIns + input.monthlyHoa;

  return {
    baseLoanAmount: roundFinancial(baseLoan),
    fundingFeeRatePct: feeRatePct,
    fundingFeeAmount: roundFinancial(fundingFeeAmount),
    totalLoanAmount: roundFinancial(totalLoan),
    monthlyPI: roundFinancial(monthlyPI),
    monthlyPmi: 0,
    monthlyTax: roundFinancial(monthlyTax),
    monthlyInsurance: roundFinancial(monthlyIns),
    monthlyHoa: roundFinancial(input.monthlyHoa),
    totalMonthlyPayment: roundFinancial(totalMonthlyPayment),
    totalInterestPaid: roundFinancial(monthlyPI * n - totalLoan),
    totalLoanCost: roundFinancial(monthlyPI * n)
  };
}
```

---

## 5. Units, Precision, Rounding & Formatting
- Monetary outputs rounded with `PrecisionEngine.roundFinancial(val)` (2 decimals); fee rate displayed to 2 decimals (`2.15%`, `3.30%`, `0.50%`).
- Uses `useCurrency()` in UI; displays USD advisory note if non-USD currency is selected.

---

## 6. Edge Cases, Validation & Limitations
- **`annualInterestRate === 0`:** Safe linear division `totalLoan / n`.
- **`downPaymentPct = 4.99%` vs `5.00%` and `9.99%` vs `10.00%`:** Uses strict `< 5` and `< 10` checks matching VA Circular 26-23-06 (`5.00%` triggers `1.50%`, `10.00%` triggers `1.25%`).
- **Exemption Toggle:** Overrides `fundingFeeRatePct` to `0.00%` even if `financeFundingFee` is checked.
- **Limitations:** Does not verify Certificate of Eligibility (COE) entitlement remaining or jumbo VA county loan limit partial down-payment rules when entitlement is partially used.

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/mortgagePrograms.ts` (`lookupVaFundingFeePct`, `calculateVaLoan`).
- **Contract & UI:** Integrated into `loan-mortgage` contract (`calculatorContracts.ts:410`) and `LoanCalculator.tsx` under `'va'` mode tab.
- **Details & i18n:** Add `loan.va.*` keys to `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native JS/TS, zero external APIs or keys.

---

## 8. Verification Reference Cases (Computed Deterministically)
All with `homePrice = $400,000`, `annualInterestRate = 6.0%`, `loanTermYears = 30`, `financeFundingFee = true`, `$0` tax/ins/HOA:
1. **First-Time, 0% Down:** `fundingFeeRatePct = 2.15%`, `fundingFeeAmount = $8,600.00`, `totalLoanAmount = $408,600.00`, `monthlyPI = $2,449.76`.
2. **Subsequent Use, 0% Down:** `fundingFeeRatePct = 3.30%`, `fundingFeeAmount = $13,200.00`, `totalLoanAmount = $413,200.00`, `monthlyPI = $2,477.34`.
3. **Exempt Veteran, 0% Down:** `fundingFeeRatePct = 0.00%`, `fundingFeeAmount = $0.00`, `totalLoanAmount = $400,000.00`, `monthlyPI = $2,398.20`.
4. **First-Time, 5% Down (`$20,000`):** `baseLoanAmount = $380,000.00`, `fundingFeeRatePct = 1.50%`, `fundingFeeAmount = $5,700.00`, `totalLoanAmount = $385,700.00`, `monthlyPI = $2,312.47`.

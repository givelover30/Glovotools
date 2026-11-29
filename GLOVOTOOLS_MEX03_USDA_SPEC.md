# GLOVOTOOLS — MEX-03: USDA LOAN CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-03`  
**Architecture Decision:** **EXTEND `loan-mortgage`** (mode `'usda'`; optional SEO route `/calculator/usda-loan-calc` delegating to `<LoanCalculator initialMode="usda" />`)  
**Readiness Certification:** **`READY FOR IMPLEMENTATION`** — Official USDA Rural Development 7 CFR § 3555 / HB-1-3555 Upfront Guarantee Fee (`1.00%`), algebraic financed loan formula ($\frac{\text{Base}}{1 - f}$), and Annual Fee (`0.35%` on average scheduled UPB) verified against `rd.usda.gov`.

---

## 1. Purpose & Domain Scope
Provide an accurate **USDA Single Family Housing Guaranteed Loan Program (Section 502)** calculator supporting:
- **0% minimum down payment** (100% base LTV financing; `>100%` total LTV when upfront guarantee fee is financed).
- **Upfront Guarantee Fee** (`1.00%` default, configurable):
  - When financed per **USDA HB-1-3555**: $\text{Total Loan} = \frac{\text{Base Loan}}{1 - f_{\text{upfront}}}$ (e.g. $\frac{\text{Base}}{0.99}$), so that `1.00%` of the **Total Loan Amount** equals the financed fee!
  - When paid in cash at closing: $\text{Upfront Fee} = \text{Base Loan} \times f_{\text{upfront}}$, $\text{Total Loan} = \text{Base Loan}$.
- **Annual Guarantee Fee** (`0.35%` default, configurable):
  - Assessed for the life of the loan as `0.35%` of the **average scheduled unpaid principal balance** for each 12-month period, divided by `12` and collected monthly.

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Validation & Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `homePrice` | `currency` | `$` | `300000` | `1000` | `5000000` | Yes | Purchase price / appraised value. |
| `downPaymentMode` | `select` | `'percent' \| 'amount'` | `'percent'` | — | — | Yes | Allows `0%` / `$0` down. |
| `downPaymentPct` | `percentage` | `%` | `0` | `0` | `99.99` | Conditional | `0%` is standard for USDA. |
| `downPaymentAmount` | `currency` | `$` | `0` | `0` | `< homePrice` | Conditional | Must leave `baseLoanAmount > 0`. |
| `annualInterestRate` | `percentage` | `% APR` | `6.0` | `0` | `50` | Yes | Zero-rate safe. |
| `loanTermYears` | `integer` | `years` | `30` | `1` | `30` | Yes | USDA guaranteed fixed-rate standard is `30` years (1–30 supported). |
| `upfrontGuaranteeFeePct` | `percentage` | `%` | `1.00` | `0` | `10` | No | Default `1.00%` per current USDA RD notice. |
| `financeGuaranteeFee` | `checkbox` | `boolean` | `true` | — | — | Yes | Uses exact $\text{Base} / (1 - f)$ algebraic rule when `true`. |
| `annualFeePct` | `percentage` | `%` | `0.35` | `0` | `5` | No | Default `0.35%` per current USDA RD notice. |
| `annualPropertyTax` | `currency` | `$/yr` | `3600` | `0` | `500000` | No | Optional escrow. |
| `annualHomeInsurance` | `currency` | `$/yr` | `1200` | `0` | `200000` | No | Optional escrow. |
| `monthlyHoa` | `currency` | `$/mo` | `0` | `0` | `50000` | No | Optional HOA dues. |

---

## 3. Output Fields

- **Primary Metric:** `totalMonthlyPayment` (`monthlyPI + year1MonthlyAnnualFee + monthlyTax + monthlyInsurance + monthlyHoa`)
- **Secondary Metrics:**
  - `monthlyPI` — Monthly Principal & Interest on `totalLoanAmount`
  - `year1MonthlyAnnualFee` — Year-1 Monthly USDA Annual Fee (`year1AnnualFee / 12`)
  - `baseLoanAmount` — `homePrice - downPaymentAmount`
  - `upfrontFeeAmount` — Financed or cash upfront guarantee fee
  - `totalLoanAmount` — `baseLoanAmount / (1 - f)` if financed, else `baseLoanAmount`
  - `effectiveLtvPct` — `(totalLoanAmount / homePrice) * 100` (can exceed `100%`, e.g., `101.01%`)
  - `totalInterestPaid` — `(monthlyPI * n) - totalLoanAmount`
  - `totalAnnualFeesPaid` — Sum of all annual guarantee fees across full loan term
  - `totalProgramFeesPaid` — `upfrontFeeAmount + totalAnnualFeesPaid`
- **Yearly Schedule (`yearlySchedule`):**
  - `year`, `avgScheduledBalance`, `annualFee`, `monthlyFee`, `endingBalance`, `totalMonthlyWithFee`

---

## 4. Exact Mathematical Formulas & Pseudocode

### 4.1 Algebraic Guarantee Fee Financing (USDA HB-1-3555)
Let $f = \text{upfrontGuaranteeFeePct} / 100$ (for $1.00\%$, $f = 0.01$):
- If `financeGuaranteeFee === true` and $f < 1$:
  $$\text{TotalLoan} = \frac{\text{BaseLoan}}{1 - f}, \qquad \text{UpfrontFee} = \text{TotalLoan} - \text{BaseLoan}$$
- If `financeGuaranteeFee === false`:
  $$\text{TotalLoan} = \text{BaseLoan}, \qquad \text{UpfrontFee} = \text{BaseLoan} \times f$$

### 4.2 TypeScript Pseudocode
```ts
export function calculateUsdaLoan(input: UsdaLoanInput): UsdaLoanResult {
  const dpAmount = input.downPaymentMode === 'percent'
    ? input.homePrice * (input.downPaymentPct / 100)
    : input.downPaymentAmount;
  const baseLoan = Math.max(0, input.homePrice - dpAmount);

  const fUp = input.upfrontGuaranteeFeePct / 100;
  const totalLoan = input.financeGuaranteeFee
    ? baseLoan / (1 - fUp)
    : baseLoan;
  const upfrontFeeAmount = input.financeGuaranteeFee
    ? totalLoan - baseLoan
    : baseLoan * fUp;

  const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
  const n = input.loanTermYears * 12;
  const monthlyPI = r === 0
    ? totalLoan / n
    : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  const fAnn = input.annualFeePct / 100;
  let bal = totalLoan;
  let totalAnnualFeesPaid = 0;
  const yearlySchedule = [];

  for (let yr = 1; yr <= input.loanTermYears; yr++) {
    let sumMidBal = 0;
    for (let m = 1; m <= 12; m++) {
      const startBal = bal;
      const intr = bal * r;
      bal = Math.max(0, bal - (monthlyPI - intr));
      sumMidBal += (startBal + bal) / 2;
    }
    const avgBal = sumMidBal / 12;
    const annualFee = avgBal * fAnn;
    const monthlyFee = annualFee / 12;
    totalAnnualFeesPaid += annualFee;
    yearlySchedule.push({
      year: yr,
      avgScheduledBalance: roundFinancial(avgBal),
      annualFee: roundFinancial(annualFee),
      monthlyFee: roundFinancial(monthlyFee),
      endingBalance: roundFinancial(bal)
    });
  }

  const year1MonthlyAnnualFee = yearlySchedule[0]?.monthlyFee ?? 0;
  const monthlyTax = input.annualPropertyTax / 12;
  const monthlyIns = input.annualHomeInsurance / 12;

  return {
    baseLoanAmount: roundFinancial(baseLoan),
    upfrontFeeAmount: roundFinancial(upfrontFeeAmount),
    totalLoanAmount: roundFinancial(totalLoan),
    effectiveLtvPct: roundTo((totalLoan / input.homePrice) * 100, 2),
    monthlyPI: roundFinancial(monthlyPI),
    year1MonthlyAnnualFee: roundFinancial(year1MonthlyAnnualFee),
    monthlyTax: roundFinancial(monthlyTax),
    monthlyInsurance: roundFinancial(monthlyIns),
    monthlyHoa: roundFinancial(input.monthlyHoa),
    totalMonthlyPayment: roundFinancial(
      monthlyPI + year1MonthlyAnnualFee + monthlyTax + monthlyIns + input.monthlyHoa
    ),
    totalInterestPaid: roundFinancial(monthlyPI * n - totalLoan),
    totalAnnualFeesPaid: roundFinancial(totalAnnualFeesPaid),
    totalProgramFeesPaid: roundFinancial(upfrontFeeAmount + totalAnnualFeesPaid),
    yearlySchedule
  };
}
```

---

## 5. Units, Precision, Rounding & Formatting
- Monetary outputs rounded with `PrecisionEngine.roundFinancial(val)` (2 decimals); intermediate UPB balance tracking keeps full IEEE-754 precision.
- Guard `upfrontGuaranteeFeePct < 100` (schema max `10%`, strictly `< 100%`) so `(1 - fUp)` is always positive.

---

## 6. Edge Cases, Validation & Limitations
- **`annualInterestRate === 0`:** Handled cleanly via `totalLoan / n`; average scheduled balance declines linearly.
- **0% Down Payment:** Explicitly permitted (`downPaymentPct = 0` gives `effectiveLtvPct = 101.01%` when `1.00%` upfront fee is financed).
- **Yearly Annual Fee Recalculation:** Unlike a naive `totalLoan * 0.35% / 12` (`$88.38/mo` flat), computing `avgScheduledBalance * 0.35% / 12` yields `$87.85/mo` in Year 1 and decreases every year through Year 30, matching USDA HB-1-3555 Chapter 16 behavior.
- **Limitations:** Does not verify geographic rural property eligibility or USDA household income caps (115% of area median income).

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/mortgagePrograms.ts` (`calculateUsdaLoan`).
- **Contract & UI:** Integrated into `loan-mortgage` (`calculatorContracts.ts:410`) and `LoanCalculator.tsx` under `'usda'` mode tab.
- **Details & i18n:** Add `loan.usda.*` keys to `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native JS/TS, zero external APIs or keys.

---

## 8. Verification Reference Case (Computed Deterministically)
- **Inputs:** `homePrice = $300,000`, `downPaymentPct = 0%`, `annualInterestRate = 6.0%`, `loanTermYears = 30`, `upfrontGuaranteeFeePct = 1.00%`, `financeGuaranteeFee = true`, `annualFeePct = 0.35%`, `$0` tax/ins/HOA.
- **Expected:** `baseLoanAmount = $300,000.00`, `totalLoanAmount = $303,030.30` (`300000 / 0.99`), `upfrontFeeAmount = $3,030.30`, `effectiveLtvPct = 101.01%`, `monthlyPI = $1,816.82`, `year1MonthlyAnnualFee = $87.85`, `totalMonthlyPayment = $1,904.67`.

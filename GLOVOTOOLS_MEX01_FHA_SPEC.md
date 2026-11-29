# GLOVOTOOLS — MEX-01: FHA LOAN CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-01`  
**Architecture Decision:** **EXTEND `loan-mortgage`** (mode `'fha'`; optional SEO route `/calculator/fha-loan-calc` delegating to `<LoanCalculator initialMode="fha" />`)  
**Readiness Certification:** **`READY FOR IMPLEMENTATION`** — All HUD/FHA Mortgagee Letter 2023-05 UFMIP, annual MIP, LTV, and duration rules verified against official HUD guidance; zero blockers.

---

## 1. Purpose & Domain Scope
Provide an accurate **Federal Housing Administration (FHA) Title II Forward Mortgage** calculator supporting:
- Minimum down payment validation (`3.5%` for credit scores `>= 580`; `10%` option for credit scores `500–579`).
- **Upfront Mortgage Insurance Premium (UFMIP)** (`1.75%` default, financed into the total loan amount or paid in cash at closing).
- **Annual Mortgage Insurance Premium (MIP)** exact lookup per **HUD Mortgagee Letter 2023-05** (effective March 20, 2023, *HUD Handbook 4000.1 Appendix 1.0*), including:
  - Loan term `> 15 years` vs. `<= 15 years`
  - Base loan amount `<= $726,200` vs. `> $726,200` (configurable threshold override)
  - Original LTV (`<= 78%`, `78.01%–90%`, `90.01%–95%`, `> 95%`)
  - MIP payment duration (`11 years` if initial LTV `<= 90%`, else `life of loan`)
- Full PITI + MIP monthly payment breakdown (Principal & Interest, Monthly MIP, Property Tax, Homeowners Insurance, Optional HOA).

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Validation & Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `homePrice` | `currency` | `$` (USD default) | `400000` | `1000` | `10000000` | Yes | Must be `> 0`. |
| `downPaymentMode` | `select` | `'percent' \| 'amount'` | `'percent'` | — | — | Yes | Determines whether user edits `downPaymentPct` or `downPaymentAmount`. |
| `downPaymentPct` | `percentage` | `%` | `3.5` | `3.5` (or `10` if `<580`) | `99.99` | Conditional | Must satisfy credit score tier minimum (`3.5%` if `>=580`, `10%` if `500–579`). |
| `downPaymentAmount` | `currency` | `$` | `14000` | `0` | `< homePrice` | Conditional | Equivalent `downPaymentPct = (downPaymentAmount / homePrice) * 100`. |
| `creditScoreTier` | `select` | `'580_plus' \| '500_579'` | `'580_plus'` | — | — | Yes | Sets min down payment (`3.5%` vs `10.0%`). |
| `annualInterestRate` | `percentage` | `% APR` | `6.5` | `0` | `50` | Yes | Allows `0%` safely. |
| `loanTermYears` | `integer` | `years` | `30` | `1` | `30` | Yes | FHA standard presets: `15`, `20`, `25`, `30` (max 30 for standard FHA forward). |
| `ufmipRatePct` | `percentage` | `%` | `1.75` | `0` | `5` | No | Default `1.75%` per HUD 4000.1; editable for streamline/special cases. |
| `financeUfmip` | `checkbox` | `boolean` | `true` | — | — | Yes | If `true`, UFMIP is added to `totalLoanAmount`. |
| `mipThresholdAmount` | `currency` | `$` | `726200` | `100000` | `5000000` | No | HUD ML 2023-05 Appendix 1.0 base loan cutoff (`$726,200`). |
| `annualMipOverridePct` | `percentage` | `%` | `null` | `0` | `5` | No | Optional manual override; `null` = auto-lookup from HUD ML 2023-05 matrix. |
| `annualPropertyTax` | `currency` | `$/yr` | `4800` | `0` | `500000` | No | Optional escrow (`annualPropertyTax / 12` per month). |
| `annualHomeInsurance` | `currency` | `$/yr` | `1500` | `0` | `200000` | No | Optional escrow (`annualHomeInsurance / 12` per month). |
| `monthlyHoa` | `currency` | `$/mo` | `0` | `0` | `50000` | No | Optional HOA dues. |

---

## 3. Output Fields

- **Primary Metric:** `totalMonthlyPayment` (P&I + Year-1 Monthly MIP + Monthly Tax + Monthly Insurance + HOA)
- **Secondary Metrics:**
  - `monthlyPI` — Monthly Principal & Interest (computed on `totalLoanAmount`)
  - `year1MonthlyMip` — Year-1 Monthly MIP (HUD average scheduled base UPB method)
  - `ufmipAmount` — Upfront MIP dollar amount
  - `baseLoanAmount` — `homePrice - downPaymentAmount`
  - `totalLoanAmount` — `baseLoanAmount + (financeUfmip ? ufmipAmount : 0)`
  - `initialLtvPct` — `(baseLoanAmount / homePrice) * 100` (Note: HUD determines LTV & MIP tier from **Base Loan Amount / Lesser of Price or Appraised Value**, excluding UFMIP)
  - `appliedAnnualMipRatePct` — Looked-up or overridden annual MIP rate (`0.15%`–`0.75%`)
  - `mipDurationYears` — `11` or `loanTermYears` (with enum `mipDurationType: '11_years' | 'life_of_loan'`)
  - `totalInterestPaid` — Total interest over full loan term on `totalLoanAmount`
  - `totalMipPaid` — Cumulative annual MIP paid over `mipDurationYears` + `ufmipAmount`
  - `cashNeededAtClosingExclOtherCosts` — `downPaymentAmount + (financeUfmip ? 0 : ufmipAmount)`
- **Breakdown / Yearly Schedule:**
  - Year-by-year summary (`year`, `avgBaseBalance`, `monthlyMip`, `annualMip`, `endingTotalBalance`, `mipActive: boolean`) showing exact MIP step-down each year and drop-off after Year 11 when `initialLtvPct <= 90%`.

---

## 4. Exact Mathematical Formulas & Pseudocode

### 4.1 HUD ML 2023-05 Annual MIP Lookup Table (Verified)
- Let `LTV = (baseLoanAmount / homePrice) * 100`
- Let `isHighBalance = baseLoanAmount > mipThresholdAmount` (default `$726,200`)
- **If `loanTermYears > 15`:**
  - `!isHighBalance && LTV <= 95` → `0.50%`
  - `!isHighBalance && LTV > 95` → `0.55%`
  - `isHighBalance && LTV <= 95` → `0.70%`
  - `isHighBalance && LTV > 95` → `0.75%`
- **If `loanTermYears <= 15`:**
  - `!isHighBalance && LTV <= 90` → `0.15%`
  - `!isHighBalance && LTV > 90` → `0.40%`
  - `isHighBalance && LTV <= 78` → `0.15%`
  - `isHighBalance && LTV > 78 && LTV <= 90` → `0.40%`
  - `isHighBalance && LTV > 90` → `0.65%`
- **MIP Duration Rule:**
  - If `LTV <= 90.0` → `mipDurationYears = Math.min(11, loanTermYears)` (`'11_years'`)
  - Else (`LTV > 90.0`) → `mipDurationYears = loanTermYears` (`'life_of_loan'`)

### 4.2 TypeScript Pseudocode
```ts
export function calculateFhaLoan(input: FhaLoanInput): FhaLoanResult {
  const dpAmount = input.downPaymentMode === 'percent'
    ? input.homePrice * (input.downPaymentPct / 100)
    : input.downPaymentAmount;
  const baseLoan = Math.max(0, input.homePrice - dpAmount);
  const initialLtvPct = (baseLoan / input.homePrice) * 100;

  const ufmipAmount = baseLoan * (input.ufmipRatePct / 100);
  const totalLoan = input.financeUfmip ? baseLoan + ufmipAmount : baseLoan;

  const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
  const n = input.loanTermYears * 12;

  const monthlyPI = r === 0
    ? totalLoan / n
    : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  const baseMonthlyPI = r === 0
    ? baseLoan / n
    : (baseLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  const mipRatePct = input.annualMipOverridePct ?? lookupFhaAnnualMipPct(
    baseLoan,
    initialLtvPct,
    input.loanTermYears,
    input.mipThresholdAmount
  );
  const mipDurationYears = initialLtvPct <= 90 ? Math.min(11, input.loanTermYears) : input.loanTermYears;

  // HUD 4000.1 Annual MIP: assessed yearly on average scheduled base unpaid principal balance
  let baseBal = baseLoan;
  let totalBal = totalLoan;
  let totalAnnualMipPaid = 0;
  const yearlySchedule = [];

  for (let yr = 1; yr <= input.loanTermYears; yr++) {
    let sumMidBaseBal = 0;
    for (let m = 1; m <= 12; m++) {
      const startBase = baseBal;
      const baseInt = baseBal * r;
      baseBal = Math.max(0, baseBal - (baseMonthlyPI - baseInt));
      sumMidBaseBal += (startBase + baseBal) / 2;

      const totInt = totalBal * r;
      totalBal = Math.max(0, totalBal - (monthlyPI - totInt));
    }
    const avgBaseBal = sumMidBaseBal / 12;
    const mipActive = yr <= mipDurationYears;
    const annualMip = mipActive ? avgBaseBal * (mipRatePct / 100) : 0;
    const monthlyMip = annualMip / 12;
    totalAnnualMipPaid += annualMip;
    yearlySchedule.push({
      year: yr,
      avgBaseBalance: roundFinancial(avgBaseBal),
      monthlyMip: roundFinancial(monthlyMip),
      annualMip: roundFinancial(annualMip),
      endingTotalBalance: roundFinancial(totalBal),
      mipActive
    });
  }

  const year1MonthlyMip = yearlySchedule[0]?.monthlyMip ?? 0;
  const monthlyTax = input.annualPropertyTax / 12;
  const monthlyIns = input.annualHomeInsurance / 12;
  const totalMonthlyPayment = monthlyPI + year1MonthlyMip + monthlyTax + monthlyIns + input.monthlyHoa;

  return {
    baseLoanAmount: roundFinancial(baseLoan),
    ufmipAmount: roundFinancial(ufmipAmount),
    totalLoanAmount: roundFinancial(totalLoan),
    initialLtvPct: roundTo(initialLtvPct, 2),
    appliedAnnualMipRatePct: mipRatePct,
    mipDurationYears,
    mipDurationType: initialLtvPct <= 90 ? '11_years' : 'life_of_loan',
    monthlyPI: roundFinancial(monthlyPI),
    year1MonthlyMip: roundFinancial(year1MonthlyMip),
    monthlyTax: roundFinancial(monthlyTax),
    monthlyInsurance: roundFinancial(monthlyIns),
    monthlyHoa: roundFinancial(input.monthlyHoa),
    totalMonthlyPayment: roundFinancial(totalMonthlyPayment),
    totalInterestPaid: roundFinancial(monthlyPI * n - totalLoan),
    totalMipPaid: roundFinancial(totalAnnualMipPaid + ufmipAmount),
    yearlySchedule
  };
}
```

> **Note on Simple vs. HUD Average-Balance MIP:** For `$386,000` base at `6.5%` / `30yr`, `baseLoan * 0.55% / 12 = $176.92/mo`, whereas HUD average scheduled Year-1 base balance (`$383,864.50`) yields `$175.94/mo`. Both are deterministic; the HUD scheduled-balance method is canonical because MIP drops naturally each year and cleanly stops at Year 12 when `LTV <= 90%`.

---

## 5. Units, Precision, Rounding & Formatting
- Monetary values rounded via `PrecisionEngine.roundFinancial(val)` (2 decimals) at output boundaries; intermediate monthly loops keep full IEEE-754 double precision to avoid cumulative drift.
- Rates & LTV rounded to 2 decimal places (`roundTo(val, 2)`).
- UI renders using `useCurrency()` (`CurrencyContext`); when currency `!== 'USD'`, display a small non-blocking badge/disclaimer key noting FHA statutory thresholds (`$726,200`) are denominated in USD.

---

## 6. Edge Cases, Validation & Limitations
- **`annualInterestRate === 0`:** Uses `totalLoan / n` and `baseLoan / n`; no division by zero.
- **Down payment below program minimum (`< 3.5%` for 580+, `< 10%` for 500–579):** Hard validation error on `downPaymentPct`/`downPaymentAmount` with clear i18n message key (`err.fhaMinDownPayment`).
- **Down payment `>= 100%` of home price:** Rejected (`baseLoan <= 0`).
- **Boundary LTV (`90.00%` exact, `95.00%` exact, `78.00%` exact):** `<=` comparisons keep `90.00%` in the 11-year tier and `95.00%` in the lower MIP tier per HUD 4000.1.
- **Limitations:** Does not check county-specific FHA maximum loan limits (e.g., FHA floor/ceiling by county); assumes borrower meets FHA occupancy and property eligibility requirements.

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/mortgageMath.ts` + `src/engine/mortgage/mortgagePrograms.ts` (`calculateFhaLoan`, `lookupFhaAnnualMipPct`).
- **Contract:** Extend `loan-mortgage` in `src/engine/contracts/calculatorContracts.ts:410` with optional `mode?: 'standard' | 'fha' | ...` and FHA inputs. When `mode` is omitted or `'standard'`, behavior is 100% identical to existing contract.
- **UI:** Extend `src/components/calculators/LoanCalculator.tsx` with a program mode bar (`Standard | FHA | VA | USDA | Canadian | Jumbo`).
- **Details & i18n:** Update `calculatorDetails.ts['loan-mortgage']` and add `loan.fha.*` keys to `src/i18n/translations.ts` and `src/i18n/esTranslations.ts`. No hardcoded English strings inside `mortgagePrograms.ts`.
- **Cost & Dependencies:** 100% client-side TypeScript, zero external packages, zero paid APIs.

---

## 8. Verification Reference Case (Computed Deterministically)
- **Inputs:** `homePrice = $400,000`, `downPaymentPct = 3.5%` (`$14,000`), `creditScoreTier = '580_plus'`, `annualInterestRate = 6.5%`, `loanTermYears = 30`, `financeUfmip = true`, `annualPropertyTax = 0`, `annualHomeInsurance = 0`, `monthlyHoa = 0`.
- **Expected:** `baseLoanAmount = $386,000.00`, `ufmipAmount = $6,755.00`, `totalLoanAmount = $392,755.00`, `initialLtvPct = 96.50%`, `appliedAnnualMipRatePct = 0.55%`, `mipDurationYears = 30` (`'life_of_loan'`), `monthlyPI = $2,482.48`, `year1MonthlyMip = $175.94`, `totalMonthlyPayment = $2,658.42`.

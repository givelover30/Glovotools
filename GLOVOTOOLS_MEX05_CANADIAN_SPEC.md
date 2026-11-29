# GLOVOTOOLS — MEX-05: CANADIAN MORTGAGE CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-05`  
**Architecture Decision:** **EXTEND `loan-mortgage`** (mode `'canadian'`; optional SEO route `/calculator/canadian-mortgage-calc` delegating to `<LoanCalculator initialMode="canadian" />`)  
**Readiness Certification:** **`READY FOR IMPLEMENTATION`** — Canadian *Interest Act* Section 6 semi-annual compounding math, FCAC accelerated payment definitions, term vs. amortization renewal balance, and CMHC default insurance rates verified against `canada.ca` & `cmhc-schl.gc.ca`.

---

## 1. Purpose & Domain Scope
Provide an authentic **Canadian Mortgage Calculator** conforming to federal Canadian mortgage law and lender conventions:
- **Semi-Annual Compounding (*Interest Act* Canada, Section 6):** Fixed-rate mortgages are compounded semi-annually (`m = 2`), NOT monthly (`m = 12`). Even when payments occur monthly, semi-monthly, bi-weekly, or weekly, the periodic interest rate is converted from the semi-annual effective rate.
- **Six Payment Frequencies:**
  1. `monthly` (12/yr)
  2. `semi-monthly` (24/yr)
  3. `biweekly` (26/yr, regular)
  4. `accelerated-biweekly` (26/yr at $\text{PMT}_{12}/2$ — equivalent to 13 monthly payments/yr)
  5. `weekly` (52/yr, regular)
  6. `accelerated-weekly` (52/yr at $\text{PMT}_{12}/4$ — equivalent to 13 monthly payments/yr)
- **Term vs. Amortization Period:** Separates the mortgage **Term** (e.g., 1–10 years, typically 5 years) from the total **Amortization Period** (e.g., 5–30 years, typically 25 years), outputting **Remaining Balance at End of Term (Renewal Balance)**, **Interest Paid in Term**, **Principal Paid in Term**, **Actual Payoff Duration**, and **Interest Saved vs. Standard Monthly**.
- **Optional CMHC Default Insurance Estimator** (when down payment `< 20%` and purchase price `< $1,500,000` CAD per Dec 2024 CMHC rules: `4.00%` for 5–9.99% down, `3.10%` for 10–14.99% down, `2.80%` for 15–19.99% down, plus `+0.20%` surcharge for 30-year amortization on high-ratio mortgages).

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Validation & Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `homePrice` | `currency` | `CAD $` | `600000` | `1000` | `50000000` | Yes | Purchase price or mortgage principal when `downPayment = 0`. |
| `downPayment` | `currency` | `CAD $` | `100000` | `0` | `< homePrice` | Yes | Leaves `basePrincipal = homePrice - downPayment`. |
| `nominalAnnualRatePct` | `percentage` | `%` | `5.0` | `0` | `50` | Yes | Quoted Canadian rate (compounded semi-annually). |
| `amortizationYears` | `integer` | `years` | `25` | `1` | `35` | Yes | Standard presets: `15`, `20`, `25`, `30`. |
| `termYears` | `integer` | `years` | `5` | `1` | `<= amortizationYears` | Yes | Presets: `1, 2, 3, 4, 5, 7, 10`. Must satisfy `termYears <= amortizationYears`. |
| `paymentFrequency` | `select` | enum | `'monthly'` | — | — | Yes | `'monthly' \| 'semi-monthly' \| 'biweekly' \| 'accelerated-biweekly' \| 'weekly' \| 'accelerated-weekly'`. |
| `includeCmhcInsurance` | `checkbox` | `boolean` | `false` | — | — | No | Auto-applicable advisory when `downPaymentPct < 20% && homePrice < 1500000`. |
| `cmhcOverridePct` | `percentage` | `%` | `null` | `0` | `10` | No | Optional manual CMHC rate override. |

---

## 3. Output Fields

- **Primary Metric:** `periodicPayment` (formatted with period suffix: `/mo`, `/semi-mo`, `/2 wks`, `/wk`)
- **Secondary Metrics:**
  - `effectiveAnnualRatePct` — $((1 + i_{\text{nom}}/2)^2 - 1) \times 100$
  - `periodicRatePct` — $r_k \times 100$ (6-decimal display for transparency)
  - `totalPrincipal` — `basePrincipal + cmhcInsuranceAmount`
  - `cmhcInsuranceAmount` — `0` if conventional (`>=20%` down) or disabled
  - `balanceAtEndOfTerm` — Renewal balance after `termYears`
  - `principalPaidInTerm` — Principal reduced during `termYears`
  - `interestPaidInTerm` — Interest paid during `termYears`
  - `actualPayoffYears` — Actual years to $0 balance (shorter under accelerated schedules)
  - `totalLifetimeInterest` — Total interest over full payoff
  - `interestSavedVsMonthly` — Lifetime interest savings compared to standard monthly schedule
  - `yearsSavedVsMonthly` — Time saved compared to `amortizationYears`
- **Frequency Comparison Table:** Side-by-side rows for all 6 frequencies (`payment`, `annualOutflow`, `termEndBalance`, `payoffYears`, `interestSaved`).

---

## 4. Exact Mathematical Formulas & Pseudocode

### 4.1 Semi-Annual Compounding Conversion
Given nominal annual rate $r_{\text{nom}} = \text{nominalAnnualRatePct} / 100$ and payments per year $k \in \{12, 24, 26, 52\}$:
$$i_{\text{eff}} = \left(1 + \frac{r_{\text{nom}}}{2}\right)^2 - 1$$
$$r_k = \left(1 + \frac{r_{\text{nom}}}{2}\right)^{2/k} - 1$$
If $r_{\text{nom}} \le 0$, $r_k = 0$.

### 4.2 Standard vs. Accelerated Payments
1. **Standard Monthly Benchmark ($k = 12$):**
   $$\text{PMT}_{12} = \begin{cases} P / (12 A), & r_{12} = 0 \\ \dfrac{P \cdot r_{12}}{1 - (1 + r_{12})^{-12A}}, & r_{12} > 0 \end{cases}$$
2. **Regular Frequency ($k \in \{12, 24, 26, 52\}$):**
   $$\text{PMT}_k = \begin{cases} P / (k A), & r_k = 0 \\ \dfrac{P \cdot r_k}{1 - (1 + r_k)^{-kA}}, & r_k > 0 \end{cases}$$
3. **Accelerated Bi-Weekly ($k = 26$):** $\text{PMT}_{\text{acc-bw}} = \text{PMT}_{12} / 2$
4. **Accelerated Weekly ($k = 52$):** $\text{PMT}_{\text{acc-w}} = \text{PMT}_{12} / 4$

### 4.3 Period-by-Period Term & Payoff Simulation
```ts
export function simulateCanadianSchedule(
  principal: number,
  nominalRatePct: number,
  amortizationYears: number,
  termYears: number,
  frequency: CanadianFrequency
) {
  const k = frequency === 'monthly' ? 12
    : frequency === 'semi-monthly' ? 24
    : frequency.includes('biweekly') ? 26
    : 52;

  const halfRate = nominalRatePct > 0 ? nominalRatePct / 100 / 2 : 0;
  const r12 = halfRate === 0 ? 0 : Math.pow(1 + halfRate, 2 / 12) - 1;
  const rk = halfRate === 0 ? 0 : Math.pow(1 + halfRate, 2 / k) - 1;

  const pmt12 = solvePeriodicPayment(principal, r12, amortizationYears * 12);
  let payment = 0;
  if (frequency === 'accelerated-biweekly') payment = pmt12 / 2;
  else if (frequency === 'accelerated-weekly') payment = pmt12 / 4;
  else payment = solvePeriodicPayment(principal, rk, amortizationYears * k);

  let bal = principal;
  let periods = 0;
  let totalInterest = 0;
  let interestInTerm = 0;
  let termEndBalance = 0;
  const termPeriods = termYears * k;
  const maxPeriods = amortizationYears * k * 2;

  while (bal > 1e-6 && periods < maxPeriods) {
    periods++;
    const intr = bal * rk;
    const actualPay = Math.min(payment, bal + intr);
    const prin = actualPay - intr;
    bal = Math.max(0, bal - prin);
    totalInterest += intr;
    if (periods <= termPeriods) {
      interestInTerm += intr;
      if (periods === termPeriods) termEndBalance = bal;
    }
  }
  if (periods < termPeriods) termEndBalance = 0;

  return {
    payment: roundFinancial(payment),
    effectiveAnnualRatePct: roundTo((Math.pow(1 + halfRate, 2) - 1) * 100, 4),
    periodicRate: rk,
    termEndBalance: roundFinancial(termEndBalance),
    principalPaidInTerm: roundFinancial(principal - termEndBalance),
    interestPaidInTerm: roundFinancial(interestInTerm),
    actualPayoffYears: roundTo(periods / k, 2),
    totalLifetimeInterest: roundFinancial(totalInterest)
  };
}
```

### 4.4 CMHC High-Ratio Default Insurance Rules (Optional)
- Applicable when `downPaymentPct < 20%` and `homePrice < 1,500,000`:
  - `5% <= downPaymentPct < 10%`: `4.00%`
  - `10% <= downPaymentPct < 15%`: `3.10%`
  - `15% <= downPaymentPct < 20%`: `2.80%`
  - Add `+0.20%` surcharge if `amortizationYears > 25` (up to 30 years for eligible buyers).
  - *Note:* Canadian minimum down payment tier check for high-ratio (`5%` on first `$500k` + `10%` on portion `$500k–$1.5M`, `20%` if `>= $1.5M`) surfaced as an advisory badge if `includeCmhcInsurance === true` and `downPayment` falls below CMHC minimum.

---

## 5. Units, Precision, Rounding & Formatting
- Monetary outputs rounded with `PrecisionEngine.roundFinancial()`.
- UI defaults to `CAD` display hint/unit label when in Canadian mode (while still honoring user's selected currency if overridden in `CurrencyContext`).

---

## 6. Edge Cases, Validation & Limitations
- **`nominalAnnualRatePct === 0`:** Handled cleanly; under accelerated bi-weekly at 0%, 26 payments/yr of `PMT_12 / 2` still pays off faster (`12/13 * amortizationYears`).
- **`termYears > amortizationYears`:** Hard validation error (`err.termExceedsAmortization`).
- **Payoff occurs before `termYears` finishes:** `termEndBalance` clamped to `0.00`.
- **Limitations:** Does not model variable-rate (VRM/ARM) compounding variations (some Canadian variable mortgages compound monthly) or provincial sales tax (PST) on CMHC premiums (ON/QC/SK) which must be paid in cash.

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/mortgagePrograms.ts` (`simulateCanadianSchedule`, `lookupCmhcInsurancePct`).
- **Contract & UI:** Integrated into `loan-mortgage` (`calculatorContracts.ts:410`) and `LoanCalculator.tsx` under `'canadian'` mode tab.
- **Details & i18n:** Add `loan.ca.*` keys to `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native TS, zero external APIs or keys.

---

## 8. Verification Reference Cases (Computed Deterministically)
- **Inputs:** `principal = $500,000` (`homePrice = $600k`, `down = $100k`, CMHC off), `nominalAnnualRatePct = 5.0%`, `amortizationYears = 25`, `termYears = 5`:
  1. **Monthly (`k = 12`):** `effectiveAnnualRate = 5.0625%`, `r12 = 0.00412392`, `payment = $2,908.02`, `termEndBalance = $442,537.54`.
  2. **Regular Bi-Weekly (`k = 26`):** `payment = $1,340.68`.
  3. **Accelerated Bi-Weekly (`k = 26`):** `payment = $1,454.01`, `termEndBalance = $425,841.49`, `actualPayoffYears = 21.50` (`559` periods), `interestSavedVsMonthly = $60,435.86`.

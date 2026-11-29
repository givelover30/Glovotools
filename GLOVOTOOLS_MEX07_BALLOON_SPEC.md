# GLOVOTOOLS — MEX-07: BALLOON LOAN CALCULATOR TECHNICAL SPECIFICATION
**Enhancement ID:** `MEX-07`  
**Architecture Decision:** **EXTEND existing canonical engine `balloon-payment-calc`** (`src/engine/contracts/batch4_financial.ts:312`) + share core math with `interest-only-loan-calc` / `mortgageMath.ts` + **ADD dedicated React UI** (`BalloonLoanCalculator.tsx`)  
**Readiness Certification:** **`READY FOR IMPLEMENTATION`** — Canonical contract `balloon-payment-calc` and oracle (`src/audit/oracles/financial_oracles.ts:152`) located and audited; existing `0%` rate division-by-zero defect and feature gaps fully resolved below.

---

## 1. Existing Codebase Audit & Resolution

A pre-existing contract `id: 'balloon-payment-calc'` already exists in `src/engine/contracts/batch4_financial.ts:312-349` (verified by `financial_oracles.ts:152` and `TESTED_PASSING_TOOL_IDS`). **However, it currently has two defects and four missing capabilities:**
1. **Defect — Division by Zero at `0%` Rate:** Lines `334–335` evaluate `(Math.pow(1 + r, k) - 1) / r` without guarding `r === 0`, producing `NaN` when `interestRate = 0`.
2. **Missing Interest-Only Balloon Mode:** Only models partially amortizing balloons (`amortYears`), not Interest-Only balloons (`PMT = P * r`, `balloon = P`).
3. **Missing Payment Frequencies:** Hardcodes monthly (`12/yr`); lacks bi-weekly (`26`), quarterly (`4`), semi-annual (`2`), and annual (`1`).
4. **Missing Outputs & Schedule:** Lacks `totalInterestPaid`, `principalPaidBeforeBalloon`, `totalPaidAtMaturity`, and period-by-period amortization schedule.
5. **Missing Custom UI:** Currently falls back to `EngineCalculatorView.tsx` generic schema view without presets, chart, or schedule table.

**Resolution:** Extend `balloon-payment-calc` in place using `src/engine/mortgage/balloonLoanEngine.ts` while keeping `{ loanAmount, interestRate, amortYears, balloonYear }` backward-compatible defaults (`repaymentType = 'amortizing'`, `paymentFrequency = 'monthly'`). Do NOT create a duplicate ID.

---

## 2. Input Parameters

| Field Name | Type | Unit | Default | Min | Max | Required | Validation & Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `loanAmount` | `currency` | `$` | `250000` | `100` | `100000000` | Yes | Must be `> 0`. |
| `interestRate` | `percentage` | `% APR` | `6.5` | `0` | `50` | Yes | Zero-rate safe (`0%` allowed). |
| `repaymentType` | `select` | `'amortizing' \| 'interest-only'` | `'amortizing'` | — | — | No (default `'amortizing'`) | Partial amortization vs. interest-only payments before balloon. |
| `amortYears` | `integer` | `years` | `30` | `1` | `50` | Conditional | Required when `repaymentType === 'amortizing'`. Must satisfy `amortYears >= balloonYear`. |
| `balloonYear` | `integer` | `years` | `7` | `1` | `40` | Yes | Year when lump-sum balloon is due (`1 <= balloonYear <= amortYears` if amortizing). |
| `paymentFrequency` | `select` | enum | `'monthly'` | — | — | No (default `'monthly'`) | `'monthly'` (12), `'biweekly'` (26), `'quarterly'` (4), `'semi-annual'` (2), `'annual'` (1). |
| `includeRefinanceEstimate` | `checkbox` | `boolean` | `false` | — | — | No | Optional post-balloon refinance projection. |
| `refinanceRatePct` | `percentage` | `% APR` | `7.0` | `0` | `50` | Conditional | Assumed refinance rate at balloon maturity. |
| `refinanceTermYears` | `integer` | `years` | `23` | `1` | `40` | Conditional | Assumed refinance term at balloon maturity. |

---

## 3. Output Fields

- **Primary Metric:** `balloon` (Balloon Balance Due at Maturity; preserved property name `balloon` for oracle backward compatibility + alias `balloonBalance`)
- **Secondary Metrics:**
  - `pmt` (Periodic Payment; preserved property name `pmt` + alias `periodicPayment`)
  - `regularPaid` (Total Regular Payments before balloon; preserved property name `regularPaid`)
  - `principalPaidBeforeBalloon` (`loanAmount - balloon`)
  - `totalInterestPaid` (`regularPaid + balloon - loanAmount`)
  - `totalLoanCost` (`regularPaid + balloon`)
  - `totalPeriods` (`k = balloonYear * periodsPerYear`)
  - `estimatedRefiMonthlyPayment` (if `includeRefinanceEstimate === true`, standard monthly payment on `balloon` at `refinanceRatePct` over `refinanceTermYears`)
- **Amortization Schedule (`schedule`):** Array of periods `1..k` (or annual rollup for UI table + full JSON for print) with `period`, `payment`, `principal`, `interest`, `endingBalance`.

---

## 4. Exact Mathematical Formulas & Pseudocode

Let $k_{\text{freq}} \in \{12, 26, 4, 2, 1\}$, $r = \text{interestRate} / 100 / k_{\text{freq}}$, $K = \text{balloonYear} \times k_{\text{freq}}$, and $N = \text{amortYears} \times k_{\text{freq}}$:

1. **Case A — Partially Amortizing Balloon (`repaymentType === 'amortizing'`):**
   - If $r === 0$:
     $$\text{PMT} = \frac{P}{N}, \qquad \text{Balloon} = \max(0,\; P - \text{PMT} \cdot K)$$
   - If $r > 0$:
     $$\text{PMT} = \frac{P \cdot r (1 + r)^N}{(1 + r)^N - 1}, \qquad \text{Balloon} = \max\left(0,\; P(1 + r)^K - \text{PMT}\frac{(1 + r)^K - 1}{r}\right)$$
2. **Case B — Interest-Only Balloon (`repaymentType === 'interest-only'`):**
   $$\text{PMT} = P \cdot r, \qquad \text{Balloon} = P$$
   (If $r === 0$, $\text{PMT} = 0$, $\text{Balloon} = P$.)

3. **Totals (Both Modes):**
   $$\text{RegularPaid} = \text{PMT} \times K$$
   $$\text{TotalInterestPaid} = \text{RegularPaid} + \text{Balloon} - P$$

```ts
export function calculateBalloonLoan(input: BalloonLoanInput): BalloonLoanResult {
  const kFreq = FREQUENCY_MAP[input.paymentFrequency ?? 'monthly'];
  const r = input.interestRate > 0 ? input.interestRate / 100 / kFreq : 0;
  const kPeriods = input.balloonYear * kFreq;
  const nPeriods = input.amortYears * kFreq;

  let pmt = 0;
  let balloon = input.loanAmount;

  if ((input.repaymentType ?? 'amortizing') === 'interest-only') {
    pmt = input.loanAmount * r;
    balloon = input.loanAmount;
  } else {
    if (r === 0) {
      pmt = input.loanAmount / nPeriods;
      balloon = Math.max(0, input.loanAmount - pmt * kPeriods);
    } else {
      const factorN = Math.pow(1 + r, nPeriods);
      const factorK = Math.pow(1 + r, kPeriods);
      pmt = (input.loanAmount * r * factorN) / (factorN - 1);
      balloon = Math.max(0, input.loanAmount * factorK - pmt * ((factorK - 1) / r));
    }
  }

  const regularPaid = pmt * kPeriods;
  const totalInterestPaid = regularPaid + balloon - input.loanAmount;
  const principalPaidBeforeBalloon = input.loanAmount - balloon;

  // Build schedule for 1..kPeriods
  let bal = input.loanAmount;
  const schedule = [];
  for (let p = 1; p <= kPeriods; p++) {
    const intr = bal * r;
    const prin = (input.repaymentType === 'interest-only') ? 0 : Math.min(bal, pmt - intr);
    bal = Math.max(0, bal - prin);
    schedule.push({ period: p, payment: roundFinancial(pmt), principal: roundFinancial(prin), interest: roundFinancial(intr), balance: roundFinancial(bal) });
  }

  return {
    pmt: roundFinancial(pmt),
    balloon: roundFinancial(balloon),
    regularPaid: roundFinancial(regularPaid),
    principalPaidBeforeBalloon: roundFinancial(principalPaidBeforeBalloon),
    totalInterestPaid: roundFinancial(totalInterestPaid),
    totalLoanCost: roundFinancial(regularPaid + balloon),
    schedule
  };
}
```

---

## 5. Units, Precision, Rounding & Formatting
- `pmt`, `balloon`, `regularPaid`, `totalInterestPaid` rounded with `PrecisionEngine.roundFinancial()` after computing `regularPaid` and `totalInterestPaid` from unrounded `pmt`/`balloon` (prevents `84 * 0.004` cent rounding drift).
- Note: Keep `balloon` & `pmt` exact keys in `calculate()` return object so `financial_oracles.ts:152` and any existing tests continue passing seamlessly.

---

## 6. Edge Cases, Validation & Limitations
- **`interestRate === 0`:** Fixes existing `NaN` bug cleanly (`pmt = P / N`, `balloon = P - pmt * K`).
- **`balloonYear > amortYears` (in amortizing mode):** Reject with `RANGE_OUT_OF_BOUNDS` validation error (`Balloon maturity year cannot exceed amortization period`).
- **`balloonYear === amortYears`:** Valid boundary case where `balloon === $0.00` (fully amortized by maturity).
- **Limitations:** Assumes constant rate until balloon maturity; does not include balloon refinance closing costs or prepayment penalties.

---

## 7. Architectural Mapping
- **Engine:** `src/engine/mortgage/balloonLoanEngine.ts` (shared with `interest-only-loan-calc` zero-rate fix).
- **Contract:** Update `balloon-payment-calc` in `src/engine/contracts/batch4_financial.ts:312`.
- **UI:** Create `src/components/calculators/BalloonLoanCalculator.tsx`, add lazy case in `CalculatorView.tsx`, add `'balloon-payment-calc'` to `PHASE4_NATIVE_WORKSPACE_IDS` and `CUSTOM_UI_TOOL_IDS`.
- **Details & i18n:** Add `calculatorDetails.ts['balloon-payment-calc']` + `balloon.*` keys in `translations.ts` & `esTranslations.ts`.
- **Cost & Dependencies:** 100% browser-native TS, zero external APIs or keys.

---

## 8. Verification Reference Cases (Computed Deterministically)
All with `loanAmount = $250,000`, `interestRate = 6.5%`, `amortYears = 30`, `balloonYear = 7`:
1. **Amortizing, Monthly:** `pmt = $1,580.17`, `balloon = $226,040.61`, `totalInterestPaid = $108,774.90`.
2. **Interest-Only, Monthly:** `pmt = $1,354.17`, `balloon = $250,000.00`, `totalInterestPaid = $113,750.00`.
3. **Amortizing, Quarterly:** `pmt = $4,748.81`, `balloon = $225,908.81`, `totalInterestPaid = $108,875.36`.
4. **Amortizing, 0% Rate, Monthly:** `pmt = $694.44`, `balloon = $191,666.67`, `totalInterestPaid = $0.00`.

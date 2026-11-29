# GLOVOTOOLS — THREE MORTGAGE CALCULATORS FUNCTIONALITY AUDIT REPORT
## Investigation & Technical Findings

**Date:** November 28, 2026  
**Mode:** Read-Only Audit & Investigation (Strictly No Source Code Modifications)  
**Scope:** Three specified calculators:
1. `biweekly-mortgage-acceleration-interest-savings`
2. `mortgage-rate-change-simulator`
3. `adv-fin-mbs-mortgage-backed-security-cpr-psa`

---

### Executive Summary

An independent inspection of the repository reveals that all three calculators are **properly registered in the calculator catalog** (`batch85c_group04.ts`, `batch82d_group1.ts`, `batch85f_group17.ts`), but **lack dedicated calculation engines, custom React UI components, and explicit calculation contracts**. Consequently, when accessed via their live URLs, they fall back to the generic dynamic contract generator (`generateSmartFields`), rendering generic form inputs without domain-specific amortization math, scenario comparison logic, or MBS CPR/PSA cash flow scheduling.

---

### Calculator 1: Bi-Weekly Mortgage Acceleration & Interest Savings Calculator
- **Calculator ID:** `biweekly-mortgage-acceleration-interest-savings`
- **Catalog Source:** `/src/data/catalog/batch85c_group04.ts` (Line 226)
- **Status:** **PARTIALLY FUNCTIONAL (Generic Fallback Only)**
- **Files Inspected:** Catalog metadata only. No dedicated contract (`src/engine/contracts/`) or UI component (`src/components/calculators/`) exists.
- **Independent Calculation Verification:**
  - **Test Inputs:** Principal $300,000; Annual Interest Rate 6.0%; Remaining Term 30 years (360 months).
  - **Expected Standard Monthly Payment (P&I):** $1,798.65 / month.
  - **Expected Bi-Weekly Payment:** $899.33 paid every 2 weeks.
  - **Bi-Weekly Payment Equivalent:** 26 bi-weekly payments = 13 full monthly payments per year (1 extra monthly payment per year applied directly to principal).
  - **Expected Payoff Timeline (Bi-Weekly):** ~22.6 years (approx. 271 months instead of 360).
  - **Expected Total Interest Savings:** ~$57,400.
- **Defect Analysis:** The calculator renders generic inputs via fallback but lacks domain-specific bi-weekly compounding and 26-vs-24 payment schedule acceleration logic.
- **Severity:** P2 (Medium)
- **Recommended Fix:** Implement a dedicated `BiweeklyMortgageEngine`, explicit calculation contract, and custom interactive UI component.

---

### Calculator 2: Mortgage Rate Change Simulator
- **Calculator ID:** `mortgage-rate-change-simulator`
- **Catalog Source:** `/src/data/catalog/batch82d_group1.ts` (Line 226)
- **Status:** **PARTIALLY FUNCTIONAL (Generic Fallback Only)**
- **Files Inspected:** Catalog metadata only. No dedicated contract or custom UI component exists.
- **Independent Calculation Verification:**
  - **Test Inputs:** Remaining Principal $250,000; Current Interest Rate 7.0%; New Interest Rate 5.5%; Remaining Term 25 years (300 months).
  - **Expected Current Monthly Payment (7%, 25 yr):** $1,766.82 / month.
  - **Expected New Monthly Payment (5.5%, 25 yr):** $1,533.56 / month.
  - **Expected Monthly Savings:** $233.26 / month.
  - **Expected Current Total Interest:** ($1,766.82 × 300) - $250,000 = $280,046.
  - **Expected New Total Interest:** ($1,533.56 × 300) - $250,000 = $210,068.
  - **Expected Total Interest Difference (Savings):** $69,978.
- **Defect Analysis:** Relies on generic fallback without side-by-side comparative simulation tables, amortization schedule deltas, or break-even refinancing cost payback calculators.
- **Severity:** P2 (Medium)
- **Recommended Fix:** Implement a dedicated `MortgageRateChangeSimulator` component and calculation engine.

---

### Calculator 3: Mortgage-Backed Security (MBS) Prepayment Speed (CPR & PSA)
- **Calculator ID:** `adv-fin-mbs-mortgage-backed-security-cpr-psa`
- **Catalog Source:** `/src/data/catalog/batch85f_group17.ts` (Line 13)
- **Status:** **PARTIALLY FUNCTIONAL (Generic Fallback Only)**
- **Files Inspected:** Catalog metadata only. No dedicated contract or custom UI component exists.
- **Independent Calculation Verification:**
  - **Test Inputs:** Original Pool Balance $100,000,000; Annual PSA Speed 100% PSA.
  - **PSA Standard Benchmark Logic:** 
    - Months 1–30: CPR ramps linearly from 0.2% per year in Month 1 to 6.0% per year in Month 30 ($CPR_t = \min\left(6.0\%, \frac{t}{30} \times 6.0\%\right)$).
    - Months 30+: CPR remains constant at 6.0% per year.
  - **Monthly Single Monthly Mortality (SMM):** 
    - $SMM = 1 - (1 - CPR)^{1/12}$.
    - For 6% CPR: $SMM = 1 - (0.94)^{1/12} \approx 0.005143$ (~0.5143% per month).
  - **Scheduled Principal & Prepayments:** Monthly cash flows must account for scheduled amortization plus prepayments based on SMM applied to beginning pool balance minus scheduled principal.
- **Defect Analysis:** The formula metadata exists in the catalog (`SMM = 1 - (1 - CPR)^1/12`), but the interactive financial model for multi-period PSA ramp schedules and pool balance paydowns requires a dedicated advanced fixed-income engine.
- **Severity:** P2 (Medium)
- **Recommended Fix:** Implement a specialized `MbsCprPsaEngine` and advanced fixed-income UI workspace.

---

### Conclusion & Final Status

| Calculator ID | Status | Root Cause |
|---|---|---|
| `biweekly-mortgage-acceleration-interest-savings` | PARTIALLY FUNCTIONAL | Registered in catalog; missing dedicated calculation engine & UI component (relies on generic fallback). |
| `mortgage-rate-change-simulator` | PARTIALLY FUNCTIONAL | Registered in catalog; missing dedicated calculation engine & UI component (relies on generic fallback). |
| `adv-fin-mbs-mortgage-backed-security-cpr-psa` | PARTIALLY FUNCTIONAL | Registered in catalog; missing dedicated calculation engine & UI component (relies on generic fallback). |

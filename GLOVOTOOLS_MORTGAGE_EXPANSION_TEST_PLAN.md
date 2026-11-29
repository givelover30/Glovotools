# GLOVOTOOLS — MORTGAGE EXPANSION TEST PLAN (STEP 0 REVISED)
**Phase:** Phase 1 & Step 0 — Verification & QA Specification (Read-Only Planning Artifact)  
**Scope:** `MEX-01` through `MEX-08` Unit Tests, Financial Oracles, Contract Integration, Regression Suite, i18n/Spanish Verification, and Real-Browser QA  
**Status:** Expected reference values below are **independently verified by deterministic math**; fixtures corrected for complete schema compliance. Execution status for all new cases is **`NOT EXECUTED (PENDING PHASE 2 IMPLEMENTATION)`**.

---

## 1. Reference Expected Test Cases (`MEX-01` – `MEX-08`)

### 1.1 MEX-01 — FHA Loan Calculator (`loan-mortgage` mode `'fha'`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `FHA-01` | Standard 3.5% down, `<= $726,200`, `> 15yr` | `homePrice: 400000, downPaymentPct: 3.5, creditScoreTier: '580_plus', annualInterestRate: 6.5, loanTermYears: 30, financeUfmip: true, annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `baseLoanAmount: 386000.00`, `ufmipAmount: 6755.00`, `totalLoanAmount: 392755.00`, `appliedAnnualMipRatePct: 0.55`, `mipDurationYears: 30`, `monthlyPI: 2482.48`, `year1MonthlyMip: 175.94`, `totalMonthlyPayment: 2658.42` | `±0.02` |
| `FHA-02` | 15yr term, 10% down (`<= 90%` LTV, `<= $726,200`) | `homePrice: 500000, downPaymentPct: 10, annualInterestRate: 5.5, loanTermYears: 15, financeUfmip: true, annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `baseLoanAmount: 450000.00`, `ufmipAmount: 7875.00`, `totalLoanAmount: 457875.00`, `appliedAnnualMipRatePct: 0.15`, `mipDurationYears: 11` (`'11_years'`), `monthlyPI: 3741.22`, `yearlySchedule[11].monthlyMip: 0.00` | `±0.02` |
| `FHA-03` | High-balance `> $726,200`, 3.5% down, 30yr | `homePrice: 800000, downPaymentPct: 3.5, annualInterestRate: 6.5, loanTermYears: 30, financeUfmip: true` | `baseLoanAmount: 772000.00`, `appliedAnnualMipRatePct: 0.75`, `mipDurationYears: 30` | Exact rate/duration |
| `FHA-04` | Cash UFMIP (not financed) + 0% APR edge case | `homePrice: 200000, downPaymentPct: 10, annualInterestRate: 0, loanTermYears: 15, financeUfmip: false` | `baseLoanAmount: 180000.00`, `totalLoanAmount: 180000.00`, `ufmipAmount: 3150.00`, `monthlyPI: 1000.00` | `±0.01` |
| `FHA-05` | Down payment below FHA 3.5% floor (negative validation) | `homePrice: 300000, downPaymentPct: 2.0, creditScoreTier: '580_plus'` | Validation error (`RANGE_OUT_OF_BOUNDS` on `downPaymentPct`) | Exact error |

### 1.2 MEX-02 — VA Loan Calculator (`loan-mortgage` mode `'va'`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `VA-01` | First-time use, 0% down, financed fee | `vaLoanPurpose: 'purchase', homePrice: 400000, downPaymentPct: 0, vaUsage: 'first', isFundingFeeExempt: false, financeFundingFee: true, annualInterestRate: 6.0, loanTermYears: 30, annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `fundingFeeRatePct: 2.15`, `fundingFeeAmount: 8600.00`, `totalLoanAmount: 408600.00`, `monthlyPI: 2449.76`, `monthlyPmi: 0.00` | `±0.02` |
| `VA-02` | Subsequent use, 0% down, financed fee | Same as `VA-01` with `vaUsage: 'subsequent'` | `fundingFeeRatePct: 3.30`, `fundingFeeAmount: 13200.00`, `totalLoanAmount: 413200.00`, `monthlyPI: 2477.34` | `±0.02` |
| `VA-03` | Funding fee exempt veteran | Same as `VA-01` with `isFundingFeeExempt: true` | `fundingFeeRatePct: 0.00`, `fundingFeeAmount: 0.00`, `totalLoanAmount: 400000.00`, `monthlyPI: 2398.20` | `±0.02` |
| `VA-04` | 5% down boundary (`5% to <10%` tier) | Same as `VA-01` with `downPaymentPct: 5` | `baseLoanAmount: 380000.00`, `fundingFeeRatePct: 1.50`, `fundingFeeAmount: 5700.00`, `totalLoanAmount: 385700.00`, `monthlyPI: 2312.47` | `±0.02` |
| `VA-05` | IRRRL Streamline Refinance (Corrected Fixture: includes mandatory conditional refi balance and loan parameters) | `vaLoanPurpose: 'irrrl', refiExistingLoanBalance: 350000, vaUsage: 'subsequent', isFundingFeeExempt: false, financeFundingFee: true, annualInterestRate: 5.5, loanTermYears: 30, annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `fundingFeeRatePct: 0.50`, `fundingFeeAmount: 1750.00`, `totalLoanAmount: 351750.00`, `monthlyPI: 1997.20` | `±0.02` |

### 1.3 MEX-03 — USDA Loan Calculator (`loan-mortgage` mode `'usda'`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `USDA-01` | Standard 0% down, financed 1.00% fee via `Base / 0.99` | `homePrice: 300000, downPaymentPct: 0, annualInterestRate: 6.0, loanTermYears: 30, upfrontGuaranteeFeePct: 1.00, financeGuaranteeFee: true, annualFeePct: 0.35, annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `baseLoanAmount: 300000.00`, `totalLoanAmount: 303030.30`, `upfrontFeeAmount: 3030.30`, `effectiveLtvPct: 101.01`, `monthlyPI: 1816.82`, `year1MonthlyAnnualFee: 87.85`, `totalMonthlyPayment: 1904.67` | `±0.02` |
| `USDA-02` | Upfront fee paid in cash at closing | Same as `USDA-01` with `financeGuaranteeFee: false` | `totalLoanAmount: 300000.00`, `upfrontFeeAmount: 3000.00`, `monthlyPI: 1798.65` | `±0.02` |
| `USDA-03` | Zero-interest rate edge case | `homePrice: 240000, downPaymentPct: 0, annualInterestRate: 0, loanTermYears: 20, financeGuaranteeFee: false, upfrontGuaranteeFeePct: 1.00, annualFeePct: 0.35` | `totalLoanAmount: 240000.00`, `monthlyPI: 1000.00` | `±0.01` |

### 1.4 MEX-04 — Rent vs. Buy Calculator (`rent-vs-buy-calc`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `RVB-01` | Buying breaks even at Year 3 | `homePrice: 400000, downPaymentPct: 20, interestRate: 6.0, loanTermYears: 30, horizonYears: 10, buyingClosingCostPct: 3.0, sellingCostPct: 6.0, propertyTaxRatePct: 1.1, homeInsuranceAnnual: 1500, maintenanceRatePct: 1.0, monthlyHoa: 0, homeAppreciationPct: 4.0, monthlyRent: 2600, rentGrowthPct: 3.5, rentersInsuranceMonthly: 20, investmentReturnPct: 5.5, includeTaxSavings: false` | `breakEvenYear: 3`, `verdict: 'buy'`, Year 1 `buyAdvantage: -23740.58`, Year 3 `buyAdvantage: 4587.51`, Year 10 `buyerNetEquityAtHorizon: 288777.53`, `renterNetWealthAtHorizon: 134710.34`, `netBuyingAdvantageAtHorizon: 154067.19` | `±2.00` |
| `RVB-02` | Renting stays ahead across entire horizon | `homePrice: 450000, downPaymentPct: 20, interestRate: 6.5, loanTermYears: 30, horizonYears: 15, buyingClosingCostPct: 3.0, sellingCostPct: 6.0, propertyTaxRatePct: 1.2, homeInsuranceAnnual: 1800, maintenanceRatePct: 1.0, monthlyHoa: 0, homeAppreciationPct: 3.5, monthlyRent: 2400, rentGrowthPct: 3.0, rentersInsuranceMonthly: 20, investmentReturnPct: 7.0, includeTaxSavings: false` | `breakEvenYear: null`, `verdict: 'rent'`, Year 15 `buyerNetEquityAtHorizon: 447459.65`, `renterNetWealthAtHorizon: 471135.33`, `netBuyingAdvantageAtHorizon: -23675.68` | `±2.00` |
| `RVB-03` | All-cash purchase (`100%` down) + `0%` rate | `homePrice: 300000, downPaymentPct: 100, interestRate: 0, loanTermYears: 30, horizonYears: 5` | `monthlyMortgagePI: 0.00`, `remainingLoanBalanceAtHorizon: 0.00`, `initialCashRequiredBuy: 309000.00` (with 3% closing) | `±0.01` |

### 1.5 MEX-05 — Canadian Mortgage Calculator (`loan-mortgage` mode `'canadian'`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `CA-01` | Monthly payment, semi-annual compounding | `homePrice: 600000, downPayment: 100000, nominalAnnualRatePct: 5.0, amortizationYears: 25, termYears: 5, paymentFrequency: 'monthly', includeCmhcInsurance: false` | `effectiveAnnualRatePct: 5.0625`, `periodicPayment: 2908.02`, `balanceAtEndOfTerm: 442537.54`, `actualPayoffYears: 25.00` | `±0.05` |
| `CA-02` | Regular Bi-Weekly (`26/yr`) | Same as `CA-01` with `paymentFrequency: 'biweekly'` | `periodicPayment: 1340.68` | `±0.05` |
| `CA-03` | Accelerated Bi-Weekly (`PMT_12 / 2`, `26/yr`) | Same as `CA-01` with `paymentFrequency: 'accelerated-biweekly'` | `periodicPayment: 1454.01`, `balanceAtEndOfTerm: 425841.49`, `actualPayoffYears: 21.50` (`559` periods), `interestSavedVsMonthly: 60435.86` | `±1.00` |
| `CA-04` | CMHC 5% down on 25yr vs 30yr (Corrected Fixture: includes complete input parameters) | `homePrice: 400000, downPayment: 20000, nominalAnnualRatePct: 5.0, amortizationYears: 30, termYears: 5, paymentFrequency: 'monthly', includeCmhcInsurance: true` | Base `$380,000`, CMHC rate `4.20%` (`4.00% + 0.20%` 30yr surcharge), `cmhcInsuranceAmount: 15960.00`, `totalPrincipal: 395960.00` | `±0.02` |
| `CA-05` | Term exceeds amortization (invalid) | `amortizationYears: 15, termYears: 20` | Validation error (`RANGE_OUT_OF_BOUNDS`) | Exact error |

### 1.6 MEX-06 — Jumbo Mortgage Calculator (`loan-mortgage` mode `'jumbo'`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `JMB-01` | 2026 Baseline 1-Unit Jumbo | `homePrice: 1200000, downPaymentPct: 20, annualInterestRate: 6.75, loanTermYears: 30, limitYear: '2026', propertyUnits: 1, locationTier: 'baseline', annualPropertyTax: 0, annualHomeInsurance: 0, monthlyHoa: 0` | `loanAmount: 960000.00`, `applicableConformingLimit: 832750.00`, `isJumbo: true`, `classification: 'jumbo'`, `excessOverLimit: 127250.00`, `monthlyPI: 6226.54`, `totalInterestPaid: 1281555.02` | `±0.05` |
| `JMB-02` | Same loan in 2026 High-Cost Tier | Same as `JMB-01` with `locationTier: 'high-cost'` | `applicableConformingLimit: 1249125.00`, `isJumbo: false`, `classification: 'high-balance-conforming'`, `excessOverLimit: 0.00` | Exact |
| `JMB-03` | 2026 4-Unit Baseline Conforming Check | `homePrice: 1800000, downPaymentPct: 20, limitYear: '2026', propertyUnits: 4, locationTier: 'baseline'` | `loanAmount: 1440000.00`, `applicableConformingLimit: 1601750.00`, `isJumbo: false`, `classification: 'conforming'` | Exact |

### 1.7 MEX-07 — Balloon Loan Calculator (`balloon-payment-calc`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `BAL-01` | Partially Amortizing Monthly (Existing Oracle Alignment) | `loanAmount: 250000, interestRate: 6.5, repaymentType: 'amortizing', amortYears: 30, balloonYear: 7, paymentFrequency: 'monthly'` | `pmt: 1580.17`, `balloon: 226040.61`, `totalInterestPaid: 108774.90` | `±0.05` |
| `BAL-02` | Interest-Only Monthly Balloon | Same as `BAL-01` with `repaymentType: 'interest-only'` | `pmt: 1354.17`, `balloon: 250000.00`, `totalInterestPaid: 113750.00` | `±0.05` |
| `BAL-03` | Partially Amortizing Quarterly Balloon | Same as `BAL-01` with `paymentFrequency: 'quarterly'` | `pmt: 4748.81`, `balloon: 225908.81`, `totalInterestPaid: 108875.36` | `±0.05` |
| `BAL-04` | **Zero-Rate Guard Regression Fix** | `loanAmount: 250000, interestRate: 0, repaymentType: 'amortizing', amortYears: 30, balloonYear: 7, paymentFrequency: 'monthly'` | `pmt: 694.44`, `balloon: 191666.67`, `totalInterestPaid: 0.00` (must NOT return `NaN`) | `±0.02` |
| `BAL-05` | Balloon maturity > amort term (invalid) (Corrected Fixture: includes required loanAmount and interestRate) | `loanAmount: 250000, interestRate: 6.5, amortYears: 10, balloonYear: 12, repaymentType: 'amortizing'` | Validation error (`RANGE_OUT_OF_BOUNDS`) | Exact error |

### 1.8 MEX-08 — Land Loan Calculator (`land-loan-calc`)

| Test ID | Scenario | Inputs | Expected Result | Tolerance |
| :--- | :--- | :--- | :--- | :--- |
| `LND-01` | Raw Land, 35% Down, 15yr Amort + 5yr Balloon | `landType: 'raw-land', landPurchasePrice: 150000, downPaymentPct: 35, annualInterestRate: 8.5, amortYears: 15, hasBalloon: true, balloonYears: 5, closingCosts: 0, annualPropertyTax: 0, includeConstructionRollIn: false` | `landLoanAmount: 97500.00`, `ltvPct: 65.00`, `ltvAdvisoryStatus: 'within_typical_range'`, `monthlyLandPaymentPI: 960.12`, `balloonBalanceDue: 77438.06`, `totalInterestToBalloonOrPayoff: 37545.32` | `±0.05` |
| `LND-02` | Raw Land, Fully Amortizing (No Balloon) | Same as `LND-01` with `hasBalloon: false` | `balloonBalanceDue: 0.00`, `totalInterestToBalloonOrPayoff: 75321.79` | `±0.05` |
| `LND-03` | Land + Construction Roll-In Phase | `landPurchasePrice: 120000, downPaymentAmount: 36000, downPaymentMode: 'amount', annualInterestRate: 8.0, amortYears: 10, hasBalloon: false, includeConstructionRollIn: true, monthsUntilConstruction: 12, constructionBudget: 350000, constructionMonths: 12, constructionRatePct: 8.5, avgDrawUtilizationPct: 50, permanentRatePct: 6.5, permanentTermYears: 30` | `monthlyLandPaymentPI: 1019.15`, `landBalanceAtConstructionStart: 78283.59`, `estimatedConstructionInterestIO: 14875.00`, `combinedPermanentLoanAmount: 428283.59`, `estimatedPermanentMonthlyPI: 2707.04` | `±0.10` |
| `LND-04` | High-LTV Advisory Trigger (`90%` LTV on Raw Land) (Corrected Fixture: includes required rate, amortYears, and hasBalloon) | `landType: 'raw-land', landPurchasePrice: 100000, downPaymentPct: 10, annualInterestRate: 8.5, amortYears: 15, hasBalloon: false` | `ltvPct: 90.00`, `ltvAdvisoryStatus: 'above_typical_range'` (calculates without blocking) | Exact enum |

---

## 2. Regression Plan for Existing Canonical Engines

During Phase 2 implementation, execute ALL existing checks to prove zero regression:
1. `loan-mortgage` (`test-suite.ts:266`, `financial_oracles.ts:5`): `{ principal: 320000, rate: 6.5, years: 30 }` → `monthlyPayment ~ $2,022.62` (`±0.10`); `{ principal: 300000, rate: 6, years: 30 }` → `$1,798.65` (`±0.50`).
2. `amortization-schedule-calc`, `debt-to-income-calc`, `refinance-mortgage-calc`, `extra-payment-calc`, `biweekly-mortgage-calc`, `interest-only-loan-calc` (`batch4_financial.ts`, `financial_oracles.ts:56-198`).
3. `balloon-payment-calc` (`financial_oracles.ts:152`): `{ loanAmount: 250000, interestRate: 6.5, amortYears: 30, balloonYear: 7 }` continues returning `balloon: 226040.61` within oracle tolerance (`228000 ± 5000`).
4. `mortgage-payment-calc` (`batch11_expansion_batch1.ts:166`).
5. Standalone custom UI mortgage components (`AdvancedRefinanceCalculator.tsx`, `ReverseMortgageCalculator.tsx`, `HelocCalculator.tsx`, `RentalCashFlowCalculator.tsx`).
6. Full `EngineTestSuite` + `AuditRunner` (`npm test` / `npx tsx` test runner), `npm run lint`, and `npm run build`.

---

## 3. Localization, Currency & Accessibility Test Matrix

1. **English (`/en/...`) & Spanish (`/es/...`) Parity:**
   - Verify no untranslated English strings appear on `/es/calculator/loan-mortgage`, `/es/calculator/rent-vs-buy-calc`, `/es/calculator/balloon-payment-calc`, or `/es/calculator/land-loan-calc`.
   - Verify `getLocalizedCalculator()` returns full Spanish titles/descriptions (no hybrid English/Spanish regex fragments).
   - Verify `calculatorDetails.ts` sections (Formula, Steps, Example, Assumptions, Limitations, FAQ) render cleanly in both `en` and `es`.
2. **Currency Switching (`USD`, `CAD`, `EUR`, `MXN`):**
   - Verify `useCurrency()` updates currency symbols and prefixes without breaking numeric calculations; confirm statutory USD/CAD advisories appear clearly where applicable.
3. **Real-Browser Verification Checklist (Required Before Phase 2 Sign-Off):**
   - Desktop (`1440×900`) and Mobile (`375×812`) viewports: zero horizontal overflow, legible amortization tables, functional chart SVGs.
   - Light & Dark theme contrast compliance (`WCAG 2.2 AA`).
   - Print / Save as PDF (`data-print-complete-table`) and Copy Summary (`btn.copy`) verification.
   - Zero console errors or React ErrorBoundary triggers across all 8 modes/tools.

---

## 4. Mandatory Regression & Validation Coverage (Step 0 Requirement)

The Phase 2 implementation test suite must explicitly incorporate and verify:
1. **`loanCurrency.test.tsx` Parity Guarantee:** Preservation of `$318,861.22` total interest and `$568,861.22` total repayment assertions under standard `loan-mortgage` execution.
2. **`calculatorWorkspaceMassPhase4B.test.ts` Multilingual Integrity:** Verification that all registered calculator contracts and expanded mortgage tools execute and format successfully across all nine supported locales (`en`, `es`, `fr`, `de`, `it`, `ja`, `zh-CN`, `pl`, `pt-BR`).
3. **`interest-only-loan-calc` Zero-Interest Guard:** Dedicated test coverage proving `interest-only-loan-calc` and `balloon-payment-calc` handle `0%` interest rate without returning `NaN`.
4. **`MEX-04` Advanced Rent vs. Buy Scenarios:**
   - `includeTaxSavings = true` (marginal tax deduction applied correctly).
   - PMI modeling when initial LTV exceeds 80%.
   - Automatic PMI removal at the scheduled 78% LTV threshold.
5. **Conditional Schema Validation Coverage:** Unit tests verifying that `CalculationExecutor` correctly executes valid payloads for mode-specific inputs (`FHA`, `VA`, `USDA`, `Canadian`, `Jumbo`, `Balloon`, `Land Loan`) and rejects invalid cross-field bounds or missing conditional inputs via `contract.validate()` rather than failing schema pre-checks.

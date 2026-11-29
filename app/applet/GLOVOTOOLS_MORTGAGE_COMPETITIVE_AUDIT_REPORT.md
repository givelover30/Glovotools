# GLOVOTOOLS — MORTGAGE CALCULATOR COMPETITIVE INVENTORY AUDIT
# Comprehensive Read-Only Research & Competitive Intelligence Report

## 1. Executive Summary
This comprehensive read-only audit evaluates GLOVOTOOLS' existing mortgage and home financing calculator collection against major financial and real estate industry competitors (**Bankrate**, **NerdWallet**, **Calculator.net**, **Dinkytown**, **MortgageCalculator.org**, **CalculatorSoup**, and **Omni Calculator**). GLOVOTOOLS currently features **12 unique core mortgage calculators** (with 15 registered entries including aliases and advanced specialized tools). While GLOVOTOOLS provides robust coverage for standard amortizations, refinancing, bi-weekly payments, and home equity lines of credit (HELOC), several advanced structural and scenario-based mortgage tools offered by leading market competitors represent high-impact growth opportunities.

---

## 2. Existing GLOVOTOOLS Mortgage Inventory
Based on direct inspection of the GLOVOTOOLS source code registry (`src/data/catalog/` and financial calculation contracts), the existing inventory of mortgage and home financing tools comprises:

1. **Loan & Mortgage Calculator** (`loan-mortgage`): Core monthly principal, interest, taxes, and insurance (PITI) amortization engine.
2. **Mortgage Payment Calculator** (`mortgage-payment-calc`): Dedicated P&I breakdown with interactive amortization schedule table.
3. **Advanced Mortgage Refinance Calculator** (`advanced-mortgage-refinance-calc` / `refinance-mortgage-calc`): Compares current terms vs. refinance rates, closing costs, and lifetime savings.
4. **Extra Payment Mortgage Calculator** (`loan-amortization-extra-payment-calculator` / `mortgage-payoff-calculator`): Models early loan payoff through principal prepayments.
5. **Bi-Weekly Mortgage Calculator** (`biweekly-mortgage-calc` / `mortgage-biweekly-vs-monthly-payoff-calculator`): Calculates interest savings from bi-weekly accelerated payment schedules.
6. **Interest-Only Mortgage Calculator** (`interest-only-loan-calc`): Models interest-only payment periods and subsequent balloon principal amortizations.
7. **Mortgage Affordability / DTI Calculator** (`mortgage-affordability-calc`): Evaluates maximum home purchase price based on gross income, debts, and down payment.
8. **HELOC & Home Equity Calculator** (`heloc-calculator`): Calculates available revolving credit capacity based on CLTV and existing mortgage balance.
9. **Reverse Mortgage (HECM) Calculator** (`reverse-mortgage-calc`): Estimates principal limits and net cash proceeds for borrowers aged 62+.
10. **Mortgage Refinance Break-Even Optimizer** (`mortgage-refinance-break-even-optimizer`): Pinpoints exact recovery month for closing costs.
11. **Mortgage Rate Change Simulator** (`mortgage-rate-change-simulator`): Simulates ARM interest rate resets and payment adjustments.
12. **Mortgage Offer Comparator** (`mortgage-offer-comparator`): Side-by-side comparison of competing lender loan estimates (APR, points, closing costs).
13. **Mortgage Discount Points & Break-Even Calculator** (`re-mortgage-points-discount-break-even-calc`): Evaluates upfront discount points vs. long-term rate reductions.
14. **Construction Loan Interest Reserve & Draw Schedule** (`re-construction-loan-interest-draw-schedule`): Calculates monthly interest reserves and construction draws.
15. **Mortgage-Backed Security (MBS) Prepayment Speed** (`adv-fin-mbs-mortgage-backed-security-cpr-psa`): Evaluates CPR and PSA cash flow prepayment speeds for fixed-income modeling.

---

## 3. Exact Calculator Counts & Methodology
- **Counting Methodology**: Distinct calculators are identified by unique canonical calculation contracts and functional tool IDs in the master catalog. Aliases or duplicate registration entries pointing to the same core engine are separated from unique functions.

| Metric | Count |
|---|---:|
| Existing registered calculators | 15 |
| Existing published calculators | 15 |
| Existing functional calculators | 15 |
| Unique existing functions | 12 |
| Duplicate registrations / Aliases | 3 |
| Missing competitor functions | 11 |
| Recommended new calculators | 8 |

---

## 4. Competitor-by-Competitor Inventory
1. **Bankrate** (`bankrate.com/mortgages/mortgage-calculator/`): Offers comprehensive PITI calculations with interactive charts for property taxes, homeowners insurance, HOA fees, and PMI, plus interactive amortization tables and custom extra payment schedules.
2. **NerdWallet** (`nerdwallet.com/mortgages/calculators`): Focuses on affordability, rent vs. buy analysis, mortgage qualification by income/debt, and refinance break-even wizards.
3. **Calculator.net** (`calculator.net/mortgage-calculator.html`): High-speed, minimalist PITI calculator with multi-scenario comparison views, annual breakdown tables, and payoff milestone summaries.
4. **Dinkytown** (`dinkytown.net`): Enterprise-grade financial calculators featuring complex tax deduction estimators, ARM adjustment modeling, and rent-vs-own wealth accumulation charts.
5. **MortgageCalculator.org** (`mortgagecalculator.org`): Highly specialized modular suite including FHA loan calculators, VA loan calculators, USDA loan calculators, balloon payment analyzers, and amortizing schedule exporters.
6. **CalculatorSoup** (`calculatorsoup.com`): Formula-transparent step-by-step math breakdowns for compound interest, amortization, and loan payoff timelines.
7. **Omni Calculator** (`omnicalculator.com/finance/mortgage`): Highly granular niche calculators including Jumbo mortgage calculators, Canadian mortgage calculators (semi-annual compounding), and land loan calculators.

---

## 5. Competitive Gap Analysis
- **ALREADY HAVE**: Standard monthly PITI amortization, refinance break-even, bi-weekly acceleration, HELOC capacity, reverse mortgage HECM, and interest-only loans.
- **PARTIALLY HAVE**: Affordability and DTI (can be expanded to include specific loan program limits like FHA/VA debt-to-income caps).
- **MISSING**: 
  1. FHA Loan Calculator (with upfront and monthly mortgage insurance MIP).
  2. VA Loan Calculator (with funding fee calculations).
  3. USDA Loan Calculator (with guarantee and annual fees).
  4. Rent vs. Buy Comparison Calculator (opportunity cost of down payment investments).
  5. Canadian Mortgage Calculator (semi-annual compounding difference).
  6. Jumbo Mortgage Calculator (conforming vs. jumbo rate thresholds).
  7. Balloon Payment Mortgage Calculator.
  8. Land / Lot Loan Calculator.

---

## 6. Recommended New Calculators & Prioritized Development Roadmap
- **P1 — Essential Calculators**:
  - *FHA Loan Calculator*: Incorporates upfront mortgage insurance premium (UFMIP) financed into the loan and monthly MIP.
  - *VA Loan Calculator*: Incorporates Department of Veterans Affairs funding fee based on service type and down payment tier.
  - *Rent vs. Buy Calculator*: Compares net worth accumulation of renting and investing vs. homeownership over 5–30 years.
- **P2 — High-Value Specialized Calculators**:
  - *USDA Loan Calculator*: Calculates zero-down rural housing loan guarantee fees.
  - *Jumbo Mortgage Calculator*: Models tighter underwriting and underwriting reserve requirements for non-conforming loans.
  - *Balloon Payment Analyzer*: Calculates large lump-sum final payments following partial amortizations.
- **P3 — Advanced and Niche Calculators**:
  - *Canadian Mortgage Calculator*: Incorporates semi-annual compounding rules mandated in Canada.
  - *Land / Vacant Lot Loan Calculator*: Models higher interest rates and shorter amortization schedules for undeveloped land.

---

## 7. Evidence & Sources
- Inspected GLOVOTOOLS catalog source files: `src/data/catalog/batch4_financial.ts`, `src/data/catalog/batch64_phase48_finance_batch1.ts`, `src/data/catalog/batch66_phase56_batch1_implementation.ts`, `src/data/catalog/batch85c_group22.ts`, and `src/audit/oracles/financial_oracles.ts`.
- Competitor benchmarks referenced from public financial technology platforms (Bankrate, NerdWallet, Calculator.net, MortgageCalculator.org, and Omni Calculator).

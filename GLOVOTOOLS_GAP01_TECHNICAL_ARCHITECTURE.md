# GLOVOTOOLS — GAP-01 TECHNICAL ARCHITECTURE
## Home Affordability & Qualification Wizard — Mathematical & Technical Specification

> **Status**: Read-only specification correction — no source files, engines, contracts, registries, or translations have been created or modified.

---

### 1. Exact Mathematical Specification

> **MVP Jurisdiction & Base Currency**: United States (`US`) residential mortgage model denominated in **USD (`$`)**. Regulatory thresholds (`$726,200` FHA, `$832,750` / `$1,249,125` 2026 FHFA conforming limits) apply solely to US USD mortgages. Property taxes and homeowners insurance are manually entered user estimates (no geo/ZIP tax lookup in MVP).

#### 1.1 Variable Definitions & Canonical Units

| Symbol | Variable Name | Units | Constraints / Domain |
| :--- | :--- | :--- | :--- |
| $I_{\text{gross}}$ | Gross Monthly Income | `currency / month` | $> 0$ (if annual mode: $I_{\text{ann}} / 12$; plus optional co-borrower monthly income) |
| $D_{\text{other}}$ | Total Non-Housing Monthly Debts | `currency / month` | $\ge 0$ (auto + student + credit cards + other) |
| $d_{\text{front}}$ | Target Front-End DTI Ratio | `decimal` ($\% / 100$) | $0 < d_{\text{front}} \le 1.0$ |
| $d_{\text{back}}$ | Target Back-End DTI Ratio | `decimal` ($\% / 100$) | $0 < d_{\text{back}} \le 1.0$, and $d_{\text{back}} \ge d_{\text{front}}$ when front-end cap is enforced |
| $r_{\text{ann}}$ | Annual Mortgage Interest Rate (Note Rate) | `%` | $0 \le r_{\text{ann}} \le 50$ (mortgage note rate, **not** Truth-in-Lending APR) |
| $r_m$ | Monthly Periodic Interest Rate | `decimal` | $r_m = \frac{r_{\text{ann}}}{100 \times 12}$ (via `MortgageMath.solvePeriodicRate(r_ann, 'monthly', 12)`) |
| $T$ | Loan Term | `years` | Integer $1 \le T \le 50$ (standard `15`, `20`, `30`) |
| $N$ | Total Monthly Payments | `months` | $N = 12 \cdot T$ |
| $P$ | Candidate / Solved Purchase Price | `currency` | $P \ge 0$ (`0` sentinel when `feasiblePurchasePrice === false`; `null` when `upperBoundExceeded === true`) |
| $DP(P)$ | Down Payment Amount | `currency` | If $P \le 0$: $0$; else Percent mode: $P \cdot \frac{dp_{\%}}{100}$; Dollar mode: $\min(P, DP_{\$})$ |
| $L_{\text{base}}(P)$ | Base Loan Principal | `currency` | $\max(0, P - DP(P))$ (`0` when $P \le 0$) |
| $L_{\text{total}}(P)$ | Financed Loan Principal | `currency` | $L_{\text{base}}(P) + \text{FinancedUpfrontFee}(P)$ (or USDA gross-up; `0` when $P \le 0$) |
| $\text{LTV}(P)$ | Initial Loan-to-Value Ratio | `%` | $\frac{L_{\text{base}}(P)}{P} \times 100$ if $P > 0$, else $0$ |
| $\tau_{\text{ann}}, T_{\text{ann}}$ | Property Tax Rate / Fixed Annual Tax | `%` / `currency/yr` | $\ge 0$ |
| $\iota_{\text{ann}}, I_{\text{ann}}$ | Home Insurance Rate / Fixed Annual Ins. | `%` / `currency/yr` | $\ge 0$ |
| $M_{\text{hoa}}$ | Monthly HOA Dues | `currency / month` | $\ge 0$ |
| $p_{\text{pmi}}$ | Conventional Annual PMI Rate | `%` | $\ge 0$ (applied only if program = `conventional` and $\text{LTV}(P) > 80\%$) |
| $c_{\%}, CC_{\$}$ | Estimated Closing Costs | `%` of $P$ or `currency` | $\ge 0$ (default $3.0\%$) |

---

#### 1.2 Core Formulas (All 12 Required Outputs)

1. **Gross Monthly Income ($I_{\text{gross}}$)**:
   $$I_{\text{gross}} = \begin{cases} \frac{I_{\text{annual}}}{12} + I_{\text{coborrower,mo}}, & \text{if } \text{incomeMode} = \text{'annual'} \\ I_{\text{monthly}} + I_{\text{coborrower,mo}}, & \text{if } \text{incomeMode} = \text{'monthly'} \end{cases}$$

2. **Front-End DTI ($\text{DTI}_{\text{front}}$)** (given total monthly housing payment $H$):
   $$\text{DTI}_{\text{front}}(\%) = \frac{H}{I_{\text{gross}}} \times 100$$

3. **Back-End DTI ($\text{DTI}_{\text{back}}$)** (given $H$ and $D_{\text{other}}$):
   $$\text{DTI}_{\text{back}}(\%) = \frac{H + D_{\text{other}}}{I_{\text{gross}}} \times 100$$

4. **Maximum Allowable Monthly Housing Budget ($H_{\max}$)**:
   $$H_{\text{cap,front}} = I_{\text{gross}} \cdot d_{\text{front}}, \qquad H_{\text{cap,back}} = I_{\text{gross}} \cdot d_{\text{back}} - D_{\text{other}}$$
   $$H_{\max} = \begin{cases} \max\left(0,\; \min(H_{\text{cap,front}}, H_{\text{cap,back}})\right), & \text{if } \text{enforceFrontEndCap} = \text{true} \\ \max\left(0,\; H_{\text{cap,back}}\right), & \text{if } \text{enforceFrontEndCap} = \text{false} \end{cases}$$
   *Edge case (Debt-Exhausted)*: If $H_{\text{cap,back}} \le 0$ (existing debts $D_{\text{other}} \ge I_{\text{gross}} \cdot d_{\text{back}}$), then $H_{\max} = 0$, `feasiblePurchasePrice = false`, `feasibilityStatus = 'debt-exhausted'`, `bindingConstraint = 'debt-exhausted'`, and the solver returns zero-price sentinel values $P_{\max} = 0$, $L_{\max,\text{base}} = 0$, $L_{\max,\text{total}} = 0$. Any positive $H(0)$ is reported explicitly as `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(H(0))` rather than concealed.

5. **Monthly Principal and Interest ($M_{\text{PI}}$)**:
   Using `MortgageMath.solvePeriodicPayment(L_total, r_m, N)` (unrounded during solver iterations; rounded via `PrecisionEngine.roundFinancial` only for outputs):
   $$k(r_m, N) = \begin{cases} \frac{1}{N}, & r_m = 0 \\ \frac{r_m (1 + r_m)^N}{(1 + r_m)^N - 1}, & r_m > 0 \end{cases}, \qquad M_{\text{PI}}(L_{\text{total}}) = \begin{cases} 0, & L_{\text{total}} \le 0 \text{ or } N \le 0 \\ L_{\text{total}} \cdot k(r_m, N), & \text{otherwise} \end{cases}$$

6. **Monthly Property Taxes ($M_{\text{tax}}$)**:
   $$M_{\text{tax}}(P) = \begin{cases} \frac{P \cdot (\tau_{\text{ann}} / 100)}{12}, & \text{if } \text{taxMode} = \text{'rate'} \\ \frac{T_{\text{ann}}}{12}, & \text{if } \text{taxMode} = \text{'amount'} \end{cases}$$

7. **Monthly Homeowners Insurance ($M_{\text{ins}}$)**:
   $$M_{\text{ins}}(P) = \begin{cases} \frac{I_{\text{ann}}}{12}, & \text{if } \text{insuranceMode} = \text{'amount'} \\ \frac{P \cdot (\iota_{\text{ann}} / 100)}{12}, & \text{if } \text{insuranceMode} = \text{'rate'} \end{cases}$$

8. **Monthly HOA Dues ($M_{\text{hoa}}$)**:
   $$M_{\text{hoa}} = \text{monthlyHoa} \quad (\text{independent of } P)$$

9. **Monthly PMI / Mortgage Insurance / Guarantee Fee ($M_{\text{mi}}$) & Financed Principal ($L_{\text{total}}$)**:
   - **Conventional**:
     - $L_{\text{total}}(P) = L_{\text{base}}(P)$
     - $M_{\text{mi}}(P) = \begin{cases} \frac{L_{\text{base}}(P) \cdot (p_{\text{pmi}} / 100)}{12}, & \text{if } \text{LTV}(P) > 80\% \\ 0, & \text{if } \text{LTV}(P) \le 80\% \end{cases}$
   - **FHA** (delegating exact fee/MIP rules to `lookupFhaAnnualMipPct` / `MortgageFhaEngine`):
     - $\text{UFMIP}(P) = L_{\text{base}}(P) \cdot 0.0175$ (`FHA_REGULATORY_DATA_2023.ufmipRatePct = 1.75`)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee} \;?\; L_{\text{base}}(P) + \text{UFMIP}(P) : L_{\text{base}}(P)$
     - Annual MIP rate $m_{\text{fha}}(P) = \text{lookupFhaAnnualMipPct}(L_{\text{base}}(P), \text{LTV}(P), T, \text{mipThreshold})$
     - Year-1 Monthly MIP $M_{\text{mi}}(P)$ matches `MortgageFhaEngine.calculate` Year-1 average base balance calculation (eliminating discrepancy between GAP-01 and `fha-mortgage-calc`).
   - **VA** (delegating fee lookup to `MortgageVaEngine.lookupFundingFeePct` with explicit zero-price guard):
     - $dp_{\%}(P) = \begin{cases} \frac{DP(P)}{P} \times 100, & P > 0 \\ 0, & P \le 0 \end{cases}$ (matches `mortgageVaEngine.ts:60` zero-price guard, preventing `0/0 = NaN`)
     - $f_{\text{va}}(P) = \begin{cases} \text{MortgageVaEngine.lookupFundingFeePct}(\text{'purchase'}, \text{vaUsage}, dp_{\%}(P), \text{isExempt}), & P > 0 \\ 0, & P \le 0 \end{cases}$
     - $\text{FundingFee}(P) = L_{\text{base}}(P) \cdot (f_{\text{va}}(P) / 100)$ (`0` when $P \le 0$)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee} \;?\; L_{\text{base}}(P) + \text{FundingFee}(P) : L_{\text{base}}(P)$
     - $M_{\text{mi}}(P) = 0$ (VA loans never charge monthly PMI)
   - **USDA** (matching `MortgageUsdaEngine`):
     - $f_{\text{up}} = \text{upfrontGuaranteeFeePct} / 100$ (default `0.01`)
     - $L_{\text{total}}(P) = \text{financeUpfrontFee and } f_{\text{up}} < 1 \;?\; \frac{L_{\text{base}}(P)}{1 - f_{\text{up}}} : L_{\text{base}}(P)$
     - Year-1 Monthly Annual Fee $M_{\text{mi}}(P)$ matches `MortgageUsdaEngine.calculate` Year-1 average scheduled balance calculation (`annualFeePct = 0.35%` default; returns `0` when $P \le 0$).

10. **Total Monthly Housing Cost Evaluator ($H(P)$), Zero-Price Safety ($H(0)$) & Feasibility Regimes**:
    $$H(P) = M_{\text{PI}}(L_{\text{total}}(P)) + M_{\text{tax}}(P) + M_{\text{ins}}(P) + M_{\text{hoa}} + M_{\text{mi}}(P)$$
    - **Guaranteed Safe $H(0)$ Across All Four Programs**: At $P = 0$, $DP(0) = 0$, $L_{\text{base}}(0) = 0$, $L_{\text{total}}(0) = 0$, $\text{LTV}(0) = 0$, $dp_{\%}(0) = 0$, $M_{\text{PI}}(0) = 0$, $M_{\text{mi}}(0) = 0$, $M_{\text{tax,rate}}(0) = 0$, and $M_{\text{ins,rate}}(0) = 0$, guaranteeing finite non-`NaN` and non-`Infinity`:
      $$H(0) = C_{\text{fixed}} = M_{\text{tax,fixed}} + M_{\text{ins,fixed}} + M_{\text{hoa}} \ge 0$$
    - **Explicit Three-Way Feasibility Classification**:
      1. **Debt-Exhausted (`feasibilityStatus = 'debt-exhausted'`)**: $H_{\text{cap,back}} \le 0$ ($H_{\max} = 0$). No feasible purchase exists (`feasiblePurchasePrice = false`, `bindingConstraint = 'debt-exhausted'`, `maxPurchasePrice = 0` sentinel, `maxBaseLoan = 0`, `maxTotalLoan = 0`). Fixed costs at zero price are reported unhidden: `totalMonthlyHousing = roundFinancial(H(0))` and `fixedCostOverage = roundFinancial(H(0))`, with warnings `['DEBT_EXHAUSTED']` plus `'FIXED_COSTS_EXCEED_BUDGET'` whenever $H(0) > 0$.
      2. **Fixed Costs Exceed Budget (`feasibilityStatus = 'fixed-costs-exceed-budget'`)**: $H_{\max} > 0$ yet $H(0) > H_{\max}$. Even with a `$0` mortgage balance, non-loan fixed housing expenses (fixed tax, fixed insurance, and HOA) exceed `maxHousingBudget`. No feasible purchase exists (`feasiblePurchasePrice = false`, `bindingConstraint = 'fixed-costs-exceed-budget'`, `maxPurchasePrice = 0` sentinel, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(H(0))`, `fixedCostOverage = roundFinancial(H(0) - H_{\max})`, warning `'FIXED_COSTS_EXCEED_BUDGET'`).
      3. **Genuinely Feasible Solved Purchase (`feasibilityStatus = 'feasible'`)**: $H_{\max} > 0$ and $H(0) \le H_{\max}$ (and `!upperBoundExceeded`). A valid non-negative purchase price $P_{\max}$ is solved (`feasiblePurchasePrice = true`, `fixedCostOverage = 0`), and the global feasibility invariant **`totalMonthlyHousing <= maxHousingBudget + 0.01`** strictly holds. *(When $H(100{,}000{,}000) \le H_{\max}$ with no lower cash/DP cap, `feasibilityStatus = 'upper-bound-exceeded'`, `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, and `maxPurchasePrice = null`.)*

11. **Maximum Affordable Purchase Price ($P_{\max}$) & Maximum Affordable Loan Amount ($L_{\max}$)**:
    - Define solver safety search ceiling: `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`$100,000,000`).
    - **No-Feasible-Purchase Gate**: If $H_{\max} \le 0$ or $H(0) > H_{\max}$, immediately emit the zero-price sentinel result ($P_{\max} = 0$, $L_{\max,\text{base}} = 0$, $L_{\max,\text{total}} = 0$, `feasiblePurchasePrice = false`, `totalMonthlyHousing = roundFinancial(H(0))`, `fixedCostOverage = roundFinancial(Math.max(0, H(0) - H_max))`). The `totalMonthlyHousing <= maxHousingBudget + 0.01` invariant is explicitly **not applicable** to no-feasible-purchase sentinel results.
    - **Upper-Bound-Exceeded Check**: Otherwise, if $H(\text{MAX\_SOLVER\_PRICE\_CEILING}) \le H_{\max}$ (and no lower cash/down-payment cap applies), the solver **must halt and return**:
      - `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, `feasibilityStatus = 'upper-bound-exceeded'`
      - `bindingConstraint = 'upper-bound-exceeded'`
      - `maxPurchasePrice = null`, `maxBaseLoan = null`, `maxTotalLoan = null`
      - `warnings: ['SOLVER_UPPER_BOUND_EXCEEDED']`
      - Never return `$100,000,000` as a true solved affordable maximum.
    - Otherwise, DTI-constrained maximum purchase price:
      $$P_{\max,\text{DTI}} = \sup\left\{ P \in [0,\; 100{,}000{,}000) \;:\; H(P) \le H_{\max} \right\}$$
    - **Configurable Educational Down-Payment Assumption Cap** (active in fixed-dollar mode only when `enforceEducationalMinDownPayment === true` and `minDownPaymentAssumptionPct > 0`, e.g., illustrative defaults `3.0%` Conventional / `3.5%` FHA — user-overridable down to `0%`):
      $$P_{\max,\text{DP}} = \begin{cases} \frac{DP_{\$}}{\text{minDownPaymentAssumptionPct} / 100}, & \text{if } \text{downPaymentMode} = \text{'amount'},\; \text{enforceEducationalMinDownPayment},\; \text{minDownPaymentAssumptionPct} > 0 \\ +\infty, & \text{otherwise} \end{cases}$$
    - Optional available-cash ceiling (active when `capByAvailableCash = true` with `totalCashAvailable`):
      $$P_{\max,\text{cash}} = \sup\left\{ P \ge 0 \;:\; C_{\text{close}}(P) \le \text{totalCashAvailable} \right\}$$
      *(Note: if `downPaymentMode === 'amount'` and `totalCashAvailable < DP_$`, validation flags `downPaymentAmount <= totalCashAvailable` or caps effective cash down at `min(DP_$, P)` inside `C_close(P)`.)*
    - Final solved purchase price (when `upperBoundExceeded === false`, floored to exact cent so `H(P_max) <= H_max` holds after rounding):
      $$P_{\max} = \frac{\lfloor 100 \cdot \min(P_{\max,\text{DTI}}, P_{\max,\text{DP}}, P_{\max,\text{cash}}) \rfloor}{100}$$
    - Corresponding maximum base loan & total financed loan:
      $$L_{\max,\text{base}} = \text{PrecisionEngine.roundFinancial}\big(L_{\text{base}}(P_{\max})\big), \quad L_{\max,\text{total}} = \text{PrecisionEngine.roundFinancial}\big(L_{\text{total}}(P_{\max})\big)$$

12. **Estimated Cash Required at Closing ($C_{\text{close}}$)**:
    $$C_{\text{close}}(P_{\max}) = DP(P_{\max}) + \text{ClosingCosts}(P_{\max}) + \text{UpfrontCashFee}(P_{\max})$$
    where:
    $$\text{ClosingCosts}(P) = \begin{cases} P \cdot (c_{\%} / 100), & \text{if } \text{closingCostMode} = \text{'percent'} \\ CC_{\$}, & \text{if } \text{closingCostMode} = \text{'amount'} \end{cases}$$
    $$\text{UpfrontCashFee}(P) = \begin{cases} 0, & \text{if } \text{financeUpfrontFee} = \text{true or program} = \text{'conventional'} \\ \text{UpfrontFee}(P), & \text{if } \text{financeUpfrontFee} = \text{false} \end{cases}$$

#### 1.3 Budget vs. Payment Separation, Overage & Conservative Comfort Formula
1. **Distinct Monthly Metrics**:
   - `maxHousingBudget` ($H_{\max}$): Maximum monthly housing budget permitted by the user's income, debts, and DTI target.
   - `totalMonthlyHousing` ($H(P_{\max})$): Actual estimated monthly housing cost at the solved purchase price $P_{\max}$ (or $H(0)$ fixed cost total when `feasiblePurchasePrice === false`).
   - `budgetHeadroom`: $\text{PrecisionEngine.roundFinancial}\big(\max(0,\; H_{\max} - H(P_{\max}))\big)$ (non-zero whenever a PMI cliff, available-cash ceiling, or educational down-payment cap restricts $P_{\max}$ below the DTI-only ceiling).
   - `fixedCostOverage`: $\text{PrecisionEngine.roundFinancial}\big(\max(0,\; H(0) - H_{\max})\big)$ (reported explicitly whenever `feasiblePurchasePrice === false` and $H(0) > H_{\max}$; `0` whenever `feasiblePurchasePrice === true`).
2. **Conservative Comfort Purchase Price ($P_{\text{comfort}}$)**:
   - When `feasiblePurchasePrice === false`: `conservativeComfortPrice = 0` (no feasible purchase exists at `85%` of $H_{\max}$ either).
   - When `feasiblePurchasePrice === true`: Computed by **re-running the full reverse affordability solver** using $H_{\text{comfort}} = 0.85 \times H_{\max}$ as the housing budget input (subject to the same down-payment, available-cash, and $H(0) \le H_{\text{comfort}}$ feasibility checks), **never** by multiplying $0.85 \times P_{\max}$ (because fixed HOA/insurance/tax costs and PMI thresholds create non-linear price scaling). If $H(0) > H_{\text{comfort}}$, `conservativeComfortPrice = 0` and `conservativeComfortFeasible = false`.

---

### 2. Reverse-Solving Algorithm & Discontinuity Handling

#### 2.1 Why a Simple Closed-Form Formula Is Insufficient
A linear closed-form formula works **only** when down payment is expressed as a fixed `%` **and** mortgage insurance / upfront fee rates do not jump across price thresholds. It breaks down when:
1. **Fixed-dollar down payment ($DP_{\$}$)** causes $\text{LTV}(P) = (P - DP_{\$}) / P$ to rise dynamically with $P$.
2. **Conventional 80% LTV PMI Threshold**: Crossing $P^*_{\text{PMI}} = 5 \cdot DP_{\$}$ adds a sudden step jump $+\frac{0.80 \cdot P^* \cdot (p_{\text{pmi}}/100)}{12}$ to monthly housing cost.
3. **FHA Balance & LTV Step Tiers**: Crossing $L_{\text{base}} = \$726{,}200$ jumps annual MIP by `+20 bps`, and crossing $\text{LTV} = 95\%$ (or $90\%$ on 15-yr) jumps annual MIP by `+5 to +25 bps`.
4. **VA Down Payment Step Tiers**: In fixed-dollar mode, as $P$ rises above $10 \cdot DP_{\$}$ ($\text{dp\%} < 10\%$) or $20 \cdot DP_{\$}$ ($\text{dp\%} < 5\%$), the VA funding fee steps up (`1.25% -> 1.50% -> 2.15%/3.30%`).

#### 2.2 Monotonicity Property & Cliff-Safe Bisection Algorithm
**Theorem (Piecewise Monotonicity)**: For all four programs (`conventional`, `fha`, `va`, `usda`), as $P$ increases:
- $L_{\text{base}}(P)$ is non-decreasing;
- $\text{LTV}(P)$ is non-decreasing (hence PMI trigger and FHA/VA fee tiers only step **upward** as $P$ rises);
- $M_{\text{tax}}(P)$ and $M_{\text{ins}}(P)$ are non-decreasing;
- Therefore $H(P)$ is **piecewise-continuous and strictly increasing for $P > DP_{\$}$ (or $P \ge 0$ in `%` mode), with strictly positive upward jump discontinuities**.

**Algorithm (`solveMaxPurchasePrice`)**:
1. **Closed-Form Fast Path Check**:
   - Compute $C_{\text{fixed}} = H(0)$ (monthly HOA + any fixed annual tax/insurance / 12).
   - **No-Feasible-Purchase Gate**:
     - If $H_{\max} \le 0$: halt immediately with `feasiblePurchasePrice = false`, `feasibilityStatus = 'debt-exhausted'`, `bindingConstraint = 'debt-exhausted'`, `maxPurchasePrice = 0`, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(C_fixed)`, `fixedCostOverage = roundFinancial(C_fixed)`, and warnings `['DEBT_EXHAUSTED']` (+ `'FIXED_COSTS_EXCEED_BUDGET'` if $C_{\text{fixed}} > 0$).
     - Else if $C_{\text{fixed}} > H_{\max}$: halt immediately with `feasiblePurchasePrice = false`, `feasibilityStatus = 'fixed-costs-exceed-budget'`, `bindingConstraint = 'fixed-costs-exceed-budget'`, `maxPurchasePrice = 0`, `maxBaseLoan = 0`, `maxTotalLoan = 0`, `totalMonthlyHousing = roundFinancial(C_fixed)`, `fixedCostOverage = roundFinancial(C_fixed - H_max)`, and warning `['FIXED_COSTS_EXCEED_BUDGET']`.
   - For `conventional` with `downPaymentMode === 'percent'` (where LTV is invariant wrt $P$), closed-form and bisection yield identical results:
     $$A_{\text{price}} = (1 - dp) k(r_m, N) + \frac{\tau_{\text{price}}}{12} + \frac{\iota_{\text{price}}}{12} + (1 - dp)\cdot \mathbf{1}_{\text{LTV}>80}\cdot\frac{p_{\text{pmi}}}{1200}$$
     If $A_{\text{price}} \le 0$ or $\frac{H_{\max} - C_{\text{fixed}}}{A_{\text{price}}} \ge \text{MAX\_SOLVER\_PRICE\_CEILING}$, apply the same Upper-Bound Ceiling Gate as Step 2 (unless a lower cash/down-payment cap applies); otherwise $P_{\max,\text{DTI}} = \frac{H_{\max} - C_{\text{fixed}}}{A_{\text{price}}}$.
2. **General Monotonic Bracketed Bisection (All Programs & Fixed-Dollar Mode)**:
   - Set `MAX_SOLVER_PRICE_CEILING = 100_000_000` (`$100,000,000`).
   - **Zero-Price Feasibility Gate**: Evaluate $H(0) = C_{\text{fixed}}$. If $H_{\max} \le 0$ or $H(0) > H_{\max}$, return immediately via the No-Feasible-Purchase Gate above (safe finite `0`-price sentinel across all 4 programs, zero `NaN`/`Infinity`, explicit `fixedCostOverage`).
   - **Upper-Bound Ceiling Gate**: Evaluate $H(\text{MAX\_SOLVER\_PRICE\_CEILING})$. If $H(\text{MAX\_SOLVER\_PRICE\_CEILING}) \le H_{\max}$:
     - When an active lower ceiling ($P_{\max,\text{DP}}$ or $P_{\max,\text{cash}}$) is `< MAX_SOLVER_PRICE_CEILING`, verify that constrained price directly against $H(P_{\text{cap}}) \le H_{\max}$ (no `$100M` overflow occurs for that constrained result).
     - Otherwise, **halt immediately** and return `upperBoundExceeded = true`, `feasiblePurchasePrice = true`, `feasibilityStatus = 'upper-bound-exceeded'`, `bindingConstraint = 'upper-bound-exceeded'`, `maxPurchasePrice = null`, `maxBaseLoan = null`, `maxTotalLoan = null`, and warning `'SOLVER_UPPER_BOUND_EXCEEDED'` — **never** returning `$100,000,000` as the solved maximum.
   - Set $P_{\text{low}} = 0$.
   - In fixed-dollar mode, first check $P = DP_{\$}$ (where $L_{\text{base}} = 0$): if $H(DP_{\$}) \le H_{\max}$ and $DP_{\$} < \text{MAX\_SOLVER\_PRICE\_CEILING}$, advance $P_{\text{low}} = DP_{\$}$; otherwise search $[0, \min(DP_{\$}, \text{MAX\_SOLVER\_PRICE\_CEILING})]$.
   - Find upper bracket $P_{\text{high}} \le \text{MAX\_SOLVER\_PRICE\_CEILING}$ starting at $\min(\text{MAX\_SOLVER\_PRICE\_CEILING},\; \max(100{,}000,\; 2 \cdot DP_{\$}))$ and doubling ($P_{\text{high}} \leftarrow \min(\text{MAX\_SOLVER\_PRICE\_CEILING},\; 2 \cdot P_{\text{high}})$) until $H(P_{\text{high}}) > H_{\max}$.
   - Execute **64 iterations of bisection**:
     ```ts
     for (let iter = 0; iter < 64; iter++) {
       if (P_high - P_low < 1e-4) break;
       const P_mid = (P_low + P_high) / 2;
       if (H(P_mid) <= H_max) {
         P_low = P_mid;
       } else {
         P_high = P_mid;
       }
     }
     ```
   - **Cliff Discontinuity Behavior**: If $H_{\max}$ falls strictly inside a jump gap $[H(P^*),\, \lim_{P\to P^{*+}} H(P)]$, every probe $P_{\text{mid}} > P^*$ fails $H(P_{\text{mid}}) \le H_{\max}$ and pulls $P_{\text{high}} \to P^*$, while every probe $P_{\text{mid}} \le P^*$ advances $P_{\text{low}} \to P^*$. Thus $P_{\text{low}}$ converges directly to the exact cliff boundary $P^*$ (e.g. $5 \cdot DP_{\$}$ where $\text{LTV} = 80.00\%$ and $\text{PMI} = \$0$) without overshooting into the infeasible PMI zone!
   - **Post-Solve Floor & Verification**: Set $P_{\text{floored}} = \lfloor P_{\text{low}} \times 100 \rfloor / 100$. Verify $H(P_{\text{floored}}) \le H_{\max}$; if floating-point boundary epsilon occurs, decrement by `$0.01` once.
3. **Final Rounding & Feasibility Invariant**:
   - Round all output currency components (`maxPurchasePrice`, `maxBaseLoan`, `maxTotalLoan`, `downPaymentAmount`, `maxHousingBudget`, `monthlyPI`, `monthlyTax`, `monthlyInsurance`, `monthlyMi`, `monthlyHoa`, `totalMonthlyHousing`, `budgetHeadroom`, `fixedCostOverage`, `conservativeComfortPrice`, `estimatedClosingCosts`, `estimatedCashRequiredAtClosing`) via `PrecisionEngine.roundFinancial` (preserving `null` when `upperBoundExceeded === true`).
   - Round percentages (`frontEndDtiPct`, `backEndDtiPct`, `ltvPct`) to 2 decimal places (`PrecisionEngine.roundTo(x, 2)`).
   - **Global Invariant Rule**: Whenever `feasiblePurchasePrice === true && !upperBoundExceeded`, `totalMonthlyHousing <= maxHousingBudget + 0.01` **must** hold. Whenever `feasiblePurchasePrice === false` (`feasibilityStatus === 'debt-exhausted' | 'fixed-costs-exceed-budget'`), `maxPurchasePrice = 0` is a zero-price sentinel and `totalMonthlyHousing = roundFinancial(H(0))` may strictly exceed `maxHousingBudget`, with `fixedCostOverage > 0` explicitly emitted.

---

### 3. Module Architecture, Contract & Repository Integration

#### 3.1 Proposed File Map (Future Implementation Targets)
1. **New Pure Engine**: `/src/engine/mortgage/mortgageAffordabilityEngine.ts`
   - Exports `MortgageAffordabilityEngine.calculate(input: AffordabilityInput): AffordabilityResult`.
   - Imports `MortgageMath` (`src/engine/mortgage/mortgageMath.ts`), `PrecisionEngine` (`src/engine/PrecisionEngine.ts`), `lookupFhaAnnualMipPct` (`src/engine/mortgage/mortgageRegulatoryData.ts`), `MortgageFhaEngine`, `MortgageVaEngine`, `MortgageUsdaEngine`, and `FHFA_CONFORMING_LIMITS` (`src/engine/mortgage/mortgageJumboEngine.ts`).
2. **New Calculation Contract**: `/src/engine/contracts/mortgageAffordabilityBatch.ts`
   - Exports `MORTGAGE_AFFORDABILITY_CONTRACTS: CalculationContract[]` containing `mortgage-affordability-wizard`.
   - Implements full `inputSchema`, `validate()` (cross-field checks: non-positive gross income, negative debts, negative note rate, `backEndDtiPct < frontEndDtiPct` when enforced, `downPaymentAmount > totalCashAvailable` when `capByAvailableCash` is active, and configurable educational down-payment assumption check only when `enforceEducationalMinDownPayment === true`), `calculate()`, and `formatResult()` (returning `NUMERICAL_OVERFLOW` or explicit `"Exceeds $100M Model Limit"` formatted notice when `upperBoundExceeded === true`).
   - Registered in `src/engine/contracts/allContracts.ts`.
3. **New Catalog Metadata & Details**:
   - Metadata added to `src/data/catalog/mortgageExpansionCatalog.ts` (aggregated into `CALCULATORS` in `src/data/calculators.ts`).
   - Methodology, LaTeX formula, worked example, assumptions, limitations, disclaimer, and FAQs added to `src/data/calculatorDetails.ts`.
4. **Custom Multi-Stage Wizard UI**: `/src/components/calculator/MortgageAffordabilityWizard.tsx`
   - Reuses `ToolSplitWorkspace`, `ToolInputPanel`, `ToolResultsPanel`, `ToolMetricTile`, `ToolBreakdownList`, `ToolFieldGroup`, `ToolPresetBar` from `src/components/calculator/ToolWorkspacePrimitives.tsx`.
   - Uses `useTranslation()` and `useCurrency()` contexts (respecting active currency & locale).
   - Wired via `React.lazy(...)` in `src/components/CalculatorView.tsx` (`case 'mortgage-affordability-wizard':`), added to `PHASE4_NATIVE_WORKSPACE_IDS` in `src/components/calculator/toolPageVariant.ts`, and added to `CUSTOM_UI_TOOL_IDS` (and post-verification `TESTED_PASSING_TOOL_IDS`) in `src/engine/toolStatus.ts`.

#### 3.2 State Management & Data Flow
- Wizard manages `currentStage: 1 | 2 | 3 | 4 | 5 | 6` and unified `AffordabilityInput` state in `MortgageAffordabilityWizard.tsx`.
- Stage progression validates only the active stage's fields (`ValidationEngine` + `contract.validate` subset) before advancing, while users can jump freely back to earlier stages or adjust live "What-If" sliders in Stage F without losing inputs.
- Calculation executes deterministically via `CalculationExecutor.execute('mortgage-affordability-wizard', inputs)` inside `useMemo`, recording history via `CalculationHistoryService` upon completion.

#### 3.3 9-Language Localization Architecture
- Because `src/i18n/translations.ts:554–565` falls back missing keys in `fr`, `de`, `it`, `ja`, `zh-CN`, `pl`, and `pt-BR` to Spanish (`es`) or English (`en`), GAP-01 **must** add a dedicated translation dictionary (e.g., `src/i18n/affordabilityTranslations.ts`) merged into `TRANSLATIONS` for **all 9 locales** (`en`, `es`, `fr`, `pt-BR`, `de`, `it`, `ja`, `zh-CN`, `pl`), covering:
  - `tool.mortgage-affordability-wizard.title` and `tool.mortgage-affordability-wizard.desc` (used by `getLocalizedTool` in `src/i18n/catalogLocalization.ts`),
  - All wizard stage labels, field labels, tooltips, validation error messages, qualification badge strings, program names, and educational disclaimers.
- Engine outputs must return **structured enum codes** (e.g. `qualificationStatus`, `bindingConstraint`, `conformingStatus`, `warnings: AffordabilityWarningCode[]`) rather than hardcoded English strings so the UI renders clean localized text in all 9 languages.

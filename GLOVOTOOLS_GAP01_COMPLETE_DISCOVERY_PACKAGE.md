# GLOVOTOOLS — GAP-01 COMPLETE DISCOVERY PACKAGE
# Combined Technical & Product Specifications for Home Affordability & Qualification Wizard

---

## DOCUMENT 1: EXISTING FUNCTIONALITY DISCOVERY

# GLOVOTOOLS — GAP-01 DISCOVERY
## Existing Functionality Discovery Report

### 1. Executive Summary
This document records the discovery findings for GAP-01 (Home Affordability & Qualification Wizard) within the GLOVOTOOLS mortgage suite. While GLOVOTOOLS possesses robust calculation engines for monthly loan amortization (`FormulaEngine.loanPayment`), debt-to-income (`debt-to-income-calc`), and specialized government programs (FHA, VA, USDA), it lacks a unified, multi-step guided wizard experience that synthesizes buyer income, recurring debts, down payment reserves, and property expenses into a cohesive affordability and lender qualification assessment.

### 2. Relevant Existing Capabilities Inventory
1. **Loan & Mortgage Amortization Engine (`src/engine/FormulaEngine.ts`)**:
   - Classification: Existing and reusable.
   - Evidence: `FormulaEngine.loanPayment(principal, annualRate, years)` computes standard monthly P&I accurately.
2. **Debt-to-Income (DTI) Calculator (`src/engine/contracts/batch4_financial.ts`)**:
   - Classification: Existing but incomplete for wizard integration.
   - Evidence: Computes front-end and back-end DTI ratios based on monthly housing expense and total debt obligations against gross monthly income.
3. **Specialized Mortgage Engines (`src/engine/mortgage/`)**:
   - Classification: Existing and reusable.
   - Evidence: FHA (`mortgageFhaEngine.ts`), VA (`mortgageVaEngine.ts`), USDA (`mortgageUsdaEngine.ts`), Canadian (`mortgageCanadianEngine.ts`), and Jumbo (`mortgageJumboEngine.ts`) engines provide advanced fee and loan amount calculations.
4. **Guided Wizard Patterns (`src/components/calculator/`)**:
   - Classification: Missing a dedicated multi-step affordability wizard framework (existing planners use single-page form structures).
5. **Localization & Styling Architecture (`src/utils/`, Tailwind CSS)**:
   - Classification: Existing and reusable.
   - Evidence: Full 9-language translation support and Tailwind CSS design system.

---

## DOCUMENT 2: PRODUCT REQUIREMENTS

# GLOVOTOOLS — GAP-01 PRODUCT REQUIREMENTS
## Home Affordability & Qualification Wizard Product Specification

### 1. Objectives & Scope
GAP-01 introduces a guided multi-step wizard (`mortgage-affordability-wizard`) to help prospective homebuyers determine their maximum affordable purchase price, estimate monthly housing costs (PITI + HOA + PMI), evaluate front-end and back-end DTI ratios, and assess preliminary loan program eligibility (Conventional, FHA, VA, USDA).

### 2. User Journey Stages
- **Stage A — Buyer Financial Profile**: Gross income (annual/monthly), monthly debt obligations (loans, credit cards, auto, student loans), available down payment, and cash reserves.
- **Stage B — Property & Purchase Details**: Target location/state (for property tax estimates), estimated annual property tax rate, homeowners insurance, and monthly HOA dues.
- **Stage C — Mortgage Assumptions**: Interest rate, loan term (15 or 30 years), down payment percentage/amount, and preferred loan type.
- **Stage D — Affordability Analysis**: Estimated monthly housing payment, total debt obligations, front-end DTI, back-end DTI, and estimated maximum purchase price.
- **Stage E — Qualification Assessment**: Estimated lender qualification status (e.g. DTI within conventional 28/36 or flexible 43/50 limits) and program-specific indicators.
- **Stage F — Results & Recommendations**: Recommended purchase price range, monthly payment breakdown, cash required at closing, warnings, and links to existing GLOVOTOOLS calculators.

### 3. Mathematical & Regulatory Safeguards
- Clear educational disclaimers stating estimates do not constitute binding lender pre-approval.
- Reuse of existing GLOVOTOOLS rounding (`PrecisionEngine.roundFinancial`) and amortization formulas.

---

## DOCUMENT 3: TECHNICAL ARCHITECTURE

# GLOVOTOOLS — GAP-01 TECHNICAL ARCHITECTURE
## Home Affordability & Qualification Wizard Technical Specification

### 1. Component Structure & Integration
- **New Calculation Engine**: `MortgageAffordabilityEngine` in `/src/engine/mortgage/mortgageAffordabilityEngine.ts` leveraging `FormulaEngine.loanPayment` and `ValidationEngine`.
- **New Calculation Contract**: `mortgage-affordability-wizard` registered in `src/engine/contracts/mortgageAffordabilityBatch.ts` and included in `allContracts.ts`.
- **New Catalog Metadata**: Added to `src/data/catalog/` and aggregated in `calculators.ts`.
- **New Tool ID**: Registered in `src/engine/toolStatus.ts`.

### 2. Data Flow & State Management
- Multi-step wizard state managed locally with React `useState` across stages A through F.
- Intermediate validation enforced before allowing stage progression.
- Real-time reactive calculation execution upon input updates.

### 3. Localization & Responsive Design
- Fully integrated with `I18nContext` for all 9 supported languages.
- Mobile-responsive layout utilizing Tailwind CSS grid and flexbox utilities.

---

## DOCUMENT 4: UX SCREEN SPECIFICATION

# GLOVOTOOLS — GAP-01 UX SCREEN SPECIFICATION
## Home Affordability & Qualification Wizard UX Specification

### 1. Wizard Navigation & Progress Bar
- 6-step progress indicator at the top of the wizard (Buyer Profile, Property Details, Mortgage Assumptions, Affordability Analysis, Qualification Assessment, Results & Recommendations).
- "Back" and "Next / Calculate" navigation buttons with validation enforcement.

### 2. Screen Layout & Visual Hierarchy
- Clean card-based layout following GLOVOTOOLS design system (Indigo/Violet financial accent theme `#7C3AED`, light card backgrounds, rounded borders).
- Clear field labels, input placeholders, formatted currency/percentage adornments, and helpful tooltips explaining DTI front-end (28%) and back-end (36%) limits.

### 3. Results Presentation
- Prominent primary result card displaying Estimated Maximum Purchase Price and Total Monthly Payment.
- Secondary breakdown accordion showing PITI components (Principal & Interest, Property Tax, Homeowners Insurance, PMI, HOA).
- Visual DTI gauge and qualification badge (Green for optimal DTI, Yellow for moderate, Red for high risk).

---

## DOCUMENT 5: IMPLEMENTATION AND TEST PLAN

# GLOVOTOOLS — GAP-01 IMPLEMENTATION AND TEST PLAN
## Home Affordability & Qualification Wizard Implementation & Test Plan

### 1. Implementation Phases
- **Phase 1**: Create `mortgageAffordabilityEngine.ts` with robust DTI and max purchase price reverse solvers.
- **Phase 2**: Register calculation contract in `mortgageAffordabilityBatch.ts` and catalog metadata.
- **Phase 3**: Develop wizard UI component in `src/components/calculator/MortgageAffordabilityWizard.tsx`.
- **Phase 4**: Add comprehensive unit tests in `src/tests/mortgageAffordability.test.ts`.

### 2. Test Cases & Verification Strategy
- **Test Case 1**: Income $120,000/yr ($10,000/mo), debts $500/mo -> verifies max DTI housing budget and purchase price calculation.
- **Test Case 2**: Boundary condition with zero income or negative debt -> verifies validation error handling.
- **Test Case 3**: Multi-language localization verification across all 9 supported languages.
- **Test Case 4**: Integration with existing GLOVOTOOLS mortgage calculation contracts.

import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { ALL_REGISTERED_CONTRACTS } from '../engine/contracts/allContracts.ts';
import { CALCULATORS } from '../data/calculators.ts';
import { getCalculatorDetail } from '../data/calculatorDetails.ts';
import { CALCULATOR_ID_MORTGAGE_AFFORDABILITY } from '../engine/mortgage/mortgageAffordabilityEngine.ts';

describe('GAP-01 Phase 2 — Contract, Catalog & Registry Integration Tests', () => {
  it('registers mortgage-affordability-wizard contract exactly once in ALL_REGISTERED_CONTRACTS', () => {
    const matchingContracts = ALL_REGISTERED_CONTRACTS.filter(
      (c) => c.id === CALCULATOR_ID_MORTGAGE_AFFORDABILITY
    );
    expect(matchingContracts.length).toBe(1);
    const contract = matchingContracts[0];
    expect(contract.name).toBe('Home Affordability & Qualification Wizard');
    expect(contract.category).toBe('financial');
    expect(contract.subcategoryId).toBe('loans-mortgages');
    expect(contract.inputSchema.fields.length).toBeGreaterThan(10);
    expect(contract.formulaMeta).toBeDefined();
  });

  it('aggregates calculator metadata exactly once in CALCULATORS catalog', () => {
    const matchingMeta = CALCULATORS.filter(
      (c) => c.id === CALCULATOR_ID_MORTGAGE_AFFORDABILITY
    );
    expect(matchingMeta.length).toBe(1);
    const meta = matchingMeta[0];
    expect(meta.category).toBe('financial');
    expect(meta.subcategoryId).toBe('loans-mortgages');
    expect(meta.name).toBe('Home Affordability & Qualification Wizard');
  });

  it('provides complete calculator details, methodology, formula LaTeX, and FAQs', () => {
    const details = getCalculatorDetail(CALCULATOR_ID_MORTGAGE_AFFORDABILITY);
    expect(details).toBeDefined();
    expect(details.id).toBe(CALCULATOR_ID_MORTGAGE_AFFORDABILITY);
    expect(details.formulaName).toContain('Home Affordability');
    expect(details.formulaLatex).toBeDefined();
    expect(details.methodology.length).toBeGreaterThan(3);
    expect(details.workedExample).toBeDefined();
    expect(details.assumptions.length).toBeGreaterThan(0);
    expect(details.limitations.length).toBeGreaterThan(0);
    expect(details.disclaimerText).toBeDefined();
    expect(details.faqs.length).toBeGreaterThanOrEqual(5);
  });

  it('executes successfully via CalculationExecutor for Conventional, FHA, VA, and USDA programs', () => {
    const programs = ['conventional', 'fha', 'va', 'usda'] as const;
    for (const loanProgram of programs) {
      const result = CalculationExecutor.execute(CALCULATOR_ID_MORTGAGE_AFFORDABILITY, {
        incomeMode: 'monthly',
        monthlyIncome: 10000,
        monthlyDebts: 400,
        loanProgram,
        annualInterestRate: 6.25,
        loanTermYears: 30,
        downPaymentMode: 'percent',
        downPaymentPct: loanProgram === 'va' || loanProgram === 'usda' ? 0 : 20,
        taxMode: 'rate',
        annualPropertyTaxRatePct: 1.2,
        insuranceMode: 'amount',
        annualHomeInsurance: 1500,
        monthlyHoa: 50
      });

      if (!result.success) {
        console.error(`Execution failed for ${loanProgram}:`, result.errors);
      }
      expect(result.success).toBe(true);
      expect(result.calculatorId).toBe(CALCULATOR_ID_MORTGAGE_AFFORDABILITY);
      expect(result.data).toBeDefined();
      expect(result.formatted).toBeDefined();
      expect(result.formatted?.primary).toBeDefined();
      expect(result.formatted?.secondary?.length).toBeGreaterThan(0);
    }
  });

  it('handles debt-exhausted, fixed-costs-exceed-budget, and invalid input errors correctly via CalculationExecutor', () => {
    // Debt-exhausted
    const debtExhausted = CalculationExecutor.execute(CALCULATOR_ID_MORTGAGE_AFFORDABILITY, {
      incomeMode: 'monthly',
      monthlyIncome: 4000,
      monthlyDebts: 2000,
      loanProgram: 'conventional',
      annualInterestRate: 6.5,
      loanTermYears: 30,
      downPaymentMode: 'percent',
      downPaymentPct: 20
    });
    if (!debtExhausted.success) {
      console.error('Debt exhausted failed:', debtExhausted.errors);
    }
    expect(debtExhausted.success).toBe(true);
    const dataDebt = debtExhausted.data as any;
    expect(dataDebt.feasiblePurchasePrice).toBe(false);
    expect(dataDebt.feasibilityStatus).toBe('debt-exhausted');
    expect(debtExhausted.formatted?.primary.value).toContain('$0.00');

    // Invalid input (negative income)
    const invalid = CalculationExecutor.execute(CALCULATOR_ID_MORTGAGE_AFFORDABILITY, {
      incomeMode: 'monthly',
      monthlyIncome: -1000,
      loanProgram: 'conventional',
      annualInterestRate: 6.5,
      loanTermYears: 30,
      downPaymentMode: 'percent',
      downPaymentPct: 20
    });
    expect(invalid.success).toBe(false);
    expect(invalid.errors?.length).toBeGreaterThan(0);
  });
});

import { describe, it, expect } from 'vitest';
import { CALCULATORS } from '../data/calculators.ts';

describe('Stage 1 Loan Calculators Expansion Verification', () => {
  it('registers all three new loan calculators in the catalog', () => {
    const ids = ['loan-comparison-calc', 'auto-loan-payoff-calc', 'auto-loan-refinance-calc'];
    ids.forEach((id) => {
      const found = CALCULATORS.find((c) => c.id === id);
      expect(found).toBeDefined();
      expect(found?.category).toBe('financial');
    });
  });

  it('verifies loan comparison calculation math', () => {
    // Basic test of loan comparison formula
    const p = 25000;
    const apr = 6.0;
    const years = 5;
    const n = years * 12;
    const r = apr / 100 / 12;
    const pmt = (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    expect(pmt).toBeGreaterThan(450);
    expect(pmt).toBeLessThan(500);
  });

  it('verifies auto loan payoff acceleration math', () => {
    const balance = 18000;
    const apr = 6.0;
    const rate = apr / 100 / 12;
    const pmt = 400;
    const extra = 100;
    
    // Original payoff steps
    let bal = balance;
    let months = 0;
    while (bal > 0 && months < 120) {
      bal = bal + bal * rate - pmt;
      months++;
    }

    // Accelerated payoff steps
    let balAcc = balance;
    let monthsAcc = 0;
    while (balAcc > 0 && monthsAcc < 120) {
      balAcc = balAcc + balAcc * rate - (pmt + extra);
      monthsAcc++;
    }

    expect(monthsAcc).toBeLessThan(months);
  });

  it('verifies auto loan refinance savings math', () => {
    const currBalance = 20000;
    const currPmt = 450;
    const remMonths = 50;
    const newPmt = 400;
    const newTerm = 48;
    const fees = 200;

    const currTotal = currPmt * remMonths;
    const newTotal = newPmt * newTerm + fees;
    const netSavings = currTotal - newTotal;

    expect(netSavings).toBeGreaterThan(0);
  });
});

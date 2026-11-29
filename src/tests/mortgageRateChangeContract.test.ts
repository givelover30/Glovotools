import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { MORTGAGE_RATE_CHANGE_CONTRACT } from '../engine/contracts/mortgageRateChangeContract.ts';
import { MortgageRateChangeComparisonResult } from '../engine/mortgage/mortgageRateChangeEngine.ts';

describe('MortgageRateChangeContract Integration Tests', () => {
  it('executes reference case successfully through CalculationExecutor and formats results', () => {
    const result = CalculationExecutor.execute<
      { principal: number; currentRate: number; proposedRate: number; remainingYears: number },
      MortgageRateChangeComparisonResult
    >(MORTGAGE_RATE_CHANGE_CONTRACT.id, {
      principal: 250000,
      currentRate: 7.0,
      proposedRate: 5.5,
      remainingYears: 25
    });

    expect(result.success).toBe(true);
    expect(result.data?.currentMonthlyPayment).toBeCloseTo(1766.95, 2);
    expect(result.data?.proposedMonthlyPayment).toBeCloseTo(1535.22, 2);
    expect(result.data?.monthlyPaymentDifference).toBeCloseTo(231.73, 2);
    expect(result.data?.interestSavings).toBeCloseTo(69518.78, 2);

    expect(result.formatted?.primary.value).toBe('$231.73');
    expect(result.formatted?.primary.numericValue).toBeCloseTo(231.73, 2);

    const secondaryMap = Object.fromEntries(
      (result.formatted?.secondary ?? []).map((item) => [item.label, item.value])
    );
    expect(secondaryMap['Current Monthly P&I Payment']).toBe('$1,766.95');
    expect(secondaryMap['Proposed Monthly P&I Payment']).toBe('$1,535.22');
    expect(secondaryMap['Total Interest Savings']).toBe('$69,518.78');
  });

  it('validates invalid inputs correctly via validate() and CalculationExecutor', () => {
    const errors = MORTGAGE_RATE_CHANGE_CONTRACT.validate({
      principal: -1000,
      currentRate: -1,
      proposedRate: 5.0,
      remainingYears: 0
    });

    expect(errors.some((e) => e.field === 'principal')).toBe(true);
    expect(errors.some((e) => e.field === 'currentRate')).toBe(true);
    expect(errors.some((e) => e.field === 'remainingYears')).toBe(true);

    const execRejected = CalculationExecutor.execute(MORTGAGE_RATE_CHANGE_CONTRACT.id, {
      principal: -1000,
      currentRate: -1,
      proposedRate: 5.0,
      remainingYears: 0
    });
    expect(execRejected.success).toBe(false);
    expect(execRejected.errors && execRejected.errors.length).toBeGreaterThan(0);
  });
});

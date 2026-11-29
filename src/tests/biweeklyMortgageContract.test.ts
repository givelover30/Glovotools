import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { BIWEEKLY_MORTGAGE_CONTRACT } from '../engine/contracts/biweeklyMortgageContract.ts';
import { BiweeklyComparisonResult } from '../engine/mortgage/biweeklyMortgageEngine.ts';

describe('BiweeklyMortgageContract Integration — Phase 3 Remediation', () => {
  it('executes reference case accurately through CalculationExecutor and formats expected values', () => {
    const result = CalculationExecutor.execute<
      { principal: number; annualRate: number; remainingYears: number },
      BiweeklyComparisonResult
    >(BIWEEKLY_MORTGAGE_CONTRACT.id, {
      principal: 300000,
      annualRate: 6.0,
      remainingYears: 30
    });

    expect(result.success).toBe(true);
    expect(result.data?.standardMonthlyPayment).toBeCloseTo(1798.65, 2);
    expect(result.data?.biweeklyHalfPayment).toBeCloseTo(899.33, 2);
    expect(result.data?.standardPayoffMonths).toBe(360);
    expect(result.data?.biweeklyPayoffMonths).toBe(295);
    expect(result.data?.amortizationBiweekly).toHaveLength(638);
    expect(result.data?.standardTotalInterest).toBeCloseTo(347514.57, 2);
    expect(result.data?.biweeklyTotalInterest).toBeCloseTo(273078.55, 2);
    expect(result.data?.interestSaved).toBeCloseTo(74436.02, 2);
    expect(result.data?.monthsSaved).toBe(65);
    expect(result.data?.yearsSaved).toBe(5.46);

    expect(result.formatted?.primary.value).toBe('$74,436.02');
    expect(result.formatted?.primary.numericValue).toBeCloseTo(74436.02, 2);

    const secondaryMap = Object.fromEntries(
      (result.formatted?.secondary ?? []).map((item) => [item.label, item.value])
    );
    expect(secondaryMap['Standard Monthly Payment']).toBe('$1,798.65');
    expect(secondaryMap['True Biweekly Half-Payment (26x/yr)']).toBe('$899.33');
    expect(secondaryMap['Standard Payoff Time']).toBe('30.0 years (360 months)');
    expect(secondaryMap['Biweekly Accelerated Payoff Time']).toBe('24.6 years (295 months)');
    expect(secondaryMap['Time Saved']).toBe('5.46 years (65 months)');
    expect(secondaryMap['Standard Total Interest']).toBe('$347,514.57');
    expect(secondaryMap['Biweekly Total Interest']).toBe('$273,078.55');
  });

  it('validates invalid inputs via contract validate() and CalculationExecutor', () => {
    const errors = BIWEEKLY_MORTGAGE_CONTRACT.validate({
      principal: -500,
      annualRate: -1,
      remainingYears: 0
    });

    expect(errors.some((e) => e.field === 'principal')).toBe(true);
    expect(errors.some((e) => e.field === 'annualRate')).toBe(true);
    expect(errors.some((e) => e.field === 'remainingYears')).toBe(true);

    const execRejected = CalculationExecutor.execute(BIWEEKLY_MORTGAGE_CONTRACT.id, {
      principal: -500,
      annualRate: -1,
      remainingYears: 0
    });
    expect(execRejected.success).toBe(false);
    expect(execRejected.errors && execRejected.errors.length).toBeGreaterThan(0);

    const nanRejected = CalculationExecutor.execute(BIWEEKLY_MORTGAGE_CONTRACT.id, {
      principal: Number.NaN,
      annualRate: 6.0,
      remainingYears: 30
    });
    expect(nanRejected.success).toBe(false);
    expect(nanRejected.errors?.[0]?.code).toBe('INVALID_NUMERIC_VALUE');
  });
});

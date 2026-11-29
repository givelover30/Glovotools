import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';
import { MBS_CPR_PSA_CONTRACT } from '../engine/contracts/mbsCprPsaContract.ts';
import { MbsCprPsaResult } from '../engine/mortgage/mbsCprPsaEngine.ts';
import { getToolStatusInfo } from '../engine/toolStatus.ts';

describe('MbsCprPsaContract — Registry, CalculationExecutor & Validation Integration', () => {
  it('20. resolves registered non-fallback contract and executes reference case via CalculationExecutor', () => {
    const contract = CalculationRegistry.get(MBS_CPR_PSA_CONTRACT.id);
    expect(contract).toBeDefined();
    expect(contract?.isSyntheticFallback).toBe(false);

    const status = getToolStatusInfo({
      id: MBS_CPR_PSA_CONTRACT.id,
      category: 'financial'
    });
    expect(status.hasCustomUi).toBe(true);
    expect(status.hasExplicitContract).toBe(true);
    expect(status.isSyntheticFallback).toBe(false);

    const exec = CalculationExecutor.execute<
      {
        originalBalance: number;
        wac: number;
        wamMonths: number;
        psaSpeed: number;
        initialSeasoningMonths?: number;
      },
      MbsCprPsaResult
    >(MBS_CPR_PSA_CONTRACT.id, {
      originalBalance: 100_000_000,
      wac: 6.0,
      wamMonths: 360,
      psaSpeed: 100,
      initialSeasoningMonths: 0
    });

    expect(exec.success).toBe(true);
    expect(exec.data?.weightedAverageLifeYears).toBeCloseTo(11.3635, 4);
    expect(exec.data?.totalInterestCollected).toBeCloseTo(68_180_861.25, 2);
    expect(exec.data?.totalPrepayments).toBeCloseTo(62_578_430.10, 2);
    expect(exec.data?.totalPrincipalReturned).toBeCloseTo(100_000_000.00, 2);
    expect(exec.data?.terminalCprPct).toBeCloseTo(6.0, 4);
    expect(exec.data?.terminalSmmPct).toBeCloseTo(0.5143, 4);

    expect(exec.formatted?.primary.label).toBe('Weighted Average Life (WAL)');
    expect(exec.formatted?.primary.value).toBe('11.36 years');

    const secondaryMap = Object.fromEntries(
      (exec.formatted?.secondary ?? []).map((s) => [s.label, s.value])
    );
    expect(secondaryMap['Terminal CPR (Seasoned)']).toBe('6.00%');
    expect(secondaryMap['Terminal SMM (Monthly)']).toBe('0.5143%');
    expect(secondaryMap['Total Interest Collected']).toBe('$68,180,861.25');
    expect(secondaryMap['Cumulative Prepayments']).toBe('$62,578,430.10');
    expect(secondaryMap['Final Payoff Month']).toBe('Month 360');
  });

  it('21. enforces strict contract validation and CalculationExecutor error handling', () => {
    const directErrors = MBS_CPR_PSA_CONTRACT.validate({
      originalBalance: -500,
      wac: -2,
      wamMonths: 0,
      psaSpeed: -10,
      initialSeasoningMonths: -3
    });

    expect(directErrors.some((e) => e.field === 'originalBalance')).toBe(true);
    expect(directErrors.some((e) => e.field === 'wac')).toBe(true);
    expect(directErrors.some((e) => e.field === 'wamMonths')).toBe(true);
    expect(directErrors.some((e) => e.field === 'psaSpeed')).toBe(true);
    expect(directErrors.some((e) => e.field === 'initialSeasoningMonths')).toBe(true);

    const execInvalid = CalculationExecutor.execute(MBS_CPR_PSA_CONTRACT.id, {
      originalBalance: 0,
      wac: 6.0,
      wamMonths: 360,
      psaSpeed: 100
    });
    expect(execInvalid.success).toBe(false);
    expect(execInvalid.errors?.some((e) => e.field === 'originalBalance')).toBe(true);

    const execNaN = CalculationExecutor.execute(MBS_CPR_PSA_CONTRACT.id, {
      originalBalance: Number.NaN,
      wac: 6.0,
      wamMonths: 360,
      psaSpeed: 100
    });
    expect(execNaN.success).toBe(false);
    expect(execNaN.errors?.some((e) => e.code === 'INVALID_NUMERIC_VALUE')).toBe(true);

    const execMissing = CalculationExecutor.execute(MBS_CPR_PSA_CONTRACT.id, {
      originalBalance: '',
      wac: '',
      wamMonths: '',
      psaSpeed: ''
    });
    expect(execMissing.success).toBe(false);
    expect(execMissing.errors && execMissing.errors.length).toBeGreaterThanOrEqual(4);
  });
});

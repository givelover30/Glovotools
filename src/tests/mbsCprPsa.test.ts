import { describe, it, expect } from 'vitest';
import { MbsCprPsaEngine } from '../engine/mortgage/mbsCprPsaEngine.ts';

describe('MbsCprPsaEngine — Deterministic Numerical & Financial Verification', () => {
  const referenceInput = {
    originalBalance: 100_000_000,
    wac: 6.0,
    wamMonths: 360,
    psaSpeed: 100,
    initialSeasoningMonths: 0
  };

  it('1–4. computes 100% PSA CPR ramp accurately at months 1, 12, 30, and 31+', () => {
    expect(MbsCprPsaEngine.computeCpr(1, 100)).toBeCloseTo(0.002, 10);
    expect(MbsCprPsaEngine.computeCpr(12, 100)).toBeCloseTo(0.024, 10);
    expect(MbsCprPsaEngine.computeCpr(30, 100)).toBeCloseTo(0.06, 10);
    expect(MbsCprPsaEngine.computeCpr(31, 100)).toBeCloseTo(0.06, 10);
    expect(MbsCprPsaEngine.computeCpr(360, 100)).toBeCloseTo(0.06, 10);
  });

  it('5–6. scales 50% PSA and 150% PSA linearly without capping speeds above 100% PSA at 6% CPR', () => {
    expect(MbsCprPsaEngine.computeCpr(1, 50)).toBeCloseTo(0.001, 10);
    expect(MbsCprPsaEngine.computeCpr(12, 50)).toBeCloseTo(0.012, 10);
    expect(MbsCprPsaEngine.computeCpr(30, 50)).toBeCloseTo(0.03, 10);
    expect(MbsCprPsaEngine.computeCpr(60, 50)).toBeCloseTo(0.03, 10);

    expect(MbsCprPsaEngine.computeCpr(1, 150)).toBeCloseTo(0.003, 10);
    expect(MbsCprPsaEngine.computeCpr(12, 150)).toBeCloseTo(0.036, 10);
    expect(MbsCprPsaEngine.computeCpr(30, 150)).toBeCloseTo(0.09, 10);
    expect(MbsCprPsaEngine.computeCpr(120, 150)).toBeCloseTo(0.09, 10);

    // 300% PSA reaches 18% CPR, not capped at 6%
    expect(MbsCprPsaEngine.computeCpr(30, 300)).toBeCloseTo(0.18, 10);
  });

  it('7. converts CPR to SMM accurately using 1 - (1 - CPR)^(1/12)', () => {
    expect(MbsCprPsaEngine.cprToSmm(0)).toBe(0);
    expect(MbsCprPsaEngine.cprToSmm(0.002)).toBeCloseTo(1 - Math.pow(0.998, 1 / 12), 12);
    expect(MbsCprPsaEngine.cprToSmm(0.024)).toBeCloseTo(1 - Math.pow(0.976, 1 / 12), 12);
    expect(MbsCprPsaEngine.cprToSmm(0.06)).toBeCloseTo(0.0051430129, 8);
    expect(MbsCprPsaEngine.cprToSmm(1)).toBe(1);
  });

  it('8. handles 0% PSA with zero unscheduled prepayments and standard mortgage amortization', () => {
    const res = MbsCprPsaEngine.calculate({ ...referenceInput, psaSpeed: 0 });

    expect(res.totalPrepayments).toBe(0);
    expect(res.totalScheduledPrincipal).toBeCloseTo(100_000_000, 2);
    expect(res.totalPrincipalReturned).toBeCloseTo(100_000_000, 2);
    expect(res.totalInterestCollected).toBeCloseTo(115_838_189.05, 2);
    expect(res.weightedAverageLifeYears).toBeCloseTo(19.3064, 4);
    expect(res.finalPayoffMonth).toBe(360);
    expect(res.schedule[0].scheduledPayment).toBeCloseTo(599_550.53, 2);
    expect(res.schedule[359].endingBalance).toBe(0);
  });

  it('9. handles 0% WAC accurately with zero interest collected and exact principal conservation', () => {
    const res = MbsCprPsaEngine.calculate({
      originalBalance: 120_000,
      wac: 0,
      wamMonths: 120,
      psaSpeed: 0
    });

    expect(res.totalInterestCollected).toBe(0);
    expect(res.totalPrepayments).toBe(0);
    expect(res.totalScheduledPrincipal).toBe(120_000);
    expect(res.totalPrincipalReturned).toBe(120_000);
    expect(res.totalCashFlows).toBe(120_000);
    expect(res.finalPayoffMonth).toBe(120);
    expect(res.schedule[0].scheduledPayment).toBe(1000);
    expect(res.schedule[0].interest).toBe(0);
    expect(res.schedule[119].endingBalance).toBe(0);
    expect(res.weightedAverageLifeYears).toBeCloseTo(60.5 / 12, 4);

    // 0% WAC with 100% PSA
    const resPrepay = MbsCprPsaEngine.calculate({
      originalBalance: 120_000,
      wac: 0,
      wamMonths: 120,
      psaSpeed: 100
    });
    expect(resPrepay.totalInterestCollected).toBe(0);
    expect(resPrepay.totalPrepayments).toBeGreaterThan(0);
    expect(resPrepay.totalPrincipalReturned).toBeCloseTo(120_000, 2);
    expect(resPrepay.schedule[resPrepay.schedule.length - 1].endingBalance).toBe(0);
  });

  it('10–12. matches independent reference-case calculations ($100M, 6% WAC, 360m, 100% PSA)', () => {
    const res = MbsCprPsaEngine.calculate(referenceInput);

    expect(res.schedule).toHaveLength(360);
    expect(res.finalPayoffMonth).toBe(360);

    // Month 1 cash flows
    const m1 = res.schedule[0];
    expect(m1.month).toBe(1);
    expect(m1.poolAgeMonth).toBe(1);
    expect(m1.cprPct).toBeCloseTo(0.2, 4);
    expect(m1.smmPct).toBeCloseTo(0.0167, 4);
    expect(m1.beginningBalance).toBeCloseTo(100_000_000.00, 2);
    expect(m1.scheduledPayment).toBeCloseTo(599_550.53, 2);
    expect(m1.interest).toBeCloseTo(500_000.00, 2);
    expect(m1.scheduledPrincipal).toBeCloseTo(99_550.53, 2);
    expect(m1.prepaymentBase).toBeCloseTo(99_900_449.47, 2);
    expect(m1.unscheduledPrepayment).toBeCloseTo(16_665.36, 2);
    expect(m1.totalPrincipal).toBeCloseTo(116_215.88, 2);
    expect(m1.endingBalance).toBeCloseTo(99_883_784.12, 2);

    // Month 12, 30, 31 checkpoints
    expect(res.schedule[11].cprPct).toBeCloseTo(2.4, 4);
    expect(res.schedule[11].smmPct).toBeCloseTo(0.2022, 4);
    expect(res.schedule[29].cprPct).toBeCloseTo(6.0, 4);
    expect(res.schedule[29].smmPct).toBeCloseTo(0.5143, 4);
    expect(res.schedule[30].cprPct).toBeCloseTo(6.0, 4);
    expect(res.schedule[30].smmPct).toBeCloseTo(0.5143, 4);

    // Aggregate totals
    expect(res.totalInterestCollected).toBeCloseTo(68_180_861.25, 2);
    expect(res.totalScheduledPrincipal).toBeCloseTo(37_421_569.90, 2);
    expect(res.totalPrepayments).toBeCloseTo(62_578_430.10, 2);
    expect(res.totalPrincipalReturned).toBeCloseTo(100_000_000.00, 2);
    expect(res.totalCashFlows).toBeCloseTo(168_180_861.25, 2);
    expect(res.averageAnnualCprPct).toBeCloseTo(5.7583, 4);
    expect(res.weightedAverageLifeYears).toBeCloseTo(11.3635, 4);
  });

  it('13–18. guarantees ending balance consistency, no negative balances, WAL identity, principal conservation, and cash-flow conservation', () => {
    const res = MbsCprPsaEngine.calculate(referenceInput);

    let rowPrincipalSum = 0;
    let rowInterestSum = 0;
    let rowPrepaySum = 0;
    let rowWeightedPrincipalSum = 0;

    for (let i = 0; i < res.schedule.length; i++) {
      const row = res.schedule[i];
      expect(row.beginningBalance).toBeGreaterThanOrEqual(0);
      expect(row.scheduledPrincipal).toBeGreaterThanOrEqual(0);
      expect(row.unscheduledPrepayment).toBeGreaterThanOrEqual(0);
      expect(row.endingBalance).toBeGreaterThanOrEqual(0);
      expect(row.unscheduledPrepayment).toBeLessThanOrEqual(row.prepaymentBase + 0.01);

      // Row balance identity within cent rounding
      expect(
        row.beginningBalance - row.scheduledPrincipal - row.unscheduledPrepayment
      ).toBeCloseTo(row.endingBalance, 1);

      if (i > 0) {
        expect(row.beginningBalance).toBeCloseTo(res.schedule[i - 1].endingBalance, 2);
      }

      rowPrincipalSum += row.totalPrincipal;
      rowInterestSum += row.interest;
      rowPrepaySum += row.unscheduledPrepayment;
      rowWeightedPrincipalSum += row.month * row.totalPrincipal;
    }

    // Final payoff balance is strictly zero
    const lastRow = res.schedule[res.schedule.length - 1];
    expect(lastRow.endingBalance).toBe(0);
    expect(lastRow.unscheduledPrepayment).toBe(0);

    // Principal conservation (exact unrounded total, and rounded row sum within $2.00 across 360 rows on $100M)
    expect(res.totalPrincipalReturned).toBeCloseTo(referenceInput.originalBalance, 2);
    expect(res.totalScheduledPrincipal + res.totalPrepayments).toBeCloseTo(
      referenceInput.originalBalance,
      1
    );
    expect(Math.abs(rowPrincipalSum - referenceInput.originalBalance)).toBeLessThan(2.0);
    expect(Math.abs(rowInterestSum - res.totalInterestCollected)).toBeLessThan(2.0);
    expect(Math.abs(rowPrepaySum - res.totalPrepayments)).toBeLessThan(2.0);

    // Cash-flow consistency
    expect(res.totalCashFlows).toBeCloseTo(
      res.totalInterestCollected + res.totalPrincipalReturned,
      2
    );

    // WAL consistency using combined scheduled + unscheduled principal
    const walFromRows = rowWeightedPrincipalSum / rowPrincipalSum / 12;
    expect(res.weightedAverageLifeYears).toBeCloseTo(walFromRows, 4);
  });

  it('supports initial pool seasoning and early full payoff at extreme CPR', () => {
    const seasoned = MbsCprPsaEngine.calculate({
      originalBalance: 10_000_000,
      wac: 5.5,
      wamMonths: 180,
      psaSpeed: 100,
      initialSeasoningMonths: 30
    });
    expect(seasoned.schedule[0].month).toBe(1);
    expect(seasoned.schedule[0].poolAgeMonth).toBe(31);
    expect(seasoned.schedule[0].cprPct).toBeCloseTo(6.0, 4);
    expect(seasoned.totalPrincipalReturned).toBeCloseTo(10_000_000, 2);

    // Extreme PSA hitting 100% CPR (SMM = 1.0) pays off early before WAM
    const fullPrepay = MbsCprPsaEngine.calculate({
      originalBalance: 1_000_000,
      wac: 6.0,
      wamMonths: 360,
      psaSpeed: 2000,
      initialSeasoningMonths: 30
    });
    expect(fullPrepay.finalPayoffMonth).toBe(1);
    expect(fullPrepay.schedule).toHaveLength(1);
    expect(fullPrepay.schedule[0].endingBalance).toBe(0);
    expect(fullPrepay.totalPrincipalReturned).toBeCloseTo(1_000_000, 2);
  });

  it('verifies 15-year seasoned scenario Year 1 annual reconciliation and component identity', () => {
    const seasoned = MbsCprPsaEngine.calculate({
      originalBalance: 100_000_000,
      wac: 6.0,
      wamMonths: 180,
      psaSpeed: 200,
      initialSeasoningMonths: 180
    });

    expect(seasoned.schedule).toHaveLength(180);
    expect(seasoned.totalPrincipalReturned).toBeCloseTo(100_000_000, 2);
    expect(seasoned.schedule[179].endingBalance).toBe(0);

    const slice = seasoned.schedule.slice(0, 12);
    const sumSched = slice.reduce((acc, r) => acc + r.scheduledPrincipal, 0);
    const sumPrepay = slice.reduce((acc, r) => acc + r.unscheduledPrepayment, 0);
    const roundedSched = Number(sumSched.toFixed(2));
    const roundedPrepay = Number(sumPrepay.toFixed(2));
    const roundedTotal = Number((roundedSched + roundedPrepay).toFixed(2));

    expect(roundedSched).toBe(4_000_459.19);
    expect(roundedPrepay).toBe(11_732_208.08);
    expect(roundedTotal).toBe(15_732_667.27);
    expect(roundedTotal).toBe(roundedSched + roundedPrepay);
  });

  it('verifies scenario comparison ordering (0%, 50%, 100%, 150% PSA)', () => {
    const res = MbsCprPsaEngine.calculate(referenceInput);
    expect(res.scenarioComparisons.map((s) => s.psaSpeed)).toEqual([0, 50, 100, 150]);

    const [s0, s50, s100, s150] = res.scenarioComparisons;
    expect(s0.totalInterestCollected).toBeCloseTo(115_838_189.05, 2);
    expect(s50.totalInterestCollected).toBeCloseTo(87_201_081.30, 2);
    expect(s100.totalInterestCollected).toBeCloseTo(68_180_861.25, 2);
    expect(s150.totalInterestCollected).toBeCloseTo(55_182_227.38, 2);

    // Faster PSA speeds shorten WAL and reduce total interest collected
    expect(s150.weightedAverageLifeYears).toBeLessThan(s100.weightedAverageLifeYears);
    expect(s100.weightedAverageLifeYears).toBeLessThan(s50.weightedAverageLifeYears);
    expect(s50.weightedAverageLifeYears).toBeLessThan(s0.weightedAverageLifeYears);

    expect(s150.totalInterestCollected).toBeLessThan(s100.totalInterestCollected);
    expect(s100.totalInterestCollected).toBeLessThan(s50.totalInterestCollected);
    expect(s50.totalInterestCollected).toBeLessThan(s0.totalInterestCollected);
  });

  it('19. throws explicit errors on invalid negative or out-of-domain inputs', () => {
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, originalBalance: -1000 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, originalBalance: 0 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, wac: -1 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, wamMonths: 0 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, wamMonths: 12.5 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, psaSpeed: -50 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, initialSeasoningMonths: -1 })
    ).toThrow();
    expect(() =>
      MbsCprPsaEngine.calculate({ ...referenceInput, originalBalance: Number.NaN })
    ).toThrow();
  });
});

import { PrecisionEngine } from '../PrecisionEngine.ts';
import { MortgageMath } from './mortgageMath.ts';

export interface MbsCprPsaInput {
  /** Original mortgage pool unpaid principal balance ($) */
  originalBalance: number;
  /** Weighted Average Coupon (annual borrower note rate in %, e.g. 6.0 for 6%) */
  wac: number;
  /** Weighted Average Maturity (remaining contractual term in months, e.g. 360) */
  wamMonths: number;
  /** Prepayment speed as % of standard PSA benchmark (e.g. 100 for 100% PSA) */
  psaSpeed: number;
  /** Optional prior pool seasoning / age in months at start of simulation (default 0) */
  initialSeasoningMonths?: number;
}

export interface MbsScheduleRow {
  /** Simulation period index (1 to WAM) */
  month: number;
  /** Pool age / seasoning month used for PSA CPR ramp (initialSeasoningMonths + month) */
  poolAgeMonth: number;
  /** Conditional Prepayment Rate as decimal (0 to 1) */
  cpr: number;
  /** Conditional Prepayment Rate as percentage (0 to 100) */
  cprPct: number;
  /** Single Monthly Mortality as decimal (0 to 1) */
  smm: number;
  /** Single Monthly Mortality as percentage (0 to 100) */
  smmPct: number;
  /** Beginning pool principal balance for this month ($) */
  beginningBalance: number;
  /** Contractual scheduled P&I payment on surviving pool balance ($) */
  scheduledPayment: number;
  /** Gross scheduled monthly interest collected ($) */
  interest: number;
  /** Scheduled monthly principal amortization ($) */
  scheduledPrincipal: number;
  /** Surviving balance after scheduled principal before prepayments ($) */
  prepaymentBase: number;
  /** Unscheduled principal prepayment (prepaymentBase * smm) ($) */
  unscheduledPrepayment: number;
  /** Total principal returned this month (scheduledPrincipal + unscheduledPrepayment) ($) */
  totalPrincipal: number;
  /** Total monthly cash flow (interest + totalPrincipal) ($) */
  totalCashFlow: number;
  /** Ending pool principal balance after scheduled principal and prepayments ($) */
  endingBalance: number;
  /** Cumulative total principal returned through this month ($) */
  cumulativePrincipal: number;
  /** Cumulative unscheduled prepayments through this month ($) */
  cumulativePrepayments: number;
  /** Cumulative interest collected through this month ($) */
  cumulativeInterest: number;
}

export interface MbsScenarioSummary {
  psaSpeed: number;
  label: string;
  finalPayoffMonth: number;
  weightedAverageLifeYears: number;
  totalInterestCollected: number;
  totalScheduledPrincipal: number;
  totalPrepayments: number;
  totalPrincipalReturned: number;
  totalCashFlows: number;
  averageAnnualCprPct: number;
  peakCprPct: number;
  peakSmmPct: number;
  year1PrincipalReturnedPct: number;
  year5PrincipalReturnedPct: number;
}

export interface MbsCprPsaResult {
  originalBalance: number;
  wac: number;
  wamMonths: number;
  psaSpeed: number;
  initialSeasoningMonths: number;
  monthlyCouponRate: number;
  initialScheduledPayment: number;
  month1CprPct: number;
  month1SmmPct: number;
  month12CprPct: number;
  month12SmmPct: number;
  month30CprPct: number;
  month30SmmPct: number;
  terminalCprPct: number;
  terminalSmmPct: number;
  averageAnnualCprPct: number;
  totalScheduledPrincipal: number;
  totalPrepayments: number;
  totalPrincipalReturned: number;
  totalInterestCollected: number;
  totalCashFlows: number;
  finalPayoffMonth: number;
  weightedAverageLifeYears: number;
  schedule: MbsScheduleRow[];
  scenarioComparisons: MbsScenarioSummary[];
}

export class MbsCprPsaEngine {
  /**
   * Computes standard PSA Conditional Prepayment Rate (decimal) for a given seasoning age and PSA speed.
   * Standard 100% PSA:
   * - Months 1..30: CPR(t) = 0.06 * (t / 30)
   * - Month > 30:   CPR(t) = 0.06
   * Scaled linearly by psaSpeed / 100 (speeds > 100% are NOT capped at 6%, only bounded at 100% CPR = 1.0).
   */
  public static computeCpr(poolAgeMonth: number, psaSpeed: number): number {
    if (!PrecisionEngine.isValidNumber(poolAgeMonth) || poolAgeMonth < 1) {
      throw new Error('Pool age month must be at least 1');
    }
    if (!PrecisionEngine.isValidNumber(psaSpeed) || psaSpeed < 0) {
      throw new Error('PSA speed must be non-negative');
    }
    const base100PsaCpr = poolAgeMonth <= 30 ? 0.06 * (poolAgeMonth / 30) : 0.06;
    const scaledCpr = base100PsaCpr * (psaSpeed / 100);
    return Math.min(1, Math.max(0, scaledCpr));
  }

  /**
   * Converts annual Conditional Prepayment Rate (decimal 0..1) to Single Monthly Mortality (decimal 0..1):
   * SMM = 1 - (1 - CPR)^(1/12)
   */
  public static cprToSmm(cprDecimal: number): number {
    if (!PrecisionEngine.isValidNumber(cprDecimal) || cprDecimal < 0 || cprDecimal > 1) {
      throw new Error('CPR decimal must be between 0 and 1');
    }
    if (cprDecimal === 0) return 0;
    if (cprDecimal >= 1) return 1;
    return 1 - Math.pow(1 - cprDecimal, 1 / 12);
  }

  /**
   * Runs a full monthly MBS mortgage-pool cash-flow simulation for a single PSA speed.
   */
  public static simulatePool(
    input: MbsCprPsaInput,
    includeSchedule = true
  ): {
    summary: MbsScenarioSummary;
    schedule: MbsScheduleRow[];
    monthlyCouponRate: number;
    initialScheduledPayment: number;
    month1CprPct: number;
    month1SmmPct: number;
    month12CprPct: number;
    month12SmmPct: number;
    month30CprPct: number;
    month30SmmPct: number;
    terminalCprPct: number;
    terminalSmmPct: number;
  } {
    const originalBalance = Number(input.originalBalance);
    const wac = Number(input.wac);
    const wamMonths = Number(input.wamMonths);
    const psaSpeed = Number(input.psaSpeed);
    const initialSeasoningMonths = Number(input.initialSeasoningMonths ?? 0);

    if (!PrecisionEngine.isValidNumber(originalBalance) || originalBalance <= 0) {
      throw new Error('Original mortgage pool balance must be greater than zero');
    }
    if (!PrecisionEngine.isValidNumber(wac) || wac < 0 || wac > 100) {
      throw new Error('Weighted Average Coupon (WAC) must be between 0% and 100%');
    }
    if (!PrecisionEngine.isValidNumber(wamMonths) || !Number.isInteger(wamMonths) || wamMonths <= 0 || wamMonths > 600) {
      throw new Error('Weighted Average Maturity (WAM) must be a positive integer between 1 and 600 months');
    }
    if (!PrecisionEngine.isValidNumber(psaSpeed) || psaSpeed < 0) {
      throw new Error('PSA prepayment speed must be non-negative');
    }
    if (
      !PrecisionEngine.isValidNumber(initialSeasoningMonths) ||
      !Number.isInteger(initialSeasoningMonths) ||
      initialSeasoningMonths < 0 ||
      initialSeasoningMonths > 600
    ) {
      throw new Error('Initial seasoning must be a non-negative integer between 0 and 600 months');
    }

    const monthlyCouponRate = MortgageMath.solvePeriodicRate(wac, 'monthly', 12);
    const initialScheduledPayment = MortgageMath.solvePeriodicPayment(
      originalBalance,
      monthlyCouponRate,
      wamMonths
    );

    let balance = originalBalance;
    let cumulativeInterest = 0;
    let cumulativeScheduledPrincipal = 0;
    let cumulativePrepayments = 0;
    let cumulativePrincipal = 0;
    let weightedPrincipalSum = 0;
    let cprSum = 0;
    let peakCpr = 0;
    let peakSmm = 0;
    let finalPayoffMonth = 0;
    let year1Principal = 0;
    let year5Principal = 0;

    const schedule: MbsScheduleRow[] = [];

    for (let m = 1; m <= wamMonths && balance > 1e-8; m++) {
      const remainingTerm = wamMonths - m + 1;
      const poolAgeMonth = initialSeasoningMonths + m;

      const cpr = this.computeCpr(poolAgeMonth, psaSpeed);
      const smm = this.cprToSmm(cpr);

      if (cpr > peakCpr) peakCpr = cpr;
      if (smm > peakSmm) peakSmm = smm;
      cprSum += cpr;

      const beginningBalance = balance;
      const interest = beginningBalance * monthlyCouponRate;

      // Re-amortize level payment on surviving pool principal over remaining contractual term
      let scheduledPayment = MortgageMath.solvePeriodicPayment(
        beginningBalance,
        monthlyCouponRate,
        remainingTerm
      );

      let scheduledPrincipal = scheduledPayment - interest;
      if (scheduledPrincipal < 0) {
        scheduledPrincipal = 0;
      }
      // Adjust final scheduled payment or clear residual balance
      if (scheduledPrincipal >= beginningBalance || remainingTerm === 1) {
        scheduledPrincipal = beginningBalance;
        scheduledPayment = beginningBalance + interest;
      }

      const prepaymentBase = Math.max(0, beginningBalance - scheduledPrincipal);
      let unscheduledPrepayment = prepaymentBase * smm;
      if (unscheduledPrepayment > prepaymentBase) {
        unscheduledPrepayment = prepaymentBase;
      }

      let endingBalance = Math.max(0, prepaymentBase - unscheduledPrepayment);
      // Eliminate sub-nanocent floating point dust if pool is effectively extinguished
      if (endingBalance > 0 && endingBalance <= 1e-8) {
        unscheduledPrepayment += endingBalance;
        endingBalance = 0;
      }

      const totalPrincipal = scheduledPrincipal + unscheduledPrepayment;
      const totalCashFlow = interest + totalPrincipal;

      cumulativeInterest += interest;
      cumulativeScheduledPrincipal += scheduledPrincipal;
      cumulativePrepayments += unscheduledPrepayment;
      cumulativePrincipal += totalPrincipal;
      weightedPrincipalSum += m * totalPrincipal;
      finalPayoffMonth = m;

      if (m <= 12) {
        year1Principal = cumulativePrincipal;
      }
      if (m <= 60) {
        year5Principal = cumulativePrincipal;
      }

      if (includeSchedule) {
        schedule.push({
          month: m,
          poolAgeMonth,
          cpr,
          cprPct: Number((cpr * 100).toFixed(4)),
          smm,
          smmPct: Number((smm * 100).toFixed(4)),
          beginningBalance: PrecisionEngine.roundFinancial(beginningBalance),
          scheduledPayment: PrecisionEngine.roundFinancial(scheduledPayment),
          interest: PrecisionEngine.roundFinancial(interest),
          scheduledPrincipal: PrecisionEngine.roundFinancial(scheduledPrincipal),
          prepaymentBase: PrecisionEngine.roundFinancial(prepaymentBase),
          unscheduledPrepayment: PrecisionEngine.roundFinancial(unscheduledPrepayment),
          totalPrincipal: PrecisionEngine.roundFinancial(totalPrincipal),
          totalCashFlow: PrecisionEngine.roundFinancial(totalCashFlow),
          endingBalance: PrecisionEngine.roundFinancial(endingBalance),
          cumulativePrincipal: PrecisionEngine.roundFinancial(cumulativePrincipal),
          cumulativePrepayments: PrecisionEngine.roundFinancial(cumulativePrepayments),
          cumulativeInterest: PrecisionEngine.roundFinancial(cumulativeInterest)
        });
      }

      balance = endingBalance;
    }

    if (finalPayoffMonth < 12) {
      year1Principal = cumulativePrincipal;
    }
    if (finalPayoffMonth < 60) {
      year5Principal = cumulativePrincipal;
    }

    const totalCashFlows = cumulativeInterest + cumulativePrincipal;
    const weightedAverageLifeYears =
      cumulativePrincipal > 0 ? weightedPrincipalSum / cumulativePrincipal / 12 : 0;
    const averageAnnualCprPct = finalPayoffMonth > 0 ? (cprSum / finalPayoffMonth) * 100 : 0;

    // Benchmark reference checkpoints based on pool age from initialSeasoningMonths
    const cprM1 = this.computeCpr(initialSeasoningMonths + 1, psaSpeed);
    const cprM12 = this.computeCpr(initialSeasoningMonths + 12, psaSpeed);
    const cprM30 = this.computeCpr(initialSeasoningMonths + 30, psaSpeed);
    const cprTerm = this.computeCpr(initialSeasoningMonths + Math.max(31, wamMonths), psaSpeed);

    const summary: MbsScenarioSummary = {
      psaSpeed,
      label: `${psaSpeed}% PSA`,
      finalPayoffMonth,
      weightedAverageLifeYears: Number(weightedAverageLifeYears.toFixed(4)),
      totalInterestCollected: PrecisionEngine.roundFinancial(cumulativeInterest),
      totalScheduledPrincipal: PrecisionEngine.roundFinancial(cumulativeScheduledPrincipal),
      totalPrepayments: PrecisionEngine.roundFinancial(cumulativePrepayments),
      totalPrincipalReturned: PrecisionEngine.roundFinancial(cumulativePrincipal),
      totalCashFlows: PrecisionEngine.roundFinancial(totalCashFlows),
      averageAnnualCprPct: Number(averageAnnualCprPct.toFixed(4)),
      peakCprPct: Number((peakCpr * 100).toFixed(4)),
      peakSmmPct: Number((peakSmm * 100).toFixed(4)),
      year1PrincipalReturnedPct: Number(((year1Principal / originalBalance) * 100).toFixed(2)),
      year5PrincipalReturnedPct: Number(((year5Principal / originalBalance) * 100).toFixed(2))
    };

    return {
      summary,
      schedule,
      monthlyCouponRate,
      initialScheduledPayment,
      month1CprPct: Number((cprM1 * 100).toFixed(4)),
      month1SmmPct: Number((this.cprToSmm(cprM1) * 100).toFixed(4)),
      month12CprPct: Number((cprM12 * 100).toFixed(4)),
      month12SmmPct: Number((this.cprToSmm(cprM12) * 100).toFixed(4)),
      month30CprPct: Number((cprM30 * 100).toFixed(4)),
      month30SmmPct: Number((this.cprToSmm(cprM30) * 100).toFixed(4)),
      terminalCprPct: Number((cprTerm * 100).toFixed(4)),
      terminalSmmPct: Number((this.cprToSmm(cprTerm) * 100).toFixed(4))
    };
  }

  public static calculate(input: MbsCprPsaInput): MbsCprPsaResult {
    const primary = this.simulatePool(input, true);

    const standardSpeeds = [0, 50, 100, 150];
    const comparisonSpeeds = standardSpeeds.includes(input.psaSpeed)
      ? standardSpeeds
      : [...standardSpeeds, Number(input.psaSpeed)].sort((a, b) => a - b);

    const scenarioComparisons: MbsScenarioSummary[] = comparisonSpeeds.map((speed) => {
      if (speed === Number(input.psaSpeed)) {
        return primary.summary;
      }
      return this.simulatePool({ ...input, psaSpeed: speed }, false).summary;
    });

    return {
      originalBalance: Number(input.originalBalance),
      wac: Number(input.wac),
      wamMonths: Number(input.wamMonths),
      psaSpeed: Number(input.psaSpeed),
      initialSeasoningMonths: Number(input.initialSeasoningMonths ?? 0),
      monthlyCouponRate: primary.monthlyCouponRate,
      initialScheduledPayment: PrecisionEngine.roundFinancial(primary.initialScheduledPayment),
      month1CprPct: primary.month1CprPct,
      month1SmmPct: primary.month1SmmPct,
      month12CprPct: primary.month12CprPct,
      month12SmmPct: primary.month12SmmPct,
      month30CprPct: primary.month30CprPct,
      month30SmmPct: primary.month30SmmPct,
      terminalCprPct: primary.terminalCprPct,
      terminalSmmPct: primary.terminalSmmPct,
      averageAnnualCprPct: primary.summary.averageAnnualCprPct,
      totalScheduledPrincipal: primary.summary.totalScheduledPrincipal,
      totalPrepayments: primary.summary.totalPrepayments,
      totalPrincipalReturned: primary.summary.totalPrincipalReturned,
      totalInterestCollected: primary.summary.totalInterestCollected,
      totalCashFlows: primary.summary.totalCashFlows,
      finalPayoffMonth: primary.summary.finalPayoffMonth,
      weightedAverageLifeYears: primary.summary.weightedAverageLifeYears,
      schedule: primary.schedule,
      scenarioComparisons
    };
  }
}

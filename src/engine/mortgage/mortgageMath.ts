import { PrecisionEngine } from '../PrecisionEngine.ts';

export type CompoundingFrequency = 'monthly' | 'semi-annual' | 'periodic';
export type PaymentFrequency =
  | 'monthly'
  | 'semi-monthly'
  | 'biweekly'
  | 'accelerated-biweekly'
  | 'weekly'
  | 'accelerated-weekly'
  | 'quarterly'
  | 'semi-annual'
  | 'annual';

export interface AmortizationPeriodRow {
  period: number;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

export class MortgageMathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MortgageMathError';
  }
}

/**
 * Shared Mortgage Mathematics Core
 * Pure, deterministic, dependency-free TypeScript module providing robust financial
 * calculation primitives for US, Canadian, and global mortgage and loan models.
 */
export class MortgageMath {
  /**
   * Solves the periodic interest rate given an annual percentage rate (APR),
   * compounding convention, and payments per year.
   * 
   * - 'periodic' / 'monthly': r = APR / (100 * paymentsPerYear)
   * - 'semi-annual': r = (1 + APR / 200)^(2 / paymentsPerYear) - 1 (Interest Act Canada s. 6)
   */
  public static solvePeriodicRate(
    annualRatePct: number,
    compounding: CompoundingFrequency = 'monthly',
    paymentsPerYear = 12
  ): number {
    if (!PrecisionEngine.isValidNumber(annualRatePct)) {
      throw new MortgageMathError(`Invalid annual rate: ${annualRatePct}`);
    }
    if (!PrecisionEngine.isValidNumber(paymentsPerYear) || paymentsPerYear <= 0) {
      throw new MortgageMathError(`Invalid payments per year: ${paymentsPerYear}`);
    }
    if (annualRatePct <= 0) {
      return 0;
    }

    const aprDec = annualRatePct / 100;
    if (compounding === 'semi-annual') {
      const half = aprDec / 2;
      return Math.pow(1 + half, 2 / paymentsPerYear) - 1;
    }

    // Default periodic / monthly compounding
    return aprDec / paymentsPerYear;
  }

  /**
   * Calculates periodic loan payment (PMT) given principal, periodic rate, and total periods.
   * Explicitly handles 0% interest (returning principal / totalPeriods).
   */
  public static solvePeriodicPayment(
    principal: number,
    periodicRate: number,
    totalPeriods: number
  ): number {
    if (!PrecisionEngine.isValidNumber(principal) || principal < 0) {
      throw new MortgageMathError(`Invalid principal amount: ${principal}`);
    }
    if (!PrecisionEngine.isValidNumber(periodicRate) || periodicRate < 0) {
      throw new MortgageMathError(`Invalid periodic interest rate: ${periodicRate}`);
    }
    if (!PrecisionEngine.isValidNumber(totalPeriods) || totalPeriods < 0) {
      throw new MortgageMathError(`Invalid total payment periods: ${totalPeriods}`);
    }

    if (principal === 0 || totalPeriods === 0) {
      return 0;
    }
    if (periodicRate === 0) {
      return principal / totalPeriods;
    }

    const factor = Math.pow(1 + periodicRate, totalPeriods);
    return (principal * periodicRate * factor) / (factor - 1);
  }

  /**
   * Calculates the remaining loan balance after a specified number of elapsed periods.
   * Supports 0% interest rates.
   */
  public static solveBalanceAfterPeriods(
    principal: number,
    periodicRate: number,
    payment: number,
    elapsedPeriods: number
  ): number {
    if (!PrecisionEngine.isValidNumber(principal) || principal < 0) {
      throw new MortgageMathError(`Invalid principal amount: ${principal}`);
    }
    if (!PrecisionEngine.isValidNumber(periodicRate) || periodicRate < 0) {
      throw new MortgageMathError(`Invalid periodic interest rate: ${periodicRate}`);
    }
    if (!PrecisionEngine.isValidNumber(payment) || payment < 0) {
      throw new MortgageMathError(`Invalid payment amount: ${payment}`);
    }
    if (!PrecisionEngine.isValidNumber(elapsedPeriods) || elapsedPeriods < 0) {
      throw new MortgageMathError(`Invalid elapsed periods: ${elapsedPeriods}`);
    }

    if (elapsedPeriods === 0) {
      return principal;
    }
    if (periodicRate === 0) {
      return Math.max(0, principal - payment * elapsedPeriods);
    }

    const factor = Math.pow(1 + periodicRate, elapsedPeriods);
    const balance = principal * factor - payment * ((factor - 1) / periodicRate);
    return Math.max(0, balance);
  }

  /**
   * Calculates the average scheduled unpaid principal balance (UPB) over a specific year
   * (e.g., yearIndex = 1 for Year 1), using the midpoint convention (average of opening
   * and closing balance for each period in the year) per HUD 4000.1 / USDA HB-1-3555 standards.
   */
  public static computeAverageScheduledBalanceForYear(
    principal: number,
    periodicRate: number,
    payment: number,
    yearIndex: number,
    periodsPerYear = 12
  ): number {
    if (!PrecisionEngine.isValidNumber(principal) || principal <= 0) return 0;
    if (!PrecisionEngine.isValidNumber(yearIndex) || yearIndex <= 0) {
      throw new MortgageMathError(`Invalid year index: ${yearIndex}`);
    }
    if (!PrecisionEngine.isValidNumber(periodsPerYear) || periodsPerYear <= 0) {
      throw new MortgageMathError(`Invalid periods per year: ${periodsPerYear}`);
    }

    const startPeriod = (yearIndex - 1) * periodsPerYear + 1;
    const endPeriod = yearIndex * periodsPerYear;

    let currentBalance = principal;
    // Fast-forward to start of year
    if (startPeriod > 1) {
      currentBalance = this.solveBalanceAfterPeriods(principal, periodicRate, payment, startPeriod - 1);
    }

    let sumMidpointBalances = 0;
    let actualPeriodsCounted = 0;

    for (let p = startPeriod; p <= endPeriod; p++) {
      if (currentBalance <= 0) break;
      const startBal = currentBalance;
      const interestPart = currentBalance * periodicRate;
      const principalPart = Math.min(currentBalance, payment - interestPart);
      currentBalance = Math.max(0, currentBalance - principalPart);
      const endBal = currentBalance;

      sumMidpointBalances += (startBal + endBal) / 2;
      actualPeriodsCounted++;
    }

    return actualPeriodsCounted > 0 ? sumMidpointBalances / actualPeriodsCounted : 0;
  }

  /**
   * Generates a complete, deterministic amortization schedule for all payment periods.
   * Handles zero-interest loans and prevents floating-point accumulation residuals on the final payment.
   */
  public static generateAmortizationSchedule(
    principal: number,
    periodicRate: number,
    totalPeriods: number,
    customPayment?: number
  ): AmortizationPeriodRow[] {
    if (!PrecisionEngine.isValidNumber(principal) || principal < 0) {
      throw new MortgageMathError(`Invalid principal amount: ${principal}`);
    }
    if (!PrecisionEngine.isValidNumber(periodicRate) || periodicRate < 0) {
      throw new MortgageMathError(`Invalid periodic rate: ${periodicRate}`);
    }
    if (!PrecisionEngine.isValidNumber(totalPeriods) || totalPeriods <= 0) {
      throw new MortgageMathError(`Invalid total periods: ${totalPeriods}`);
    }

    const payment = customPayment !== undefined
      ? customPayment
      : this.solvePeriodicPayment(principal, periodicRate, totalPeriods);

    const schedule: AmortizationPeriodRow[] = [];
    let currentBalance = principal;

    for (let p = 1; p <= totalPeriods; p++) {
      if (currentBalance <= 0) break;

      const interestPart = currentBalance * periodicRate;
      let principalPart = payment - interestPart;

      // On final payment or if payment is less than interest due on zero/low rate
      if (p === totalPeriods || currentBalance + interestPart <= payment) {
        principalPart = currentBalance;
      }
      if (principalPart < 0) {
        principalPart = 0;
      }

      const actualPayment = principalPart + interestPart;
      currentBalance = Math.max(0, currentBalance - principalPart);

      schedule.push({
        period: p,
        payment: actualPayment,
        principal: principalPart,
        interest: interestPart,
        balance: currentBalance
      });
    }

    return schedule;
  }
}

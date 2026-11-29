import { PrecisionEngine } from '../PrecisionEngine.ts';
import { MortgageMath, AmortizationPeriodRow } from './mortgageMath.ts';

export interface BiweeklyMortgageInput {
  principal: number;
  annualRate: number;
  remainingYears: number;
}

export interface BiweeklyComparisonResult {
  standardMonthlyPayment: number;
  standardTotalInterest: number;
  standardPayoffMonths: number;
  biweeklyHalfPayment: number;
  biweeklyTotalInterest: number;
  biweeklyPayoffPeriods: number;
  biweeklyPayoffMonths: number;
  biweeklyPayoffYears: number;
  interestSaved: number;
  monthsSaved: number;
  yearsSaved: number;
  exactYearsSaved: number;
  amortizationMonthly: AmortizationPeriodRow[];
  amortizationBiweekly: AmortizationPeriodRow[];
}

export class BiweeklyMortgageEngine {
  public static calculate(input: BiweeklyMortgageInput): BiweeklyComparisonResult {
    const principal = Number(input.principal ?? 300000);
    const annualRate = Number(input.annualRate ?? 6.0);
    const remainingYears = Number(input.remainingYears ?? 30);

    if (!PrecisionEngine.isValidNumber(principal) || principal < 0) {
      throw new Error('Invalid mortgage principal amount');
    }
    if (!PrecisionEngine.isValidNumber(annualRate) || annualRate < 0) {
      throw new Error('Invalid annual interest rate');
    }
    if (!PrecisionEngine.isValidNumber(remainingYears) || remainingYears <= 0) {
      throw new Error('Invalid remaining loan term');
    }

    const totalMonths = Math.round(remainingYears * 12);
    const monthlyRate = MortgageMath.solvePeriodicRate(annualRate, 'monthly', 12);
    const standardMonthlyPayment = MortgageMath.solvePeriodicPayment(principal, monthlyRate, totalMonths);

    // Scenario A: Standard Monthly Amortization
    let balanceMonthly = principal;
    let standardTotalInterest = 0;
    const amortizationMonthly: AmortizationPeriodRow[] = [];
    let standardPayoffMonths = 0;

    for (let m = 1; m <= totalMonths && balanceMonthly > 0.01; m++) {
      standardPayoffMonths = m;
      const interestPayment = balanceMonthly * monthlyRate;
      let principalPayment = standardMonthlyPayment - interestPayment;
      if (principalPayment > balanceMonthly) {
        principalPayment = balanceMonthly;
      }
      balanceMonthly = Math.max(0, balanceMonthly - principalPayment);
      standardTotalInterest += interestPayment;

      amortizationMonthly.push({
        period: m,
        payment: PrecisionEngine.roundFinancial(interestPayment + principalPayment),
        principal: PrecisionEngine.roundFinancial(principalPayment),
        interest: PrecisionEngine.roundFinancial(interestPayment),
        balance: PrecisionEngine.roundFinancial(balanceMonthly)
      });
    }

    // Scenario B: True Biweekly Amortization (26 payments per year = 52 biweekly periods)
    const biweeklyHalfPayment = standardMonthlyPayment / 2;
    const biweeklyRate = MortgageMath.solvePeriodicRate(annualRate, 'periodic', 26);

    let balanceBiweekly = principal;
    let biweeklyTotalInterest = 0;
    const amortizationBiweekly: AmortizationPeriodRow[] = [];
    let biweeklyPayoffPeriods = 0;

    const maxBiweeklyPeriods = Math.round(remainingYears * 26 * 1.5);

    for (let bw = 1; bw <= maxBiweeklyPeriods && balanceBiweekly > 0.01; bw++) {
      biweeklyPayoffPeriods = bw;
      const interestPayment = balanceBiweekly * biweeklyRate;
      let principalPayment = biweeklyHalfPayment - interestPayment;
      if (principalPayment > balanceBiweekly) {
        principalPayment = balanceBiweekly;
      }
      balanceBiweekly = Math.max(0, balanceBiweekly - principalPayment);
      biweeklyTotalInterest += interestPayment;

      amortizationBiweekly.push({
        period: bw,
        payment: PrecisionEngine.roundFinancial(interestPayment + principalPayment),
        principal: PrecisionEngine.roundFinancial(principalPayment),
        interest: PrecisionEngine.roundFinancial(interestPayment),
        balance: PrecisionEngine.roundFinancial(balanceBiweekly)
      });
    }

    const biweeklyPayoffMonths = Math.ceil((biweeklyPayoffPeriods * 12) / 26);
    const biweeklyPayoffYears = biweeklyPayoffPeriods / 26;
    const standardPayoffYears = standardPayoffMonths / 12;

    const exactYearsSaved = Math.max(0, standardPayoffYears - biweeklyPayoffYears);
    const interestSaved = Math.max(0, standardTotalInterest - biweeklyTotalInterest);
    const monthsSaved = Math.max(0, standardPayoffMonths - biweeklyPayoffMonths);
    const yearsSaved = Number(exactYearsSaved.toFixed(2));

    return {
      standardMonthlyPayment: PrecisionEngine.roundFinancial(standardMonthlyPayment),
      standardTotalInterest: PrecisionEngine.roundFinancial(standardTotalInterest),
      standardPayoffMonths,
      biweeklyHalfPayment: PrecisionEngine.roundFinancial(biweeklyHalfPayment),
      biweeklyTotalInterest: PrecisionEngine.roundFinancial(biweeklyTotalInterest),
      biweeklyPayoffPeriods,
      biweeklyPayoffMonths,
      biweeklyPayoffYears: Number(biweeklyPayoffYears.toFixed(2)),
      interestSaved: PrecisionEngine.roundFinancial(interestSaved),
      monthsSaved,
      yearsSaved,
      exactYearsSaved: PrecisionEngine.clean(exactYearsSaved),
      amortizationMonthly,
      amortizationBiweekly
    };
  }
}

import { PrecisionEngine } from '../PrecisionEngine.ts';
import { MortgageMath, AmortizationPeriodRow } from './mortgageMath.ts';

export interface MortgageRateChangeInput {
  principal: number;
  currentRate: number;
  proposedRate: number;
  remainingYears: number;
}

export interface MortgageRateChangeComparisonResult {
  currentMonthlyPayment: number;
  proposedMonthlyPayment: number;
  monthlyPaymentDifference: number;
  monthlySavings: number;
  annualSavings: number;
  currentTotalInterest: number;
  proposedTotalInterest: number;
  interestSavings: number;
  currentTotalPayments: number;
  proposedTotalPayments: number;
  totalPaymentDifference: number;
  percentPaymentChange: number;
  remainingMonths: number;
  amortizationCurrent: AmortizationPeriodRow[];
  amortizationProposed: AmortizationPeriodRow[];
}

export class MortgageRateChangeEngine {
  public static calculate(input: MortgageRateChangeInput): MortgageRateChangeComparisonResult {
    const principal = Number(input.principal ?? 250000);
    const currentRate = Number(input.currentRate ?? 7.0);
    const proposedRate = Number(input.proposedRate ?? 5.5);
    const remainingYears = Number(input.remainingYears ?? 25);

    if (!PrecisionEngine.isValidNumber(principal) || principal < 0) {
      throw new Error('Invalid remaining mortgage principal amount');
    }
    if (!PrecisionEngine.isValidNumber(currentRate) || currentRate < 0) {
      throw new Error('Invalid current annual interest rate');
    }
    if (!PrecisionEngine.isValidNumber(proposedRate) || proposedRate < 0) {
      throw new Error('Invalid proposed annual interest rate');
    }
    if (!PrecisionEngine.isValidNumber(remainingYears) || remainingYears <= 0) {
      throw new Error('Invalid remaining loan term in years');
    }

    const totalMonths = Math.round(remainingYears * 12);

    // Scenario A: Current Mortgage
    const currentMonthlyRate = MortgageMath.solvePeriodicRate(currentRate, 'monthly', 12);
    const currentMonthlyPayment = MortgageMath.solvePeriodicPayment(principal, currentMonthlyRate, totalMonths);

    let balanceCurrent = principal;
    let currentTotalInterest = 0;
    const amortizationCurrent: AmortizationPeriodRow[] = [];

    for (let m = 1; m <= totalMonths && balanceCurrent > 0.01; m++) {
      const interestPayment = balanceCurrent * currentMonthlyRate;
      let principalPayment = currentMonthlyPayment - interestPayment;
      if (principalPayment > balanceCurrent) {
        principalPayment = balanceCurrent;
      }
      balanceCurrent = Math.max(0, balanceCurrent - principalPayment);
      currentTotalInterest += interestPayment;

      amortizationCurrent.push({
        period: m,
        payment: PrecisionEngine.roundFinancial(interestPayment + principalPayment),
        principal: PrecisionEngine.roundFinancial(principalPayment),
        interest: PrecisionEngine.roundFinancial(interestPayment),
        balance: PrecisionEngine.roundFinancial(balanceCurrent)
      });
    }

    // Scenario B: Proposed Mortgage
    const proposedMonthlyRate = MortgageMath.solvePeriodicRate(proposedRate, 'monthly', 12);
    const proposedMonthlyPayment = MortgageMath.solvePeriodicPayment(principal, proposedMonthlyRate, totalMonths);

    let balanceProposed = principal;
    let proposedTotalInterest = 0;
    const amortizationProposed: AmortizationPeriodRow[] = [];

    for (let m = 1; m <= totalMonths && balanceProposed > 0.01; m++) {
      const interestPayment = balanceProposed * proposedMonthlyRate;
      let principalPayment = proposedMonthlyPayment - interestPayment;
      if (principalPayment > balanceProposed) {
        principalPayment = balanceProposed;
      }
      balanceProposed = Math.max(0, balanceProposed - principalPayment);
      proposedTotalInterest += interestPayment;

      amortizationProposed.push({
        period: m,
        payment: PrecisionEngine.roundFinancial(interestPayment + principalPayment),
        principal: PrecisionEngine.roundFinancial(principalPayment),
        interest: PrecisionEngine.roundFinancial(interestPayment),
        balance: PrecisionEngine.roundFinancial(balanceProposed)
      });
    }

    const monthlyPaymentDifference = currentMonthlyPayment - proposedMonthlyPayment;
    const monthlySavings = Math.max(0, monthlyPaymentDifference);
    const annualSavings = monthlySavings * 12;
    const interestSavings = currentTotalInterest - proposedTotalInterest;
    const currentTotalPayments = principal + currentTotalInterest;
    const proposedTotalPayments = principal + proposedTotalInterest;
    const totalPaymentDifference = currentTotalPayments - proposedTotalPayments;
    const percentPaymentChange = currentMonthlyPayment > 0
      ? (monthlyPaymentDifference / currentMonthlyPayment) * 100
      : 0;

    return {
      currentMonthlyPayment: PrecisionEngine.roundFinancial(currentMonthlyPayment),
      proposedMonthlyPayment: PrecisionEngine.roundFinancial(proposedMonthlyPayment),
      monthlyPaymentDifference: PrecisionEngine.roundFinancial(monthlyPaymentDifference),
      monthlySavings: PrecisionEngine.roundFinancial(monthlySavings),
      annualSavings: PrecisionEngine.roundFinancial(annualSavings),
      currentTotalInterest: PrecisionEngine.roundFinancial(currentTotalInterest),
      proposedTotalInterest: PrecisionEngine.roundFinancial(proposedTotalInterest),
      interestSavings: PrecisionEngine.roundFinancial(interestSavings),
      currentTotalPayments: PrecisionEngine.roundFinancial(currentTotalPayments),
      proposedTotalPayments: PrecisionEngine.roundFinancial(proposedTotalPayments),
      totalPaymentDifference: PrecisionEngine.roundFinancial(totalPaymentDifference),
      percentPaymentChange: Number(percentPaymentChange.toFixed(2)),
      remainingMonths: totalMonths,
      amortizationCurrent,
      amortizationProposed
    };
  }
}

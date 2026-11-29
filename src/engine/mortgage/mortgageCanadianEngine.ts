import { PrecisionEngine } from '../PrecisionEngine.ts';
import { MortgageMath } from './mortgageMath.ts';

export type CanadianFrequency =
  | 'monthly'
  | 'semi-monthly'
  | 'biweekly'
  | 'accelerated-biweekly'
  | 'weekly'
  | 'accelerated-weekly';

export interface CanadianLoanInput {
  homePrice: number;
  downPayment: number;
  nominalAnnualRatePct: number;
  amortizationYears: number;
  termYears: number;
  paymentFrequency: CanadianFrequency;
  includeCmhcInsurance: boolean;
  cmhcOverridePct?: number | null;
}

export interface CanadianScheduleResult {
  payment: number;
  effectiveAnnualRatePct: number;
  periodicRate: number;
  termEndBalance: number;
  principalPaidInTerm: number;
  interestPaidInTerm: number;
  actualPayoffYears: number;
  totalLifetimeInterest: number;
}

export class MortgageCanadianEngine {
  public static lookupCmhcInsurancePct(downPaymentPct: number, amortizationYears: number): number {
    let baseRate = 0;
    if (downPaymentPct < 10) baseRate = 4.00;
    else if (downPaymentPct < 15) baseRate = 3.10;
    else if (downPaymentPct < 20) baseRate = 2.80;
    else return 0; // Conventional >= 20%

    if (amortizationYears > 25) {
      baseRate += 0.20;
    }
    return baseRate;
  }

  public static simulateSchedule(input: CanadianLoanInput): {
    basePrincipal: number;
    cmhcAmount: number;
    totalPrincipal: number;
    downPaymentPct: number;
    schedule: CanadianScheduleResult;
  } {
    const basePrincipal = Math.max(0, input.homePrice - input.downPayment);
    const downPaymentPct = input.homePrice > 0 ? (input.downPayment / input.homePrice) * 100 : 0;

    let cmhcRate = 0;
    if (input.includeCmhcInsurance && downPaymentPct < 20 && input.homePrice < 1500000) {
      cmhcRate = (input.cmhcOverridePct !== undefined && input.cmhcOverridePct !== null)
        ? input.cmhcOverridePct
        : MortgageCanadianEngine.lookupCmhcInsurancePct(downPaymentPct, input.amortizationYears);
    }
    const cmhcAmount = basePrincipal * (cmhcRate / 100);
    const totalPrincipal = basePrincipal + cmhcAmount;

    const k = input.paymentFrequency === 'monthly' ? 12
      : input.paymentFrequency === 'semi-monthly' ? 24
      : input.paymentFrequency.includes('biweekly') ? 26
      : 52;

    const halfRate = input.nominalAnnualRatePct > 0 ? input.nominalAnnualRatePct / 100 / 2 : 0;
    const r12 = halfRate === 0 ? 0 : Math.pow(1 + halfRate, 2 / 12) - 1;
    const rk = halfRate === 0 ? 0 : Math.pow(1 + halfRate, 2 / k) - 1;

    const pmt12 = MortgageMath.solvePeriodicPayment(totalPrincipal, r12, input.amortizationYears * 12);
    let payment = 0;
    if (input.paymentFrequency === 'accelerated-biweekly') {
      payment = pmt12 / 2;
    } else if (input.paymentFrequency === 'accelerated-weekly') {
      payment = pmt12 / 4;
    } else {
      payment = MortgageMath.solvePeriodicPayment(totalPrincipal, rk, input.amortizationYears * k);
    }

    let bal = totalPrincipal;
    let periods = 0;
    let totalInterest = 0;
    let interestInTerm = 0;
    let termEndBalance = 0;
    const termPeriods = input.termYears * k;
    const maxPeriods = input.amortizationYears * k * 2;

    while (bal > 1e-6 && periods < maxPeriods) {
      periods++;
      const intr = bal * rk;
      const actualPay = Math.min(payment, bal + intr);
      const prin = actualPay - intr;
      bal = Math.max(0, bal - prin);
      totalInterest += intr;

      if (periods <= termPeriods) {
        interestInTerm += intr;
        if (periods === termPeriods) termEndBalance = bal;
      }
    }
    if (periods < termPeriods) termEndBalance = 0;

    const effAnnual = (Math.pow(1 + halfRate, 2) - 1) * 100;

    return {
      basePrincipal: PrecisionEngine.roundFinancial(basePrincipal),
      cmhcAmount: PrecisionEngine.roundFinancial(cmhcAmount),
      totalPrincipal: PrecisionEngine.roundFinancial(totalPrincipal),
      downPaymentPct: Number(downPaymentPct.toFixed(2)),
      schedule: {
        payment: PrecisionEngine.roundFinancial(payment),
        effectiveAnnualRatePct: Number(effAnnual.toFixed(4)),
        periodicRate: rk,
        termEndBalance: PrecisionEngine.roundFinancial(termEndBalance),
        principalPaidInTerm: PrecisionEngine.roundFinancial(totalPrincipal - termEndBalance),
        interestPaidInTerm: PrecisionEngine.roundFinancial(interestInTerm),
        actualPayoffYears: Number((periods / k).toFixed(2)),
        totalLifetimeInterest: PrecisionEngine.roundFinancial(totalInterest)
      }
    };
  }
}

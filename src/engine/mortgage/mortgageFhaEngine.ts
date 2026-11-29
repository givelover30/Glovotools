import { PrecisionEngine } from '../PrecisionEngine.ts';
import { lookupFhaAnnualMipPct } from './mortgageRegulatoryData.ts';

export interface FhaLoanInput {
  homePrice: number;
  downPaymentMode: 'percent' | 'amount';
  downPaymentPct: number;
  downPaymentAmount: number;
  annualInterestRate: number;
  loanTermYears: number; // 15 or 30
  financeUfmip: boolean;
  annualPropertyTax: number;
  annualHomeInsurance: number;
  monthlyHoa: number;
  mipThresholdAmount?: number;
  annualMipOverridePct?: number;
}

export interface FhaYearlyScheduleRow {
  year: number;
  avgBaseBalance: number;
  monthlyMip: number;
  annualMip: number;
  endingTotalBalance: number;
  mipActive: boolean;
}

export interface FhaLoanResult {
  baseLoanAmount: number;
  ufmipAmount: number;
  totalLoanAmount: number;
  initialLtvPct: number;
  appliedAnnualMipRatePct: number;
  mipDurationYears: number;
  mipDurationType: '11_years' | 'life_of_loan';
  monthlyPI: number;
  year1MonthlyMip: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  totalMonthlyPayment: number;
  totalInterestPaid: number;
  totalMipPaid: number;
  yearlySchedule: FhaYearlyScheduleRow[];
}

export class MortgageFhaEngine {
  public static calculate(input: FhaLoanInput): FhaLoanResult {
    const dpAmount = input.downPaymentMode === 'percent'
      ? input.homePrice * (input.downPaymentPct / 100)
      : input.downPaymentAmount;
    
    const baseLoan = Math.max(0, input.homePrice - dpAmount);
    const initialLtvPct = input.homePrice > 0 ? (baseLoan / input.homePrice) * 100 : 0;
    const ufmipRate = 1.75; // Standard FHA UFMIP rate
    const ufmipAmount = baseLoan * (ufmipRate / 100);
    const totalLoan = input.financeUfmip ? baseLoan + ufmipAmount : baseLoan;

    const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
    const n = input.loanTermYears * 12;

    const monthlyPI = r === 0
      ? totalLoan / n
      : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    const threshold = input.mipThresholdAmount ?? 726200;
    const mipRatePct = input.annualMipOverridePct ?? lookupFhaAnnualMipPct(
      baseLoan,
      initialLtvPct,
      input.loanTermYears,
      threshold
    );

    const mipDurationYears = initialLtvPct <= 90 ? Math.min(11, input.loanTermYears) : input.loanTermYears;

    let baseBal = baseLoan;
    let totalBal = totalLoan;
    let totalAnnualMipPaid = 0;
    const yearlySchedule: FhaYearlyScheduleRow[] = [];

    const baseMonthlyPI = r === 0
      ? baseLoan / n
      : (baseLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    for (let yr = 1; yr <= input.loanTermYears; yr++) {
      let sumMidBaseBal = 0;
      for (let m = 1; m <= 12; m++) {
        const startBase = baseBal;
        const baseInt = baseBal * r;
        const basePrinc = Math.min(baseBal, baseMonthlyPI - baseInt);
        baseBal = Math.max(0, baseBal - basePrinc);
        sumMidBaseBal += (startBase + baseBal) / 2;

        const totInt = totalBal * r;
        const totPrinc = Math.min(totalBal, monthlyPI - totInt);
        totalBal = Math.max(0, totalBal - totPrinc);
      }
      const avgBaseBal = sumMidBaseBal / 12;
      const mipActive = yr <= mipDurationYears;
      const annualMip = mipActive ? avgBaseBal * (mipRatePct / 100) : 0;
      const monthlyMip = annualMip / 12;
      totalAnnualMipPaid += annualMip;

      yearlySchedule.push({
        year: yr,
        avgBaseBalance: PrecisionEngine.roundFinancial(avgBaseBal),
        monthlyMip: PrecisionEngine.roundFinancial(monthlyMip),
        annualMip: PrecisionEngine.roundFinancial(annualMip),
        endingTotalBalance: PrecisionEngine.roundFinancial(totalBal),
        mipActive
      });
    }

    const year1MonthlyMip = yearlySchedule[0]?.monthlyMip ?? 0;
    const monthlyTax = input.annualPropertyTax / 12;
    const monthlyIns = input.annualHomeInsurance / 12;
    const totalMonthlyPayment = monthlyPI + year1MonthlyMip + monthlyTax + monthlyIns + input.monthlyHoa;

    const totalInterestPaid = (monthlyPI * n) - totalLoan;

    return {
      baseLoanAmount: PrecisionEngine.roundFinancial(baseLoan),
      ufmipAmount: PrecisionEngine.roundFinancial(ufmipAmount),
      totalLoanAmount: PrecisionEngine.roundFinancial(totalLoan),
      initialLtvPct: Number(initialLtvPct.toFixed(2)),
      appliedAnnualMipRatePct: mipRatePct,
      mipDurationYears,
      mipDurationType: initialLtvPct <= 90 ? '11_years' : 'life_of_loan',
      monthlyPI: PrecisionEngine.roundFinancial(monthlyPI),
      year1MonthlyMip: PrecisionEngine.roundFinancial(year1MonthlyMip),
      monthlyTax: PrecisionEngine.roundFinancial(monthlyTax),
      monthlyInsurance: PrecisionEngine.roundFinancial(monthlyIns),
      monthlyHoa: PrecisionEngine.roundFinancial(input.monthlyHoa),
      totalMonthlyPayment: PrecisionEngine.roundFinancial(totalMonthlyPayment),
      totalInterestPaid: PrecisionEngine.roundFinancial(Math.max(0, totalInterestPaid)),
      totalMipPaid: PrecisionEngine.roundFinancial(totalAnnualMipPaid + ufmipAmount),
      yearlySchedule
    };
  }
}

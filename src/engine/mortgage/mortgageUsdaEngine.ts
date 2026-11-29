import { PrecisionEngine } from '../PrecisionEngine.ts';

export interface UsdaLoanInput {
  homePrice: number;
  downPaymentMode: 'percent' | 'amount';
  downPaymentPct: number;
  downPaymentAmount: number;
  annualInterestRate: number;
  loanTermYears: number;
  upfrontGuaranteeFeePct: number;
  financeGuaranteeFee: boolean;
  annualFeePct: number;
  annualPropertyTax: number;
  annualHomeInsurance: number;
  monthlyHoa: number;
}

export interface UsdaYearlyScheduleRow {
  year: number;
  avgScheduledBalance: number;
  annualFee: number;
  monthlyFee: number;
  endingBalance: number;
}

export interface UsdaLoanResult {
  baseLoanAmount: number;
  upfrontFeeAmount: number;
  totalLoanAmount: number;
  effectiveLtvPct: number;
  monthlyPI: number;
  year1MonthlyAnnualFee: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  totalMonthlyPayment: number;
  totalInterestPaid: number;
  totalAnnualFeesPaid: number;
  totalProgramFeesPaid: number;
  yearlySchedule: UsdaYearlyScheduleRow[];
}

export class MortgageUsdaEngine {
  public static calculate(input: UsdaLoanInput): UsdaLoanResult {
    const dpAmount = input.downPaymentMode === 'percent'
      ? input.homePrice * (input.downPaymentPct / 100)
      : input.downPaymentAmount;
    
    const baseLoan = Math.max(0, input.homePrice - dpAmount);
    const fUp = input.upfrontGuaranteeFeePct / 100;
    const totalLoan = input.financeGuaranteeFee && fUp < 1
      ? baseLoan / (1 - fUp)
      : baseLoan;
    
    const upfrontFeeAmount = input.financeGuaranteeFee && fUp < 1
      ? totalLoan - baseLoan
      : baseLoan * fUp;

    const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
    const n = input.loanTermYears * 12;

    const monthlyPI = r === 0
      ? totalLoan / n
      : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    const fAnn = input.annualFeePct / 100;
    let bal = totalLoan;
    let totalAnnualFeesPaid = 0;
    const yearlySchedule: UsdaYearlyScheduleRow[] = [];

    for (let yr = 1; yr <= input.loanTermYears; yr++) {
      let sumMidBal = 0;
      for (let m = 1; m <= 12; m++) {
        const startBal = bal;
        const intr = bal * r;
        const princ = Math.min(bal, monthlyPI - intr);
        bal = Math.max(0, bal - princ);
        sumMidBal += (startBal + bal) / 2;
      }
      const avgBal = sumMidBal / 12;
      const annualFee = avgBal * fAnn;
      const monthlyFee = annualFee / 12;
      totalAnnualFeesPaid += annualFee;

      yearlySchedule.push({
        year: yr,
        avgScheduledBalance: PrecisionEngine.roundFinancial(avgBal),
        annualFee: PrecisionEngine.roundFinancial(annualFee),
        monthlyFee: PrecisionEngine.roundFinancial(monthlyFee),
        endingBalance: PrecisionEngine.roundFinancial(bal)
      });
    }

    const year1MonthlyAnnualFee = yearlySchedule[0]?.monthlyFee ?? 0;
    const monthlyTax = input.annualPropertyTax / 12;
    const monthlyIns = input.annualHomeInsurance / 12;
    const totalMonthlyPayment = monthlyPI + year1MonthlyAnnualFee + monthlyTax + monthlyIns + input.monthlyHoa;

    const totalInterestPaid = (monthlyPI * n) - totalLoan;
    const effectiveLtv = input.homePrice > 0 ? (totalLoan / input.homePrice) * 100 : 0;

    return {
      baseLoanAmount: PrecisionEngine.roundFinancial(baseLoan),
      upfrontFeeAmount: PrecisionEngine.roundFinancial(upfrontFeeAmount),
      totalLoanAmount: PrecisionEngine.roundFinancial(totalLoan),
      effectiveLtvPct: Number(effectiveLtv.toFixed(2)),
      monthlyPI: PrecisionEngine.roundFinancial(monthlyPI),
      year1MonthlyAnnualFee: PrecisionEngine.roundFinancial(year1MonthlyAnnualFee),
      monthlyTax: PrecisionEngine.roundFinancial(monthlyTax),
      monthlyInsurance: PrecisionEngine.roundFinancial(monthlyIns),
      monthlyHoa: PrecisionEngine.roundFinancial(input.monthlyHoa),
      totalMonthlyPayment: PrecisionEngine.roundFinancial(totalMonthlyPayment),
      totalInterestPaid: PrecisionEngine.roundFinancial(Math.max(0, totalInterestPaid)),
      totalAnnualFeesPaid: PrecisionEngine.roundFinancial(totalAnnualFeesPaid),
      totalProgramFeesPaid: PrecisionEngine.roundFinancial(upfrontFeeAmount + totalAnnualFeesPaid),
      yearlySchedule
    };
  }
}

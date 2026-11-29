import { PrecisionEngine } from '../PrecisionEngine.ts';

export interface VaLoanInput {
  vaLoanPurpose: 'purchase' | 'irrrl' | 'cashout';
  homePrice: number;
  downPaymentMode: 'percent' | 'amount';
  downPaymentPct: number;
  downPaymentAmount: number;
  refiExistingLoanBalance: number;
  vaUsage: 'first' | 'subsequent';
  isFundingFeeExempt: boolean;
  financeFundingFee: boolean;
  annualInterestRate: number;
  loanTermYears: number;
  annualPropertyTax: number;
  annualHomeInsurance: number;
  monthlyHoa: number;
  fundingFeeOverridePct?: number | null;
}

export interface VaLoanResult {
  baseLoanAmount: number;
  fundingFeeRatePct: number;
  fundingFeeAmount: number;
  totalLoanAmount: number;
  monthlyPI: number;
  monthlyPmi: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  totalMonthlyPayment: number;
  totalInterestPaid: number;
  totalLoanCost: number;
}

export class MortgageVaEngine {
  public static lookupFundingFeePct(
    purpose: 'purchase' | 'irrrl' | 'cashout',
    usage: 'first' | 'subsequent',
    downPaymentPct: number,
    isExempt: boolean
  ): number {
    if (isExempt) return 0;
    if (purpose === 'irrrl') return 0.50;
    if (purpose === 'cashout') return usage === 'first' ? 2.15 : 3.30;
    if (downPaymentPct >= 10) return 1.25;
    if (downPaymentPct >= 5) return 1.50;
    return usage === 'first' ? 2.15 : 3.30;
  }

  public static calculate(input: VaLoanInput): VaLoanResult {
    let downPaymentAmount = 0;
    let downPaymentPct = 0;
    let baseLoan = 0;

    if (input.vaLoanPurpose === 'purchase') {
      downPaymentAmount = input.downPaymentMode === 'percent'
        ? input.homePrice * (input.downPaymentPct / 100)
        : input.downPaymentAmount;
      downPaymentPct = input.homePrice > 0 ? (downPaymentAmount / input.homePrice) * 100 : 0;
      baseLoan = Math.max(0, input.homePrice - downPaymentAmount);
    } else {
      baseLoan = input.refiExistingLoanBalance;
    }

    const feeRatePct = (input.fundingFeeOverridePct !== undefined && input.fundingFeeOverridePct !== null)
      ? input.fundingFeeOverridePct
      : MortgageVaEngine.lookupFundingFeePct(
          input.vaLoanPurpose,
          input.vaUsage,
          downPaymentPct,
          input.isFundingFeeExempt
        );

    const fundingFeeAmount = baseLoan * (feeRatePct / 100);
    const totalLoan = input.financeFundingFee ? baseLoan + fundingFeeAmount : baseLoan;

    const r = input.annualInterestRate > 0 ? input.annualInterestRate / 100 / 12 : 0;
    const n = input.loanTermYears * 12;

    const monthlyPI = r === 0
      ? totalLoan / n
      : (totalLoan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

    const monthlyTax = input.annualPropertyTax / 12;
    const monthlyIns = input.annualHomeInsurance / 12;
    const totalMonthlyPayment = monthlyPI + monthlyTax + monthlyIns + input.monthlyHoa;

    const totalInterestPaid = (monthlyPI * n) - totalLoan;

    return {
      baseLoanAmount: PrecisionEngine.roundFinancial(baseLoan),
      fundingFeeRatePct: feeRatePct,
      fundingFeeAmount: PrecisionEngine.roundFinancial(fundingFeeAmount),
      totalLoanAmount: PrecisionEngine.roundFinancial(totalLoan),
      monthlyPI: PrecisionEngine.roundFinancial(monthlyPI),
      monthlyPmi: 0,
      monthlyTax: PrecisionEngine.roundFinancial(monthlyTax),
      monthlyInsurance: PrecisionEngine.roundFinancial(monthlyIns),
      monthlyHoa: PrecisionEngine.roundFinancial(input.monthlyHoa),
      totalMonthlyPayment: PrecisionEngine.roundFinancial(totalMonthlyPayment),
      totalInterestPaid: PrecisionEngine.roundFinancial(Math.max(0, totalInterestPaid)),
      totalLoanCost: PrecisionEngine.roundFinancial(monthlyPI * n)
    };
  }
}

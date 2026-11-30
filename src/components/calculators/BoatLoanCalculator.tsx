import { useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import ExportPdfButton from '../common/ExportPdfButton.tsx';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function BoatLoanCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [boatPrice, setBoatPrice] = useState<string>('75000');
  const [downPayment, setDownPayment] = useState<string>('15000');
  const [tradeIn, setTradeIn] = useState<string>('0');
  const [salesTaxRate, setSalesTaxRate] = useState<string>('6.0');
  const [docFees, setDocFees] = useState<string>('500');
  const [annualInterestRate, setAnnualInterestRate] = useState<string>('7.5');
  const [loanTermYears, setLoanTermYears] = useState<string>('15');

  const handleReset = () => {
    setBoatPrice('75000');
    setDownPayment('15000');
    setTradeIn('0');
    setSalesTaxRate('6.0');
    setDocFees('500');
    setAnnualInterestRate('7.5');
    setLoanTermYears('15');
  };

  const handleClear = () => {
    setBoatPrice('');
    setDownPayment('');
    setTradeIn('');
    setSalesTaxRate('');
    setDocFees('');
    setAnnualInterestRate('');
    setLoanTermYears('');
  };

  const price = Number(boatPrice) || 0;
  const dp = Number(downPayment) || 0;
  const trade = Number(tradeIn) || 0;
  const taxRate = Number(salesTaxRate) || 0;
  const fees = Number(docFees) || 0;
  const apr = Number(annualInterestRate) || 0;
  const yrs = Number(loanTermYears) || 1;

  const taxableAmount = Math.max(0, price - trade);
  const salesTax = taxableAmount * (taxRate / 100);
  const amountFinanced = Math.max(0, price - dp - trade + salesTax + fees);

  const nMonths = Math.round(yrs * 12);
  const monthlyRate = apr / 100 / 12;

  let monthlyPayment = 0;
  if (monthlyRate === 0) {
    monthlyPayment = nMonths > 0 ? amountFinanced / nMonths : 0;
  } else {
    monthlyPayment = (amountFinanced * monthlyRate * Math.pow(1 + monthlyRate, nMonths)) / (Math.pow(1 + monthlyRate, nMonths) - 1);
  }

  const totalRepayment = monthlyPayment * nMonths;
  const totalInterest = Math.max(0, totalRepayment - amountFinanced);
  const totalBoatCost = dp + trade + totalRepayment + salesTax + fees;

  const breakdownItems = [
    { label: 'Boat Purchase Price', value: formatWhole(price) },
    { label: 'Down Payment', value: formatWhole(dp) },
    { label: 'Trade-in Credit', value: formatWhole(trade) },
    { label: 'Taxable Base Amount', value: formatWhole(taxableAmount) },
    { label: `Sales Tax (${taxRate}%)`, value: formatWhole(salesTax) },
    { label: 'Documentation & Registration Fees', value: formatWhole(fees) },
    { label: 'Total Amount Financed', value: formatWhole(amountFinanced), highlight: true },
    { label: 'Monthly Loan Payment', value: formatWhole(monthlyPayment), highlight: true },
    { label: 'Total Interest Paid', value: formatWhole(totalInterest) },
    { label: 'Total Financing Repayment', value: formatWhole(totalRepayment) },
    { label: 'Total Out-of-Pocket Boat Cost', value: formatWhole(totalBoatCost), highlight: true }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="Boat Loan Calculator"
            subtitle="Calculate marine financing payments, sales tax, documentation fees, trade-in credits, and total boat ownership costs."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <ToolFieldGroup label="Boat Purchase Price ($)" htmlFor="boat-price">
                <input
                  id="boat-price"
                  type="number"
                  value={boatPrice}
                  onChange={(e) => setBoatPrice(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="1000"
                />
              </ToolFieldGroup>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Down Payment ($)" htmlFor="boat-dp">
                  <input
                    id="boat-dp"
                    type="number"
                    value={downPayment}
                    onChange={(e) => setDownPayment(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="500"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Trade-in Credit ($)" htmlFor="boat-trade">
                  <input
                    id="boat-trade"
                    type="number"
                    value={tradeIn}
                    onChange={(e) => setTradeIn(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="500"
                  />
                </ToolFieldGroup>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Sales Tax Rate (%)" htmlFor="boat-tax">
                  <input
                    id="boat-tax"
                    type="number"
                    value={salesTaxRate}
                    onChange={(e) => setSalesTaxRate(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="20"
                    step="0.1"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Doc & Reg Fees ($)" htmlFor="boat-fees">
                  <input
                    id="boat-fees"
                    type="number"
                    value={docFees}
                    onChange={(e) => setDocFees(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="50"
                  />
                </ToolFieldGroup>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Interest Rate (APR %)" htmlFor="boat-rate">
                  <input
                    id="boat-rate"
                    type="number"
                    value={annualInterestRate}
                    onChange={(e) => setAnnualInterestRate(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="30"
                    step="0.1"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Loan Term (Years)" htmlFor="boat-term">
                  <input
                    id="boat-term"
                    type="number"
                    value={loanTermYears}
                    onChange={(e) => setLoanTermYears(e.target.value)}
                    className="ui-input w-full"
                    min="1"
                    max="30"
                    step="1"
                  />
                </ToolFieldGroup>
              </div>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            title="Boat Loan Summary"
            primaryLabel="Monthly Payment"
            primaryValue={formatWhole(monthlyPayment)}
            exportPdf={true}
          >
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <ToolMetricTile
                  label="Amount Financed"
                  value={formatWhole(amountFinanced)}
                  hint="Price - DP - Trade + Tax + Fees"
                />
                <ToolMetricTile
                  label="Total Interest"
                  value={formatWhole(totalInterest)}
                  hint={`Over ${yrs} years`}
                  accent
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolMetricTile
                  label="Sales Tax & Fees"
                  value={formatWhole(salesTax + fees)}
                  hint="Upfront government & doc costs"
                />
                <ToolMetricTile
                  label="Total Cost of Ownership"
                  value={formatWhole(totalBoatCost)}
                  hint="DP + Trade + Repayment + Tax + Fees"
                />
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">Boat Financing Cost Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

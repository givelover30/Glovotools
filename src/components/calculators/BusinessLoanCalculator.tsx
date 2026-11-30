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

export default function BusinessLoanCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [loanAmount, setLoanAmount] = useState<string>('150000');
  const [annualRate, setAnnualRate] = useState<string>('8.5');
  const [loanTermYears, setLoanTermYears] = useState<string>('5');
  const [paymentFrequency, setPaymentFrequency] = useState<string>('12'); // 12 = Monthly
  const [originationFee, setOriginationFee] = useState<string>('1500');

  const handleReset = () => {
    setLoanAmount('150000');
    setAnnualRate('8.5');
    setLoanTermYears('5');
    setPaymentFrequency('12');
    setOriginationFee('1500');
  };

  const handleClear = () => {
    setLoanAmount('');
    setAnnualRate('');
    setLoanTermYears('');
    setOriginationFee('');
  };

  const p = Number(loanAmount) || 0;
  const apr = Number(annualRate) || 0;
  const yrs = Number(loanTermYears) || 1;
  const freq = Number(paymentFrequency) || 12;
  const fee = Number(originationFee) || 0;

  const totalPaymentsCount = Math.round(yrs * freq);
  const periodicRate = apr / 100 / freq;

  let periodicPayment = 0;
  if (periodicRate === 0) {
    periodicPayment = totalPaymentsCount > 0 ? p / totalPaymentsCount : 0;
  } else {
    periodicPayment = (p * periodicRate * Math.pow(1 + periodicRate, totalPaymentsCount)) / (Math.pow(1 + periodicRate, totalPaymentsCount) - 1);
  }

  const totalRepayment = periodicPayment * totalPaymentsCount;
  const totalInterest = Math.max(0, totalRepayment - p);
  const totalBorrowingCost = totalRepayment + fee;

  const freqLabel = freq === 12 ? 'Monthly' : freq === 4 ? 'Quarterly' : freq === 1 ? 'Annual' : 'Periodic';

  const breakdownItems = [
    { label: 'Principal Loan Amount', value: formatWhole(p) },
    { label: 'Annual Interest Rate (APR)', value: `${apr}%` },
    { label: 'Loan Term', value: `${yrs} Years (${totalPaymentsCount} payments)` },
    { label: 'Payment Frequency', value: freqLabel },
    { label: `${freqLabel} Payment`, value: formatWhole(periodicPayment), highlight: true },
    { label: 'Total Interest Over Term', value: formatWhole(totalInterest) },
    { label: 'Origination & Processing Fees', value: formatWhole(fee) },
    { label: 'Total Repayment (Principal + Interest)', value: formatWhole(totalRepayment) },
    { label: 'Total Borrowing Cost (Incl. Fees)', value: formatWhole(totalBorrowingCost), highlight: true }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="Business Loan Calculator"
            subtitle="Estimate business financing payments, origination fees, total interest, and amortization schedules for working capital, equipment, or expansion loans."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <ToolFieldGroup label="Loan Amount ($)" htmlFor="biz-amount">
                <input
                  id="biz-amount"
                  type="number"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="5000"
                />
              </ToolFieldGroup>

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Interest Rate (APR %)" htmlFor="biz-rate">
                  <input
                    id="biz-rate"
                    type="number"
                    value={annualRate}
                    onChange={(e) => setAnnualRate(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="50"
                    step="0.1"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Term (Years)" htmlFor="biz-term">
                  <input
                    id="biz-term"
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

              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Payment Frequency" htmlFor="biz-freq">
                  <select
                    id="biz-freq"
                    value={paymentFrequency}
                    onChange={(e) => setPaymentFrequency(e.target.value)}
                    className="ui-input w-full"
                  >
                    <option value="12">Monthly (12/yr)</option>
                    <option value="4">Quarterly (4/yr)</option>
                    <option value="1">Annual (1/yr)</option>
                  </select>
                </ToolFieldGroup>
                <ToolFieldGroup label="Origination Fee ($)" htmlFor="biz-fee">
                  <input
                    id="biz-fee"
                    type="number"
                    value={originationFee}
                    onChange={(e) => setOriginationFee(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>
              </div>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            title="Business Loan Summary"
            primaryLabel={`${freqLabel} Payment`}
            primaryValue={formatWhole(periodicPayment)}
            exportPdf={true}
          >
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <ToolMetricTile
                  label="Total Interest"
                  value={formatWhole(totalInterest)}
                  hint="Over loan term"
                />
                <ToolMetricTile
                  label="Total Borrowing Cost"
                  value={formatWhole(totalBorrowingCost)}
                  hint="Principal + Interest + Fees"
                  accent
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <ToolMetricTile
                  label="Total Repayment"
                  value={formatWhole(totalRepayment)}
                  hint={`${totalPaymentsCount} payments`}
                />
                <ToolMetricTile
                  label="Origination Fee"
                  value={formatWhole(fee)}
                  hint="Upfront financing fee"
                />
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">Business Financing Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

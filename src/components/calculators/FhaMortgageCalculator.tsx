import { useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { MortgageFhaEngine, FhaLoanInput } from '../../engine/mortgage/mortgageFhaEngine.ts';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function FhaMortgageCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [homePrice, setHomePrice] = useState<string>('400000');
  const [downPaymentPct, setDownPaymentPct] = useState<string>('3.5');
  const [annualInterestRate, setAnnualInterestRate] = useState<string>('6.5');
  const [loanTermYears, setLoanTermYears] = useState<string>('30');
  const [financeUfmip, setFinanceUfmip] = useState<boolean>(true);
  const [annualPropertyTax, setAnnualPropertyTax] = useState<string>('4800');
  const [annualHomeInsurance, setAnnualHomeInsurance] = useState<string>('1200');
  const [monthlyHoa, setMonthlyHoa] = useState<string>('0');

  const handleReset = () => {
    setHomePrice('400000');
    setDownPaymentPct('3.5');
    setAnnualInterestRate('6.5');
    setLoanTermYears('30');
    setFinanceUfmip(true);
    setAnnualPropertyTax('4800');
    setAnnualHomeInsurance('1200');
    setMonthlyHoa('0');
  };

  const handleClear = () => {
    setHomePrice('');
    setDownPaymentPct('');
    setAnnualInterestRate('');
    setLoanTermYears('30');
    setFinanceUfmip(true);
    setAnnualPropertyTax('');
    setAnnualHomeInsurance('');
    setMonthlyHoa('');
  };

  const pPrice = Number(homePrice);
  const pDpPct = Number(downPaymentPct);
  const pRate = Number(annualInterestRate);
  const pTerm = Number(loanTermYears);
  const pTax = Number(annualPropertyTax);
  const pIns = Number(annualHomeInsurance);
  const pHoa = Number(monthlyHoa);

  const input: FhaLoanInput = {
    homePrice: Number.isFinite(pPrice) ? pPrice : 0,
    downPaymentMode: 'percent',
    downPaymentPct: Number.isFinite(pDpPct) ? pDpPct : 0,
    downPaymentAmount: 0,
    annualInterestRate: Number.isFinite(pRate) ? pRate : 0,
    loanTermYears: pTerm === 15 ? 15 : 30,
    financeUfmip,
    annualPropertyTax: Number.isFinite(pTax) ? pTax : 0,
    annualHomeInsurance: Number.isFinite(pIns) ? pIns : 0,
    monthlyHoa: Number.isFinite(pHoa) ? pHoa : 0
  };

  const result = MortgageFhaEngine.calculate(input);

  const breakdownItems = [
    { label: 'Purchase Price', value: formatWhole(pPrice) },
    { label: 'Down Payment', value: formatWhole(pPrice * (pDpPct / 100)) },
    { label: 'Base Loan Amount', value: formatWhole(result.baseLoanAmount) },
    { label: 'Upfront MIP (1.75%)', value: formatWhole(result.ufmipAmount) },
    { label: 'Total Financed Loan', value: formatWhole(result.totalLoanAmount) },
    { label: 'Initial LTV', value: `${result.initialLtvPct.toFixed(2)}%` },
    { label: 'Annual MIP Rate', value: `${result.appliedAnnualMipRatePct.toFixed(2)}%` },
    { label: 'MIP Duration Type', value: result.mipDurationType === 'life_of_loan' ? 'Life of Loan' : '11 Years' },
    { label: 'Monthly Principal & Interest', value: formatWhole(result.monthlyPI) },
    { label: 'Year 1 Monthly MIP', value: formatWhole(result.year1MonthlyMip) },
    { label: 'Monthly Property Tax', value: formatWhole(result.monthlyTax) },
    { label: 'Monthly Home Insurance', value: formatWhole(result.monthlyInsurance) },
    { label: 'Monthly HOA Fees', value: formatWhole(result.monthlyHoa) },
    { label: 'Total Estimated Monthly Payment', value: formatWhole(result.totalMonthlyPayment), highlight: true },
    { label: 'Total Interest Paid', value: formatWhole(result.totalInterestPaid) },
    { label: 'Total Program MIP Paid', value: formatWhole(result.totalMipPaid) }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="FHA Mortgage Calculator"
            subtitle="Calculate FHA loan payments with upfront Mortgage Insurance Premium (UFMIP), annual MIP, property taxes, and amortization rules."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <ToolFieldGroup label="Home Purchase Price ($)" htmlFor="fha-home-price">
                <input
                  id="fha-home-price"
                  type="number"
                  value={homePrice}
                  onChange={(e) => setHomePrice(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="1000"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Down Payment Percentage (%) [Min 3.5%]" htmlFor="fha-dp-pct">
                <input
                  id="fha-dp-pct"
                  type="number"
                  value={downPaymentPct}
                  onChange={(e) => setDownPaymentPct(e.target.value)}
                  className="ui-input w-full"
                  min="3.5"
                  max="100"
                  step="0.1"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Annual Interest Rate (APR %)" htmlFor="fha-rate">
                <input
                  id="fha-rate"
                  type="number"
                  value={annualInterestRate}
                  onChange={(e) => setAnnualInterestRate(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  max="30"
                  step="0.1"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Loan Term (Years)" htmlFor="fha-term">
                <select
                  id="fha-term"
                  value={loanTermYears}
                  onChange={(e) => setLoanTermYears(e.target.value)}
                  className="ui-input w-full"
                >
                  <option value="30">30 Years (Standard)</option>
                  <option value="15">15 Years</option>
                </select>
              </ToolFieldGroup>

              <div className="flex items-center gap-3 pt-2">
                <input
                  id="fha-finance-ufmip"
                  type="checkbox"
                  checked={financeUfmip}
                  onChange={(e) => setFinanceUfmip(e.target.checked)}
                  className="w-4 h-4 rounded text-accent focus:ring-accent"
                />
                <label htmlFor="fha-finance-ufmip" className="text-sm font-medium text-text-primary">
                  Finance Upfront MIP (1.75%) into Loan Amount
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <ToolFieldGroup label="Annual Property Tax ($)" htmlFor="fha-tax">
                  <input
                    id="fha-tax"
                    type="number"
                    value={annualPropertyTax}
                    onChange={(e) => setAnnualPropertyTax(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>

                <ToolFieldGroup label="Annual Home Insurance ($)" htmlFor="fha-ins">
                  <input
                    id="fha-ins"
                    type="number"
                    value={annualHomeInsurance}
                    onChange={(e) => setAnnualHomeInsurance(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup label="Monthly HOA Fees ($)" htmlFor="fha-hoa">
                <input
                  id="fha-hoa"
                  type="number"
                  value={monthlyHoa}
                  onChange={(e) => setMonthlyHoa(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="10"
                />
              </ToolFieldGroup>
            </div>
          </ToolInputPanel>
        }
        results={
          <ToolResultsPanel
            title="FHA Mortgage Summary"
            primaryLabel="Total Monthly Payment"
            primaryValue={formatWhole(result.totalMonthlyPayment)}
            exportPdf={true}
          >
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <ToolMetricTile
                  label="Monthly Principal & Interest"
                  value={formatWhole(result.monthlyPI)}
                  hint={`At ${pRate}% over ${pTerm} yrs`}
                />
                <ToolMetricTile
                  label="Year 1 Monthly MIP"
                  value={formatWhole(result.year1MonthlyMip)}
                  hint={`${result.appliedAnnualMipRatePct}% annual`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <ToolMetricTile
                  label="Upfront MIP (UFMIP)"
                  value={formatWhole(result.ufmipAmount)}
                  hint="1.75% standard"
                />
                <ToolMetricTile
                  label="Total Loan Amount"
                  value={formatWhole(result.totalLoanAmount)}
                  hint="Includes financed UFMIP"
                />
                <ToolMetricTile
                  label="Initial LTV"
                  value={`${result.initialLtvPct.toFixed(2)}%`}
                  hint="Loan-to-Value"
                />
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">FHA Mortgage Cost Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

import { useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { MortgageUsdaEngine, UsdaLoanInput } from '../../engine/mortgage/mortgageUsdaEngine.ts';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function UsdaMortgageCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [homePrice, setHomePrice] = useState<string>('300000');
  const [downPaymentPct, setDownPaymentPct] = useState<string>('0');
  const [annualInterestRate, setAnnualInterestRate] = useState<string>('6.25');
  const [loanTermYears, setLoanTermYears] = useState<string>('30');
  const [upfrontGuaranteeFeePct, setUpfrontGuaranteeFeePct] = useState<string>('1.0');
  const [financeGuaranteeFee, setFinanceGuaranteeFee] = useState<boolean>(true);
  const [annualFeePct, setAnnualFeePct] = useState<string>('0.35');
  const [annualPropertyTax, setAnnualPropertyTax] = useState<string>('3000');
  const [annualHomeInsurance, setAnnualHomeInsurance] = useState<string>('1000');
  const [monthlyHoa, setMonthlyHoa] = useState<string>('0');

  const handleReset = () => {
    setHomePrice('300000');
    setDownPaymentPct('0');
    setAnnualInterestRate('6.25');
    setLoanTermYears('30');
    setUpfrontGuaranteeFeePct('1.0');
    setFinanceGuaranteeFee(true);
    setAnnualFeePct('0.35');
    setAnnualPropertyTax('3000');
    setAnnualHomeInsurance('1000');
    setMonthlyHoa('0');
  };

  const handleClear = () => {
    setHomePrice('');
    setDownPaymentPct('');
    setAnnualInterestRate('');
    setLoanTermYears('30');
    setUpfrontGuaranteeFeePct('1.0');
    setAnnualFeePct('0.35');
    setAnnualPropertyTax('');
    setAnnualHomeInsurance('');
    setMonthlyHoa('');
  };

  const pPrice = Number(homePrice);
  const pDpPct = Number(downPaymentPct);
  const pRate = Number(annualInterestRate);
  const pTerm = Number(loanTermYears);
  const pUpfront = Number(upfrontGuaranteeFeePct);
  const pAnnualFee = Number(annualFeePct);
  const pTax = Number(annualPropertyTax);
  const pIns = Number(annualHomeInsurance);
  const pHoa = Number(monthlyHoa);

  const input: UsdaLoanInput = {
    homePrice: Number.isFinite(pPrice) ? pPrice : 0,
    downPaymentMode: 'percent',
    downPaymentPct: Number.isFinite(pDpPct) ? pDpPct : 0,
    downPaymentAmount: 0,
    annualInterestRate: Number.isFinite(pRate) ? pRate : 0,
    loanTermYears: pTerm === 15 ? 15 : 30,
    upfrontGuaranteeFeePct: Number.isFinite(pUpfront) ? pUpfront : 1.0,
    financeGuaranteeFee,
    annualFeePct: Number.isFinite(pAnnualFee) ? pAnnualFee : 0.35,
    annualPropertyTax: Number.isFinite(pTax) ? pTax : 0,
    annualHomeInsurance: Number.isFinite(pIns) ? pIns : 0,
    monthlyHoa: Number.isFinite(pHoa) ? pHoa : 0
  };

  const result = MortgageUsdaEngine.calculate(input);

  const breakdownItems = [
    { label: 'Purchase Price', value: formatWhole(pPrice) },
    { label: 'Down Payment', value: formatWhole(pPrice * (pDpPct / 100)) },
    { label: 'Base Loan Amount', value: formatWhole(result.baseLoanAmount) },
    { label: 'Upfront Guarantee Fee', value: formatWhole(result.upfrontFeeAmount) },
    { label: 'Total Financed Loan Amount', value: formatWhole(result.totalLoanAmount) },
    { label: 'Effective LTV', value: `${result.effectiveLtvPct.toFixed(2)}%` },
    { label: 'Monthly Principal & Interest', value: formatWhole(result.monthlyPI) },
    { label: 'Year 1 Monthly Guarantee Fee', value: formatWhole(result.year1MonthlyAnnualFee) },
    { label: 'Monthly Property Tax', value: formatWhole(result.monthlyTax) },
    { label: 'Monthly Home Insurance', value: formatWhole(result.monthlyInsurance) },
    { label: 'Monthly HOA Fees', value: formatWhole(result.monthlyHoa) },
    { label: 'Total Estimated Monthly Payment', value: formatWhole(result.totalMonthlyPayment), highlight: true },
    { label: 'Total Interest Paid', value: formatWhole(result.totalInterestPaid) },
    { label: 'Total Program Fees Paid', value: formatWhole(result.totalProgramFeesPaid) }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="USDA Rural Development Mortgage Calculator"
            subtitle="Calculate USDA Rural Development zero-down loans with upfront guarantee fees and annual guarantee fees."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <ToolFieldGroup label="Home Purchase Price ($)" htmlFor="usda-home-price">
                <input
                  id="usda-home-price"
                  type="number"
                  value={homePrice}
                  onChange={(e) => setHomePrice(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="1000"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Down Payment Percentage (%) [0% or more]" htmlFor="usda-dp-pct">
                <input
                  id="usda-dp-pct"
                  type="number"
                  value={downPaymentPct}
                  onChange={(e) => setDownPaymentPct(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  max="100"
                  step="0.5"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Annual Interest Rate (APR %)" htmlFor="usda-rate">
                <input
                  id="usda-rate"
                  type="number"
                  value={annualInterestRate}
                  onChange={(e) => setAnnualInterestRate(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  max="30"
                  step="0.1"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Loan Term (Years)" htmlFor="usda-term">
                <select
                  id="usda-term"
                  value={loanTermYears}
                  onChange={(e) => setLoanTermYears(e.target.value)}
                  className="ui-input w-full"
                >
                  <option value="30">30 Years</option>
                  <option value="15">15 Years</option>
                </select>
              </ToolFieldGroup>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <ToolFieldGroup label="Upfront Guarantee Fee (%)" htmlFor="usda-upfront">
                  <input
                    id="usda-upfront"
                    type="number"
                    value={upfrontGuaranteeFeePct}
                    onChange={(e) => setUpfrontGuaranteeFeePct(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="5"
                    step="0.1"
                  />
                </ToolFieldGroup>

                <ToolFieldGroup label="Annual Guarantee Fee (%)" htmlFor="usda-annual">
                  <input
                    id="usda-annual"
                    type="number"
                    value={annualFeePct}
                    onChange={(e) => setAnnualFeePct(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    max="2"
                    step="0.05"
                  />
                </ToolFieldGroup>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  id="usda-finance-fee"
                  type="checkbox"
                  checked={financeGuaranteeFee}
                  onChange={(e) => setFinanceGuaranteeFee(e.target.checked)}
                  className="w-4 h-4 rounded text-accent focus:ring-accent"
                />
                <label htmlFor="usda-finance-fee" className="text-sm font-medium text-text-primary">
                  Finance Upfront Guarantee Fee into Loan Amount
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <ToolFieldGroup label="Annual Property Tax ($)" htmlFor="usda-tax">
                  <input
                    id="usda-tax"
                    type="number"
                    value={annualPropertyTax}
                    onChange={(e) => setAnnualPropertyTax(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>

                <ToolFieldGroup label="Annual Home Insurance ($)" htmlFor="usda-ins">
                  <input
                    id="usda-ins"
                    type="number"
                    value={annualHomeInsurance}
                    onChange={(e) => setAnnualHomeInsurance(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup label="Monthly HOA Fees ($)" htmlFor="usda-hoa">
                <input
                  id="usda-hoa"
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
            title="USDA Rural Development Summary"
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
                  label="Monthly Guarantee Fee"
                  value={formatWhole(result.year1MonthlyAnnualFee)}
                  hint={`${pAnnualFee}% annual fee`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <ToolMetricTile
                  label="Upfront Guarantee Fee"
                  value={formatWhole(result.upfrontFeeAmount)}
                  hint={`${pUpfront}% upfront`}
                />
                <ToolMetricTile
                  label="Total Loan Amount"
                  value={formatWhole(result.totalLoanAmount)}
                  hint="Base + Upfront Fee"
                />
                <ToolMetricTile
                  label="Effective LTV"
                  value={`${result.effectiveLtvPct.toFixed(2)}%`}
                  hint="Loan-to-Value"
                />
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">USDA Mortgage Cost Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

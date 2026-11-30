import { useState } from 'react';
import { useCurrency } from '../../i18n/CurrencyContext.tsx';
import { MortgageVaEngine, VaLoanInput } from '../../engine/mortgage/mortgageVaEngine.ts';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolResultsPanel,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';

export default function VaMortgageCalculator() {
  const { formatCurrency } = useCurrency();
  const formatWhole = (val: number) =>
    formatCurrency(Math.round(val), { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const [homePrice, setHomePrice] = useState<string>('400000');
  const [downPaymentPct, setDownPaymentPct] = useState<string>('0');
  const [vaUsage, setVaUsage] = useState<'first' | 'subsequent'>('first');
  const [isFundingFeeExempt, setIsFundingFeeExempt] = useState<boolean>(false);
  const [financeFundingFee, setFinanceFundingFee] = useState<boolean>(true);
  const [annualInterestRate, setAnnualInterestRate] = useState<string>('6.0');
  const [loanTermYears, setLoanTermYears] = useState<string>('30');
  const [annualPropertyTax, setAnnualPropertyTax] = useState<string>('4800');
  const [annualHomeInsurance, setAnnualHomeInsurance] = useState<string>('1200');
  const [monthlyHoa, setMonthlyHoa] = useState<string>('0');

  const handleReset = () => {
    setHomePrice('400000');
    setDownPaymentPct('0');
    setVaUsage('first');
    setIsFundingFeeExempt(false);
    setFinanceFundingFee(true);
    setAnnualInterestRate('6.0');
    setLoanTermYears('30');
    setAnnualPropertyTax('4800');
    setAnnualHomeInsurance('1200');
    setMonthlyHoa('0');
  };

  const handleClear = () => {
    setHomePrice('');
    setDownPaymentPct('');
    setAnnualInterestRate('');
    setLoanTermYears('30');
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

  const input: VaLoanInput = {
    vaLoanPurpose: 'purchase',
    homePrice: Number.isFinite(pPrice) ? pPrice : 0,
    downPaymentMode: 'percent',
    downPaymentPct: Number.isFinite(pDpPct) ? pDpPct : 0,
    downPaymentAmount: 0,
    refiExistingLoanBalance: 0,
    vaUsage,
    isFundingFeeExempt,
    financeFundingFee,
    annualInterestRate: Number.isFinite(pRate) ? pRate : 0,
    loanTermYears: pTerm === 15 ? 15 : 30,
    annualPropertyTax: Number.isFinite(pTax) ? pTax : 0,
    annualHomeInsurance: Number.isFinite(pIns) ? pIns : 0,
    monthlyHoa: Number.isFinite(pHoa) ? pHoa : 0
  };

  const result = MortgageVaEngine.calculate(input);

  const breakdownItems = [
    { label: 'Purchase Price', value: formatWhole(pPrice) },
    { label: 'Down Payment', value: formatWhole(pPrice * (pDpPct / 100)) },
    { label: 'Base Loan Amount', value: formatWhole(result.baseLoanAmount) },
    { label: 'VA Funding Fee Rate', value: `${result.fundingFeeRatePct.toFixed(2)}%` },
    { label: 'VA Funding Fee Amount', value: formatWhole(result.fundingFeeAmount) },
    { label: 'Total Financed Loan Amount', value: formatWhole(result.totalLoanAmount) },
    { label: 'Monthly Principal & Interest', value: formatWhole(result.monthlyPI) },
    { label: 'Monthly Property Tax', value: formatWhole(result.monthlyTax) },
    { label: 'Monthly Home Insurance', value: formatWhole(result.monthlyInsurance) },
    { label: 'Monthly HOA Fees', value: formatWhole(result.monthlyHoa) },
    { label: 'Total Estimated Monthly Payment', value: formatWhole(result.totalMonthlyPayment), highlight: true },
    { label: 'Total Interest Paid', value: formatWhole(result.totalInterestPaid) },
    { label: 'Total Financing Cost', value: formatWhole(result.totalLoanCost) }
  ];

  return (
    <div data-print-workspace="true" className="space-y-6">
      <ToolSplitWorkspace
        inputs={
          <ToolInputPanel
            title="VA Mortgage Calculator"
            subtitle="Calculate Department of Veterans Affairs (VA) home loans with 0% down payment options, VA funding fee rules, and zero monthly mortgage insurance."
            onReset={handleReset}
            onClear={handleClear}
          >
            <div className="space-y-4">
              <ToolFieldGroup label="Home Purchase Price ($)" htmlFor="va-home-price">
                <input
                  id="va-home-price"
                  type="number"
                  value={homePrice}
                  onChange={(e) => setHomePrice(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  step="1000"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Down Payment Percentage (%) [0% or more]" htmlFor="va-dp-pct">
                <input
                  id="va-dp-pct"
                  type="number"
                  value={downPaymentPct}
                  onChange={(e) => setDownPaymentPct(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  max="100"
                  step="0.5"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="VA Entitlement Usage" htmlFor="va-usage">
                <select
                  id="va-usage"
                  value={vaUsage}
                  onChange={(e) => setVaUsage(e.target.value as 'first' | 'subsequent')}
                  className="ui-input w-full"
                >
                  <option value="first">First-Time Use (Lower Funding Fee)</option>
                  <option value="subsequent">Subsequent Use</option>
                </select>
              </ToolFieldGroup>

              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-3">
                  <input
                    id="va-exempt"
                    type="checkbox"
                    checked={isFundingFeeExempt}
                    onChange={(e) => setIsFundingFeeExempt(e.target.checked)}
                    className="w-4 h-4 rounded text-accent focus:ring-accent"
                  />
                  <label htmlFor="va-exempt" className="text-sm font-medium text-text-primary">
                    Exempt from VA Funding Fee (e.g., service-connected disability)
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    id="va-finance-fee"
                    type="checkbox"
                    checked={financeFundingFee}
                    onChange={(e) => setFinanceFundingFee(e.target.checked)}
                    className="w-4 h-4 rounded text-accent focus:ring-accent"
                  />
                  <label htmlFor="va-finance-fee" className="text-sm font-medium text-text-primary">
                    Finance VA Funding Fee into Loan Amount
                  </label>
                </div>
              </div>

              <ToolFieldGroup label="Annual Interest Rate (APR %)" htmlFor="va-rate">
                <input
                  id="va-rate"
                  type="number"
                  value={annualInterestRate}
                  onChange={(e) => setAnnualInterestRate(e.target.value)}
                  className="ui-input w-full"
                  min="0"
                  max="30"
                  step="0.1"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Loan Term (Years)" htmlFor="va-term">
                <select
                  id="va-term"
                  value={loanTermYears}
                  onChange={(e) => setLoanTermYears(e.target.value)}
                  className="ui-input w-full"
                >
                  <option value="30">30 Years</option>
                  <option value="15">15 Years</option>
                </select>
              </ToolFieldGroup>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <ToolFieldGroup label="Annual Property Tax ($)" htmlFor="va-tax">
                  <input
                    id="va-tax"
                    type="number"
                    value={annualPropertyTax}
                    onChange={(e) => setAnnualPropertyTax(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>

                <ToolFieldGroup label="Annual Home Insurance ($)" htmlFor="va-ins">
                  <input
                    id="va-ins"
                    type="number"
                    value={annualHomeInsurance}
                    onChange={(e) => setAnnualHomeInsurance(e.target.value)}
                    className="ui-input w-full"
                    min="0"
                    step="100"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup label="Monthly HOA Fees ($)" htmlFor="va-hoa">
                <input
                  id="va-hoa"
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
            title="VA Mortgage Summary"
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
                  label="VA Funding Fee Rate"
                  value={`${result.fundingFeeRatePct.toFixed(2)}%`}
                  hint={isFundingFeeExempt ? 'Exempt (0%)' : vaUsage}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <ToolMetricTile
                  label="Funding Fee Amount"
                  value={formatWhole(result.fundingFeeAmount)}
                  hint={financeFundingFee ? 'Financed' : 'Paid in cash'}
                />
                <ToolMetricTile
                  label="Total Loan Amount"
                  value={formatWhole(result.totalLoanAmount)}
                  hint="Base + Funded Fee"
                />
                <ToolMetricTile
                  label="Monthly PMI"
                  value="$0"
                  hint="No monthly mortgage insurance"
                />
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-text-primary">VA Mortgage Cost Breakdown</h4>
                <ToolBreakdownList items={breakdownItems} />
              </div>
            </div>
          </ToolResultsPanel>
        }
      />
    </div>
  );
}

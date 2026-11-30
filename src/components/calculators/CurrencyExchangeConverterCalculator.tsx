import React, { useState, useEffect } from 'react';
import { ArrowRightLeft, DollarSign, Globe, RefreshCw, Download, Save, RotateCcw, Coins } from 'lucide-react';

interface ExchangeRates {
  [key: string]: number;
}

const DEFAULT_RATES: ExchangeRates = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155.0,
  CAD: 1.36,
  AUD: 1.52,
  CHF: 0.90,
  CNY: 7.25,
  INR: 83.4,
  MXN: 17.1
};

const CURRENCY_NAMES: { [key: string]: string } = {
  USD: 'US Dollar ($)',
  EUR: 'Euro (€)',
  GBP: 'British Pound (£)',
  JPY: 'Japanese Yen (¥)',
  CAD: 'Canadian Dollar (CA$)',
  AUD: 'Australian Dollar (A$)',
  CHF: 'Swiss Franc (CHF)',
  CNY: 'Chinese Yuan (CN¥)',
  INR: 'Indian Rupee (₹)',
  MXN: 'Mexican Peso (MXN)'
};

export default function CurrencyExchangeConverterCalculator() {
  const STORAGE_KEY = 'glovotools_currency_converter_v1';

  const [amount, setAmount] = useState<number>(100);
  const [fromCurrency, setFromCurrency] = useState<string>('USD');
  const [toCurrency, setToCurrency] = useState<string>('EUR');
  const [rates, setRates] = useState<ExchangeRates>(DEFAULT_RATES);
  const [spreadPct, setSpreadPct] = useState<number>(0); // broker spread %

  // Till breakdown state
  const [tillAmount, setTillAmount] = useState<number>(500);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.fromCurrency) setFromCurrency(parsed.fromCurrency);
        if (parsed.toCurrency) setToCurrency(parsed.toCurrency);
        if (parsed.rates) setRates(parsed.rates);
        if (parsed.spreadPct !== undefined) setSpreadPct(parsed.spreadPct);
      }
    } catch (e) {
      console.error('Failed to load currency data', e);
    }
  }, []);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ fromCurrency, toCurrency, rates, spreadPct }));
      setStatusMessage('Currency conversion settings saved successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (e) {
      setStatusMessage('Failed to save settings.');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setRates(DEFAULT_RATES);
    setFromCurrency('USD');
    setToCurrency('EUR');
    setSpreadPct(0);
    localStorage.removeItem(STORAGE_KEY);
    setConfirmReset(false);
    setStatusMessage('Currency settings reset to defaults.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const swapCurrencies = () => {
    const temp = fromCurrency;
    setFromCurrency(toCurrency);
    setToCurrency(temp);
  };

  // Calculation
  const rateFrom = rates[fromCurrency] || 1;
  const rateTo = rates[toCurrency] || 1;
  const baseUsd = amount / rateFrom;
  const rawConverted = baseUsd * rateTo;
  const spreadMultiplier = 1 - (spreadPct / 100);
  const finalConverted = rawConverted * spreadMultiplier;
  const effectiveRate = (rateTo / rateFrom) * spreadMultiplier;

  // Cash till breakdown denominations
  const denominations = [100, 50, 20, 10, 5, 1, 0.25, 0.10, 0.05, 0.01];
  let remaining = tillAmount;
  const tillBreakdown = denominations.map(denom => {
    const count = Math.floor(remaining / denom);
    remaining = Number((remaining % denom).toFixed(2));
    return { denom, count };
  }).filter(item => item.count > 0);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-semibold text-sm mb-1">
            <ArrowRightLeft className="w-4 h-4" />
            <span>Currency Cross-Rate & Denomination Converter</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Multi-Currency Exchange & Cash Float Calculator</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Convert currencies with custom broker spreads, compute implied cross-rates, and manage retail cash till breakdowns.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors cursor-pointer">
            <Save className="w-4 h-4" /> Save Settings
          </button>
          <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-sm font-medium transition-colors cursor-pointer">
            <RotateCcw className="w-4 h-4" /> {confirmReset ? 'Confirm Reset?' : 'Reset'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-sm text-blue-700 dark:text-blue-300 flex items-center gap-2">
          <Globe className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {confirmReset && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>Are you sure you want to reset exchange rates and defaults? Click Reset again to confirm.</span>
          <button onClick={handleReset} className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 cursor-pointer">Confirm Reset</button>
        </div>
      )}

      {/* Main Converter Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Currency Converter Card */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-500" />
            Foreign Exchange & Cross-Rate Conversion
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Amount to Convert</label>
              <input
                type="number"
                value={amount}
                onChange={e => setAmount(Number(e.target.value) || 0)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-lg font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr,auto,1fr] gap-3 items-center">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">From Currency</label>
                <select
                  value={fromCurrency}
                  onChange={e => setFromCurrency(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {Object.keys(rates).map(code => (
                    <option key={code} value={code}>{code} - {CURRENCY_NAMES[code]}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center pt-5">
                <button
                  onClick={swapCurrencies}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
                  title="Swap Currencies"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">To Currency</label>
                <select
                  value={toCurrency}
                  onChange={e => setToCurrency(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {Object.keys(rates).map(code => (
                    <option key={code} value={code}>{code} - {CURRENCY_NAMES[code]}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Broker Spread / Markup Fee (%)</label>
              <input
                type="number"
                step="0.05"
                value={spreadPct}
                onChange={e => setSpreadPct(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            {/* Conversion Result Box */}
            <div className="p-5 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-100 dark:border-blue-900/50 space-y-2">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">Converted Amount</p>
              <div className="text-3xl font-bold text-slate-900 dark:text-white">
                {finalConverted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {toCurrency}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                Effective Exchange Rate: 1 {fromCurrency} = {effectiveRate.toFixed(4)} {toCurrency}
              </p>
            </div>
          </div>
        </div>

        {/* Cash Till Denomination Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Coins className="w-5 h-5 text-blue-500" />
            Retail Cash Till Denomination Breakdown
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Total Till Float Amount ($)</label>
              <input
                type="number"
                value={tillAmount}
                onChange={e => setTillAmount(Number(e.target.value) || 0)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-lg font-semibold"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-2.5">Denomination</th>
                    <th className="px-4 py-2.5 text-right">Count Required</th>
                    <th className="px-4 py-2.5 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {tillBreakdown.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                        {item.denom >= 1 ? `$${item.denom}` : `${Math.round(item.denom * 100)}¢`}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 dark:text-white">{item.count}</td>
                      <td className="px-4 py-2.5 text-right text-slate-600 dark:text-slate-400">${(item.denom * item.count).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

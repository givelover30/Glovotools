import React, { useState, useEffect } from 'react';
import { Home, DollarSign, Calendar, TrendingDown, Clock, Download, Save, RotateCcw, ArrowRight, ShieldCheck } from 'lucide-react';

interface PrepaymentInputs {
  loanAmount: number;
  interestRate: number;
  loanTermYears: number;
  extraMonthly: number;
  extraAnnual: number;
  extraAnnualMonth: number; // 1-12
}

interface ScheduleRow {
  month: number;
  standardBalance: number;
  standardInterest: number;
  standardPrincipal: number;
  acceleratedBalance: number;
  acceleratedInterest: number;
  acceleratedPrincipal: number;
  extraPayment: number;
}

export default function MortgagePrepaymentSimulatorCalculator() {
  const STORAGE_KEY = 'glovotools_mortgage_prepayment_simulator_v1';

  const [inputs, setInputs] = useState<PrepaymentInputs>({
    loanAmount: 400000,
    interestRate: 6.5,
    loanTermYears: 30,
    extraMonthly: 300,
    extraAnnual: 2500,
    extraAnnualMonth: 12
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setInputs(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load prepayment simulator data', e);
    }
  }, []);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
      setStatusMessage('Mortgage prepayment simulation saved successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (e) {
      setStatusMessage('Failed to save simulation.');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setInputs({
      loanAmount: 400000,
      interestRate: 6.5,
      loanTermYears: 30,
      extraMonthly: 300,
      extraAnnual: 2500,
      extraAnnualMonth: 12
    });
    localStorage.removeItem(STORAGE_KEY);
    setConfirmReset(false);
    setStatusMessage('Simulation reset to defaults.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // Calculations
  const P = inputs.loanAmount;
  const r = inputs.interestRate / 100 / 12;
  const n = inputs.loanTermYears * 12;

  // Standard monthly payment P & I
  const standardMonthlyPayment = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  // Run simulation month by month
  let stdBalance = P;
  let stdTotalInterest = 0;
  let stdMonths = 0;

  let accBalance = P;
  let accTotalInterest = 0;
  let accMonths = 0;

  const schedule: ScheduleRow[] = [];
  const maxMonths = n;

  for (let m = 1; m <= maxMonths; m++) {
    // Standard loan progression
    let stdInt = 0;
    let stdPrin = 0;
    if (stdBalance > 0) {
      stdInt = stdBalance * r;
      stdPrin = Math.min(stdBalance, standardMonthlyPayment - stdInt);
      stdBalance -= stdPrin;
      stdTotalInterest += stdInt;
      stdMonths = m;
    }

    // Accelerated loan progression
    let accInt = 0;
    let accPrin = 0;
    let extraThisMonth = 0;
    if (accBalance > 0) {
      accInt = accBalance * r;
      extraThisMonth = inputs.extraMonthly;
      if (m % 12 === inputs.extraAnnualMonth) {
        extraThisMonth += inputs.extraAnnual;
      }
      
      const totalPayment = standardMonthlyPayment + extraThisMonth;
      accPrin = Math.min(accBalance, totalPayment - accInt);
      accBalance -= accPrin;
      accTotalInterest += accInt;
      accMonths = m;
    }

    if (stdBalance > 0 || accBalance > 0 || m <= 24) {
      schedule.push({
        month: m,
        standardBalance: Math.max(0, stdBalance),
        standardInterest: stdInt,
        standardPrincipal: stdPrin,
        acceleratedBalance: Math.max(0, accBalance),
        acceleratedInterest: accInt,
        acceleratedPrincipal: accPrin,
        extraPayment: extraThisMonth
      });
    }

    if (stdBalance <= 0 && accBalance <= 0 && m > 12) break;
  }

  const interestSaved = Math.max(0, stdTotalInterest - accTotalInterest);
  const monthsSaved = Math.max(0, stdMonths - accMonths);
  const yearsSaved = (monthsSaved / 12).toFixed(1);

  const exportCsv = () => {
    const rows = [
      ['Month', 'Standard Balance', 'Standard Interest', 'Accelerated Balance', 'Accelerated Interest', 'Extra Payment'],
      ...schedule.map(s => [s.month, s.standardBalance.toFixed(2), s.standardInterest.toFixed(2), s.acceleratedBalance.toFixed(2), s.acceleratedInterest.toFixed(2), s.extraPayment.toFixed(2)])
    ];
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mortgage_prepayment_simulation.csv';
    a.click();
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-pink-600 dark:text-pink-400 font-semibold text-sm mb-1">
            <Home className="w-4 h-4" />
            <span>Mortgage Prepayment & Interest Savings Simulator</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Accelerate Your Payoff & Eliminate Interest</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Simulate the impact of extra monthly and annual principal prepayments on total interest and loan term.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors">
            <Save className="w-4 h-4" /> Save Simulation
          </button>
          <button onClick={exportCsv} className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-sm font-medium transition-colors cursor-pointer">
            <RotateCcw className="w-4 h-4" /> {confirmReset ? 'Confirm Reset?' : 'Reset'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-pink-500/10 border border-pink-500/20 text-sm text-pink-700 dark:text-pink-300 flex items-center gap-2">
          <Home className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {confirmReset && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>Are you sure you want to reset simulation values to defaults? Click Reset again to confirm.</span>
          <button onClick={handleReset} className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 cursor-pointer">Confirm Reset</button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Controls */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Loan & Prepayment Parameters</h3>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Initial Loan Amount ($)</label>
            <input
              type="number"
              value={inputs.loanAmount}
              onChange={e => setInputs({ ...inputs, loanAmount: Number(e.target.value) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Interest Rate (%)</label>
              <input
                type="number"
                step="0.1"
                value={inputs.interestRate}
                onChange={e => setInputs({ ...inputs, interestRate: Number(e.target.value) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Term (Years)</label>
              <input
                type="number"
                value={inputs.loanTermYears}
                onChange={e => setInputs({ ...inputs, loanTermYears: Number(e.target.value) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Extra Monthly Prepayment ($)</label>
            <input
              type="number"
              value={inputs.extraMonthly}
              onChange={e => setInputs({ ...inputs, extraMonthly: Number(e.target.value) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Extra Annual Lump-Sum ($)</label>
            <input
              type="number"
              value={inputs.extraAnnual}
              onChange={e => setInputs({ ...inputs, extraAnnual: Number(e.target.value) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs text-slate-500">
            Standard Monthly P&I Payment: <span className="font-semibold text-slate-800 dark:text-slate-200">${standardMonthlyPayment.toFixed(2)}</span>
          </div>
        </div>

        {/* Results & Key Metrics */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Total Interest Saved</p>
              <h3 className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">${Math.round(interestSaved).toLocaleString()}</h3>
              <p className="text-xs text-slate-500 mt-2">Compared to standard schedule</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Time Saved</p>
              <h3 className="text-3xl font-bold text-pink-600 dark:text-pink-400">{yearsSaved} Years</h3>
              <p className="text-xs text-slate-500 mt-2">({monthsSaved} months faster payoff)</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">New Payoff Term</p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">{(accMonths / 12).toFixed(1)} Years</h3>
              <p className="text-xs text-slate-500 mt-2">({accMonths} total months)</p>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Side-by-Side Summary</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Metric</th>
                    <th className="px-4 py-3">Standard Schedule</th>
                    <th className="px-4 py-3">Accelerated Schedule</th>
                    <th className="px-4 py-3 text-right">Difference / Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">Total Payments</td>
                    <td className="px-4 py-3">${Math.round(P + stdTotalInterest).toLocaleString()}</td>
                    <td className="px-4 py-3">${Math.round(P + accTotalInterest).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">-${Math.round(interestSaved).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">Total Interest Paid</td>
                    <td className="px-4 py-3">${Math.round(stdTotalInterest).toLocaleString()}</td>
                    <td className="px-4 py-3">${Math.round(accTotalInterest).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-600">-${Math.round(interestSaved).toLocaleString()}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">Payoff Duration</td>
                    <td className="px-4 py-3">{(stdMonths / 12).toFixed(1)} Years ({stdMonths} mo)</td>
                    <td className="px-4 py-3">{(accMonths / 12).toFixed(1)} Years ({accMonths} mo)</td>
                    <td className="px-4 py-3 text-right font-semibold text-pink-600">{yearsSaved} Years Faster</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

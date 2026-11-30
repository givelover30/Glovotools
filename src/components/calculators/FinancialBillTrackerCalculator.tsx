import React, { useState, useEffect } from 'react';
import { Receipt, DollarSign, Calendar, CheckCircle2, Clock, Plus, Trash2, Save, RotateCcw, Download, AlertCircle } from 'lucide-react';

interface BillItem {
  id: string;
  name: string;
  category: string;
  amount: number;
  dueDate: string; // day of month or date string
  isPaid: boolean;
  autoPay: boolean;
}

interface FinancialBillTrackerCalculatorProps {
  initialMode?: 'utility' | 'subscription' | 'general';
}

export default function FinancialBillTrackerCalculator({ initialMode = 'general' }: FinancialBillTrackerCalculatorProps) {
  const STORAGE_KEY = 'glovotools_financial_bill_tracker_v1';

  const [bills, setBills] = useState<BillItem[]>([
    { id: '1', name: 'Electric & Gas (Utility)', category: 'Utilities', amount: 145.50, dueDate: '2026-06-10', isPaid: true, autoPay: true },
    { id: '2', name: 'High-Speed Fiber Internet', category: 'Utilities', amount: 79.99, dueDate: '2026-06-15', isPaid: false, autoPay: true },
    { id: '3', name: 'Apartment Rent / Mortgage', category: 'Housing', amount: 1850.00, dueDate: '2026-06-01', isPaid: true, autoPay: false },
    { id: '4', name: 'Auto Insurance Policy', category: 'Insurance', amount: 120.00, dueDate: '2026-06-20', isPaid: false, autoPay: true },
    { id: '5', name: 'Streaming Bundle (Netflix/Spotify)', category: 'Subscriptions', amount: 35.99, dueDate: '2026-06-25', isPaid: false, autoPay: true }
  ]);

  const [monthlyIncome, setMonthlyIncome] = useState<number>(5500);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.bills) setBills(parsed.bills);
        if (parsed.monthlyIncome) setMonthlyIncome(parsed.monthlyIncome);
      }
    } catch (e) {
      console.error('Failed to load bill tracker data', e);
    }
  }, []);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ bills, monthlyIncome }));
      setStatusMessage('Financial and bill tracker data saved successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (e) {
      setStatusMessage('Failed to save data.');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    setBills([
      { id: '1', name: 'Electric & Gas (Utility)', category: 'Utilities', amount: 145.50, dueDate: '2026-06-10', isPaid: true, autoPay: true },
      { id: '2', name: 'High-Speed Fiber Internet', category: 'Utilities', amount: 79.99, dueDate: '2026-06-15', isPaid: false, autoPay: true },
      { id: '3', name: 'Apartment Rent / Mortgage', category: 'Housing', amount: 1850.00, dueDate: '2026-06-01', isPaid: true, autoPay: false },
      { id: '4', name: 'Auto Insurance Policy', category: 'Insurance', amount: 120.00, dueDate: '2026-06-20', isPaid: false, autoPay: true },
      { id: '5', name: 'Streaming Bundle (Netflix/Spotify)', category: 'Subscriptions', amount: 35.99, dueDate: '2026-06-25', isPaid: false, autoPay: true }
    ]);
    setMonthlyIncome(5500);
    setConfirmReset(false);
    setStatusMessage('Data reset to defaults.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // Form state for new bill
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Utilities');
  const [newAmount, setNewAmount] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newAutoPay, setNewAutoPay] = useState(false);

  const addBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newAmount) return;
    setBills([...bills, {
      id: Date.now().toString(),
      name: newName,
      category: newCategory,
      amount: Number(newAmount) || 0,
      dueDate: newDueDate || new Date().toISOString().split('T')[0],
      isPaid: false,
      autoPay: newAutoPay
    }]);
    setNewName('');
    setNewAmount('');
    setNewDueDate('');
  };

  const togglePaid = (id: string) => {
    setBills(bills.map(b => b.id === id ? { ...b, isPaid: !b.isPaid } : b));
  };

  const deleteBill = (id: string) => {
    setBills(bills.filter(b => b.id !== id));
  };

  const totalBillsAmount = bills.reduce((sum, b) => sum + b.amount, 0);
  const paidBillsAmount = bills.filter(b => b.isPaid).reduce((sum, b) => sum + b.amount, 0);
  const remainingBillsAmount = totalBillsAmount - paidBillsAmount;
  const remainingIncome = monthlyIncome - totalBillsAmount;

  const exportCsv = () => {
    const rows = [
      ['Bill Name', 'Category', 'Amount ($)', 'Due Date', 'Status', 'AutoPay'],
      ...bills.map(b => [`"${b.name}"`, b.category, b.amount, b.dueDate, b.isPaid ? 'Paid' : 'Unpaid', b.autoPay ? 'Yes' : 'No'])
    ];
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financial_bill_tracker.csv';
    a.click();
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm mb-1">
            <Receipt className="w-4 h-4" />
            <span>Financial & Bill Due Date Tracker</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Recurring Bills & Expense Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Track monthly utility bills, subscription renewals, due dates, and remaining disposable income.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors">
            <Save className="w-4 h-4" /> Save Tracker
          </button>
          <button onClick={exportCsv} className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-sm font-medium transition-colors">
            <RotateCcw className="w-4 h-4" /> {confirmReset ? 'Confirm Reset?' : 'Reset'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {confirmReset && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>Are you sure you want to reset all bill tracking data to defaults? Click Reset again to confirm.</span>
          <button onClick={handleReset} className="px-3 py-1 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700">Confirm Reset</button>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Monthly Net Income</p>
          <div className="flex items-center gap-2 mt-1">
            <input
              type="number"
              value={monthlyIncome}
              onChange={e => setMonthlyIncome(Number(e.target.value) || 0)}
              className="text-2xl font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-xl w-full border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Total Monthly Bills</p>
          <h3 className="text-3xl font-bold text-slate-900 dark:text-white">${totalBillsAmount.toLocaleString()}</h3>
          <p className="text-xs text-slate-500 mt-2">{bills.length} active recurring items</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Remaining Unpaid Bills</p>
          <h3 className="text-3xl font-bold text-amber-600 dark:text-amber-400">${remainingBillsAmount.toLocaleString()}</h3>
          <p className="text-xs text-slate-500 mt-2">${paidBillsAmount.toLocaleString()} already paid</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Estimated Disposable Income</p>
          <h3 className={`text-3xl font-bold ${remainingIncome >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            ${remainingIncome.toLocaleString()}
          </h3>
          <p className="text-xs text-slate-500 mt-2">After all monthly bills</p>
        </div>
      </div>

      {/* Add Bill Form */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Add Recurring Bill or Expense</h3>
        <form onSubmit={addBill} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="Bill Name (e.g. Electric)"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm lg:col-span-2"
          />
          <select
            value={newCategory}
            onChange={e => setNewCategory(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="Utilities">Utilities</option>
            <option value="Housing">Housing</option>
            <option value="Insurance">Insurance</option>
            <option value="Subscriptions">Subscriptions</option>
            <option value="Debt & Loans">Debt & Loans</option>
            <option value="Other">Other</option>
          </select>
          <input
            type="number"
            placeholder="Amount ($)"
            value={newAmount}
            onChange={e => setNewAmount(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            type="date"
            value={newDueDate}
            onChange={e => setNewDueDate(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <button type="submit" className="flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> Add Bill
          </button>
        </form>
      </div>

      {/* Bill List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="font-semibold text-slate-900 dark:text-white">Active Bills Schedule</h3>
          <span className="text-xs bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 px-3 py-1 rounded-full font-medium">
            {bills.filter(b => b.isPaid).length} of {bills.length} Paid
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-xs">
              <tr>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Bill Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">AutoPay</th>
                <th className="px-4 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {bills.map(bill => (
                <tr key={bill.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => togglePaid(bill.id)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        bill.isPaid 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' 
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {bill.isPaid ? 'Paid' : 'Unpaid'}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{bill.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{bill.category}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{bill.dueDate}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">${bill.amount.toFixed(2)}</td>
                  <td className="px-4 py-3 text-center text-slate-500">{bill.autoPay ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => deleteBill(bill.id)} className="text-slate-400 hover:text-rose-600 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

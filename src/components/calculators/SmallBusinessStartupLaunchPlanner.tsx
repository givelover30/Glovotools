import React, { useState, useEffect } from 'react';
import { 
  Building2, DollarSign, CheckSquare, Calendar, PieChart, Plus, Trash2, Edit2, 
  Save, RotateCcw, Download, CheckCircle2, AlertCircle, ShieldAlert, ArrowRight, Clock, User
} from 'lucide-react';

interface ExpenseItem {
  id: string;
  category: string;
  name: string;
  amount: number;
  type: 'one-time' | 'recurring';
}

interface TaskItem {
  id: string;
  title: string;
  phase: string;
  owner: string;
  priority: 'Low' | 'Medium' | 'High';
  dueDate: string;
  completed: boolean;
}

interface LicenseItem {
  id: string;
  name: string;
  agency: string;
  status: 'Not Started' | 'In Progress' | 'Completed';
  notes: string;
}

interface MilestoneItem {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
}

interface BusinessProfile {
  name: string;
  industry: string;
  location: string;
  launchDate: string;
  description: string;
  availableCapital: number;
}

export default function SmallBusinessStartupLaunchPlanner() {
  const STORAGE_KEY = 'glovotools_startup_launch_planner_data';

  const [activeTab, setActiveTab] = useState<'profile' | 'budget' | 'tasks' | 'licenses' | 'milestones' | 'dashboard'>('dashboard');

  const [profile, setProfile] = useState<BusinessProfile>({
    name: 'My New Venture',
    industry: 'Retail & E-Commerce',
    location: 'Delaware, USA',
    launchDate: '2026-09-01',
    description: 'A boutique digital and physical storefront specializing in sustainable goods.',
    availableCapital: 25000
  });

  const [expenses, setExpenses] = useState<ExpenseItem[]>([
    { id: '1', category: 'Legal & Registration', name: 'LLC Formation & State Filing', amount: 350, type: 'one-time' },
    { id: '2', category: 'Legal & Registration', name: 'Federal EIN & Tax Registration', amount: 0, type: 'one-time' },
    { id: '3', category: 'Professional Services', name: 'Initial Accounting & Tax Setup', amount: 600, type: 'one-time' },
    { id: '4', category: 'Equipment & Tech', name: 'POS Hardware & Computers', amount: 2400, type: 'one-time' },
    { id: '5', category: 'Inventory', name: 'Initial Inventory Opening Stock', amount: 8000, type: 'one-time' },
    { id: '6', category: 'Marketing', name: 'Brand Identity, Logo & E-commerce Site', amount: 1500, type: 'one-time' },
    { id: '7', category: 'Working Capital', name: '3 Months Operating Reserve', amount: 6000, type: 'one-time' },
    { id: '8', category: 'Operating Expenses', name: 'Commercial Rent & Utilities', amount: 1200, type: 'recurring' },
    { id: '9', category: 'Operating Expenses', name: 'Business Insurance', amount: 150, type: 'recurring' },
    { id: '10', category: 'Operating Expenses', name: 'Software Subscriptions & Hosting', amount: 200, type: 'recurring' }
  ]);

  const [tasks, setTasks] = useState<TaskItem[]>([
    { id: 't1', title: 'Finalize business plan & financial model', phase: 'Planning', owner: 'Founder', priority: 'High', dueDate: '2026-06-15', completed: true },
    { id: 't2', title: 'File articles of organization with state', phase: 'Registration', owner: 'Legal / Founder', priority: 'High', dueDate: '2026-06-30', completed: false },
    { id: 't3', title: 'Apply for employer identification number (EIN)', phase: 'Registration', owner: 'Founder', priority: 'High', dueDate: '2026-07-05', completed: false },
    { id: 't4', title: 'Secure business bank account & merchant services', phase: 'Funding', owner: 'Finance', priority: 'High', dueDate: '2026-07-15', completed: false },
    { id: 't5', title: 'Build out storefront and ecommerce platform', phase: 'Operations', owner: 'Tech Lead', priority: 'Medium', dueDate: '2026-08-01', completed: false },
    { id: 't6', title: 'Launch digital pre-marketing campaign', phase: 'Marketing', owner: 'Marketing', priority: 'Medium', dueDate: '2026-08-15', completed: false }
  ]);

  const [licenses, setLicenses] = useState<LicenseItem[]>([
    { id: 'l1', name: 'Articles of Organization / Incorporation', agency: 'State Division of Corporations', status: 'In Progress', notes: 'Required before opening bank account.' },
    { id: 'l2', name: 'Federal EIN', agency: 'IRS', status: 'Not Started', notes: 'Free online application.' },
    { id: 'l3', name: 'Local Business Operating License', agency: 'City/County Clerk', status: 'Not Started', notes: 'Check local zoning requirements.' },
    { id: 'l4', name: 'Sales Tax Permit', agency: 'State Department of Revenue', status: 'Not Started', notes: 'Required for collecting state sales tax.' },
    { id: 'l5', name: 'General Liability Insurance', agency: 'Commercial Insurer', status: 'Not Started', notes: 'Recommended for physical inventory and retail space.' }
  ]);

  const [milestones, setMilestones] = useState<MilestoneItem[]>([
    { id: 'm1', title: 'Concept Validation & Business Plan', targetDate: '2026-06-15', completed: true },
    { id: 'm2', title: 'Entity Formation & Tax Registration', targetDate: '2026-07-01', completed: false },
    { id: 'm3', title: 'Funding & Capital Secured', targetDate: '2026-07-20', completed: false },
    { id: 'm4', title: 'Operations & Inventory Ready', targetDate: '2026-08-10', completed: false },
    { id: 'm5', title: 'Soft Launch / Beta Testing', targetDate: '2026-08-20', completed: false },
    { id: 'm6', title: 'Official Public Launch', targetDate: '2026-09-01', completed: false }
  ]);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.profile) setProfile(parsed.profile);
        if (parsed.expenses) setExpenses(parsed.expenses);
        if (parsed.tasks) setTasks(parsed.tasks);
        if (parsed.licenses) setLicenses(parsed.licenses);
        if (parsed.milestones) setMilestones(parsed.milestones);
      }
    } catch (e) {
      console.error('Failed to load startup planner data', e);
    }
  }, []);

  // Save to localStorage
  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile, expenses, tasks, licenses, milestones }));
      alert('Startup plan saved successfully to local storage.');
    } catch (e) {
      alert('Failed to save plan.');
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all startup plan data to default sample values?')) {
      localStorage.removeItem(STORAGE_KEY);
      window.location.reload();
    }
  };

  // Calculations
  const oneTimeExpensesTotal = expenses
    .filter(e => e.type === 'one-time')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const monthlyRecurringTotal = expenses
    .filter(e => e.type === 'recurring')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const totalCapitalRequired = oneTimeExpensesTotal;
  const fundingGap = totalCapitalRequired - profile.availableCapital;
  
  const completedTasksCount = tasks.filter(t => t.completed).length;
  const taskCompletionPct = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  const completedMilestonesCount = milestones.filter(m => m.completed).length;
  const milestoneCompletionPct = milestones.length > 0 ? Math.round((completedMilestonesCount / milestones.length) * 100) : 0;

  const completedLicensesCount = licenses.filter(l => l.status === 'Completed').length;

  const launchReadinessScore = Math.round((taskCompletionPct * 0.4) + (milestoneCompletionPct * 0.4) + ((completedLicensesCount / (licenses.length || 1)) * 20));

  // New expense form state
  const [newExpName, setNewExpName] = useState('');
  const [newExpCat, setNewExpCat] = useState('Legal & Registration');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [newExpType, setNewExpType] = useState<'one-time' | 'recurring'>('one-time');

  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpName || !newExpAmount) return;
    setExpenses([...expenses, {
      id: Date.now().toString(),
      name: newExpName,
      category: newExpCat,
      amount: Number(newExpAmount) || 0,
      type: newExpType
    }]);
    setNewExpName('');
    setNewExpAmount('');
  };

  const deleteExpense = (id: string) => {
    setExpenses(expenses.filter(e => e.id !== id));
  };

  // New task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState('Planning');
  const [newTaskOwner, setNewTaskOwner] = useState('Founder');
  const [newTaskPriority, setNewTaskPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [newTaskDate, setNewTaskDate] = useState('');

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle) return;
    setTasks([...tasks, {
      id: Date.now().toString(),
      title: newTaskTitle,
      phase: newTaskPhase,
      owner: newTaskOwner,
      priority: newTaskPriority,
      dueDate: newTaskDate || new Date().toISOString().split('T')[0],
      completed: false
    }]);
    setNewTaskTitle('');
    setNewTaskDate('');
  };

  const toggleTask = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const toggleLicenseStatus = (id: string) => {
    setLicenses(licenses.map(l => {
      if (l.id === id) {
        const nextStatus: LicenseItem['status'] = l.status === 'Not Started' ? 'In Progress' : l.status === 'In Progress' ? 'Completed' : 'Not Started';
        return { ...l, status: nextStatus };
      }
      return l;
    }));
  };

  const toggleMilestone = (id: string) => {
    setMilestones(milestones.map(m => m.id === id ? { ...m, completed: !m.completed } : m));
  };

  const exportCsv = () => {
    const csvRows = [
      ['Category', 'Item Name', 'Amount ($)', 'Type'],
      ...expenses.map(e => [e.category, `"${e.name}"`, e.amount, e.type])
    ];
    const blob = new Blob([csvRows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.name.replace(/\s+/g, '_')}_startup_budget.csv`;
    a.click();
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header & Actions */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-sm mb-1">
            <Building2 className="w-4 h-4" />
            <span>Small Business Startup Launch Planner</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{profile.name}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{profile.industry} • {profile.location} • Launch Target: {profile.launchDate}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleSave} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium shadow-sm transition-colors">
            <Save className="w-4 h-4" /> Save Plan
          </button>
          <button onClick={exportCsv} className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={handleReset} className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-sm font-medium transition-colors">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'dashboard', label: 'Dashboard & Readiness', icon: PieChart },
          { id: 'profile', label: 'Business Profile', icon: Building2 },
          { id: 'budget', label: 'Startup Budget', icon: DollarSign },
          { id: 'tasks', label: 'Launch Tasks', icon: CheckSquare },
          { id: 'licenses', label: 'Licenses & Compliance', icon: ShieldAlert },
          { id: 'milestones', label: 'Milestones & Timeline', icon: Calendar },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${
                isActive 
                  ? 'bg-indigo-600 text-white shadow-sm' 
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content: Dashboard */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Total Capital Required</p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">${oneTimeExpensesTotal.toLocaleString()}</h3>
              <p className="text-xs text-slate-500 mt-2">One-time startup costs</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Available Capital</p>
              <h3 className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">${profile.availableCapital.toLocaleString()}</h3>
              <p className="text-xs text-slate-500 mt-2">Starting cash & funding</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Funding Gap / Surplus</p>
              <h3 className={`text-3xl font-bold ${fundingGap > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400'}`}>
                {fundingGap > 0 ? `-$${fundingGap.toLocaleString()}` : `+$${Math.abs(fundingGap).toLocaleString()}`}
              </h3>
              <p className="text-xs text-slate-500 mt-2">{fundingGap > 0 ? 'Additional capital needed' : 'Fully funded surplus'}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Launch Readiness</p>
              <h3 className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">{launchReadinessScore}%</h3>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full mt-3 overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${launchReadinessScore}%` }} />
              </div>
            </div>
          </div>

          {/* Secondary Dashboard Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monthly Operating Expenses summary */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-indigo-500" />
                Monthly Recurring Burn Rate
              </h3>
              <div className="text-3xl font-bold text-slate-900 dark:text-white">
                ${monthlyRecurringTotal.toLocaleString()} <span className="text-sm font-normal text-slate-500">/ month</span>
              </div>
              <p className="text-sm text-slate-500">
                Ensure you maintain at least 3 to 6 months of operating reserves (${(monthlyRecurringTotal * 3).toLocaleString()} - ${(monthlyRecurringTotal * 6).toLocaleString()}) in your working capital budget.
              </p>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between text-sm">
                <span className="text-slate-500">Active Recurring Expenses:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{expenses.filter(e => e.type === 'recurring').length} items</span>
              </div>
            </div>

            {/* Task & Milestone Progress */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-indigo-500" />
                Execution Progress
              </h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600 dark:text-slate-400">Launch Tasks Completed</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{completedTasksCount} / {tasks.length} ({taskCompletionPct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${taskCompletionPct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600 dark:text-slate-400">Milestones Achieved</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{completedMilestonesCount} / {milestones.length} ({milestoneCompletionPct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-indigo-500 h-full rounded-full transition-all" style={{ width: `${milestoneCompletionPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Profile */}
      {activeTab === 'profile' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm max-w-2xl space-y-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Business Profile Information</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business Name</label>
              <input
                type="text"
                value={profile.name}
                onChange={e => setProfile({ ...profile, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Industry / Niche</label>
                <input
                  type="text"
                  value={profile.industry}
                  onChange={e => setProfile({ ...profile, industry: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Location / Jurisdiction</label>
                <input
                  type="text"
                  value={profile.location}
                  onChange={e => setProfile({ ...profile, location: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Target Launch Date</label>
                <input
                  type="date"
                  value={profile.launchDate}
                  onChange={e => setProfile({ ...profile, launchDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Available Starting Capital ($)</label>
                <input
                  type="number"
                  value={profile.availableCapital}
                  onChange={e => setProfile({ ...profile, availableCapital: Number(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Business Description</label>
              <textarea
                rows={3}
                value={profile.description}
                onChange={e => setProfile({ ...profile, description: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Budget */}
      {activeTab === 'budget' && (
        <div className="space-y-6">
          {/* Add Expense Form */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Add Startup or Operating Expense</h3>
            <form onSubmit={addExpense} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                placeholder="Expense Name (e.g. LLC Filing)"
                value={newExpName}
                onChange={e => setNewExpName(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <select
                value={newExpCat}
                onChange={e => setNewExpCat(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="Legal & Registration">Legal & Registration</option>
                <option value="Professional Services">Professional Services</option>
                <option value="Equipment & Tech">Equipment & Tech</option>
                <option value="Inventory">Inventory</option>
                <option value="Marketing">Marketing</option>
                <option value="Operating Expenses">Operating Expenses</option>
                <option value="Working Capital">Working Capital</option>
              </select>
              <input
                type="number"
                placeholder="Amount ($)"
                value={newExpAmount}
                onChange={e => setNewExpAmount(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <select
                value={newExpType}
                onChange={e => setNewExpType(e.target.value as any)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="one-time">One-Time Startup</option>
                <option value="recurring">Monthly Recurring</option>
              </select>
              <button type="submit" className="flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium transition-colors">
                <Plus className="w-4 h-4" /> Add Item
              </button>
            </form>
          </div>

          {/* Expenses Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-semibold text-slate-900 dark:text-white">Budget Breakdown</h3>
              <div className="text-sm font-medium text-slate-500">
                One-Time Total: <span className="text-slate-900 dark:text-white font-bold">${oneTimeExpensesTotal.toLocaleString()}</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Expense Item</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {expenses.map(exp => (
                    <tr key={exp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">{exp.category}</td>
                      <td className="px-4 py-3 text-slate-900 dark:text-white">{exp.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          exp.type === 'one-time' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                        }`}>
                          {exp.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">${exp.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={() => deleteExpense(exp.id)} className="text-slate-400 hover:text-rose-600 transition-colors">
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
      )}

      {/* Tab Content: Tasks */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          {/* Add Task Form */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Add Launch Task</h3>
            <form onSubmit={addTask} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input
                type="text"
                placeholder="Task Title"
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm lg:col-span-2"
              />
              <select
                value={newTaskPhase}
                onChange={e => setNewTaskPhase(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="Planning">Planning</option>
                <option value="Registration">Registration</option>
                <option value="Funding">Funding</option>
                <option value="Operations">Operations</option>
                <option value="Marketing">Marketing</option>
              </select>
              <select
                value={newTaskPriority}
                onChange={e => setNewTaskPriority(e.target.value as any)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
              </select>
              <input
                type="date"
                value={newTaskDate}
                onChange={e => setNewTaskDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button type="submit" className="flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium transition-colors">
                <Plus className="w-4 h-4" /> Add Task
              </button>
            </form>
          </div>

          {/* Tasks List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm divide-y divide-slate-200 dark:divide-slate-800">
            {tasks.map(task => (
              <div key={task.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task.id)}
                    className="w-5 h-5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <h4 className={`font-medium text-sm ${task.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                      {task.title}
                    </h4>
                    <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                      <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-400">{task.phase}</span>
                      <span>Owner: {task.owner}</span>
                      <span>Due: {task.dueDate}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    task.priority === 'High' ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400' :
                    task.priority === 'Medium' ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400' :
                    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}>
                    {task.priority}
                  </span>
                  <button onClick={() => deleteTask(task.id)} className="text-slate-400 hover:text-rose-600 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content: Licenses */}
      {activeTab === 'licenses' && (
        <div className="space-y-6">
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-4 rounded-2xl flex items-start gap-3 text-amber-800 dark:text-amber-200 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Legal & Compliance Notice:</span> Licensing requirements vary significantly depending on your specific state, county, municipality, and industry. Consult with a qualified legal or tax professional before finalizing registrations.
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm divide-y divide-slate-200 dark:divide-slate-800">
            {licenses.map(lic => (
              <div key={lic.id} className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h4 className="font-semibold text-slate-900 dark:text-white text-sm">{lic.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Issuing Agency: {lic.agency} • Note: {lic.notes}</p>
                </div>
                <button
                  onClick={() => toggleLicenseStatus(lic.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    lic.status === 'Completed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' :
                    lic.status === 'In Progress' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' :
                    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Status: {lic.status} (Click to toggle)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content: Milestones */}
      {activeTab === 'milestones' && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Launch Timeline & Milestones</h3>
          <div className="space-y-4">
            {milestones.map(m => (
              <div key={m.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={m.completed}
                    onChange={() => toggleMilestone(m.id)}
                    className="w-5 h-5 rounded border-slate-300 text-indigo-600"
                  />
                  <div>
                    <h4 className={`font-medium text-sm ${m.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>{m.title}</h4>
                    <p className="text-xs text-slate-500">Target Date: {m.targetDate}</p>
                  </div>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${m.completed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                  {m.completed ? 'Completed' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useMemo, useId } from 'react';
import {
  Truck,
  Box,
  Package,
  Clock,
  Calendar,
  CheckSquare,
  Plus,
  Trash2,
  Download,
  Save,
  RotateCcw,
  Pencil,
  Check,
  X,
  Home,
  Layers,
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Users,
  DollarSign,
  FileText,
  Printer,
  Tag,
  ShieldCheck,
  Coffee
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { ToolMetricTile, ToolFieldGroup } from '../calculator/ToolWorkspacePrimitives.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import {
  UiButton,
  UiInput,
  UiSelect,
  UiCheckbox,
  UiStatusLabel,
  UiEmptyState,
  UiErrorState
} from '../ui/AppPrimitives.tsx';

interface MovingInfo {
  movingDate: string;
  currentAddress: string;
  destAddress: string;
  apartmentSize: string;
  occupants: number;
  movingMethod: string;
  truckBooking: string;
  budget: string;
  notes: string;
}

interface MovingBox {
  id: string;
  boxNumber: number;
  room: string;
  name: string;
  contents: string;
  priority: 'High' | 'Medium' | 'Low';
  fragile: boolean;
  isEssential: boolean;
  status: 'Not Started' | 'In Progress' | 'Packed' | 'Loaded' | 'Unloaded';
  notes: string;
}

interface MovingTask {
  id: string;
  milestone: string;
  task: string;
  daysBefore: number; // For backward scheduling
  done: boolean;
  isCustom: boolean;
}

interface ChecklistItem {
  id: string;
  item: string;
  done: boolean;
}

interface EssentialItem {
  id: string;
  item: string;
  category: string;
  done: boolean;
}

const STORAGE_KEY = 'calctools_apartment_moving_planner_v3';

const DEFAULT_MOVING_DATE = () => {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split('T')[0];
};

const DEFAULT_MOVING_INFO: MovingInfo = {
  movingDate: DEFAULT_MOVING_DATE(),
  currentAddress: '123 Main St, Apt 4B',
  destAddress: '456 Oak Avenue, Apt 201',
  apartmentSize: '2 Bedrooms',
  occupants: 2,
  movingMethod: 'Professional movers',
  truckBooking: '2026-06-15 09:00',
  budget: '1200',
  notes: 'Building elevator needs to be reserved 48 hours in advance.'
};

const INITIAL_BOXES: MovingBox[] = [
  { id: 'b1', boxNumber: 1, room: 'Kitchen', name: 'Everyday Cookware', contents: 'Pots, pans, cutting boards, spatulas', priority: 'High', fragile: false, isEssential: true, status: 'Packed', notes: 'Keep accessible' },
  { id: 'b2', boxNumber: 2, room: 'Kitchen', name: 'Fragile Glassware', contents: 'Wine glasses, coffee mugs, ceramic plates', priority: 'High', fragile: true, isEssential: false, status: 'In Progress', notes: 'Use extra bubble wrap' },
  { id: 'b3', boxNumber: 3, room: 'Bedroom', name: 'Bedding & Linens', contents: 'Pillows, bedsheets, duvet covers', priority: 'Medium', fragile: false, isEssential: true, status: 'Not Started', notes: '' },
  { id: 'b4', boxNumber: 4, room: 'Living Room', name: 'Electronics & Cables', contents: 'TV cables, Wi-Fi router, power strips, console', priority: 'High', fragile: true, isEssential: true, status: 'Not Started', notes: 'Label all power bricks' }
];

const STANDARD_TASKS_TEMPLATE: { milestone: string; task: string; daysBefore: number }[] = [
  { milestone: '4 Weeks Before', task: 'Confirm moving date and book professional movers or rental truck', daysBefore: 28 },
  { milestone: '4 Weeks Before', task: 'Start decluttering, donating, and selling unwanted clothing & furniture', daysBefore: 28 },
  { milestone: '4 Weeks Before', task: 'Order packing boxes, bubble wrap, packing paper, and heavy-duty tape', daysBefore: 28 },
  { milestone: '3 Weeks Before', task: 'Begin packing non-essential rooms (books, seasonal decor, guest items)', daysBefore: 21 },
  { milestone: '3 Weeks Before', task: 'Measure doorways and large furniture spaces at new apartment', daysBefore: 21 },
  { milestone: '2 Weeks Before', task: 'Notify utility providers (electric, gas, internet, water) to schedule transfer', daysBefore: 14 },
  { milestone: '2 Weeks Before', task: 'Submit USPS change of address and update bank, subscriptions, and IDs', daysBefore: 14 },
  { milestone: '1 Week Before', task: 'Pack remaining nonessential kitchen items and bathroom supplies', daysBefore: 7 },
  { milestone: '1 Week Before', task: 'Confirm parking access and elevator reservation with building management', daysBefore: 7 },
  { milestone: '2-3 Days Before', task: 'Defrost refrigerator, clean out perishables, and prepare cooler for moving day', daysBefore: 3 },
  { milestone: '1 Day Before', task: 'Pack personal Essentials Box (chargers, keys, meds, change of clothes)', daysBefore: 1 },
  { milestone: '1 Day Before', task: 'Charge all electronic devices and backup important computer files', daysBefore: 1 },
  { milestone: 'Moving Day', task: 'Do final walkthrough of old apartment, check meters, and lock all windows', daysBefore: 0 },
  { milestone: 'Moving Day', task: 'Supervise movers or truck loading and inspect inventory checklist', daysBefore: 0 },
  { milestone: 'After Moving', task: 'Unpack essentials box, assemble beds, and inspect belongings for transit damage', daysBefore: -2 }
];

const DEFAULT_MOVING_DAY_CHECKLIST: ChecklistItem[] = [
  { id: 'm1', item: 'Confirm movers or truck arrival time', done: false },
  { id: 'm2', item: 'Have cash/card ready for mover tips and final payment', done: false },
  { id: 'm3', item: 'Inspect all packed boxes before loading', done: false },
  { id: 'm4', item: 'Protect fragile items and delicate flooring', done: false },
  { id: 'm5', item: 'Check all closets, cabinets, and drawers in old apartment', done: false },
  { id: 'm6', item: 'Record utility meter readings (gas/electric/water)', done: false },
  { id: 'm7', item: 'Lock all windows and doors, turn off lights', done: false },
  { id: 'm8', item: 'Hand over keys to landlord or building manager', done: false },
  { id: 'm9', item: 'Verify safe arrival at new apartment destination', done: false },
  { id: 'm10', item: 'Inspect delivered boxes and furniture for any damage', done: false }
];

const DEFAULT_ESSENTIALS: EssentialItem[] = [
  { id: 'e1', item: 'Identification documents & passport', category: 'Documents', done: false },
  { id: 'e2', item: 'New apartment keys & garage openers', category: 'Keys', done: false },
  { id: 'e3', item: 'Wallet, credit cards & cash', category: 'Valuables', done: false },
  { id: 'e4', item: 'Smartphone & laptop chargers', category: 'Electronics', done: false },
  { id: 'e5', item: 'Essential prescription medications & first aid', category: 'Health', done: false },
  { id: 'e6', item: 'Toiletries (toothbrush, paste, soap, TP)', category: 'Bathroom', done: false },
  { id: 'e7', item: 'Change of clothes for 2-3 days & pajamas', category: 'Clothing', done: false },
  { id: 'e8', item: 'Bedsheets, blankets & pillows', category: 'Bedding', done: false },
  { id: 'e9', item: 'Basic cleaning supplies (paper towels, sponge, trash bags)', category: 'Cleaning', done: false },
  { id: 'e10', item: 'Coffee maker, mugs, snacks & bottled water', category: 'Kitchen', done: false }
];

const ROOM_OPTIONS = [
  'Kitchen',
  'Bedroom',
  'Bathroom',
  'Living Room',
  'Dining Room',
  'Office',
  'Storage',
  'Other'
];

export default function MovingPlannerCalculator() {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const baseId = useId();

  const [activeTab, setActiveTab] = useState<'summary' | 'details' | 'boxes' | 'timeline' | 'movingDay' | 'essentials'>('summary');

  const [movingInfo, setMovingInfo] = useState<MovingInfo>(DEFAULT_MOVING_INFO);
  const [boxes, setBoxes] = useState<MovingBox[]>(INITIAL_BOXES);
  const [tasks, setTasks] = useState<MovingTask[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(DEFAULT_MOVING_DAY_CHECKLIST);
  const [essentials, setEssentials] = useState<EssentialItem[]>(DEFAULT_ESSENTIALS);

  const [savedStatus, setSavedStatus] = useState(false);

  // Box Form State
  const [boxRoom, setBoxRoom] = useState('Kitchen');
  const [boxName, setBoxName] = useState('');
  const [boxContents, setBoxContents] = useState('');
  const [boxPriority, setBoxPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [boxFragile, setBoxFragile] = useState(false);
  const [boxEssential, setBoxEssential] = useState(false);
  const [boxNotes, setBoxNotes] = useState('');
  const [boxSearch, setBoxSearch] = useState('');
  const [boxRoomFilter, setBoxRoomFilter] = useState('All');
  const [editingBoxId, setEditingBoxId] = useState<string | null>(null);

  // Task Form State
  const [newTaskMilestone, setNewTaskMilestone] = useState('2 Weeks Before');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDays, setNewTaskDays] = useState(14);

  // Checklist / Essentials Form State
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [newEssentialItem, setNewEssentialItem] = useState('');
  const [newEssentialCat, setNewEssentialCat] = useState('General');

  // Initialize Tasks with calculated dates
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed) {
          if (parsed.movingInfo) setMovingInfo(parsed.movingInfo);
          if (Array.isArray(parsed.boxes)) setBoxes(parsed.boxes);
          if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
          if (Array.isArray(parsed.checklist)) setChecklist(parsed.checklist);
          if (Array.isArray(parsed.essentials)) setEssentials(parsed.essentials);
          return;
        }
      } catch {
        // Fallback to default
      }
    }
    // Generate initial tasks
    const initialTasks = STANDARD_TASKS_TEMPLATE.map((t, idx) => ({
      id: `task-${idx}`,
      milestone: t.milestone,
      task: t.task,
      daysBefore: t.daysBefore,
      done: idx === 0,
      isCustom: false
    }));
    setTasks(initialTasks);
  }, []);

  const handleSave = () => {
    const payload = { movingInfo, boxes, tasks, checklist, essentials };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    setSavedStatus(true);
    setTimeout(() => setSavedStatus(false), 2000);
  };

  const handleReset = () => {
    if (window.confirm(isEs ? '¿Restablecer todo el planificador de mudanza?' : 'Reset entire moving planner?')) {
      localStorage.removeItem(STORAGE_KEY);
      setMovingInfo(DEFAULT_MOVING_INFO);
      setBoxes(INITIAL_BOXES);
      setTasks(STANDARD_TASKS_TEMPLATE.map((t, idx) => ({
        id: `task-${idx}`,
        milestone: t.milestone,
        task: t.task,
        daysBefore: t.daysBefore,
        done: false,
        isCustom: false
      })));
      setChecklist(DEFAULT_MOVING_DAY_CHECKLIST);
      setEssentials(DEFAULT_ESSENTIALS);
    }
  };

  // Calculate dynamic task due dates based on movingDate
  const tasksWithDates = useMemo(() => {
    const movingTime = new Date(movingInfo.movingDate).getTime();
    return tasks.map((t) => {
      const dueDateMs = movingTime - t.daysBefore * 24 * 60 * 60 * 1000;
      const dueDateStr = new Date(dueDateMs).toISOString().split('T')[0];
      const todayStr = new Date().toISOString().split('T')[0];
      const isOverdue = !t.done && dueDateStr < todayStr;
      return { ...t, dueDateStr, isOverdue };
    });
  }, [tasks, movingInfo.movingDate]);

  // Days remaining calculation
  const daysRemaining = useMemo(() => {
    const now = new Date().getTime();
    const move = new Date(movingInfo.movingDate).getTime();
    const diff = Math.ceil((move - now) / (1000 * 60 * 60 * 24));
    return diff >= 0 ? diff : 0;
  }, [movingInfo.movingDate]);

  // Box management actions
  const handleAddBox = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boxName.trim()) return;
    const nextNum = boxes.length > 0 ? Math.max(...boxes.map((b) => b.boxNumber)) + 1 : 1;
    const newBox: MovingBox = {
      id: `box-${Date.now()}`,
      boxNumber: nextNum,
      room: boxRoom,
      name: boxName.trim(),
      contents: boxContents.trim(),
      priority: boxPriority,
      fragile: boxFragile,
      isEssential: boxEssential,
      status: 'Not Started',
      notes: boxNotes.trim()
    };
    setBoxes([...boxes, newBox]);
    setBoxName('');
    setBoxContents('');
    setBoxNotes('');
    setBoxFragile(false);
    setBoxEssential(false);
  };

  const handleDeleteBox = (id: string) => {
    setBoxes(boxes.filter((b) => b.id !== id));
  };

  const handleUpdateBoxStatus = (id: string, status: MovingBox['status']) => {
    setBoxes(boxes.map((b) => (b.id === id ? { ...b, status } : b)));
  };

  // Filtered boxes
  const filteredBoxes = useMemo(() => {
    return boxes.filter((b) => {
      const matchesSearch =
        b.name.toLowerCase().includes(boxSearch.toLowerCase()) ||
        b.contents.toLowerCase().includes(boxSearch.toLowerCase()) ||
        b.room.toLowerCase().includes(boxSearch.toLowerCase()) ||
        String(b.boxNumber).includes(boxSearch);
      const matchesRoom = boxRoomFilter === 'All' || b.room === boxRoomFilter;
      return matchesSearch && matchesRoom;
    });
  }, [boxes, boxSearch, boxRoomFilter]);

  // Add Task Action
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const newTask: MovingTask = {
      id: `task-${Date.now()}`,
      milestone: newTaskMilestone,
      task: newTaskTitle.trim(),
      daysBefore: newTaskDays,
      done: false,
      isCustom: true
    };
    setTasks([...tasks, newTask]);
    setNewTaskTitle('');
  };

  const toggleTaskDone = (id: string) => {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const handleDeleteTask = (id: string) => {
    setTasks(tasks.filter((t) => t.id !== id));
  };

  // Checklist Actions
  const toggleChecklistItem = (id: string) => {
    setChecklist(checklist.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    setChecklist([...checklist, { id: `check-${Date.now()}`, item: newChecklistItem.trim(), done: false }]);
    setNewChecklistItem('');
  };

  // Essentials Actions
  const toggleEssentialItem = (id: string) => {
    setEssentials(essentials.map((e) => (e.id === id ? { ...e, done: !e.done } : e)));
  };

  const handleAddEssentialItem = () => {
    if (!newEssentialItem.trim()) return;
    setEssentials([...essentials, { id: `ess-${Date.now()}`, item: newEssentialItem.trim(), category: newEssentialCat, done: false }]);
    setNewEssentialItem('');
  };

  // Summary Metrics
  const totalBoxesCount = boxes.length;
  const packedBoxesCount = boxes.filter((b) => b.status === 'Packed' || b.status === 'Loaded' || b.status === 'Unloaded').length;
  const packingPercent = totalBoxesCount > 0 ? Math.round((packedBoxesCount / totalBoxesCount) * 100) : 0;

  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.done).length;
  const overdueTasksCount = tasksWithDates.filter((t) => t.isOverdue).length;

  const checklistCompleted = checklist.filter((c) => c.done).length;
  const checklistPercent = checklist.length > 0 ? Math.round((checklistCompleted / checklist.length) * 100) : 0;

  const handleExportCSV = () => {
    const headers = 'Box #,Room,Name,Contents,Priority,Fragile,Essential,Status,Notes\n';
    const rows = boxes
      .map((b) => `"${b.boxNumber}","${b.room}","${b.name}","${b.contents}","${b.priority}","${b.fragile}","${b.isEssential}","${b.status}","${b.notes}"`)
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moving-boxes-inventory-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Workspace Header / Toolbar */}
      <div className="ui-panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white dark:from-blue-950/20 dark:via-slate-900 dark:to-slate-900 border border-blue-100 dark:border-blue-900/30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-text-primary truncate">
              {isEs ? 'Planificador de Mudanza y Cajas' : 'Apartment Moving Day & Packing Box Timeline Planner'}
            </h2>
            <p className="text-xs text-text-secondary truncate">
              {isEs
                ? 'Gestiona tu inventario de cajas, cronograma automático, día de mudanza y esenciales'
                : 'Comprehensive relocation workspace for box inventory, 8-week timeline & moving day'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedStatus && (
            <UiStatusLabel tone="success">
              {isEs ? 'Guardado' : 'Saved'}
            </UiStatusLabel>
          )}
          <UiButton variant="primary" size="sm" onClick={handleSave}>
            <Save className="w-3.5 h-3.5" />
            <span>{savedStatus ? (isEs ? '¡Guardado!' : 'Saved!') : (isEs ? 'Guardar' : 'Save')}</span>
          </UiButton>
          <UiButton variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </UiButton>
          <PrintResultButton size="sm" />
          <UiButton variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEs ? 'Restaurar' : 'Reset'}</span>
          </UiButton>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-1.5 p-1 rounded-xl bg-surface-secondary/80 border border-border-subtle">
        {[
          { id: 'summary', label: isEs ? 'Resumen' : 'Dashboard' },
          { id: 'details', label: isEs ? 'Detalles de Mudanza' : 'Moving Details' },
          { id: 'boxes', label: isEs ? `Cajas (${totalBoxesCount})` : `Boxes (${totalBoxesCount})` },
          { id: 'timeline', label: isEs ? `Cronograma (${totalTasksCount})` : `Timeline (${totalTasksCount})` },
          { id: 'movingDay', label: isEs ? 'Día de Mudanza' : 'Moving Day' },
          { id: 'essentials', label: isEs ? 'Caja Esenciales' : 'Essentials Box' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary hover:bg-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB CONTENT: SUMMARY DASHBOARD */}
      {activeTab === 'summary' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ToolMetricTile
              label={isEs ? 'Días Restantes' : 'Days Until Moving'}
              value={String(daysRemaining)}
              hint={movingInfo.movingDate ? `Fecha: ${movingInfo.movingDate}` : 'Sin fecha definida'}
              accent
            />
            <ToolMetricTile
              label={isEs ? 'Progreso de Cajas' : 'Boxes Packed'}
              value={`${packingPercent}%`}
              hint={`${packedBoxesCount} de ${totalBoxesCount} cajas listas`}
            />
            <ToolMetricTile
              label={isEs ? 'Tareas Completadas' : 'Completed Tasks'}
              value={`${completedTasksCount}/${totalTasksCount}`}
              hint={overdueTasksCount > 0 ? `${overdueTasksCount} tareas vencidas` : 'Todo al día'}
            />
            <ToolMetricTile
              label={isEs ? 'Día de Mudanza' : 'Moving Day Progress'}
              value={`${checklistPercent}%`}
              hint={`${checklistCompleted} de ${checklist.length} ítems`}
            />
          </div>

          {/* Detailed Progress Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="ui-panel p-5 space-y-3">
              <h3 className="text-sm font-bold text-text-primary flex items-center justify-between">
                <span>{isEs ? 'Estado de Empaque' : 'Packing Status'}</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">{packingPercent}%</span>
              </h3>
              <div className="w-full h-3 rounded-full bg-surface-secondary overflow-hidden">
                <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${packingPercent}%` }} />
              </div>
              <div className="flex justify-between text-xs text-text-secondary pt-1">
                <span>{packedBoxesCount} {isEs ? 'empacadas' : 'packed'}</span>
                <span>{totalBoxesCount - packedBoxesCount} {isEs ? 'pendientes' : 'remaining'}</span>
              </div>
            </div>

            <div className="ui-panel p-5 space-y-3">
              <h3 className="text-sm font-bold text-text-primary flex items-center justify-between">
                <span>{isEs ? 'Progreso del Cronograma' : 'Timeline Progress'}</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  {totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0}%
                </span>
              </h3>
              <div className="w-full h-3 rounded-full bg-surface-secondary overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${totalTasksCount > 0 ? (completedTasksCount / totalTasksCount) * 100 : 0}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-text-secondary pt-1">
                <span>{completedTasksCount} {isEs ? 'completadas' : 'completed'}</span>
                {overdueTasksCount > 0 ? (
                  <span className="text-status-error font-semibold">{overdueTasksCount} {isEs ? 'vencidas' : 'overdue'}</span>
                ) : (
                  <span>{totalTasksCount - completedTasksCount} {isEs ? 'pendientes' : 'remaining'}</span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Overview Panel */}
          <div className="ui-panel p-6 space-y-4">
            <h3 className="text-sm font-bold text-text-primary">
              {isEs ? 'Información Clave de la Mudanza' : 'Moving Overview'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-subtle space-y-1">
                <span className="text-text-secondary font-medium block">{isEs ? 'Fecha de Mudanza' : 'Moving Date'}</span>
                <span className="text-sm font-bold text-text-primary">{movingInfo.movingDate || 'N/A'}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-subtle space-y-1">
                <span className="text-text-secondary font-medium block">{isEs ? 'Método de Mudanza' : 'Moving Method'}</span>
                <span className="text-sm font-bold text-text-primary">{movingInfo.movingMethod}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-subtle space-y-1">
                <span className="text-text-secondary font-medium block">{isEs ? 'Tamaño del Apartamento' : 'Apartment Size'}</span>
                <span className="text-sm font-bold text-text-primary">{movingInfo.apartmentSize}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: MOVING DETAILS */}
      {activeTab === 'details' && (
        <section className="ui-panel p-6 space-y-5 animate-fadeIn">
          <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
            <Home className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-text-primary">
              {isEs ? 'Detalles de la Mudanza y Destino' : 'Moving Information & Addresses'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ToolFieldGroup label={isEs ? 'Fecha de Mudanza' : 'Moving Date'} htmlFor={`${baseId}-date`}>
              <UiInput
                id={`${baseId}-date`}
                type="date"
                value={movingInfo.movingDate}
                onChange={(e) => setMovingInfo({ ...movingInfo, movingDate: e.target.value })}
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Tamaño del Apartamento' : 'Apartment Size'} htmlFor={`${baseId}-size`}>
              <UiSelect
                id={`${baseId}-size`}
                value={movingInfo.apartmentSize}
                onChange={(e) => setMovingInfo({ ...movingInfo, apartmentSize: e.target.value })}
              >
                <option value="Studio">Studio / Efficiency</option>
                <option value="1 Bedroom">1 Bedroom Apartment</option>
                <option value="2 Bedrooms">2 Bedrooms Apartment</option>
                <option value="3 Bedrooms">3 Bedrooms Apartment</option>
                <option value="4+ Bedrooms">4+ Bedrooms / House</option>
              </UiSelect>
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Dirección Actual (Origen)' : 'Current Address'} htmlFor={`${baseId}-curr`}>
              <UiInput
                id={`${baseId}-curr`}
                type="text"
                value={movingInfo.currentAddress}
                onChange={(e) => setMovingInfo({ ...movingInfo, currentAddress: e.target.value })}
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Dirección de Destino (Nuevo Depto)' : 'Destination Address'} htmlFor={`${baseId}-dest`}>
              <UiInput
                id={`${baseId}-dest`}
                type="text"
                value={movingInfo.destAddress}
                onChange={(e) => setMovingInfo({ ...movingInfo, destAddress: e.target.value })}
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Método de Mudanza' : 'Moving Method'} htmlFor={`${baseId}-method`}>
              <UiSelect
                id={`${baseId}-method`}
                value={movingInfo.movingMethod}
                onChange={(e) => setMovingInfo({ ...movingInfo, movingMethod: e.target.value })}
              >
                <option value="Professional movers">Professional Movers</option>
                <option value="Rental truck">Rental Truck (U-Haul, etc.)</option>
                <option value="Personal vehicle">Personal Vehicle</option>
                <option value="Other">Other / Hybrid</option>
              </UiSelect>
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Reserva de Camión / Elevador (Fecha/Hora)' : 'Truck/Elevator Reservation'} htmlFor={`${baseId}-book`}>
              <UiInput
                id={`${baseId}-book`}
                type="text"
                value={movingInfo.truckBooking}
                onChange={(e) => setMovingInfo({ ...movingInfo, truckBooking: e.target.value })}
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Presupuesto Estimado ($)' : 'Estimated Budget ($)'} htmlFor={`${baseId}-budget`}>
              <UiInput
                id={`${baseId}-budget`}
                type="text"
                value={movingInfo.budget}
                onChange={(e) => setMovingInfo({ ...movingInfo, budget: e.target.value })}
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Número de Ocupantes' : 'Number of Occupants'} htmlFor={`${baseId}-occ`}>
              <UiInput
                id={`${baseId}-occ`}
                type="number"
                value={movingInfo.occupants}
                onChange={(e) => setMovingInfo({ ...movingInfo, occupants: Number(e.target.value) })}
              />
            </ToolFieldGroup>
          </div>

          <ToolFieldGroup label={isEs ? 'Notas Adicionales de la Mudanza' : 'Additional Moving Notes'} htmlFor={`${baseId}-notes`}>
            <textarea
              id={`${baseId}-notes`}
              rows={3}
              className="ui-input w-full py-2 text-xs"
              value={movingInfo.notes}
              onChange={(e) => setMovingInfo({ ...movingInfo, notes: e.target.value })}
            />
          </ToolFieldGroup>
        </section>
      )}

      {/* TAB CONTENT: PACKING BOX MANAGER */}
      {activeTab === 'boxes' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Add Box Form */}
          <form onSubmit={handleAddBox} className="ui-panel p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
              <Box className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-text-primary">
                {isEs ? 'Crear y Registrar Nueva Caja' : 'Add New Packing Box'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <ToolFieldGroup label={isEs ? 'Habitación' : 'Room Assignment'} htmlFor={`${baseId}-room`}>
                <UiSelect
                  id={`${baseId}-room`}
                  value={boxRoom}
                  onChange={(e) => setBoxRoom(e.target.value)}
                >
                  {ROOM_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </UiSelect>
              </ToolFieldGroup>

              <ToolFieldGroup label={isEs ? 'Nombre de la Caja' : 'Box Name / Title'} htmlFor={`${baseId}-bname`}>
                <UiInput
                  id={`${baseId}-bname`}
                  type="text"
                  placeholder={isEs ? 'Ej. Ropa de Invierno' : 'e.g. Winter Clothes'}
                  value={boxName}
                  onChange={(e) => setBoxName(e.target.value)}
                />
              </ToolFieldGroup>

              <ToolFieldGroup label={isEs ? 'Contenido' : 'Contents Description'} htmlFor={`${baseId}-bcont`}>
                <UiInput
                  id={`${baseId}-bcont`}
                  type="text"
                  placeholder={isEs ? 'Ej. Chamarras, suéteres' : 'e.g. Jackets, sweaters'}
                  value={boxContents}
                  onChange={(e) => setBoxContents(e.target.value)}
                />
              </ToolFieldGroup>

              <ToolFieldGroup label={isEs ? 'Prioridad' : 'Priority'} htmlFor={`${baseId}-bpri`}>
                <UiSelect
                  id={`${baseId}-bpri`}
                  value={boxPriority}
                  onChange={(e) => setBoxPriority(e.target.value as any)}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </UiSelect>
              </ToolFieldGroup>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={boxFragile}
                    onChange={(e) => setBoxFragile(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-text-primary">{isEs ? 'Frágil' : 'Fragile ⚠️'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={boxEssential}
                    onChange={(e) => setBoxEssential(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-text-primary">{isEs ? 'Esencial / Primer Día' : 'Open First / Essential'}</span>
                </label>
              </div>

              <UiButton variant="primary" type="submit">
                <Plus className="w-4 h-4" />
                <span>{isEs ? 'Agregar Caja' : 'Add Box'}</span>
              </UiButton>
            </div>
          </form>

          {/* Box Search & Filters */}
          <div className="ui-panel p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={isEs ? 'Buscar cajas por nombre o contenido...' : 'Search boxes by name, contents, or #...'}
                value={boxSearch}
                onChange={(e) => setBoxSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-border-main bg-surface text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-text-secondary" />
              <select
                aria-label={isEs ? 'Filtrar por habitación' : 'Filter by room'}
                value={boxRoomFilter}
                onChange={(e) => setBoxRoomFilter(e.target.value)}
                className="ui-select py-1.5 text-xs"
              >
                <option value="All">{isEs ? 'Todas las Habitaciones' : 'All Rooms'}</option>
                {ROOM_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Box Inventory Grid / List */}
          <div className="ui-panel p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-bold text-text-primary pb-3 border-b border-border-subtle">
              {isEs ? `Inventario de Cajas (${filteredBoxes.length})` : `Box Inventory (${filteredBoxes.length})`}
            </h3>

            {filteredBoxes.length === 0 ? (
              <UiEmptyState
                title={isEs ? 'No se encontraron cajas' : 'No boxes found'}
                description={isEs ? 'Intenta ajustar los filtros de búsqueda o agrega una nueva caja.' : 'Try adjusting your search filters or add a new packing box.'}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredBoxes.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-border-main bg-surface hover:border-blue-500/50 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-mono font-bold text-xs">
                          #{b.boxNumber}
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-text-primary">{b.name}</h4>
                          <span className="text-[11px] text-text-secondary font-medium">{b.room}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {b.fragile && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200">
                            Fragile
                          </span>
                        )}
                        {b.isEssential && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200">
                            Essential
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-text-secondary line-clamp-2">
                      {b.contents || (isEs ? 'Sin descripción de contenido' : 'No contents specified')}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
                      <select
                        aria-label={isEs ? 'Estado de la caja' : 'Box status'}
                        value={b.status}
                        onChange={(e) => handleUpdateBoxStatus(b.id, e.target.value as any)}
                        className="ui-select py-1 text-[11px] font-semibold"
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Packed">Packed</option>
                        <option value="Loaded">Loaded</option>
                        <option value="Unloaded">Unloaded</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDeleteBox(b.id)}
                        aria-label={isEs ? 'Eliminar caja' : 'Delete box'}
                        className="p-1 text-text-tertiary hover:text-status-error transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: AUTOMATIC TIMELINE */}
      {activeTab === 'timeline' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Add Custom Task Form */}
          <form onSubmit={handleAddTask} className="ui-panel p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-text-primary">
                {isEs ? 'Agregar Tarea al Cronograma' : 'Add Custom Timeline Task'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <ToolFieldGroup label={isEs ? 'Hito / Fase' : 'Milestone'} htmlFor={`${baseId}-tmil`}>
                  <UiSelect
                    id={`${baseId}-tmil`}
                    value={newTaskMilestone}
                    onChange={(e) => setNewTaskMilestone(e.target.value)}
                  >
                    <option value="4 Weeks Before">4 Weeks Before</option>
                    <option value="3 Weeks Before">3 Weeks Before</option>
                    <option value="2 Weeks Before">2 Weeks Before</option>
                    <option value="1 Week Before">1 Week Before</option>
                    <option value="2-3 Days Before">2-3 Days Before</option>
                    <option value="1 Day Before">1 Day Before</option>
                    <option value="Moving Day">Moving Day</option>
                    <option value="After Moving">After Moving</option>
                  </UiSelect>
                </ToolFieldGroup>
              </div>

              <div className="sm:col-span-6">
                <ToolFieldGroup label={isEs ? 'Descripción de la Tarea' : 'Task Title'} htmlFor={`${baseId}-ttitle`}>
                  <UiInput
                    id={`${baseId}-ttitle`}
                    type="text"
                    placeholder={isEs ? 'Ej. Desconectar lavadora' : 'e.g. Disconnect washing machine hoses'}
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                </ToolFieldGroup>
              </div>

              <div className="sm:col-span-2">
                <UiButton variant="primary" type="submit" className="w-full">
                  <Plus className="w-4 h-4" />
                  <span>{isEs ? 'Agregar' : 'Add'}</span>
                </UiButton>
              </div>
            </div>
          </form>

          {/* Timeline Tasks List */}
          <div className="ui-panel p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-bold text-text-primary pb-3 border-b border-border-subtle">
              {isEs ? 'Cronograma de Tareas Programadas' : 'Scheduled Moving Timeline'}
            </h3>

            <div className="space-y-2.5">
              {tasksWithDates.map((t) => (
                <div
                  key={t.id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                    t.done
                      ? 'bg-surface-secondary/40 border-border-subtle opacity-75'
                      : t.isOverdue
                      ? 'bg-status-error-bg/20 border-status-error/40'
                      : 'bg-surface border-border-main'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <UiCheckbox
                      label=""
                      aria-label={`Toggle ${t.task}`}
                      checked={t.done}
                      onChange={() => toggleTaskDone(t.id)}
                    />
                    <div className="min-w-0">
                      <span className={`text-xs font-semibold block truncate ${t.done ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                        {t.task}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span className="text-blue-600 dark:text-blue-400 font-bold">{t.milestone}</span>
                        <span className="text-text-tertiary">Due: {t.dueDateStr}</span>
                        {t.isOverdue && !t.done && (
                          <span className="px-1.5 py-0.2 rounded bg-status-error text-white text-[10px] font-bold">OVERDUE</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      aria-label={isEs ? 'Eliminar tarea' : 'Delete task'}
                      className="p-1.5 text-text-tertiary hover:text-status-error transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: MOVING DAY CHECKLIST */}
      {activeTab === 'movingDay' && (
        <section className="ui-panel p-6 space-y-5 animate-fadeIn">
          <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
            <CheckSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-text-primary">
              {isEs ? 'Lista de Verificación para el Día de la Mudanza' : 'Moving Day Execution Checklist'}
            </h3>
          </div>

          <div className="flex gap-2">
            <UiInput
              type="text"
              placeholder={isEs ? 'Agregar ítem al día de mudanza...' : 'Add moving day checklist item...'}
              value={newChecklistItem}
              onChange={(e) => setNewChecklistItem(e.target.value)}
            />
            <UiButton variant="primary" onClick={handleAddChecklistItem}>
              <Plus className="w-4 h-4" />
              <span>{isEs ? 'Agregar' : 'Add'}</span>
            </UiButton>
          </div>

          <div className="space-y-2.5 pt-2">
            {checklist.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-colors ${
                  c.done ? 'bg-surface-secondary/40 border-border-subtle opacity-75' : 'bg-surface border-border-main'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UiCheckbox
                    label=""
                    checked={c.done}
                    onChange={() => toggleChecklistItem(c.id)}
                  />
                  <span className={`text-xs font-semibold ${c.done ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                    {c.item}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setChecklist(checklist.filter((item) => item.id !== c.id))}
                  className="p-1 text-text-tertiary hover:text-status-error cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB CONTENT: ESSENTIALS BOX */}
      {activeTab === 'essentials' && (
        <section className="ui-panel p-6 space-y-5 animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <Coffee className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold text-text-primary">
                {isEs ? 'Caja de Esenciales (Primer Día)' : 'Essentials "Open First" Box'}
              </h3>
            </div>
            <span className="text-xs text-text-secondary font-medium">
              {essentials.filter((e) => e.done).length} / {essentials.length} {isEs ? 'listos' : 'packed'}
            </span>
          </div>

          <div className="flex gap-2">
            <UiInput
              type="text"
              placeholder={isEs ? 'Agregar artículo esencial...' : 'Add essential item...'}
              value={newEssentialItem}
              onChange={(e) => setNewEssentialItem(e.target.value)}
            />
            <UiButton variant="primary" onClick={handleAddEssentialItem}>
              <Plus className="w-4 h-4" />
              <span>{isEs ? 'Agregar' : 'Add'}</span>
            </UiButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {essentials.map((e) => (
              <div
                key={e.id}
                className={`flex items-center justify-between p-3.5 rounded-xl border transition-colors ${
                  e.done ? 'bg-surface-secondary/40 border-border-subtle opacity-75' : 'bg-surface border-border-main'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UiCheckbox
                    label=""
                    checked={e.done}
                    onChange={() => toggleEssentialItem(e.id)}
                  />
                  <div className="min-w-0">
                    <span className={`text-xs font-semibold block truncate ${e.done ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                      {e.item}
                    </span>
                    <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">{e.category}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEssentials(essentials.filter((item) => item.id !== e.id))}
                  className="p-1 text-text-tertiary hover:text-status-error cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

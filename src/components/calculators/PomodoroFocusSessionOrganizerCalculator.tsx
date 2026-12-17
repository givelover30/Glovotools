import { useState, useEffect, useRef, useId, useMemo, useCallback } from 'react';
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Plus,
  Trash2,
  BarChart2,
  ListTodo,
  Target,
  Settings as SettingsIcon,
  Flame,
  Calendar,
  Download,
  Upload,
  FolderKanban
} from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { ToolMetricTile, ToolFieldGroup } from '../calculator/ToolWorkspacePrimitives.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';
import {
  UiButton,
  UiInput,
  UiSelect,
  UiEmptyState,
  UiErrorState
} from '../ui/AppPrimitives.tsx';

export type PomodoroCategory = 'Work' | 'Study' | 'Personal' | 'Health' | 'Projects' | 'Other';
export type PomodoroPriority = 'Low' | 'Medium' | 'High';
export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';
export type DashboardTab = 'overview' | 'timer' | 'tasks' | 'reports' | 'goals' | 'settings';

export interface PomodoroTask {
  id: string;
  title: string;
  category: PomodoroCategory;
  priority: PomodoroPriority;
  estimatedPomodoros: number;
  completedPomodoros: number;
  done: boolean;
  createdAt: string;
}

export interface PomodoroSession {
  id: string;
  taskId?: string;
  type: TimerMode;
  durationMinutes: number;
  timestamp: string; // ISO string
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoTransition: boolean;
  soundEnabled: boolean;
  dailyFocusGoalMinutes: number;
  weeklyFocusGoalMinutes: number;
  dailySessionGoal: number;
  dailyTaskGoal: number;
  weekStart: 'mon' | 'sun';
}

const STORAGE_KEY = 'glovotools_pomodoro_dashboard_v1';

const INITIAL_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoTransition: false,
  soundEnabled: true,
  dailyFocusGoalMinutes: 120,
  weeklyFocusGoalMinutes: 600,
  dailySessionGoal: 8,
  dailyTaskGoal: 5,
  weekStart: 'mon'
};

const INITIAL_TASKS: PomodoroTask[] = [
  { id: '1', title: 'Complete Q4 Financial Modeling Report', category: 'Work', priority: 'High', estimatedPomodoros: 4, completedPomodoros: 2, done: false, createdAt: new Date().toISOString() },
  { id: '2', title: 'Study Advanced TypeScript Generics', category: 'Study', priority: 'Medium', estimatedPomodoros: 3, completedPomodoros: 3, done: true, createdAt: new Date().toISOString() },
  { id: '3', title: 'Daily Workout & Stretching Routine', category: 'Health', priority: 'Medium', estimatedPomodoros: 2, completedPomodoros: 1, done: false, createdAt: new Date().toISOString() },
  { id: '4', title: 'Design Mobile App Wireframes', category: 'Projects', priority: 'High', estimatedPomodoros: 5, completedPomodoros: 0, done: false, createdAt: new Date().toISOString() }
];

export default function PomodoroFocusSessionOrganizerCalculator() {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const baseId = useId();

  // Active Tab
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  // Load / Save State
  const [settings, setSettings] = useState<PomodoroSettings>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_settings`);
      if (saved) return { ...INITIAL_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_SETTINGS;
  });

  const [tasks, setTasks] = useState<PomodoroTask[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_tasks`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return INITIAL_TASKS;
  });

  const [sessions, setSessions] = useState<PomodoroSession[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_sessions`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: 's1', type: 'focus', durationMinutes: 25, timestamp: new Date(Date.now() - 3600000 * 2).toISOString() },
      { id: 's2', type: 'focus', durationMinutes: 25, timestamp: new Date(Date.now() - 3600000).toISOString() },
      { id: 's3', type: 'focus', durationMinutes: 25, timestamp: new Date().toISOString() }
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_settings`, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_tasks`, JSON.stringify(tasks));
    } catch {}
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_sessions`, JSON.stringify(sessions));
    } catch {}
  }, [sessions]);

  // Timer State
  const [timerMode, setTimerMode] = useState<TimerMode>('focus');
  const [timerStatus, setTimerStatus] = useState<'idle' | 'running' | 'paused' | 'completed'>('idle');
  const [secondsLeft, setSecondsLeft] = useState<number>(settings.focusMinutes * 60);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [completedFocusCountToday, setCompletedFocusCountToday] = useState<number>(3);

  const targetTimestampRef = useRef<number | null>(null);
  const timerRef = useRef<any>(null);

  // Task creation form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<PomodoroCategory>('Work');
  const [newTaskPriority, setNewTaskPriority] = useState<PomodoroPriority>('Medium');
  const [newTaskEst, setNewTaskEst] = useState('4');
  const [taskError, setTaskError] = useState('');

  // Sync timer mode duration when settings change and timer is idle
  useEffect(() => {
    if (timerStatus === 'idle') {
      if (timerMode === 'focus') setSecondsLeft(settings.focusMinutes * 60);
      else if (timerMode === 'shortBreak') setSecondsLeft(settings.shortBreakMinutes * 60);
      else if (timerMode === 'longBreak') setSecondsLeft(settings.longBreakMinutes * 60);
    }
  }, [settings, timerMode, timerStatus]);

  // Timestamp-based precise timer loop
  const handleSessionComplete = useCallback(() => {
    setTimerStatus('completed');
    if (settings.soundEnabled && typeof window !== 'undefined') {
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.play().catch(() => {});
      } catch {}
    }

    const duration =
      timerMode === 'focus'
        ? settings.focusMinutes
        : timerMode === 'shortBreak'
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes;

    const newSession: PomodoroSession = {
      id: Date.now().toString(),
      taskId: activeTaskId || undefined,
      type: timerMode,
      durationMinutes: duration,
      timestamp: new Date().toISOString()
    };
    setSessions((prev) => [newSession, ...prev]);

    if (timerMode === 'focus') {
      const nextCount = completedFocusCountToday + 1;
      setCompletedFocusCountToday(nextCount);

      if (activeTaskId) {
        setTasks((prev) =>
          prev.map((t) => (t.id === activeTaskId ? { ...t, completedPomodoros: t.completedPomodoros + 1 } : t))
        );
      }

      const isLong = nextCount % settings.longBreakInterval === 0;
      const nextMode = isLong ? 'longBreak' : 'shortBreak';
      const nextSecs = (isLong ? settings.longBreakMinutes : settings.shortBreakMinutes) * 60;

      if (settings.autoTransition) {
        setTimerMode(nextMode);
        setSecondsLeft(nextSecs);
        setTimerStatus('running');
        targetTimestampRef.current = Date.now() + nextSecs * 1000;
      } else {
        setTimerMode(nextMode);
        setSecondsLeft(nextSecs);
        setTimerStatus('idle');
      }
    } else {
      const nextSecs = settings.focusMinutes * 60;
      if (settings.autoTransition) {
        setTimerMode('focus');
        setSecondsLeft(nextSecs);
        setTimerStatus('running');
        targetTimestampRef.current = Date.now() + nextSecs * 1000;
      } else {
        setTimerMode('focus');
        setSecondsLeft(nextSecs);
        setTimerStatus('idle');
      }
    }
  }, [timerMode, settings, activeTaskId, completedFocusCountToday]);

  useEffect(() => {
    if (timerStatus === 'running') {
      if (!targetTimestampRef.current) {
        targetTimestampRef.current = Date.now() + secondsLeft * 1000;
      }

      timerRef.current = setInterval(() => {
        const now = Date.now();
        const diff = Math.round((targetTimestampRef.current! - now) / 1000);
        if (diff <= 0) {
          clearInterval(timerRef.current);
          setSecondsLeft(0);
          handleSessionComplete();
        } else {
          setSecondsLeft(diff);
        }
      }, 250);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerStatus, handleSessionComplete]);

  const startTimer = () => {
    setTimerStatus('running');
    targetTimestampRef.current = Date.now() + secondsLeft * 1000;
  };

  const pauseTimer = () => {
    setTimerStatus('paused');
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const resumeTimer = () => {
    setTimerStatus('running');
    targetTimestampRef.current = Date.now() + secondsLeft * 1000;
  };

  const resetTimer = () => {
    setTimerStatus('idle');
    if (timerRef.current) clearInterval(timerRef.current);
    const secs =
      timerMode === 'focus'
        ? settings.focusMinutes * 60
        : timerMode === 'shortBreak'
        ? settings.shortBreakMinutes * 60
        : settings.longBreakMinutes * 60;
    setSecondsLeft(secs);
    targetTimestampRef.current = null;
  };

  const skipTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerStatus('idle');
    if (timerMode === 'focus') {
      setTimerMode('shortBreak');
      setSecondsLeft(settings.shortBreakMinutes * 60);
    } else {
      setTimerMode('focus');
      setSecondsLeft(settings.focusMinutes * 60);
    }
    targetTimestampRef.current = null;
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Task actions
  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) {
      setTaskError(isEs ? 'Ingresa el título de la tarea.' : 'Please enter a task title.');
      return;
    }
    setTaskError('');
    const newT: PomodoroTask = {
      id: Date.now().toString(),
      title: trimmed,
      category: newTaskCategory,
      priority: newTaskPriority,
      estimatedPomodoros: Math.max(1, Number(newTaskEst) || 4),
      completedPomodoros: 0,
      done: false,
      createdAt: new Date().toISOString()
    };
    setTasks((prev) => [newT, ...prev]);
    setNewTaskTitle('');
  };

  // Statistics Calculations
  const todayIso = new Date().toISOString().split('T')[0];
  const todayFocusSessions = sessions.filter((s) => s.type === 'focus' && s.timestamp.startsWith(todayIso));
  const totalFocusMinutesToday = todayFocusSessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const completedTasksCount = tasks.filter((t) => t.done).length;
  const totalTasksCount = tasks.length;
  const dailyCompletionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  // Category breakdown
  const categoryFocusMap = useMemo(() => {
    const map = new Map<PomodoroCategory, number>();
    for (const s of sessions.filter((x) => x.type === 'focus')) {
      const task = tasks.find((t) => t.id === s.taskId);
      const cat = task ? task.category : 'Work';
      map.set(cat, (map.get(cat) || 0) + s.durationMinutes);
    }
    return map;
  }, [sessions, tasks]);

  const handleExportJson = () => {
    const payload = { settings, tasks, sessions };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pomodoro_focus_dashboard.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result as string);
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
          if (Array.isArray(parsed.sessions)) setSessions(parsed.sessions);
          if (parsed.settings) setSettings((prev) => ({ ...prev, ...parsed.settings }));
          alert(isEs ? '¡Datos importados exitosamente!' : 'Data imported successfully!');
        }
      } catch {
        alert(isEs ? 'Archivo JSON no válido.' : 'Invalid JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 animate-fadeIn text-text-primary bg-surface p-4 sm:p-6 rounded-2xl border border-border-main transition-colors">
      {/* Header & Navigation Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border-subtle pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent-light text-accent flex items-center justify-center shrink-0 border border-accent/30">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-text-primary tracking-tight">
              {isEs ? 'Sesión de Enfoque Pomodoro y Organizador de Tareas' : 'Pomodoro Focus Session & Task Organizer'}
            </h2>
            <p className="text-xs text-text-secondary">
              {isEs ? 'Gestión avanzada de tiempo, ciclos de trabajo y productividad' : 'Advanced time management, focus cycles, and task productivity dashboard'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer">
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary hover:bg-surface-hover text-text-secondary border border-border-main transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{isEs ? 'Importar' : 'Import'}</span>
            </span>
          </label>
          <UiButton variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5" />
            <span>{isEs ? 'Exportar' : 'Export'}</span>
          </UiButton>
          <PrintResultButton size="sm" />
          <UiButton
            variant="ghost"
            size="sm"
            onClick={() => {
              setTasks(INITIAL_TASKS);
              setSessions([]);
              setSettings(INITIAL_SETTINGS);
            }}
            className="text-text-tertiary hover:text-text-primary"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEs ? 'Restaurar' : 'Reset'}</span>
          </UiButton>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border-subtle">
        {[
          { id: 'overview', label: isEs ? 'Resumen' : 'Overview', icon: BarChart2 },
          { id: 'timer', label: isEs ? 'Temporizador' : 'Timer', icon: Clock },
          { id: 'tasks', label: isEs ? 'Tareas' : 'Tasks', icon: ListTodo },
          { id: 'reports', label: isEs ? 'Reportes' : 'Reports', icon: Calendar },
          { id: 'goals', label: isEs ? 'Metas' : 'Goals', icon: Target },
          { id: 'settings', label: isEs ? 'Configuración' : 'Settings', icon: SettingsIcon }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as DashboardTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-accent text-white shadow-lg shadow-accent/20'
                  : 'bg-surface-secondary text-text-secondary hover:bg-surface-hover hover:text-text-primary'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ToolMetricTile
              label={isEs ? 'Completado Diario' : 'Daily Completion'}
              value={`${dailyCompletionRate}%`}
              hint={`${completedTasksCount} / ${totalTasksCount} ${isEs ? 'tareas' : 'tasks'}`}
              accent
            />
            <ToolMetricTile
              label={isEs ? 'Tiempo de Enfoque Hoy' : 'Total Focus Time'}
              value={`${Math.floor(totalFocusMinutesToday / 60)}h ${totalFocusMinutesToday % 60}m`}
              hint={isEs ? `Meta: ${Math.floor(settings.dailyFocusGoalMinutes / 60)}h` : `Goal: ${Math.floor(settings.dailyFocusGoalMinutes / 60)}h`}
            />
            <ToolMetricTile
              label={isEs ? 'Racha Actual' : 'Current Streak'}
              value={isEs ? '5 Días' : '5 Days'}
              hint={isEs ? '¡Racha en activo!' : 'Active streak!'}
            />
            <ToolMetricTile
              label={isEs ? 'Sesiones Pomodoro' : 'Completed Sessions'}
              value={String(completedFocusCountToday)}
              hint={isEs ? 'bloques de 25m' : '25m focus blocks'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Time Distribution by Category */}
            <div className="lg:col-span-2 ui-panel p-5 space-y-4">
              <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-accent" />
                <span>{isEs ? 'Distribución de Tiempo por Categoría' : 'Focus Time Distribution by Category'}</span>
              </h3>
              <div className="space-y-3">
                {(['Work', 'Study', 'Personal', 'Health', 'Projects', 'Other'] as PomodoroCategory[]).map((cat) => {
                  const mins = categoryFocusMap.get(cat) || 0;
                  const totalMins = Math.max(1, totalFocusMinutesToday);
                  const pct = Math.round((mins / totalMins) * 100);
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="text-text-secondary">{cat}</span>
                        <span className="text-text-primary font-mono">{mins}m ({pct}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-secondary overflow-hidden">
                        <div
                          className="h-full bg-accent rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Streak & Quick Timer Widget */}
            <div className="ui-panel p-5 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 mb-3">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>{isEs ? 'Estado de Enfoque Activo' : 'Active Focus Status'}</span>
                </h3>
                <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle text-center space-y-2">
                  <div className="text-3xl font-extrabold font-mono text-accent">
                    {formatTime(secondsLeft)}
                  </div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                    {timerMode === 'focus' ? (isEs ? 'Sesión de Enfoque' : 'Focus Session') : (isEs ? 'Descanso' : 'Break Time')}
                  </div>
                  <div className="pt-2">
                    <UiButton
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveTab('timer')}
                      className="w-full"
                    >
                      {isEs ? 'Abrir Temporizador' : 'Open Full Timer'}
                    </UiButton>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border-subtle text-xs text-text-secondary flex items-center justify-between">
                <span>{isEs ? 'Meta diaria' : 'Daily Goal'}</span>
                <span className="font-semibold text-text-primary">{settings.dailyFocusGoalMinutes}m ({Math.round((totalFocusMinutesToday / settings.dailyFocusGoalMinutes) * 100)}%)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TIMER */}
      {activeTab === 'timer' && (
        <div className="ui-panel p-8 flex flex-col items-center justify-center text-center space-y-6 max-w-xl mx-auto">
          {/* Mode switchers */}
          <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-border-subtle">
            {[
              { id: 'focus', label: isEs ? 'Enfoque (25m)' : 'Focus (25m)' },
              { id: 'shortBreak', label: isEs ? 'Descanso C. (5m)' : 'Short Break (5m)' },
              { id: 'longBreak', label: isEs ? 'Descanso L. (15m)' : 'Long Break (15m)' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setTimerMode(m.id as TimerMode);
                  setTimerStatus('idle');
                  if (m.id === 'focus') setSecondsLeft(settings.focusMinutes * 60);
                  if (m.id === 'shortBreak') setSecondsLeft(settings.shortBreakMinutes * 60);
                  if (m.id === 'longBreak') setSecondsLeft(settings.longBreakMinutes * 60);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  timerMode === m.id ? 'bg-accent text-white' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Large Circular / Digital Clock Display */}
          <div className="relative w-64 h-64 rounded-full border-4 border-border-main bg-surface-secondary flex flex-col items-center justify-center shadow-2xl">
            <div className="text-5xl font-black font-mono text-text-primary tracking-widest">
              {formatTime(secondsLeft)}
            </div>
            <div className="text-xs uppercase tracking-widest text-accent font-bold mt-2">
              {timerStatus === 'running' ? (isEs ? 'En Proceso' : 'Running') : timerStatus === 'paused' ? (isEs ? 'Pausado' : 'Paused') : (isEs ? 'Listo' : 'Ready')}
            </div>
          </div>

          {/* Task Association selector */}
          <div className="w-full max-w-sm">
            <label className="block text-xs font-medium text-text-secondary mb-1.5 text-left">
              {isEs ? 'Asociar a Tarea' : 'Associate with Task'}
            </label>
            <select
              value={activeTaskId || ''}
              onChange={(e) => setActiveTaskId(e.target.value || null)}
              className="w-full ui-input text-xs py-2 px-3 rounded-lg"
            >
              <option value="">{isEs ? '-- Ninguna tarea seleccionada --' : '-- No task selected --'}</option>
              {tasks.filter((t) => !t.done).map((t) => (
                <option key={t.id} value={t.id}>{t.title} ({t.category})</option>
              ))}
            </select>
          </div>

          {/* Timer Controls */}
          <div className="flex items-center gap-3">
            {timerStatus !== 'running' ? (
              <UiButton variant="primary" onClick={timerStatus === 'paused' ? resumeTimer : startTimer} className="px-6 py-2.5 font-bold">
                <Play className="w-4 h-4 mr-1.5" />
                <span>{timerStatus === 'paused' ? (isEs ? 'Reanudar' : 'Resume') : (isEs ? 'Iniciar' : 'Start')}</span>
              </UiButton>
            ) : (
              <UiButton variant="secondary" onClick={pauseTimer} className="px-6 py-2.5 font-bold border-status-warning text-status-warning">
                <Pause className="w-4 h-4 mr-1.5" />
                <span>{isEs ? 'Pausar' : 'Pause'}</span>
              </UiButton>
            )}

            <UiButton variant="secondary" onClick={resetTimer} className="px-4 py-2.5">
              <RotateCcw className="w-4 h-4" />
            </UiButton>

            <UiButton variant="secondary" onClick={skipTimer} className="px-4 py-2.5">
              <SkipForward className="w-4 h-4" />
            </UiButton>
          </div>
        </div>
      )}

      {/* TAB 3: TASKS */}
      {activeTab === 'tasks' && (
        <div className="ui-panel p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <ListTodo className="w-4 h-4 text-accent" />
              <span>{isEs ? 'Gestión de Tareas y Enfoque' : 'Task & Focus Management'}</span>
            </h3>
            <span className="text-xs text-text-secondary font-mono">
              {completedTasksCount} / {totalTasksCount} {isEs ? 'completadas' : 'completed'}
            </span>
          </div>

          {taskError && <UiErrorState message={taskError} />}

          <form onSubmit={addTask} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pb-5 border-b border-border-subtle">
            <div className="sm:col-span-4">
              <ToolFieldGroup label={isEs ? 'Título de Tarea' : 'Task Title'} htmlFor={`${baseId}-ttitle`}>
                <UiInput
                  id={`${baseId}-ttitle`}
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder={isEs ? 'Ej. Redactar propuesta' : 'e.g. Write proposal'}
                />
              </ToolFieldGroup>
            </div>

            <div className="sm:col-span-3">
              <UiSelect
                label={isEs ? 'Categoría' : 'Category'}
                value={newTaskCategory}
                onChange={(e) => setNewTaskCategory(e.target.value as PomodoroCategory)}
              >
                <option value="Work">Work</option>
                <option value="Study">Study</option>
                <option value="Personal">Personal</option>
                <option value="Health">Health</option>
                <option value="Projects">Projects</option>
                <option value="Other">Other</option>
              </UiSelect>
            </div>

            <div className="sm:col-span-2">
              <UiSelect
                label={isEs ? 'Prioridad' : 'Priority'}
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as PomodoroPriority)}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </UiSelect>
            </div>

            <div className="sm:col-span-2">
              <ToolFieldGroup label={isEs ? 'Est. Pomodoros' : 'Est. Pomodoros'} htmlFor={`${baseId}-test`}>
                <UiInput
                  id={`${baseId}-test`}
                  type="number"
                  min="1"
                  max="20"
                  value={newTaskEst}
                  onChange={(e) => setNewTaskEst(e.target.value)}
                  className="font-mono"
                />
              </ToolFieldGroup>
            </div>

            <div className="sm:col-span-1">
              <UiButton type="submit" variant="primary" className="w-full" aria-label={isEs ? 'Añadir tarea' : 'Add task'}>
                <Plus className="w-4 h-4" />
              </UiButton>
            </div>
          </form>

          {tasks.length === 0 ? (
            <UiEmptyState
              title={isEs ? 'Sin tareas registradas' : 'No tasks registered'}
              description={isEs ? 'Agrega una tarea arriba para comenzar.' : 'Add a task above to get started.'}
            />
          ) : (
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-secondary border border-border-subtle">
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={t.done}
                      onChange={(e) => setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: e.target.checked } : x)))}
                      className="w-4 h-4 accent-accent rounded cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-semibold text-sm truncate ${t.done ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                          {t.title}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface text-text-secondary font-medium">
                          {t.category}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          t.priority === 'High' ? 'bg-status-error-bg text-status-error border border-status-error/30' : 'bg-surface text-text-secondary'
                        }`}>
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs text-text-secondary font-mono mt-0.5">
                        {isEs ? 'Pomodoros:' : 'Pomodoros:'} {t.completedPomodoros} / {t.estimatedPomodoros}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                      className="p-1.5 rounded-lg text-text-tertiary hover:text-status-error hover:bg-surface-hover transition-colors cursor-pointer"
                      aria-label={isEs ? 'Eliminar' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REPORTS */}
      {activeTab === 'reports' && (
        <div className="ui-panel p-5 sm:p-6 space-y-5">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 border-b border-border-subtle pb-3">
            <Calendar className="w-4 h-4 text-accent" />
            <span>{isEs ? 'Reportes de Productividad y Enfoque' : 'Productivity & Focus Reports'}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle space-y-1">
              <span className="text-xs text-text-secondary">{isEs ? 'Tiempo Total Registrado' : 'Total Focus Time Recorded'}</span>
              <div className="text-xl font-bold text-text-primary font-mono">
                {sessions.reduce((acc, s) => acc + s.durationMinutes, 0)} mins
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle space-y-1">
              <span className="text-xs text-text-secondary">{isEs ? 'Sesiones Totales' : 'Total Sessions Completed'}</span>
              <div className="text-xl font-bold text-text-primary font-mono">
                {sessions.filter((s) => s.type === 'focus').length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle space-y-1">
              <span className="text-xs text-text-secondary">{isEs ? 'Tasa de Tareas' : 'Task Completion Rate'}</span>
              <div className="text-xl font-bold text-text-primary font-mono">
                {dailyCompletionRate}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GOALS */}
      {activeTab === 'goals' && (
        <div className="ui-panel p-5 sm:p-6 space-y-5">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 border-b border-border-subtle pb-3">
            <Target className="w-4 h-4 text-accent" />
            <span>{isEs ? 'Metas de Enfoque y Productividad' : 'Focus & Productivity Goals'}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-text-secondary">{isEs ? 'Meta Diaria de Enfoque' : 'Daily Focus Goal'}</span>
                <span className="text-accent font-mono">{totalFocusMinutesToday} / {settings.dailyFocusGoalMinutes} mins</span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full"
                  style={{ width: `${Math.min(100, Math.round((totalFocusMinutesToday / settings.dailyFocusGoalMinutes) * 100))}%` }}
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-secondary border border-border-subtle space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-text-secondary">{isEs ? 'Meta Diaria de Sesiones' : 'Daily Sessions Goal'}</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-mono">{completedFocusCountToday} / {settings.dailySessionGoal}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full bg-cyan-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((completedFocusCountToday / settings.dailySessionGoal) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="ui-panel p-5 sm:p-6 space-y-5">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2 border-b border-border-subtle pb-3">
            <SettingsIcon className="w-4 h-4 text-accent" />
            <span>{isEs ? 'Configuración del Temporizador y Metas' : 'Timer & Goal Configuration'}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ToolFieldGroup label={isEs ? 'Duración de Enfoque (min)' : 'Focus Duration (min)'} htmlFor={`${baseId}-fmin`}>
              <UiInput
                id={`${baseId}-fmin`}
                type="number"
                min="1"
                max="120"
                value={settings.focusMinutes}
                onChange={(e) => setSettings((prev) => ({ ...prev, focusMinutes: Math.max(1, Number(e.target.value) || 25) }))}
                className="font-mono"
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Descanso Corto (min)' : 'Short Break (min)'} htmlFor={`${baseId}-smin`}>
              <UiInput
                id={`${baseId}-smin`}
                type="number"
                min="1"
                max="30"
                value={settings.shortBreakMinutes}
                onChange={(e) => setSettings((prev) => ({ ...prev, shortBreakMinutes: Math.max(1, Number(e.target.value) || 5) }))}
                className="font-mono"
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Descanso Largo (min)' : 'Long Break (min)'} htmlFor={`${baseId}-lmin`}>
              <UiInput
                id={`${baseId}-lmin`}
                type="number"
                min="1"
                max="60"
                value={settings.longBreakMinutes}
                onChange={(e) => setSettings((prev) => ({ ...prev, longBreakMinutes: Math.max(1, Number(e.target.value) || 15) }))}
                className="font-mono"
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Meta Diaria de Enfoque (min)' : 'Daily Focus Goal (min)'} htmlFor={`${baseId}-dfgoal`}>
              <UiInput
                id={`${baseId}-dfgoal`}
                type="number"
                min="10"
                max="1440"
                value={settings.dailyFocusGoalMinutes}
                onChange={(e) => setSettings((prev) => ({ ...prev, dailyFocusGoalMinutes: Math.max(10, Number(e.target.value) || 120) }))}
                className="font-mono"
              />
            </ToolFieldGroup>
          </div>
        </div>
      )}
    </div>
  );
}

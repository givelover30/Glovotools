import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { CalculationExecutor } from '../../engine/CalculationExecutor.ts';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { getLocalizedCalculator } from '../../i18n/esTranslations.ts';
import type { CalculatorId, CalculatorMeta } from '../../types.ts';
import {
  EXPRESS_UNIT_DIMENSIONS,
  ExpressDimensionId,
  ExpressFormatTabId,
  resolveExpressFormatRoutes
} from './convertersCatalog.ts';

export type ExpressTabId = ExpressDimensionId | ExpressFormatTabId;

export interface ExpressPreset {
  dimension: ExpressDimensionId;
  fromUnit: string;
  toUnit: string;
  seq: number;
}

interface ConvertersQuickLauncherProps {
  hubTools: readonly CalculatorMeta[];
  onSelectCalculator: (calculatorId: CalculatorId) => void;
  presetRequest?: ExpressPreset | null;
}

function formatConvertedNumber(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) {
    return val.toPrecision(6).replace(/\.?0+e/, 'e');
  }
  const fixed = abs >= 1000 ? val.toFixed(4) : abs >= 1 ? val.toFixed(6) : val.toPrecision(6);
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

export default function ConvertersQuickLauncher({
  hubTools,
  onSelectCalculator,
  presetRequest
}: ConvertersQuickLauncherProps) {
  const { language } = useTranslation();
  const isEs = language === 'es';

  const [activeTab, setActiveTab] = useState<ExpressTabId>('length');
  const [rawValue, setRawValue] = useState<string>('1');
  const [fromUnit, setFromUnit] = useState<string>('m');
  const [toUnit, setToUnit] = useState<string>('ft');

  // Format launcher tab state (Documents / Images / Developer)
  const formatRoutes = useMemo(
    () => resolveExpressFormatRoutes(hubTools),
    [hubTools]
  );

  const availableFormatTabs = useMemo(() => {
    const defs: { id: ExpressFormatTabId; labelEn: string; labelEs: string }[] = [
      { id: 'documents', labelEn: 'Documents', labelEs: 'Documentos' },
      { id: 'images', labelEn: 'Images & Color', labelEs: 'Imágenes y color' },
      { id: 'developer', labelEn: 'Developer & Data', labelEs: 'Código y datos' }
    ];
    return defs.filter((t) => formatRoutes.some((r) => r.tab === t.id));
  }, [formatRoutes]);

  const [selectedFormatRouteId, setSelectedFormatRouteId] = useState<string>('');

  // Handle preset loading from Find the Converter or external triggers
  useEffect(() => {
    if (!presetRequest) return;
    setActiveTab(presetRequest.dimension);
    setFromUnit(presetRequest.fromUnit);
    setToUnit(presetRequest.toUnit);
    const dim = EXPRESS_UNIT_DIMENSIONS.find((d) => d.id === presetRequest.dimension);
    if (dim) {
      setRawValue(String(dim.defaultValue));
    }
  }, [presetRequest]);

  const activeDimension = useMemo(
    () => EXPRESS_UNIT_DIMENSIONS.find((d) => d.id === activeTab),
    [activeTab]
  );

  const isFormatTab = !activeDimension;

  const activeTabFormatRoutes = useMemo(() => {
    if (!isFormatTab) return [];
    return formatRoutes.filter((r) => r.tab === activeTab);
  }, [isFormatTab, formatRoutes, activeTab]);

  const activeFormatSourceOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of activeTabFormatRoutes) {
      if (!seen.has(r.sourceId)) {
        seen.set(r.sourceId, isEs ? r.sourceLabelEs : r.sourceLabelEn);
      }
    }
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [activeTabFormatRoutes, isEs]);

  const activeFormatRoute = useMemo(() => {
    if (!isFormatTab || activeTabFormatRoutes.length === 0) return undefined;
    return (
      activeTabFormatRoutes.find((r) => r.id === selectedFormatRouteId) ||
      activeTabFormatRoutes[0]
    );
  }, [isFormatTab, activeTabFormatRoutes, selectedFormatRouteId]);

  const compatibleFormatDestinations = useMemo(() => {
    if (!activeFormatRoute) return [];
    return activeTabFormatRoutes.filter(
      (r) => r.sourceId === activeFormatRoute.sourceId
    );
  }, [activeTabFormatRoutes, activeFormatRoute]);

  const inverseFormatRoute = useMemo(() => {
    if (!activeFormatRoute?.inverseId) return undefined;
    return formatRoutes.find((r) => r.id === activeFormatRoute.inverseId);
  }, [formatRoutes, activeFormatRoute]);

  // Execute live conversion via existing CalculationExecutor engine
  const liveConversion = useMemo(() => {
    if (!activeDimension) return null;
    const trimmed = rawValue.trim();
    if (trimmed === '' || trimmed === '-' || trimmed === '.') {
      return { valid: false as const, display: '—', formula: '' };
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return { valid: false as const, display: '—', formula: '' };
    }

    const exec = CalculationExecutor.execute('universal-unit-converter', {
      value: parsed,
      dimension: activeDimension.id,
      fromUnit,
      toUnit
    });

    if (!exec.success || !exec.data) {
      return { valid: false as const, display: '—', formula: '' };
    }

    const convertedVal = Number(exec.data.convertedValue);
    const fromDef = activeDimension.units.find((u) => u.code === fromUnit);
    const toDef = activeDimension.units.find((u) => u.code === toUnit);

    return {
      valid: true as const,
      numeric: convertedVal,
      display: formatConvertedNumber(convertedVal),
      fromShort: fromDef?.shortLabel || fromUnit,
      toShort: toDef?.shortLabel || toUnit,
      inputNum: parsed
    };
  }, [activeDimension, rawValue, fromUnit, toUnit]);

  const handleSelectTab = (nextTab: ExpressTabId) => {
    setActiveTab(nextTab);
    const dim = EXPRESS_UNIT_DIMENSIONS.find((d) => d.id === nextTab);
    if (dim) {
      setFromUnit(dim.defaultFrom);
      setToUnit(dim.defaultTo);
      setRawValue(String(dim.defaultValue));
    } else {
      const firstRoute = formatRoutes.find((r) => r.tab === nextTab);
      if (firstRoute) {
        setSelectedFormatRouteId(firstRoute.id);
      }
    }
  };

  const handleSwapUnits = () => {
    const prevFrom = fromUnit;
    setFromUnit(toUnit);
    setToUnit(prevFrom);
  };

  return (
    <section
      id="converters-express-section"
      data-testid="converters-express-workspace"
      aria-labelledby="express-converter-heading"
      className="rounded-2xl border border-[#DBEAFE] dark:border-slate-800 bg-white dark:bg-[#11161F] overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] dark:shadow-none"
    >
      {/* Top Workspace Header + Conversion-Type Tabs */}
      <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC]/80 dark:bg-[#0D1117] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="express-converter-heading"
            className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] dark:text-white"
          >
            {isEs ? 'Conversor Exprés' : 'Unit Converter Express'}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeDimension
              ? isEs
                ? 'Cálculo instantáneo en navegador'
                : 'Instant browser conversion'
              : isEs
              ? 'Selector directo de herramienta'
              : 'Direct converter workspace launcher'}
          </span>
        </div>

        {/* Conversion-Type Tabs (Horizontal wrap on mobile, crisp single tabs) */}
        <div
          role="tablist"
          aria-label={isEs ? 'Tipos de conversión' : 'Conversion types'}
          className="flex flex-wrap items-center gap-1.5"
        >
          {EXPRESS_UNIT_DIMENSIONS.map((dim) => {
            const selected = activeTab === dim.id;
            return (
              <button
                key={dim.id}
                type="button"
                role="tab"
                data-testid={`express-tab-${dim.id}`}
                aria-selected={selected}
                onClick={() => handleSelectTab(dim.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-[#2563EB] text-white shadow-2xs'
                    : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400'
                }`}
              >
                {isEs ? dim.labelEs : dim.labelEn}
              </button>
            );
          })}

          {availableFormatTabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`express-tab-${tab.id}`}
                aria-selected={selected}
                onClick={() => handleSelectTab(tab.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-[#2563EB] text-white shadow-2xs'
                    : 'bg-white dark:bg-[#11161F] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400'
                }`}
              >
                {isEs ? tab.labelEs : tab.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* BODY: Either Live Measurement Converter OR Contextual Format Launcher */}
      {activeDimension ? (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Input / Swap / Output Row */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
            {/* FROM input */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="express-from-value-input"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isEs ? 'Desde:' : 'From:'}
                </label>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {activeDimension.units.find((u) => u.code === fromUnit)?.shortLabel || fromUnit}
                </span>
              </div>
              <input
                id="express-from-value-input"
                data-testid="express-from-value-input"
                type="number"
                step="any"
                value={rawValue}
                onChange={(e) => setRawValue(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-base font-mono tabular-nums font-semibold text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#0B0E11] transition-colors"
              />
            </div>

            {/* SWAP */}
            <div className="flex justify-center md:pb-1">
              <button
                type="button"
                data-testid="express-swap-btn"
                onClick={handleSwapUnits}
                aria-label={isEs ? 'Intercambiar unidades' : 'Swap units'}
                title={isEs ? 'Intercambiar unidades' : 'Swap units'}
                className="w-auto md:w-10 h-11 md:h-10 px-4 md:px-0 rounded-full border border-[#DBEAFE] dark:border-blue-900/60 bg-[#EFF6FF] dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 shrink-0" />
                <span className="md:hidden text-xs font-medium">
                  {isEs ? 'Intercambiar' : 'Swap'}
                </span>
              </button>
            </div>

            {/* TO live output */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isEs ? 'Hacia:' : 'To:'}
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {activeDimension.units.find((u) => u.code === toUnit)?.shortLabel || toUnit}
                </span>
              </div>
              <div
                data-testid="express-to-result-output"
                aria-live="polite"
                className="w-full h-12 px-3.5 rounded-xl border border-[#DBEAFE] dark:border-slate-700 bg-[#F8FAFF] dark:bg-[#0B0E11] text-base font-mono tabular-nums font-bold text-[#2563EB] dark:text-blue-400 flex items-center justify-between gap-2 overflow-hidden"
              >
                <span className="truncate">
                  {liveConversion?.valid ? liveConversion.display : '—'}
                </span>
                {liveConversion?.valid && (
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {liveConversion.toShort}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mobile compact unit dropdowns (< sm) */}
          <div className="grid grid-cols-1 gap-3 sm:hidden">
            <div className="space-y-1">
              <label
                htmlFor="express-mobile-from-unit"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                {isEs ? 'Unidad de origen' : 'From Unit'}
              </label>
              <select
                id="express-mobile-from-unit"
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm font-medium text-[#0F172A] dark:text-white"
              >
                {activeDimension.units.map((u) => (
                  <option key={u.code} value={u.code}>
                    {isEs ? u.labelEs : u.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="express-mobile-to-unit"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                {isEs ? 'Unidad de destino' : 'To Unit'}
              </label>
              <select
                id="express-mobile-to-unit"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm font-medium text-[#0F172A] dark:text-white"
              >
                {activeDimension.units.map((u) => (
                  <option key={u.code} value={u.code}>
                    {isEs ? u.labelEs : u.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Desktop/Tablet dual unit selection lists (sm+) inspired by UnitConverters.net */}
          <div className="hidden sm:grid sm:grid-cols-2 gap-3.5">
            <div
              role="listbox"
              aria-label={isEs ? 'Seleccionar unidad de origen' : 'Select source unit'}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B0E11] max-h-[188px] overflow-y-auto p-1.5 space-y-0.5"
            >
              {activeDimension.units.map((u) => {
                const selected = u.code === fromUnit;
                return (
                  <button
                    key={u.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-testid={`express-from-unit-${u.code}`}
                    onClick={() => setFromUnit(u.code)}
                    className={`w-full px-3 py-1.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#11161F]'
                    }`}
                  >
                    <span className="truncate">{isEs ? u.labelEs : u.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="listbox"
              aria-label={isEs ? 'Seleccionar unidad de destino' : 'Select target unit'}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B0E11] max-h-[188px] overflow-y-auto p-1.5 space-y-0.5"
            >
              {activeDimension.units.map((u) => {
                const selected = u.code === toUnit;
                return (
                  <button
                    key={u.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-testid={`express-to-unit-${u.code}`}
                    onClick={() => setToUnit(u.code)}
                    className={`w-full px-3 py-1.5 rounded-lg text-left text-[13px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#11161F]'
                    }`}
                  >
                    <span className="truncate">{isEs ? u.labelEs : u.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Result summary & Full Tool Workspace CTA */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {liveConversion?.valid ? (
                <span>
                  <strong className="text-[#0F172A] dark:text-white">
                    {liveConversion.inputNum} {liveConversion.fromShort}
                  </strong>{' '}
                  ={' '}
                  <strong className="text-[#2563EB] dark:text-blue-400">
                    {liveConversion.display} {liveConversion.toShort}
                  </strong>
                </span>
              ) : (
                <span>
                  {isEs ? 'Ingresa un número válido para convertir' : 'Enter a valid numeric value to convert'}
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="express-open-workspace-btn"
              onClick={() => onSelectCalculator(activeDimension.toolId)}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#DBEAFE] dark:border-blue-900/60 text-[13px] font-semibold text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>
                {isEs
                  ? `Abrir conversor de ${activeDimension.labelEs.toLowerCase()}`
                  : `Open Full ${activeDimension.labelEn} Converter`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Contextual Format & Tool Workspace Launcher for Documents / Images / Developer & Data */
        activeFormatRoute && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-end gap-3">
              <div className="flex-1 min-w-0 space-y-1.5">
                <label
                  htmlFor="express-format-source-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isEs ? 'Formato de origen:' : 'From format:'}
                </label>
                <select
                  id="express-format-source-select"
                  data-testid="express-format-source-select"
                  value={activeFormatRoute.sourceId}
                  onChange={(e) => {
                    const next = activeTabFormatRoutes.find(
                      (r) => r.sourceId === e.target.value
                    );
                    if (next) setSelectedFormatRouteId(next.id);
                  }}
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  {activeFormatSourceOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center md:pb-1">
                <button
                  type="button"
                  data-testid="express-format-swap-btn"
                  disabled={!inverseFormatRoute}
                  onClick={() => {
                    if (inverseFormatRoute) {
                      setSelectedFormatRouteId(inverseFormatRoute.id);
                    }
                  }}
                  aria-label={isEs ? 'Intercambiar formatos' : 'Swap formats'}
                  className="w-auto md:w-10 h-11 md:h-10 px-4 md:px-0 rounded-full border border-[#DBEAFE] dark:border-blue-900/60 bg-[#EFF6FF] dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 hover:bg-[#DBEAFE] dark:hover:bg-blue-900/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4 shrink-0" />
                  <span className="md:hidden text-xs font-medium">
                    {isEs ? 'Intercambiar' : 'Swap'}
                  </span>
                </button>
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <label
                  htmlFor="express-format-dest-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isEs ? 'Formato de destino:' : 'To format:'}
                </label>
                <select
                  id="express-format-dest-select"
                  data-testid="express-format-dest-select"
                  value={activeFormatRoute.id}
                  onChange={(e) => setSelectedFormatRouteId(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#0B0E11] text-sm font-medium text-[#0F172A] dark:text-white focus:outline-none focus:border-[#2563EB] cursor-pointer"
                >
                  {compatibleFormatDestinations.map((dest) => (
                    <option key={dest.id} value={dest.id}>
                      {isEs ? dest.targetLabelEs : dest.targetLabelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:shrink-0">
                <button
                  type="button"
                  data-testid="express-format-open-btn"
                  onClick={() => onSelectCalculator(activeFormatRoute.tool.id)}
                  className="w-full md:w-auto h-12 px-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <span>{isEs ? 'Abrir conversor' : 'Open Converter'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B0E11] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-[13px]">
              <div className="min-w-0">
                <span className="font-semibold text-[#0F172A] dark:text-white">
                  {getLocalizedCalculator(activeFormatRoute.tool, language).name}
                </span>
                <p className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {getLocalizedCalculator(activeFormatRoute.tool, language).shortDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCalculator(activeFormatRoute.tool.id)}
                className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer shrink-0 self-start sm:self-center"
              >
                {isEs ? 'Ir al espacio de trabajo →' : 'Launch workspace →'}
              </button>
            </div>
          </div>
        )
      )}
    </section>
  );
}

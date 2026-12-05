import React, { useMemo, useState, useEffect } from 'react';
import { Calendar, Clock, Package, CheckCircle2, Circle, RotateCcw } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import {
  ToolSplitWorkspace,
  ToolInputPanel,
  ToolResultsPanel,
  ToolFieldGroup,
  ToolMetricTile,
  ToolPresetBar
} from '../calculator/ToolWorkspacePrimitives.tsx';

export type PackingStyle = 'Minimalist' | 'Average' | 'Hoarder';

interface TimelineMilestone {
  id: string;
  timingLabel: string;
  dateOrTimeLabel: string;
  title: string;
  detail: string;
  phase: 'prep' | 'moving-day';
}

const PACKING_STYLE_FACTORS: Record<PackingStyle, number> = {
  Minimalist: 0.8,
  Average: 1.0,
  Hoarder: 1.3
};

const STORAGE_KEY = 'glovotools_apartment_moving_timeline_v1';

function getDefaultMovingDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

function subtractDays(baseDate: Date, days: number): Date {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() - days);
  return copy;
}

function formatCalendarDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale === 'es' ? 'es-ES' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function parseTimeMinutes(timeValue: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(timeValue)) return null;
  const [hours, minutes] = timeValue.split(':').map(Number);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatTimeFromMinutes(totalMinutes: number, locale: string): { text: string; dayNote?: string } {
  let wrapped = totalMinutes;
  let dayShift = 0;
  while (wrapped < 0) {
    wrapped += 1440;
    dayShift -= 1;
  }
  while (wrapped >= 1440) {
    wrapped -= 1440;
    dayShift += 1;
  }

  const hours24 = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  const dummy = new Date(2026, 0, 1, hours24, mins);
  const text = dummy.toLocaleTimeString(locale === 'es' ? 'es-ES' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });

  const dayNote =
    dayShift < 0
      ? locale === 'es'
        ? ' (noche anterior)'
        : ' (night before)'
      : undefined;

  return { text, dayNote };
}

function getBaseBoxesForRooms(rooms: number): number {
  if (rooms <= 0) return 10; // Studio
  if (rooms === 1) return 20; // 1 Bed
  if (rooms === 2) return 35; // 2 Bed
  return 35 + (rooms - 2) * 15; // 3+ Bed scaling
}

function getRoomLabel(rooms: number, isEs: boolean): string {
  if (rooms <= 0) return isEs ? 'Estudio (0 hab.)' : 'Studio (0 Bed)';
  if (rooms === 1) return isEs ? '1 Habitación' : '1 Bedroom';
  return isEs ? `${rooms} Habitaciones` : `${rooms} Bedrooms`;
}

export default function ApartmentMovingPlannerCalculator() {
  const { language, t } = useTranslation();
  const isEs = language === 'es';

  const [movingDate, setMovingDate] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.movingDate === 'string') return parsed.movingDate;
        }
      } catch {}
    }
    return getDefaultMovingDate();
  });

  const [roomsInput, setRoomsInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.roomsInput !== undefined) return String(parsed.roomsInput);
        }
      } catch {}
    }
    return '1';
  });

  const [packingStyle, setPackingStyle] = useState<PackingStyle>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (
            parsed.packingStyle === 'Minimalist' ||
            parsed.packingStyle === 'Average' ||
            parsed.packingStyle === 'Hoarder'
          ) {
            return parsed.packingStyle;
          }
        }
      } catch {}
    }
    return 'Average';
  });

  const [truckTime, setTruckTime] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.truckTime === 'string') return parsed.truckTime;
        }
      } catch {}
    }
    return '09:00';
  });

  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed.completedIds)) return parsed.completedIds;
        }
      } catch {}
    }
    return [];
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          movingDate,
          roomsInput,
          packingStyle,
          truckTime,
          completedIds
        })
      );
    } catch {}
  }, [movingDate, roomsInput, packingStyle, truckTime, completedIds]);

  const parsedDate = useMemo(() => parseLocalDate(movingDate), [movingDate]);
  const parsedTruckMinutes = useMemo(() => parseTimeMinutes(truckTime), [truckTime]);
  const parsedRooms = useMemo(() => {
    if (roomsInput.trim() === '') return null;
    const n = Number(roomsInput);
    if (!Number.isFinite(n) || n < 0 || n > 12 || !Number.isInteger(n)) return null;
    return n;
  }, [roomsInput]);

  const fieldErrors = useMemo(() => {
    const errs: { movingDate?: string; rooms?: string; truckTime?: string } = {};
    if (!parsedDate) {
      errs.movingDate = isEs
        ? 'Selecciona una fecha de mudanza válida.'
        : 'Please select a valid moving date.';
    }
    if (parsedRooms === null) {
      errs.rooms = isEs
        ? 'Introduce un número entero entre 0 (Estudio) y 12.'
        : 'Enter a whole number between 0 (Studio) and 12.';
    }
    if (parsedTruckMinutes === null) {
      errs.truckTime = isEs
        ? 'Selecciona una hora válida para el camión.'
        : 'Please choose a valid truck reservation time.';
    }
    return errs;
  }, [parsedDate, parsedRooms, parsedTruckMinutes, isEs]);

  const isBlank =
    movingDate.trim() === '' && roomsInput.trim() === '' && truckTime.trim() === '';
  const hasError =
    !isBlank && Boolean(fieldErrors.movingDate || fieldErrors.rooms || fieldErrors.truckTime);

  const plan = useMemo(() => {
    if (!parsedDate || parsedRooms === null || parsedTruckMinutes === null) return null;

    const baseBoxes = getBaseBoxesForRooms(parsedRooms);
    const factor = PACKING_STYLE_FACTORS[packingStyle];
    const estimatedBoxes = Math.max(1, Math.round(baseBoxes * factor));

    const smallBoxes = Math.max(1, Math.round(estimatedBoxes * 0.4));
    const mediumBoxes = Math.max(1, Math.round(estimatedBoxes * 0.4));
    const largeBoxes = Math.max(0, estimatedBoxes - smallBoxes - mediumBoxes);

    const startPackingDate = subtractDays(parsedDate, 14);
    const utilityTransferDate = subtractDays(parsedDate, 7);
    const kitchenPackingDate = subtractDays(parsedDate, 3);

    const essentialsBy = formatTimeFromMinutes(parsedTruckMinutes - 60, language);
    const stageBoxesBy = formatTimeFromMinutes(parsedTruckMinutes - 30, language);
    const truckArrival = formatTimeFromMinutes(parsedTruckMinutes, language);

    const movingDayFormatted = formatCalendarDate(parsedDate, language);
    const startPackingFormatted = formatCalendarDate(startPackingDate, language);
    const utilityFormatted = formatCalendarDate(utilityTransferDate, language);
    const kitchenFormatted = formatCalendarDate(kitchenPackingDate, language);

    const timeline: TimelineMilestone[] = [
      {
        id: 'day-14-pack',
        timingLabel: isEs ? 'Día -14' : 'Day -14',
        dateOrTimeLabel: startPackingFormatted,
        title: isEs
          ? 'Comenzar a empacar artículos de poco uso'
          : 'Start packing low-use items (decor, books)',
        detail: isEs
          ? 'Empaca decoración, libros, ropa de otra temporada y recuerdos en cajas etiquetadas.'
          : 'Pack wall decor, books, off-season clothes, and storage items first.',
        phase: 'prep'
      },
      {
        id: 'day-7-utilities',
        timingLabel: isEs ? 'Día -7' : 'Day -7',
        dateOrTimeLabel: utilityFormatted,
        title: isEs ? 'Fecha límite para transferir servicios' : 'Transfer utilities',
        detail: isEs
          ? 'Programa el traslado o baja de luz, internet, agua y gas, y actualiza tu dirección.'
          : 'Confirm electric, internet, water, and gas transfer/shutoff dates plus mail forwarding.',
        phase: 'prep'
      },
      {
        id: 'day-3-kitchen',
        timingLabel: isEs ? 'Día -3' : 'Day -3',
        dateOrTimeLabel: kitchenFormatted,
        title: isEs ? 'Empacar la cocina' : 'Pack the kitchen',
        detail: isEs
          ? 'Envuelve platos, vasos y pequeños electrodomésticos; deja solo lo básico para 2 días.'
          : 'Wrap dishware, glassware, and small appliances; leave out 2-day meal basics only.',
        phase: 'prep'
      },
      {
        id: 'moving-day-essentials',
        timingLabel: isEs ? `Día de mudanza · ${essentialsBy.text}` : `Moving Day ${essentialsBy.text}`,
        dateOrTimeLabel: `${movingDayFormatted}${essentialsBy.dayNote ?? ''}`,
        title: isEs
          ? 'Completar la "Caja de Esenciales de la Primera Noche"'
          : 'Pack "First Night Essentials Box"',
        detail: isEs
          ? 'Incluye artículos de aseo, cargadores, sábanas limpias, medicinas y snacks (1 h antes).'
          : 'Seal toiletries, chargers, clean bedding, medications, and tools 60 minutes before truck arrival.',
        phase: 'moving-day'
      },
      {
        id: 'moving-day-stage',
        timingLabel: isEs ? `Día de mudanza · ${stageBoxesBy.text}` : `Moving Day ${stageBoxesBy.text}`,
        dateOrTimeLabel: `${movingDayFormatted}${stageBoxesBy.dayNote ?? ''}`,
        title: isEs
          ? `Ubicar las ${estimatedBoxes} cajas en la puerta`
          : `Stage all ${estimatedBoxes} boxes at the door`,
        detail: isEs
          ? 'Despeja pasillos, confirma la reserva del ascensor y agrupa las cajas por habitación (30 min antes).'
          : 'Move all sealed boxes near the entry, clear walkways, and confirm elevator lock-off 30 minutes prior.',
        phase: 'moving-day'
      },
      {
        id: 'moving-day-truck',
        timingLabel: isEs ? `Día de mudanza · ${truckArrival.text}` : `Moving Day ${truckArrival.text}`,
        dateOrTimeLabel: movingDayFormatted,
        title: isEs
          ? 'Llegada del camión y reserva de ascensor'
          : 'Truck & elevator reservation starts',
        detail: isEs
          ? 'Carga muebles grandes primero y apila las cajas etiquetadas de forma segura.'
          : 'Load heavy furniture first, then stack labeled boxes by room priority.',
        phase: 'moving-day'
      }
    ];

    return {
      roomLabel: getRoomLabel(parsedRooms, isEs),
      baseBoxes,
      factor,
      estimatedBoxes,
      smallBoxes,
      mediumBoxes,
      largeBoxes,
      startPackingFormatted,
      utilityFormatted,
      kitchenFormatted,
      movingDayFormatted,
      essentialsByText: `${essentialsBy.text}${essentialsBy.dayNote ?? ''}`,
      stageBoxesByText: `${stageBoxesBy.text}${stageBoxesBy.dayNote ?? ''}`,
      truckArrivalText: truckArrival.text,
      timeline
    };
  }, [parsedDate, parsedRooms, parsedTruckMinutes, packingStyle, language, isEs]);

  const toggleMilestone = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleReset = () => {
    setMovingDate(getDefaultMovingDate());
    setRoomsInput('1');
    setPackingStyle('Average');
    setTruckTime('09:00');
    setCompletedIds([]);
  };

  const handleClear = () => {
    setMovingDate('');
    setRoomsInput('');
    setTruckTime('');
    setCompletedIds([]);
  };

  const copySummary = useMemo(() => {
    if (!plan) return undefined;
    const lines = [
      isEs
        ? 'Planificador de Mudanza de Apartamento y Cajas'
        : 'Apartment Moving Day & Packing Box Timeline Planner',
      `${isEs ? 'Cajas estimadas' : 'Estimated Boxes'}: ${plan.estimatedBoxes} (${plan.roomLabel} · ${packingStyle} ${plan.factor.toFixed(1)}x)`,
      '',
      ...plan.timeline.map(
        (item) => `${item.timingLabel} (${item.dateOrTimeLabel}): ${item.title}`
      )
    ];
    return lines.join('\n');
  }, [plan, packingStyle, isEs]);

  const completedCount = plan
    ? plan.timeline.filter((item) => completedIds.includes(item.id)).length
    : 0;

  return (
    <ToolSplitWorkspace
      ratio="6-6"
      inputs={
        <div className="no-print">
          <ToolInputPanel
            title={t('section.inputParameters')}
            subtitle={
              isEs
                ? 'Configura tu fecha, tamaño del apartamento y hora del camión para generar tu cronograma.'
                : 'Set your move-out date, apartment size, packing style, and truck time.'
            }
            onReset={handleReset}
            onClear={handleClear}
            resetLabel={t('btn.reset')}
            clearLabel={isEs ? 'Limpiar' : 'Clear'}
          >
            <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
              <ToolFieldGroup
                label={isEs ? 'Fecha de mudanza' : 'Moving Date'}
                htmlFor="apartment-moving-date"
                hint={
                  isEs
                    ? 'Día objetivo en el que dejas el apartamento.'
                    : 'Target day you are moving out of the apartment.'
                }
                error={fieldErrors.movingDate}
                required
              >
                <div className="relative">
                  <Calendar className="w-4 h-4 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="apartment-moving-date"
                    type="date"
                    value={movingDate}
                    aria-invalid={Boolean(fieldErrors.movingDate)}
                    onChange={(e) => setMovingDate(e.target.value)}
                    className={`ui-input pl-9 font-mono tabular-nums ${
                      fieldErrors.movingDate ? 'border-status-error' : ''
                    }`}
                  />
                </div>
              </ToolFieldGroup>

              <ToolFieldGroup
                label={isEs ? 'Número de habitaciones' : 'Number of Rooms'}
                htmlFor="apartment-num-rooms"
                unit={parsedRooms !== null ? getRoomLabel(parsedRooms, isEs) : undefined}
                hint={
                  isEs
                    ? '0 = Estudio (10 cajas base), 1 = 1 Hab. (20), 2 = 2 Hab. (35).'
                    : '0 = Studio (10 base boxes), 1 = 1 Bed (20), 2 = 2 Bed (35).'
                }
                error={fieldErrors.rooms}
                required
              >
                <div className="relative">
                  <Package className="w-4 h-4 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="apartment-num-rooms"
                    type="number"
                    min={0}
                    max={12}
                    step={1}
                    value={roomsInput}
                    aria-invalid={Boolean(fieldErrors.rooms)}
                    onChange={(e) => setRoomsInput(e.target.value)}
                    placeholder="1"
                    className={`ui-input pl-9 font-mono tabular-nums ${
                      fieldErrors.rooms ? 'border-status-error' : ''
                    }`}
                  />
                </div>
                <ToolPresetBar
                  label={isEs ? 'Rápido:' : 'Quick size:'}
                  presets={[
                    { label: isEs ? 'Estudio (0)' : 'Studio (0)', onSelect: () => setRoomsInput('0') },
                    { label: isEs ? '1 Hab.' : '1 Bed', onSelect: () => setRoomsInput('1') },
                    { label: isEs ? '2 Hab.' : '2 Bed', onSelect: () => setRoomsInput('2') },
                    { label: isEs ? '3 Hab.' : '3 Bed', onSelect: () => setRoomsInput('3') }
                  ]}
                />
              </ToolFieldGroup>

              <ToolFieldGroup
                label={isEs ? 'Estilo de empaque' : 'Packing Style'}
                htmlFor="apartment-packing-style"
                unit={`${PACKING_STYLE_FACTORS[packingStyle].toFixed(1)}×`}
                hint={
                  isEs
                    ? 'Ajusta el multiplicador de volumen y número de cajas estimadas.'
                    : 'Adjusts box count multiplier based on how many belongings you own.'
                }
                required
              >
                <select
                  id="apartment-packing-style"
                  value={packingStyle}
                  onChange={(e) => setPackingStyle(e.target.value as PackingStyle)}
                  className="ui-select"
                >
                  <option value="Minimalist">
                    {isEs ? 'Minimalist (0.8× — pocas pertenencias)' : 'Minimalist (0.8× — light belongings)'}
                  </option>
                  <option value="Average">
                    {isEs ? 'Average (1.0× — volumen estándar)' : 'Average (1.0× — standard household)'}
                  </option>
                  <option value="Hoarder">
                    {isEs ? 'Hoarder (1.3× — inventario completo)' : 'Hoarder (1.3× — heavy / extra items)'}
                  </option>
                </select>
              </ToolFieldGroup>

              <ToolFieldGroup
                label={isEs ? 'Hora de reserva del camión' : 'Truck Rental Time'}
                htmlFor="apartment-truck-time"
                hint={
                  isEs
                    ? 'Hora exacta reservada para el camión de mudanza o el ascensor.'
                    : 'Exact time the moving truck or freight elevator is reserved.'
                }
                error={fieldErrors.truckTime}
                required
              >
                <div className="relative">
                  <Clock className="w-4 h-4 text-text-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="apartment-truck-time"
                    type="time"
                    value={truckTime}
                    aria-invalid={Boolean(fieldErrors.truckTime)}
                    onChange={(e) => setTruckTime(e.target.value)}
                    className={`ui-input pl-9 font-mono tabular-nums ${
                      fieldErrors.truckTime ? 'border-status-error' : ''
                    }`}
                  />
                </div>
              </ToolFieldGroup>
            </form>
          </ToolInputPanel>
        </div>
      }
      results={
        <ToolResultsPanel
          title={t('section.calculationResults')}
          state={isBlank ? 'empty' : hasError || !plan ? 'error' : 'ready'}
          primaryLabel={isEs ? 'Cajas estimadas necesarias' : 'Estimated Packing Boxes'}
          primaryValue={plan ? String(plan.estimatedBoxes) : undefined}
          primaryUnit={isEs ? 'cajas' : 'boxes'}
          primarySubtext={
            plan
              ? `${plan.roomLabel} (${plan.baseBoxes} ${isEs ? 'base' : 'base'}) × ${plan.factor.toFixed(1)} (${packingStyle})`
              : undefined
          }
          copyText={copySummary}
          copyLabel={t('btn.copy')}
          copiedLabel={t('btn.copied')}
          emptyTitle={isEs ? 'Configura tu mudanza' : 'Enter your moving details'}
          emptyDescription={
            isEs
              ? 'Selecciona fecha, habitaciones y hora del camión para generar tu cronograma.'
              : 'Choose a moving date, room count, and truck arrival time to generate your timeline.'
          }
          errorTitle={t('msg.invalidInputs')}
          errorMessage={
            fieldErrors.movingDate ||
            fieldErrors.rooms ||
            fieldErrors.truckTime ||
            t('msg.checkInputs')
          }
        >
          {plan && (
            <div className="space-y-4">
              {/* Key Backward Milestone Summary Blocks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <ToolMetricTile
                  label={isEs ? 'Inicio de empaque (Día -14)' : 'Packing Start (Day -14)'}
                  value={plan.startPackingFormatted}
                  hint={isEs ? 'Decoración y libros' : 'Decor & books'}
                  colorVariant="blue"
                />
                <ToolMetricTile
                  label={isEs ? 'Servicios (Día -7)' : 'Utility Deadline (Day -7)'}
                  value={plan.utilityFormatted}
                  hint={isEs ? 'Luz, internet, agua' : 'Power, internet, water'}
                  colorVariant="orange"
                />
                <ToolMetricTile
                  label={isEs ? 'Empaque de cocina (Día -3)' : 'Pack Kitchen (Day -3)'}
                  value={plan.kitchenFormatted}
                  hint={isEs ? 'Vajilla y despensa' : 'Cookware & dishes'}
                  colorVariant="purple"
                />
                <ToolMetricTile
                  label={isEs ? 'Cajas en puerta' : 'Boxes Staged by Door'}
                  value={plan.stageBoxesByText}
                  hint={
                    isEs
                      ? `Esenciales listos: ${plan.essentialsByText}`
                      : `Essentials packed: ${plan.essentialsByText}`
                  }
                  colorVariant="green"
                />
              </div>

              {/* Concise High-Level Day 0 Alignment Footer */}
              <div className="divide-y divide-border-subtle border-t border-border-subtle text-xs">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-text-secondary">
                    {isEs ? 'Llegada de camión y ascensor' : 'Truck & Elevator Arrival'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-text-primary text-right">
                    {plan.truckArrivalText} · {plan.movingDayFormatted}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-text-secondary">
                    {isEs ? 'Progreso del cronograma' : 'Schedule Progress'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-text-primary text-right">
                    {completedCount}/{plan.timeline.length}{' '}
                    {isEs ? 'hitos completados' : 'milestones done'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </ToolResultsPanel>
      }
      below={
        plan ? (
          <section
            aria-label={
              isEs
                ? 'Cronograma Detallado de Mudanza y Empaque'
                : 'Detailed Moving & Packing Schedule'
            }
            className="ui-panel p-5 sm:p-6 space-y-5"
          >
            {/* Bottom Full-Width Card Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-text-primary">
                  {isEs
                    ? 'Cronograma Detallado de Mudanza y Empaque'
                    : 'Detailed Moving & Packing Schedule'}
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  {plan.roomLabel} · {plan.movingDayFormatted} ·{' '}
                  {isEs ? 'Camión' : 'Truck'}: {plan.truckArrivalText}
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs text-text-tertiary font-mono tabular-nums shrink-0">
                <span>
                  {completedCount}/{plan.timeline.length}{' '}
                  {isEs ? 'completados' : 'done'}
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCompletedIds([])}
                    className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover border border-border-subtle transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isEs ? 'Reiniciar checks' : 'Clear checks'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2-Column Desktop / 1-Column Mobile Timeline Grid with Date|Task Dividers */}
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {plan.timeline.map((item) => {
                const isDone = completedIds.includes(item.id);
                return (
                  <li key={item.id} className="print-avoid-break">
                    <button
                      type="button"
                      onClick={() => toggleMilestone(item.id)}
                      aria-pressed={isDone}
                      className={`w-full h-full text-left p-3.5 sm:p-4 rounded-xl border border-border-subtle flex flex-col sm:flex-row sm:items-stretch transition-colors cursor-pointer ${
                        isDone
                          ? 'bg-surface-secondary/50 opacity-75'
                          : 'bg-surface hover:bg-surface-hover/50'
                      }`}
                    >
                      {/* Date & Timing Column */}
                      <div className="sm:w-44 shrink-0 pb-2.5 sm:pb-0 sm:pr-3.5 border-b sm:border-b-0 sm:border-r border-border-subtle flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 text-accent" aria-hidden="true">
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-status-success" />
                            ) : (
                              <Circle className="w-4 h-4 text-text-tertiary" />
                            )}
                          </span>
                          <span
                            className={`text-xs font-semibold font-mono tabular-nums ${
                              item.phase === 'moving-day'
                                ? 'text-accent'
                                : 'text-text-primary'
                            }`}
                          >
                            {item.timingLabel}
                          </span>
                        </div>

                        <span className="text-[11px] text-text-tertiary font-mono tabular-nums sm:pl-6">
                          {item.dateOrTimeLabel}
                        </span>
                      </div>

                      {/* Task Title & Detail Column */}
                      <div className="min-w-0 flex-1 pt-2.5 sm:pt-0 sm:pl-3.5 space-y-1 flex flex-col justify-center">
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            isDone
                              ? 'line-through text-text-secondary'
                              : 'text-text-primary'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-text-secondary leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Suggested Box Mix Summary Footer */}
            <div className="pt-4 border-t border-border-subtle space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold text-text-primary">
                  {isEs ? 'Distribución Sugerida de Cajas' : 'Suggested Box Mix'}
                </h3>
                <span className="text-xs text-text-tertiary">
                  {plan.roomLabel} · {packingStyle} ({plan.factor.toFixed(1)}×)
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3.5 min-w-0">
                  <span className="block text-xs text-text-secondary">
                    {isEs ? 'Cajas pequeñas' : 'Small Boxes'}
                  </span>
                  <span className="mt-1 block text-lg font-bold font-mono tabular-nums text-text-primary">
                    {plan.smallBoxes}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-text-tertiary">
                    {isEs ? 'Libros, vajilla, decoración' : 'Books, dishware, decor'}
                  </span>
                </div>

                <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3.5 min-w-0">
                  <span className="block text-xs text-text-secondary">
                    {isEs ? 'Cajas medianas' : 'Medium Boxes'}
                  </span>
                  <span className="mt-1 block text-lg font-bold font-mono tabular-nums text-text-primary">
                    {plan.mediumBoxes}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-text-tertiary">
                    {isEs ? 'Cocina, ropa, electrónica' : 'Kitchen, clothes, electronics'}
                  </span>
                </div>

                <div className="rounded-xl border border-border-subtle bg-surface-secondary/50 p-3.5 min-w-0">
                  <span className="block text-xs text-text-secondary">
                    {isEs ? 'Cajas grandes' : 'Large Boxes'}
                  </span>
                  <span className="mt-1 block text-lg font-bold font-mono tabular-nums text-text-primary">
                    {plan.largeBoxes}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-text-tertiary">
                    {isEs ? 'Ropa de cama y almohadas' : 'Linens, pillows, bulky items'}
                  </span>
                </div>

                <div className="rounded-xl border border-result-border bg-result-bg p-3.5 min-w-0">
                  <span className="block text-xs font-semibold text-result-text-secondary">
                    {isEs ? 'Total de Cajas Estimadas' : 'Total Estimated Boxes'}
                  </span>
                  <span className="mt-1 block text-lg font-bold font-mono tabular-nums text-result-text">
                    {plan.estimatedBoxes}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-result-text-secondary">
                    {isEs ? 'Incluye 1 caja de esenciales' : 'Includes 1st-night essentials'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        ) : null
      }
    />
  );
}

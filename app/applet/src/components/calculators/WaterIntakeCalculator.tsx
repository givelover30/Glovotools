import React, { useState, useId } from 'react';
import { Droplets, Activity, Sun, Flame, RefreshCw, Download, Save, ShieldCheck } from 'lucide-react';
import { useTranslation } from '../../i18n/I18nContext.tsx';
import { ToolMetricTile, ToolFieldGroup, ToolSplitWorkspace, ToolResultsPanel, ToolInputPanel } from '../calculator/ToolWorkspacePrimitives.tsx';
import PrintResultButton from '../common/PrintResultButton.tsx';

export default function WaterIntakeCalculator() {
  const { language } = useTranslation();
  const isEs = language === 'es';
  const baseId = useId();

  const [unitSystem, setUnitSystem] = useState<'metric' | 'imperial'>('metric');
  const [weight, setWeight] = useState<number>(75); // kg or lbs
  const [activityLevel, setActivityLevel] = useState<number>(1.2); // multiplier
  const [climate, setClimate] = useState<string>('moderate'); // temperate, hot, humid
  const [exerciseMinutes, setExerciseMinutes] = useState<number>(30);
  const [savedStatus, setSavedStatus] = useState(false);

  // Conversion & calculations
  const weightKg = unitSystem === 'imperial' ? weight * 0.453592 : weight;
  const baseWaterMl = weightKg * 35; // ~35ml per kg of body weight
  const activityBonusMl = (activityLevel - 1) * 500;
  const exerciseBonusMl = (exerciseMinutes / 30) * 350; // ~350ml per 30 mins
  const climateMultiplier = climate === 'hot' ? 1.25 : climate === 'humid' ? 1.2 : 1.0;

  const totalDailyMl = Math.round((baseWaterMl + activityBonusMl + exerciseBonusMl) * climateMultiplier);
  const totalDailyLiters = (totalDailyMl / 1000).toFixed(2);
  const totalDailyOz = (totalDailyMl * 0.033814).toFixed(1);
  const standardCups = (totalDailyMl / 240).toFixed(1); // 240ml standard cup

  const handleSave = () => {
    setSavedStatus(true);
    setTimeout(() => setSavedStatus(false), 2000);
  };

  const handleReset = () => {
    setUnitSystem('metric');
    setWeight(75);
    setActivityLevel(1.2);
    setClimate('moderate');
    setExerciseMinutes(30);
  };

  const exportText = `WATER INTAKE & HYDRATION ESTIMATE
----------------------------------------
Unit System: ${unitSystem}
Body Weight: ${weight} ${unitSystem === 'metric' ? 'kg' : 'lbs'}
Activity Level Factor: ${activityLevel}
Climate / Environment: ${climate}
Daily Exercise: ${exerciseMinutes} mins
----------------------------------------
Recommended Daily Intake: ${totalDailyMl} ml (${totalDailyLiters} L / ${totalDailyOz} US fl oz)
Standard Cups (~240ml): ${standardCups} cups
Note: Estimates based on standard physiological guidelines. Adjust based on thirst and clinical advice.`;

  return (
    <ToolSplitWorkspace
      ratio="6-6"
      inputs={
        <ToolInputPanel
          title={isEs ? 'Calculadora de Ingesta de Agua e Hidratación' : 'Hydration & Water Intake Estimator'}
          subtitle={
            isEs
              ? 'Calcula tu objetivo diario de hidratación según peso, actividad, clima y ejercicio.'
              : 'Calculate your daily hydration target based on body weight, activity, climate, and exercise.'
          }
          onClear={handleReset}
          onReset={handleReset}
          clearLabel={isEs ? 'Restablecer' : 'Reset'}
          resetLabel={isEs ? 'Predeterminado' : 'Default'}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-surface-secondary p-2.5 rounded-xl border border-border-subtle">
              <span className="text-xs font-semibold text-text-secondary">{isEs ? 'Sistema de Unidades' : 'Unit System'}</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => { setUnitSystem('metric'); setWeight(75); }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${unitSystem === 'metric' ? 'bg-accent text-white' : 'bg-surface-primary text-text-primary'}`}
                >
                  Metric (kg)
                </button>
                <button
                  type="button"
                  onClick={() => { setUnitSystem('imperial'); setWeight(165); }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${unitSystem === 'imperial' ? 'bg-accent text-white' : 'bg-surface-primary text-text-primary'}`}
                >
                  Imperial (lbs)
                </button>
              </div>
            </div>

            <ToolFieldGroup label={isEs ? `Peso Corporal (${unitSystem === 'metric' ? 'kg' : 'lbs'})` : `Body Weight (${unitSystem === 'metric' ? 'kg' : 'lbs'})`} htmlFor={`${baseId}-weight`}>
              <input
                id={`${baseId}-weight`}
                type="number"
                min={20}
                max={300}
                value={weight}
                onChange={e => setWeight(Number(e.target.value) || 0)}
                className="ui-input font-mono text-sm"
              />
            </ToolFieldGroup>

            <ToolFieldGroup label={isEs ? 'Nivel de Actividad Diaria' : 'Daily Activity Level'} htmlFor={`${baseId}-activity`}>
              <select
                id={`${baseId}-activity`}
                value={activityLevel}
                onChange={e => setActivityLevel(Number(e.target.value))}
                className="ui-input text-sm"
              >
                <option value={1.0}>{isEs ? 'Sedentario / Poco activo' : 'Sedentary / Desk Job'}</option>
                <option value={1.2}>{isEs ? 'Moderadamente activo (1-3 días/sem)' : 'Moderately Active (1-3 days/wk)'}</option>
                <option value={1.4}>{isEs ? 'Muy activo (3-5 días/sem)' : 'Very Active (3-5 days/wk)'}</option>
                <option value={1.6}>{isEs ? 'Atleta / Alta intensidad diaria' : 'Athlete / Daily Intense Training'}</option>
              </select>
            </ToolFieldGroup>

            <div className="grid grid-cols-2 gap-3">
              <ToolFieldGroup label={isEs ? 'Clima / Ambiente' : 'Climate / Environment'} htmlFor={`${baseId}-climate`}>
                <select
                  id={`${baseId}-climate`}
                  value={climate}
                  onChange={e => setClimate(e.target.value)}
                  className="ui-input text-sm"
                >
                  <option value="moderate">{isEs ? 'Templado / Normal' : 'Temperate / Normal'}</option>
                  <option value="hot">{isEs ? 'Caluroso / Seco' : 'Hot / Dry'}</option>
                  <option value="humid">{isEs ? 'Cálido / Húmedo' : 'Warm / Humid'}</option>
                </select>
              </ToolFieldGroup>

              <ToolFieldGroup label={isEs ? 'Ejercicio Diario (min)' : 'Daily Exercise (min)'} htmlFor={`${baseId}-exercise`}>
                <input
                  id={`${baseId}-exercise`}
                  type="number"
                  min={0}
                  max={360}
                  step={5}
                  value={exerciseMinutes}
                  onChange={e => setExerciseMinutes(Number(e.target.value) || 0)}
                  className="ui-input font-mono text-sm"
                />
              </ToolFieldGroup>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleSave}
                className="ui-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savedStatus ? (isEs ? '¡Guardado!' : 'Saved!') : (isEs ? 'Guardar Objetivo' : 'Save Target')}
              </button>
            </div>
          </div>
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          title={isEs ? 'Objetivo de Hidratación Recomendado' : 'Recommended Hydration Target'}
          state="ready"
          primaryLabel={isEs ? 'Ingesta Diaria Sugerida' : 'Suggested Daily Intake'}
          primaryValue={`${totalDailyLiters} L`}
          primaryUnit={`${totalDailyOz} US fl oz`}
          primarySubtext={`~${standardCups} ${isEs ? 'vasos estándar (240ml)' : 'standard cups (240ml)'}`}
          statusLabel="Hydration Target"
          statusTone="accent"
          copyText={exportText}
          copyLabel={isEs ? 'Copiar Estimación' : 'Copy Estimate'}
          copiedLabel={isEs ? 'Copiado' : 'Copied'}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <ToolMetricTile label={isEs ? 'Volumen en Mililitros' : 'Volume in Milliliters'} value={`${totalDailyMl} ml`} accent />
              <ToolMetricTile label={isEs ? 'Vasos de 250ml' : '250ml Glasses'} value={String(Math.round(totalDailyMl / 250))} />
            </div>

            <div className="p-3.5 rounded-xl border border-border-main bg-surface-secondary space-y-2 text-xs text-text-primary">
              <div className="font-bold flex items-center gap-1.5 text-accent">
                <Droplets className="w-4 h-4" />
                <span>{isEs ? 'Desglose del Cálculo' : 'Calculation Breakdown'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border-subtle">
                <span className="text-text-secondary">{isEs ? 'Base por peso corporal:' : 'Body weight baseline:'}</span>
                <span className="font-mono font-bold">{Math.round(baseWaterMl)} ml</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border-subtle">
                <span className="text-text-secondary">{isEs ? 'Ajuste por actividad:' : 'Activity factor adjustment:'}</span>
                <span className="font-mono font-bold">+{Math.round(activityBonusMl)} ml</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border-subtle">
                <span className="text-text-secondary">{isEs ? 'Ajuste por ejercicio:' : 'Exercise supplement:'}</span>
                <span className="font-mono font-bold">+{Math.round(exerciseBonusMl)} ml</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-text-secondary">{isEs ? 'Multiplicador climático:' : 'Climate factor:'}</span>
                <span className="font-mono font-bold">×{climateMultiplier}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isEs
                  ? 'Nota de salud: Esta es una estimación de bienestar general basada en directrices fisiológicas estándar. Consulta con un profesional de la salud para necesidades clínicas específicas.'
                  : 'Health Note: This is a general wellness estimate based on standard physiological guidelines. Consult a healthcare professional for specific clinical needs.'}
              </span>
            </div>

            <div className="flex justify-between items-center pt-2">
              <PrintResultButton />
            </div>
          </div>
        </ToolResultsPanel>
      }
    />
  );
}

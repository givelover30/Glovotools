import { useId, useState, useRef, useEffect, useCallback } from 'react';
import {
  ToolBreakdownList,
  ToolFieldGroup,
  ToolInputPanel,
  ToolMetricTile,
  ToolPresetBar,
  ToolResultsPanel,
  ToolSegmentedControl,
  ToolSplitWorkspace
} from '../calculator/ToolWorkspacePrimitives.tsx';
import type { UiStatusTone } from '../ui/AppPrimitives.tsx';
import { BmiFamilyPdfService } from '../../services/bmiFamilyPdf/bmiFamilyPdfService.ts';

type UnitSystem = 'metric' | 'imperial';

const DEFAULTS = {
  metric: { heightCm: '175', weightKg: '70', age: '30' },
  imperial: { heightFt: '5', heightIn: '9', weightLbs: '154', age: '30' }
};

export default function BmiCalculator() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [unit, setUnit] = useState<UnitSystem>('metric');
  const [heightCm, setHeightCm] = useState<string>(DEFAULTS.metric.heightCm);
  const [weightKg, setWeightKg] = useState<string>(DEFAULTS.metric.weightKg);
  const [ageStr, setAgeStr] = useState<string>(DEFAULTS.metric.age);

  const [heightFt, setHeightFt] = useState<string>(DEFAULTS.imperial.heightFt);
  const [heightIn, setHeightIn] = useState<string>(DEFAULTS.imperial.heightIn);
  const [weightLbs, setWeightLbs] = useState<string>(DEFAULTS.imperial.weightLbs);

  const heightCmId = useId();
  const weightKgId = useId();
  const ageId = useId();
  const heightFtId = useId();
  const heightInId = useId();
  const weightLbsId = useId();

  // Validation & parsing
  const errors: Record<string, string> = {};
  let isEmpty = false;
  let bmi = 0;
  let minIdealWeight = 0;
  let maxIdealWeight = 0;
  let ponderalIndex = 0;

  const age = Number(ageStr);
  const isUnderage = Number.isFinite(age) && age > 0 && age < 20;

  if (ageStr.trim() !== '') {
    if (!Number.isFinite(age) || age < 1 || age > 120) {
      errors.age = 'Enter an adult age between 20 and 120.';
    } else if (age < 20) {
      errors.age = 'Adult BMI calculator is designed for individuals aged 20 and older. Pediatric BMI growth charts apply for ages 2–19.';
    }
  }

  if (unit === 'metric') {
    if (heightCm.trim() === '' || weightKg.trim() === '' || ageStr.trim() === '') {
      isEmpty = true;
    } else {
      const hCm = Number(heightCm);
      const wKg = Number(weightKg);
      if (!Number.isFinite(hCm) || hCm <= 0 || hCm > 300) {
        errors.heightCm = 'Enter a height between 1 and 300 cm.';
      }
      if (!Number.isFinite(wKg) || wKg <= 0 || wKg > 500) {
        errors.weightKg = 'Enter a weight between 1 and 500 kg.';
      }
      if (Object.keys(errors).length === 0 && !isUnderage) {
        const heightM = hCm / 100;
        if (heightM > 0) {
          bmi = wKg / (heightM * heightM);
          ponderalIndex = wKg / (heightM * heightM * heightM);
          // Healthy weight range: BMI 18.5 (inclusive) to <25.0 (exclusive upper boundary)
          minIdealWeight = Number((18.5 * heightM * heightM).toFixed(1));
          maxIdealWeight = Number((25.0 * heightM * heightM).toFixed(1));
        }
      }
    }
  } else {
    if (heightFt.trim() === '' || weightLbs.trim() === '' || ageStr.trim() === '') {
      isEmpty = true;
    } else {
      const hFt = Number(heightFt);
      const hIn = heightIn.trim() === '' ? 0 : Number(heightIn);
      const wLbs = Number(weightLbs);
      if (!Number.isFinite(hFt) || hFt < 1 || hFt > 9) {
        errors.heightFt = 'Enter feet between 1 and 9.';
      }
      if (!Number.isFinite(hIn) || hIn < 0 || hIn >= 12) {
        errors.heightIn = 'Enter inches between 0 and 11.9.';
      }
      if (!Number.isFinite(wLbs) || wLbs <= 0 || wLbs > 1100) {
        errors.weightLbs = 'Enter a weight between 1 and 1,100 lbs.';
      }
      if (Object.keys(errors).length === 0 && !isUnderage) {
        const totalInches = hFt * 12 + hIn;
        const heightM = totalInches * 0.0254;
        if (totalInches > 0) {
          bmi = (wLbs * 703) / (totalInches * totalInches);
          ponderalIndex = (wLbs * 703) / (heightM * heightM * heightM);
          // Healthy weight range: BMI 18.5 (inclusive) to <25.0 (exclusive upper boundary)
          minIdealWeight = Number(((18.5 * totalInches * totalInches) / 703).toFixed(1));
          maxIdealWeight = Number(((25.0 * totalInches * totalInches) / 703).toFixed(1));
        }
      }
    }
  }

  const hasErrors = Object.keys(errors).length > 0;
  const roundedBmi = Number.isFinite(bmi) && bmi > 0 && !isUnderage ? Number(bmi.toFixed(1)) : 0;
  const bmiPrime = roundedBmi > 0 ? Number((roundedBmi / 25).toFixed(2)) : 0;
  const roundedPi = Number.isFinite(ponderalIndex) && ponderalIndex > 0 && !isUnderage ? Number(ponderalIndex.toFixed(1)) : 0;

  // WHO Classification (exact thresholds)
  let category = 'Normal weight';
  let statusTone: UiStatusTone = 'success';
  if (roundedBmi < 18.5) {
    category = 'Underweight';
    statusTone = 'warning';
  } else if (roundedBmi >= 18.5 && roundedBmi < 25.0) {
    category = 'Normal weight (<25.0 exclusive)';
    statusTone = 'success';
  } else if (roundedBmi >= 25.0 && roundedBmi < 30) {
    category = 'Overweight';
    statusTone = 'warning';
  } else if (roundedBmi >= 30 && roundedBmi < 35) {
    category = 'Obesity Class I';
    statusTone = 'error';
  } else if (roundedBmi >= 35 && roundedBmi < 40) {
    category = 'Obesity Class II';
    statusTone = 'error';
  } else if (roundedBmi >= 40) {
    category = 'Obesity Class III';
    statusTone = 'error';
  }

  // Gauge indicator position (maps BMI 14..42 to 0%..100%)
  const markerPercent = Math.max(0, Math.min(100, ((roundedBmi - 14) / (42 - 14)) * 100));

  const weightUnitLabel = unit === 'metric' ? 'kg' : 'lbs';
  const currentWeightNum = unit === 'metric' ? Number(weightKg) : Number(weightLbs);
  const deltaToHealthy =
    !isEmpty && !hasErrors && Number.isFinite(currentWeightNum) && !isUnderage
      ? currentWeightNum < minIdealWeight
        ? `+${(minIdealWeight - currentWeightNum).toFixed(1)} ${weightUnitLabel} to reach 18.5 BMI`
        : currentWeightNum > maxIdealWeight
          ? `-${(currentWeightNum - maxIdealWeight).toFixed(1)} ${weightUnitLabel} to reach <25.0 BMI upper limit`
          : 'Within the WHO healthy weight range (BMI 18.5 to <25.0)'
      : '';

  const handleReset = () => {
    setHeightCm(DEFAULTS.metric.heightCm);
    setWeightKg(DEFAULTS.metric.weightKg);
    setAgeStr(DEFAULTS.metric.age);
    setHeightFt(DEFAULTS.imperial.heightFt);
    setHeightIn(DEFAULTS.imperial.heightIn);
    setWeightLbs(DEFAULTS.imperial.weightLbs);
  };

  const handleClear = () => {
    if (unit === 'metric') {
      setHeightCm('');
      setWeightKg('');
    } else {
      setHeightFt('');
      setHeightIn('');
      setWeightLbs('');
    }
    setAgeStr('');
  };

  const resultState: 'ready' | 'empty' | 'error' = hasErrors || isUnderage
    ? 'error'
    : isEmpty || roundedBmi <= 0
      ? 'empty'
      : 'ready';

  const copySummary = `Adult BMI: ${roundedBmi} kg/m² (${category}) | BMI Prime: ${bmiPrime} | Ponderal Index: ${roundedPi} kg/m³ | Healthy weight range: ${minIdealWeight}–<${maxIdealWeight} ${weightUnitLabel} (BMI 18.5 to <25.0 exclusive)`;

  const handleSavePdf = useCallback(() => {
    if (hasErrors || isUnderage || roundedBmi <= 0) return;
    const report = BmiFamilyPdfService.generateAdultBmi({
      age,
      heightCm: unit === 'metric' ? Number(heightCm) : (Number(heightFt) * 12 + Number(heightIn || 0)) * 0.0254 * 100,
      weightKg: unit === 'metric' ? Number(weightKg) : Number(weightLbs) / 2.20462262,
      system: unit,
      inputHeight: unit === 'metric' ? Number(heightCm) : Number(heightFt) * 12 + Number(heightIn || 0),
      inputWeight: Number(unit === 'metric' ? weightKg : weightLbs),
      bmi: roundedBmi,
      bmiCategory: category,
      minIdealWeight,
      maxIdealWeight,
      bmiPrime,
      ponderalIndex: roundedPi
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [hasErrors, isUnderage, roundedBmi, age, unit, heightCm, heightFt, heightIn, weightKg, weightLbs, category, minIdealWeight, maxIdealWeight, bmiPrime, roundedPi]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onCustomExport = (event: Event) => {
      event.preventDefault();
      handleSavePdf();
    };
    el.addEventListener('glovo:export-pdf', onCustomExport);
    return () => {
      el.removeEventListener('glovo:export-pdf', onCustomExport);
    };
  }, [handleSavePdf]);

  const heightSliderVal = Math.min(220, Math.max(120, Number(heightCm) || 175));
  const weightSliderVal = Math.min(160, Math.max(30, Number(weightKg) || 70));

  return (
    <div ref={rootRef} data-custom-pdf-export="true">
      <ToolSplitWorkspace
        inputs={
        <ToolInputPanel
          title="Adult Measurements & Profile"
          subtitle="Designed for adults aged 20 and older (WHO / CDC standards)."
          onReset={handleReset}
          onClear={handleClear}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="ui-label">Unit system</span>
            <ToolSegmentedControl
              ariaLabel="BMI unit system"
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'metric', label: 'Metric (cm, kg)' },
                { value: 'imperial', label: 'Imperial (ft, in, lbs)' }
              ]}
            />
          </div>

          <ToolFieldGroup
            label="Age"
            htmlFor={ageId}
            unit="years"
            hint="Adult BMI classifications require age 20 or older."
            error={errors.age}
          >
            <input
              id={ageId}
              type="number"
              min={1}
              max={120}
              value={ageStr}
              onChange={(e) => setAgeStr(e.target.value)}
              placeholder="30"
              className="ui-input font-mono tabular-nums"
            />
          </ToolFieldGroup>

          {isUnderage && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
              <strong>Age Eligibility Advisory:</strong> You entered an age under 20. Adult BMI classifications are not appropriate for individuals under 20. Please use pediatric BMI growth charts instead.
            </div>
          )}

          {unit === 'metric' ? (
            <div className="space-y-4">
              <ToolFieldGroup
                label="Height"
                htmlFor={heightCmId}
                unit="cm"
                error={errors.heightCm}
              >
                <input
                  id={heightCmId}
                  type="number"
                  min={50}
                  max={250}
                  step="any"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="175"
                  className="ui-input font-mono tabular-nums"
                />
                <input
                  type="range"
                  aria-label="Height slider in centimeters"
                  min={120}
                  max={220}
                  value={heightSliderVal}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full mt-2 accent-accent cursor-pointer"
                />
              </ToolFieldGroup>

              <ToolFieldGroup
                label="Weight"
                htmlFor={weightKgId}
                unit="kg"
                error={errors.weightKg}
              >
                <input
                  id={weightKgId}
                  type="number"
                  min={20}
                  max={300}
                  step="any"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="70"
                  className="ui-input font-mono tabular-nums"
                />
                <input
                  type="range"
                  aria-label="Weight slider in kilograms"
                  min={30}
                  max={160}
                  value={weightSliderVal}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full mt-2 accent-accent cursor-pointer"
                />
              </ToolFieldGroup>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup
                  label="Height (Feet)"
                  htmlFor={heightFtId}
                  unit="ft"
                  error={errors.heightFt}
                >
                  <input
                    id={heightFtId}
                    type="number"
                    min={1}
                    max={9}
                    value={heightFt}
                    onChange={(e) => setHeightFt(e.target.value)}
                    placeholder="5"
                    className="ui-input font-mono tabular-nums"
                  />
                </ToolFieldGroup>

                <ToolFieldGroup
                  label="Height (Inches)"
                  htmlFor={heightInId}
                  unit="in"
                  error={errors.heightIn}
                >
                  <input
                    id={heightInId}
                    type="number"
                    min={0}
                    max={11}
                    step="any"
                    value={heightIn}
                    onChange={(e) => setHeightIn(e.target.value)}
                    placeholder="9"
                    className="ui-input font-mono tabular-nums"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup
                label="Weight"
                htmlFor={weightLbsId}
                unit="lbs"
                error={errors.weightLbs}
              >
                <input
                  id={weightLbsId}
                  type="number"
                  min={50}
                  max={600}
                  step="any"
                  value={weightLbs}
                  onChange={(e) => setWeightLbs(e.target.value)}
                  placeholder="154"
                  className="ui-input font-mono tabular-nums"
                />
              </ToolFieldGroup>
            </div>
          )}

          <ToolPresetBar
            label="Quick examples:"
            presets={[
              {
                label: '30 yrs · 175 cm · 70 kg',
                onSelect: () => {
                  setUnit('metric');
                  setAgeStr('30');
                  setHeightCm('175');
                  setWeightKg('70');
                }
              },
              {
                label: '45 yrs · 165 cm · 74 kg',
                onSelect: () => {
                  setUnit('metric');
                  setAgeStr('45');
                  setHeightCm('165');
                  setWeightKg('74');
                }
              },
              {
                label: '35 yrs · 5\'9" · 154 lbs',
                onSelect: () => {
                  setUnit('imperial');
                  setAgeStr('35');
                  setHeightFt('5');
                  setHeightIn('9');
                  setWeightLbs('154');
                }
              }
            ]}
          />
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          title="Adult BMI Result"
          state={resultState}
          primaryLabel="Body Mass Index (BMI)"
          primaryValue={roundedBmi.toFixed(1)}
          primaryUnit="kg/m²"
          primarySubtext={deltaToHealthy}
          statusLabel={category}
          statusTone={statusTone}
          copyText={copySummary}
          emptyTitle="Enter age, height and weight"
          emptyDescription="Provide age (20+), height, and weight on the left to compute your adult BMI, BMI Prime, Ponderal Index, and healthy weight range."
          errorTitle={isUnderage ? 'Age Eligibility Requirement' : 'Invalid measurement'}
          errorMessage={
            isUnderage
              ? 'Adult BMI classifications do not apply to individuals under 20 years of age. Please use pediatric growth charts.'
              : Object.values(errors)[0] || 'Check your input values and try again.'
          }
        >
          {/* Live WHO BMI Spectrum Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium text-text-tertiary">
              <span>Under (&lt;18.5)</span>
              <span>Normal (18.5–&lt;25.0)</span>
              <span>Over (25.0–29.9)</span>
              <span>Obese (&ge;30.0)</span>
            </div>
            <div className="relative pt-1 pb-1">
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-surface-secondary border border-border-subtle">
                <div className="bg-amber-400/90 w-[15%] h-full" title="Underweight" />
                <div className="bg-emerald-500 w-[22%] h-full" title="Normal weight (<25.0 exclusive upper limit)" />
                <div className="bg-orange-400/90 w-[17%] h-full" title="Overweight" />
                <div className="bg-rose-500 flex-1 h-full" title="Obese" />
              </div>
              <div
                aria-hidden="true"
                style={{ left: `${markerPercent}%` }}
                className="absolute top-0 -translate-x-1/2 w-3.5 h-4.5 rounded-sm bg-text-primary border-2 border-surface shadow-xs transition-all duration-200"
              />
            </div>
          </div>

          {/* Secondary Metric Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <ToolMetricTile
              label="Healthy Weight Range"
              value={`${minIdealWeight} – <${maxIdealWeight} ${weightUnitLabel}`}
              hint="BMI 18.5 to <25.0 (exclusive upper limit)"
              accent
            />
            <ToolMetricTile
              label="BMI Prime"
              value={bmiPrime.toFixed(2)}
              hint="Ratio to upper normal (25.0)"
            />
            <ToolMetricTile
              label="Ponderal Index"
              value={`${roundedPi} kg/m³`}
              hint="Volumetric density"
            />
          </div>

          <ToolBreakdownList
            items={[
              { label: 'Underweight', value: '< 18.5 kg/m²', highlight: category === 'Underweight' },
              { label: 'Normal weight (Exclusive upper limit)', value: '18.5 – < 25.0 kg/m²', highlight: category.startsWith('Normal weight') },
              { label: 'Overweight', value: '25.0 – 29.9 kg/m²', highlight: category === 'Overweight' },
              { label: 'Obesity Class I', value: '30.0 – 34.9 kg/m²', highlight: category === 'Obesity Class I' },
              { label: 'Obesity Class II', value: '35.0 – 39.9 kg/m²', highlight: category === 'Obesity Class II' },
              { label: 'Obesity Class III (Severe)', value: '≥ 40.0 kg/m²', highlight: category === 'Obesity Class III' }
            ]}
          />
        </ToolResultsPanel>
      }
    />
    </div>
  );
}

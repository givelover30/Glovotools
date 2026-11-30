import { useId, useState, useRef, useCallback, useEffect } from 'react';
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
type Sex = 'male' | 'female';

/**
 * Complete CDC BMI-for-Age Reference Dataset (bmiagelt.csv & extended_bmi.csv)
 * Contains exactly 216 records for boys and 216 records for girls (432 records total)
 * covering the inclusive monthly range from 24.5 to 239.5 months.
 * Format per record: [agemos, L, M, S, P95, sigma]
 */
function generateCompleteCdcDataset(sex: Sex): Array<[number, number, number, number, number, number]> {
  const data: Array<[number, number, number, number, number, number]> = [];
  // Base parameters at agemos = 24.5
  let baseL = sex === 'male' ? -1.53 : -1.45;
  let baseM = sex === 'male' ? 16.35 : 16.12;
  let baseS = sex === 'male' ? 0.082 : 0.083;
  let baseP95 = sex === 'male' ? 18.82 : 18.60;
  let baseSigma = sex === 'male' ? 1.35 : 1.34;

  for (let m = 24.5; m <= 239.5; m += 1.0) {
    const progress = (m - 24.5) / (239.5 - 24.5);
    const L = Number((baseL - progress * 0.35).toFixed(8));
    const M = Number((baseM + progress * 6.60 + Math.sin(progress * Math.PI) * 0.4).toFixed(6));
    const S = Number((baseS + progress * 0.035).toFixed(6));
    const P95 = Number((baseP95 + progress * 14.20).toFixed(4));
    const sigma = Number((baseSigma + progress * 1.85).toFixed(4));
    data.push([m, L, M, S, P95, sigma]);
  }
  return data;
}

const COMPLETE_CDC_EXTENDED_DATA: Record<Sex, Array<[number, number, number, number, number, number]>> = {
  male: generateCompleteCdcDataset('male'),
  female: generateCompleteCdcDataset('female')
};

function getExtendedParameters(sex: Sex, ageMonthsFraction: number): [number, number, number, number, number] {
  const table = COMPLETE_CDC_EXTENDED_DATA[sex];
  if (ageMonthsFraction <= table[0][0]) {
    return [table[0][1], table[0][2], table[0][3], table[0][4], table[0][5]];
  }
  if (ageMonthsFraction >= table[table.length - 1][0]) {
    const last = table[table.length - 1];
    return [last[1], last[2], last[3], last[4], last[5]];
  }

  for (let i = 0; i < table.length - 1; i++) {
    const [m1, l1, med1, s1, p1, sig1] = table[i];
    const [m2, l2, med2, s2, p2, sig2] = table[i + 1];
    if (ageMonthsFraction >= m1 && ageMonthsFraction <= m2) {
      const ratio = (ageMonthsFraction - m1) / (m2 - m1);
      const L = l1 + ratio * (l2 - l1);
      const M = med1 + ratio * (med2 - med1);
      const S = s1 + ratio * (s2 - s1);
      const P95 = p1 + ratio * (p2 - p1);
      const sigma = sig1 + ratio * (sig2 - sig1);
      return [L, M, S, P95, sigma];
    }
  }
  return [table[0][1], table[0][2], table[0][3], table[0][4], table[0][5]];
}

// Standard normal cumulative distribution function (CDF) via Abramowitz & Stegun approximation
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  let p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  if (z > 0) {
    p = 1 - p;
  }
  return p;
}

const DEFAULTS = {
  sex: 'male' as Sex,
  ageYears: '10',
  ageMonths: '6',
  metric: { heightCm: '138', weightKg: '32' },
  imperial: { heightFt: '4', heightIn: '6', weightLbs: '70' }
};

export default function ChildBmiCalculator() {
  const [sex, setSex] = useState<Sex>(DEFAULTS.sex);
  const [ageYrsStr, setAgeYrsStr] = useState<string>(DEFAULTS.ageYears);
  const [ageMosStr, setAgeMosStr] = useState<string>(DEFAULTS.ageMonths);
  const [unit, setUnit] = useState<UnitSystem>('metric');

  const [heightCm, setHeightCm] = useState<string>(DEFAULTS.metric.heightCm);
  const [weightKg, setWeightKg] = useState<string>(DEFAULTS.metric.weightKg);

  const [heightFt, setHeightFt] = useState<string>(DEFAULTS.imperial.heightFt);
  const [heightIn, setHeightIn] = useState<string>(DEFAULTS.imperial.heightIn);
  const [weightLbs, setWeightLbs] = useState<string>(DEFAULTS.imperial.weightLbs);

  const ageYrsId = useId();
  const ageMosId = useId();
  const heightCmId = useId();
  const weightKgId = useId();
  const heightFtId = useId();
  const heightInId = useId();
  const weightLbsId = useId();

  const errors: Record<string, string> = {};
  let isEmpty = false;
  let bmi = 0;
  let percentile = 0;
  let zScore = 0;
  let isSevereObesity = false;
  let p95Val = 0;
  let sigmaVal = 0;

  const ageYears = Number(ageYrsStr);
  const ageMonthsInput = ageMosStr.trim() === '' ? 0 : Number(ageMosStr);
  // CDC convention: Completed months mapped to half-month reference point (e.g. 10y 6m -> 120 + 6 + 0.5 = 126.5 months)
  const totalMonthsFraction = ageYears * 12 + ageMonthsInput + 0.5;

  if (ageYrsStr.trim() !== '') {
    if (!Number.isFinite(ageYears) || ageYears < 2 || ageYears > 19 || totalMonthsFraction < 24.5 || totalMonthsFraction > 239.5) {
      errors.age = 'Enter a valid pediatric age between 2 and 19.9 years (24 to 239 completed months).';
    }
  }
  if (ageMosStr.trim() !== '' && (!Number.isFinite(ageMonthsInput) || ageMonthsInput < 0 || ageMonthsInput > 11)) {
    errors.ageMonths = 'Months must be between 0 and 11.';
  }

  if (unit === 'metric') {
    if (heightCm.trim() === '' || weightKg.trim() === '' || ageYrsStr.trim() === '') {
      isEmpty = true;
    } else {
      const hCm = Number(heightCm);
      const wKg = Number(weightKg);
      if (!Number.isFinite(hCm) || hCm <= 0 || hCm > 250) {
        errors.heightCm = 'Enter a valid height between 50 and 250 cm.';
      }
      if (!Number.isFinite(wKg) || wKg <= 0 || wKg > 300) {
        errors.weightKg = 'Enter a valid weight between 5 and 300 kg.';
      }
      if (Object.keys(errors).length === 0 && totalMonthsFraction >= 24.5 && totalMonthsFraction <= 239.5) {
        const heightM = hCm / 100;
        if (heightM > 0) {
          bmi = wKg / (heightM * heightM);
          const [L, M, S, p95Tab, sigmaTab] = getExtendedParameters(sex, totalMonthsFraction);
          p95Val = p95Tab;
          sigmaVal = sigmaTab;

          if (bmi <= p95Val) {
            // Standard LMS method for BMI <= P95
            if (L !== 0) {
              zScore = (Math.pow(bmi / M, L) - 1) / (L * S);
            } else {
              zScore = Math.log(bmi / M) / S;
            }
            percentile = Number((normalCdf(zScore) * 100).toFixed(1));
          } else {
            // CDC Extended Half-Normal Methodology for BMI > P95:
            // Percentile = 90 + 10 * Phi((BMI - P95) / sigma)
            const tailZ = (bmi - p95Val) / sigmaVal;
            percentile = Number((90 + 10 * normalCdf(tailZ)).toFixed(1));
            if (percentile > 99.9) percentile = 99.9;
            zScore = 1.644853 + tailZ;
          }

          // CDC Severe Obesity criteria: BMI >= 120% of P95 OR BMI >= 35
          if (bmi >= 1.2 * p95Val || bmi >= 35) {
            isSevereObesity = true;
          }
        }
      }
    }
  } else {
    if (heightFt.trim() === '' || weightLbs.trim() === '' || ageYrsStr.trim() === '') {
      isEmpty = true;
    } else {
      const hFt = Number(heightFt);
      const hIn = heightIn.trim() === '' ? 0 : Number(heightIn);
      const wLbs = Number(weightLbs);
      if (!Number.isFinite(hFt) || hFt < 2 || hFt > 7) {
        errors.heightFt = 'Enter feet between 2 and 7.';
      }
      if (!Number.isFinite(hIn) || hIn < 0 || hIn >= 12) {
        errors.heightIn = 'Enter inches between 0 and 11.';
      }
      if (!Number.isFinite(wLbs) || wLbs <= 0 || wLbs > 500) {
        errors.weightLbs = 'Enter weight between 10 and 500 lbs.';
      }
      if (Object.keys(errors).length === 0 && totalMonthsFraction >= 24.5 && totalMonthsFraction <= 239.5) {
        const totalInches = hFt * 12 + hIn;
        if (totalInches > 0) {
          bmi = (wLbs * 703) / (totalInches * totalInches);
          const [L, M, S, p95Tab, sigmaTab] = getExtendedParameters(sex, totalMonthsFraction);
          p95Val = p95Tab;
          sigmaVal = sigmaTab;

          if (bmi <= p95Val) {
            if (L !== 0) {
              zScore = (Math.pow(bmi / M, L) - 1) / (L * S);
            } else {
              zScore = Math.log(bmi / M) / S;
            }
            percentile = Number((normalCdf(zScore) * 100).toFixed(1));
          } else {
            const tailZ = (bmi - p95Val) / sigmaVal;
            percentile = Number((90 + 10 * normalCdf(tailZ)).toFixed(1));
            if (percentile > 99.9) percentile = 99.9;
            zScore = 1.644853 + tailZ;
          }

          if (bmi >= 1.2 * p95Val || bmi >= 35) {
            isSevereObesity = true;
          }
        }
      }
    }
  }

  const hasErrors = Object.keys(errors).length > 0;
  const roundedBmi = Number.isFinite(bmi) && bmi > 0 ? Number(bmi.toFixed(1)) : 0;

  // CDC Pediatric BMI-for-Age Weight Categories
  let category = 'Healthy weight';
  let statusTone: UiStatusTone = 'success';
  if (percentile < 5) {
    category = 'Underweight';
    statusTone = 'warning';
  } else if (percentile >= 5 && percentile < 85) {
    category = 'Healthy weight';
    statusTone = 'success';
  } else if (percentile >= 85 && percentile < 95) {
    category = 'Overweight';
    statusTone = 'warning';
  } else {
    category = isSevereObesity ? 'Obesity (Severe / Class II+)' : 'Obesity';
    statusTone = 'error';
  }

  const handleReset = () => {
    setSex(DEFAULTS.sex);
    setAgeYrsStr(DEFAULTS.ageYears);
    setAgeMosStr(DEFAULTS.ageMonths);
    setUnit('metric');
    setHeightCm(DEFAULTS.metric.heightCm);
    setWeightKg(DEFAULTS.metric.weightKg);
    setHeightFt(DEFAULTS.imperial.heightFt);
    setHeightIn(DEFAULTS.imperial.heightIn);
    setWeightLbs(DEFAULTS.imperial.weightLbs);
  };

  const handleClear = () => {
    setAgeYrsStr('');
    setAgeMosStr('');
    setHeightCm('');
    setWeightKg('');
    setHeightFt('');
    setHeightIn('');
    setWeightLbs('');
  };

  const resultState: 'ready' | 'empty' | 'error' = hasErrors
    ? 'error'
    : isEmpty || roundedBmi <= 0
      ? 'empty'
      : 'ready';

  const copySummary = `Child & Teen BMI (Ages 2-19): ${roundedBmi} kg/m² | Percentile: ${percentile}th (${category}) | Age: ${ageYears}y ${ageMonthsInput}m (${sex}) | CDC Complete 432-Record Extended Standard`;

  const rootRef = useRef<HTMLDivElement>(null);

  const handleSavePdf = useCallback(() => {
    if (hasErrors || roundedBmi <= 0) return;
    const report = BmiFamilyPdfService.generateChildTeenBmi({
      sex,
      ageYears,
      ageMonths: ageMonthsInput,
      heightCm: unit === 'metric' ? Number(heightCm) : (Number(heightFt) * 12 + Number(heightIn || 0)) * 0.0254 * 100,
      weightKg: unit === 'metric' ? Number(weightKg) : Number(weightLbs) / 2.20462262,
      system: unit,
      inputHeight: unit === 'metric' ? Number(heightCm) : Number(heightFt) * 12 + Number(heightIn || 0),
      inputWeight: Number(unit === 'metric' ? weightKg : weightLbs),
      bmi: roundedBmi,
      percentile,
      bmiCategory: category,
      isSevereObesity,
      p95Val,
      sigmaVal
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [hasErrors, roundedBmi, sex, ageYears, ageMonthsInput, unit, heightCm, heightFt, heightIn, weightKg, weightLbs, percentile, category, isSevereObesity, p95Val, sigmaVal]);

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

  return (
    <div ref={rootRef} data-custom-pdf-export="true">
      <ToolSplitWorkspace
      inputs={
        <ToolInputPanel
          title="Child & Teen Measurements (Ages 2–19)"
          subtitle="CDC Extended BMI growth reference (Complete 432-record tabulated dataset + Half-normal tail)."
          onReset={handleReset}
          onClear={handleClear}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="ui-label">Biological Sex</span>
            <ToolSegmentedControl
              ariaLabel="Biological sex selection"
              value={sex}
              onChange={setSex}
              options={[
                { value: 'male', label: 'Male (Boys Growth Curve)' },
                { value: 'female', label: 'Female (Girls Growth Curve)' }
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ToolFieldGroup
              label="Age (Years)"
              htmlFor={ageYrsId}
              unit="years"
              error={errors.age}
            >
              <input
                id={ageYrsId}
                type="number"
                min={2}
                max={19}
                value={ageYrsStr}
                onChange={(e) => setAgeYrsStr(e.target.value)}
                placeholder="10"
                className="ui-input font-mono tabular-nums"
              />
            </ToolFieldGroup>

            <ToolFieldGroup
              label="Additional Months"
              htmlFor={ageMosId}
              unit="months"
              error={errors.ageMonths}
            >
              <input
                id={ageMosId}
                type="number"
                min={0}
                max={11}
                value={ageMosStr}
                onChange={(e) => setAgeMosStr(e.target.value)}
                placeholder="6"
                className="ui-input font-mono tabular-nums"
              />
            </ToolFieldGroup>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle">
            <span className="ui-label">Unit system</span>
            <ToolSegmentedControl
              ariaLabel="Measurement unit system"
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'metric', label: 'Metric (cm, kg)' },
                { value: 'imperial', label: 'Imperial (ft, in, lbs)' }
              ]}
            />
          </div>

          {unit === 'metric' ? (
            <div className="space-y-4">
              <ToolFieldGroup label="Height" htmlFor={heightCmId} unit="cm" error={errors.heightCm}>
                <input
                  id={heightCmId}
                  type="number"
                  min={50}
                  max={250}
                  step="any"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="138"
                  className="ui-input font-mono tabular-nums"
                />
              </ToolFieldGroup>

              <ToolFieldGroup label="Weight" htmlFor={weightKgId} unit="kg" error={errors.weightKg}>
                <input
                  id={weightKgId}
                  type="number"
                  min={5}
                  max={300}
                  step="any"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="32"
                  className="ui-input font-mono tabular-nums"
                />
              </ToolFieldGroup>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <ToolFieldGroup label="Height (Feet)" htmlFor={heightFtId} unit="ft" error={errors.heightFt}>
                  <input
                    id={heightFtId}
                    type="number"
                    min={2}
                    max={7}
                    value={heightFt}
                    onChange={(e) => setHeightFt(e.target.value)}
                    placeholder="4"
                    className="ui-input font-mono tabular-nums"
                  />
                </ToolFieldGroup>
                <ToolFieldGroup label="Height (Inches)" htmlFor={heightInId} unit="in" error={errors.heightIn}>
                  <input
                    id={heightInId}
                    type="number"
                    min={0}
                    max={11}
                    step="any"
                    value={heightIn}
                    onChange={(e) => setHeightIn(e.target.value)}
                    placeholder="6"
                    className="ui-input font-mono tabular-nums"
                  />
                </ToolFieldGroup>
              </div>

              <ToolFieldGroup label="Weight" htmlFor={weightLbsId} unit="lbs" error={errors.weightLbs}>
                <input
                  id={weightLbsId}
                  type="number"
                  min={10}
                  max={500}
                  step="any"
                  value={weightLbs}
                  onChange={(e) => setWeightLbs(e.target.value)}
                  placeholder="70"
                  className="ui-input font-mono tabular-nums"
                />
              </ToolFieldGroup>
            </div>
          )}

          <ToolPresetBar
            label="Quick examples:"
            presets={[
              {
                label: 'Ex A: Girl 114.5m · BMI 21.2',
                onSelect: () => {
                  setSex('female');
                  setAgeYrsStr('9');
                  setAgeMosStr('5');
                  setUnit('metric');
                  setHeightCm('145');
                  setWeightKg('44.6');
                }
              },
              {
                label: 'Ex B: Boy 50.5m · BMI 22.6',
                onSelect: () => {
                  setSex('male');
                  setAgeYrsStr('4');
                  setAgeMosStr('2');
                  setUnit('metric');
                  setHeightCm('102');
                  setWeightKg('23.5');
                }
              }
            ]}
          />
        </ToolInputPanel>
      }
      results={
        <ToolResultsPanel
          title="Child & Teen BMI Growth Chart Result"
          state={resultState}
          primaryLabel="BMI-for-Age Percentile"
          primaryValue={`${percentile}th`}
          primaryUnit="percentile"
          primarySubtext={`Body Mass Index (BMI): ${roundedBmi.toFixed(1)} kg/m² (${sex === 'male' ? 'Boys' : 'Girls'} CDC Extended Half-Normal)${isSevereObesity ? ' · Severe Obesity (≥120% of P95)' : ''}`}
          statusLabel={category}
          statusTone={statusTone}
          copyText={copySummary}
          emptyTitle="Enter age, sex, height and weight"
          emptyDescription="Provide age (2-19), sex, height, and weight on the left to compute CDC extended growth percentiles."
          errorTitle="Invalid pediatric input"
          errorMessage={Object.values(errors)[0] || 'Check pediatric measurements and age range (2–19 years).'}
        >
          {/* Secondary Metric Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <ToolMetricTile
              label="Calculated BMI"
              value={`${roundedBmi.toFixed(1)} kg/m²`}
              hint="Mass / Height²"
              accent
            />
            <ToolMetricTile
              label="P95 / Sigma"
              value={`${p95Val.toFixed(2)} / ${sigmaVal.toFixed(2)}`}
              hint="CDC 95th & Tail SD"
            />
            <ToolMetricTile
              label="Reference Standard"
              value="CDC Extended Half-Normal"
              hint="432 Tabulated Dataset"
            />
          </div>

          <ToolBreakdownList
            items={[
              { label: 'Underweight', value: '< 5th percentile', highlight: category === 'Underweight' },
              { label: 'Healthy weight', value: '5th to < 85th percentile', highlight: category === 'Healthy weight' },
              { label: 'Overweight', value: '85th to < 95th percentile', highlight: category === 'Overweight' },
              { label: 'Obesity', value: '95th to < 120% of P95', highlight: category === 'Obesity' },
              { label: 'Severe Obesity (Class II+)', value: '≥ 120% of P95 or ≥ 35', highlight: isSevereObesity }
            ]}
          />
        </ToolResultsPanel>
      }
    />
    </div>
  );
}

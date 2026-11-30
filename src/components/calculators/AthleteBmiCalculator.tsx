import React, { useCallback, useEffect, useRef, useState } from 'react';
import { 
  calculateAthleteBmi, 
  AthleteBmiResult, 
  SportType, 
  TrainingLevel 
} from '../../engine/athleteBmiEngine';
import { Scale, Activity, Trophy, AlertTriangle, Info, Copy, FileText, Printer, Check, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { downloadAthleteBmiPdf } from '../../services/athleteBmiPdfService';

export default function AthleteBmiCalculator() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [system, setSystem] = useState<'metric' | 'imperial'>('metric');
  const [age, setAge] = useState<string>('28');
  const [height, setHeight] = useState<string>('180');
  const [weight, setWeight] = useState<string>('85');
  const [sportType, setSportType] = useState<SportType>('strength');
  const [trainingLevel, setTrainingLevel] = useState<TrainingLevel>('competitive');
  const [waist, setWaist] = useState<string>('');
  const [bodyFat, setBodyFat] = useState<string>('');
  const [prevWeight, setPrevWeight] = useState<string>('');

  const [copied, setCopied] = useState(false);

  const numAge = parseInt(age, 10) || 0;
  const numHeight = parseFloat(height) || 0;
  const numWeight = parseFloat(weight) || 0;
  const numWaist = waist !== '' ? parseFloat(waist) : undefined;
  const numBodyFat = bodyFat !== '' ? parseFloat(bodyFat) : undefined;
  const numPrevWeight = prevWeight !== '' ? parseFloat(prevWeight) : undefined;

  const result: AthleteBmiResult = calculateAthleteBmi({
    age: numAge,
    height: numHeight,
    weight: numWeight,
    system,
    sportType,
    trainingLevel,
    waist: numWaist,
    bodyFat: numBodyFat,
    prevWeight: numPrevWeight
  });

  const handleCopy = () => {
    const text = `Athlete BMI Assessment Report (Age ${result.age}, Sport: ${sportType}):
BMI Score: ${result.bmi} (${result.bmiCategory})
Training Level: ${trainingLevel}
Healthy-Weight Reference Range: ${system === 'metric' ? `${result.healthyWeightMinKg}–${result.healthyWeightMaxKg} kg` : `${result.healthyWeightMinLbs.toFixed(1)}–${result.healthyWeightMaxLbs.toFixed(1)} lbs`}
${result.waistSupplied && result.whtr ? `Waist-to-Height Ratio: ${result.whtr} (${result.whtrInterpretation})` : ''}
${result.bodyFatSupplied ? `Manual Body Fat: ${result.bodyFatPercentage}%` : ''}
${result.prevWeightSupplied && result.weightChangeKg !== undefined ? `Weight Change: ${result.weightChangeKg >= 0 ? '+' : ''}${system === 'metric' ? `${result.weightChangeKg} kg` : `${result.weightChangeLbs?.toFixed(1)} lbs`} (${result.weightChangePercent}%)` : ''}
`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSavePdf = useCallback(() => {
    if (!result.isValid) return;
    downloadAthleteBmiPdf({
      result,
      system,
      inputHeight: numHeight,
      inputWeight: numWeight,
      inputWaist: numWaist,
      inputPrevWeight: numPrevWeight,
      sportType,
      trainingLevel
    });
  }, [result, system, numHeight, numWeight, numWaist, numPrevWeight, sportType, trainingLevel]);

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
    <div ref={rootRef} data-custom-pdf-export="true" className="max-w-4xl mx-auto px-4 py-8 space-y-8 text-slate-800">
      {/* Header */}
      <div className="text-center space-y-2 sm:space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-semibold tracking-wide uppercase">
          <Trophy className="w-4 h-4" /> Glovotools BMI Family • Phase 5
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-slate-900 px-2">
          Athlete BMI Assessment Calculator
        </h1>
        <p className="text-slate-600 max-w-2xl mx-auto text-xs sm:text-sm md:text-base px-2">
          Professional screening and body composition context for adult athletes, accounting for high muscle mass, sport discipline, waist-to-height ratio, and weight trend tracking.
        </p>
      </div>

      {/* Age Eligibility Advisory if under 20 */}
      {numAge > 0 && !result.isEligibleForAthlete && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-900">
            <p className="font-semibold">Age Under 20 Notice</p>
            <p>
              This Athlete BMI calculator is designed for adults aged 20 and older. For younger individuals, adult BMI categories are not appropriate; please use the Child & Teen BMI Calculator.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-amber-600" /> Athlete Profile & Measurements
            </h2>
            <div className="inline-flex w-full sm:w-auto p-1 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                onClick={() => setSystem('metric')}
                className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-md transition-all ${system === 'metric' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Metric (cm/kg)
              </button>
              <button
                onClick={() => setSystem('imperial')}
                className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-md transition-all ${system === 'imperial' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Imperial (in/lb)
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {/* Age */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Age (Years, must be 20+)
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="28"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>

            {/* Sport Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Sport Discipline
                </label>
                <select
                  value={sportType}
                  onChange={(e) => setSportType(e.target.value as SportType)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                >
                  <option value="strength">Strength / Bodybuilding</option>
                  <option value="powerlifting">Powerlifting</option>
                  <option value="weightlifting">Weightlifting</option>
                  <option value="football">Football / Soccer</option>
                  <option value="basketball">Basketball</option>
                  <option value="running">Running / Endurance</option>
                  <option value="cycling">Cycling</option>
                  <option value="swimming">Swimming</option>
                  <option value="combat">Combat Sports</option>
                  <option value="tennis">Tennis / Racquet</option>
                  <option value="crossfit">CrossFit / Functional</option>
                  <option value="other">Other Sport</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Training Level
                </label>
                <select
                  value={trainingLevel}
                  onChange={(e) => setTrainingLevel(e.target.value as TrainingLevel)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
                >
                  <option value="recreational">Recreational</option>
                  <option value="amateur">Amateur</option>
                  <option value="competitive">Competitive</option>
                  <option value="professional">Professional</option>
                </select>
              </div>
            </div>

            {/* Height */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Height ({system === 'metric' ? 'cm' : 'inches'})
              </label>
              <input
                type="number"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                placeholder={system === 'metric' ? '180' : '71'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>

            {/* Current Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Current Weight ({system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder={system === 'metric' ? '85' : '187'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>

            {/* Optional Waist Circumference */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Waist Circumference (Optional, {system === 'metric' ? 'cm' : 'inches'})
              </label>
              <input
                type="number"
                value={waist}
                onChange={(e) => setWaist(e.target.value)}
                placeholder={system === 'metric' ? '82' : '32'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>

            {/* Optional Manual Body Fat */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Manual Body Fat % (Optional, user-measured)
              </label>
              <input
                type="number"
                value={bodyFat}
                onChange={(e) => setBodyFat(e.target.value)}
                placeholder="12.5"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>

            {/* Optional Previous Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Previous Weight (Optional for Trend, {system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={prevWeight}
                onChange={(e) => setPrevWeight(e.target.value)}
                placeholder={system === 'metric' ? '83' : '183'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
              />
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-amber-600" /> Athlete Assessment Report
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full capitalize">
                {sportType} • {trainingLevel}
              </span>
            </div>

            {!result.isValid ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm text-rose-900">
                  <p className="font-semibold">Please Check Inputs</p>
                  <ul className="list-disc list-inside space-y-0.5 text-xs">
                    {result.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* BMI Score & Category */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">BMI Score</span>
                    <div className="text-2xl font-bold text-slate-900">{result.bmi}</div>
                    <span className="inline-block text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full">
                      {result.bmiCategory}
                    </span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">Healthy-Weight Range</span>
                    <div className="text-lg font-bold text-slate-900">
                      {system === 'metric' 
                        ? `${result.healthyWeightMinKg}–${result.healthyWeightMaxKg} kg`
                        : `${result.healthyWeightMinLbs.toFixed(0)}–${result.healthyWeightMaxLbs.toFixed(0)} lbs`
                      }
                    </div>
                    <span className="text-xs text-slate-500">BMI 18.5–24.99 Reference</span>
                  </div>
                </div>

                {/* Athlete Interpretation Note */}
                <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-100 space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-900 block">
                    Athlete Body Composition Context
                  </span>
                  <p className="text-xs text-amber-950 leading-relaxed">
                    In muscular athletes, higher body mass often reflects increased muscle mass rather than excess body fat. Standard adult BMI categories do not adjust for muscle density, bone mass, or athletic conditioning.
                  </p>
                </div>

                {/* Waist-to-Height Ratio result if supplied */}
                {result.waistSupplied && result.whtr !== undefined && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 uppercase">Waist-to-Height Ratio (WHtR)</span>
                      <span className="text-xs font-bold text-slate-900 px-2 py-0.5 bg-slate-200 rounded-full">
                        {result.whtr}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800">
                      {result.whtrInterpretation}
                    </p>
                  </div>
                )}

                {/* Manual Body Fat result if supplied */}
                {result.bodyFatSupplied && result.bodyFatPercentage !== undefined && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-medium text-slate-500 uppercase block">Manual Body Fat Measurement</span>
                      <div className="text-lg font-bold text-slate-900">
                        {result.bodyFatPercentage}% <span className="text-xs font-normal text-slate-500">(User-provided)</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Weight change result if supplied */}
                {result.prevWeightSupplied && result.weightChangeKg !== undefined && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-medium text-slate-500 uppercase block">Weight Trend vs Previous</span>
                      <div className="text-sm font-bold text-slate-900 flex items-center gap-1">
                        {result.weightChangeKg > 0 ? <ArrowUpRight className="w-4 h-4 text-amber-600" /> : result.weightChangeKg < 0 ? <ArrowDownRight className="w-4 h-4 text-indigo-600" /> : <Minus className="w-4 h-4 text-slate-600" />}
                        {result.weightChangeKg >= 0 ? '+' : ''}
                        {system === 'metric' ? `${result.weightChangeKg} kg` : `${result.weightChangeLbs?.toFixed(1)} lbs`}
                        ({result.weightChangePercent}%)
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-100">
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-[#2563EB] hover:text-white transition-all shadow-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={handleSavePdf}
              disabled={!result.isValid}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-[#EA580C] hover:text-white transition-all shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FileText className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-[#16A34A] hover:text-white transition-all shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>
      </div>

      {/* Educational & Disclaimer Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-600" /> Why BMI Can Be Misleading for Athletes
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            BMI evaluates total body weight relative to height without distinguishing between lean muscle mass and fat tissue. Because muscle is significantly denser than fat, highly muscular athletes and strength competitors often register in the overweight or obesity BMI ranges despite having very low body fat.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Educational Disclaimer
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            This calculator provides general educational screening based on standard adult BMI categories and user-provided measurements. It does not replace professional body composition analysis, sports nutrition consulting, or medical diagnosis.
          </p>
        </div>
      </div>
    </div>
  );
}

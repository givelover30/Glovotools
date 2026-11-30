import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  calculatePregnancyWeightGain, 
  PregnancyInput, 
  PregnancyResult, 
  MeasurementSystem, 
  PregnancyType 
} from '../../engine/pregnancyWeightGainEngine';
import { Scale, Activity, Baby, Calendar, AlertTriangle, CheckCircle, Info, Copy, FileText, Printer, Check } from 'lucide-react';
import { BmiFamilyPdfService } from '../../services/bmiFamilyPdf/bmiFamilyPdfService.ts';

export default function PregnancyWeightGainCalculator() {
  const [system, setSystem] = useState<MeasurementSystem>('metric');
  const [height, setHeight] = useState<string>('165');
  const [prePregnancyWeight, setPrePregnancyWeight] = useState<string>('60');
  const [currentWeight, setCurrentWeight] = useState<string>('68');
  const [gestationalWeeks, setGestationalWeeks] = useState<string>('24');
  const [gestationalDays, setGestationalDays] = useState<string>('0');
  const [pregnancyType, setPregnancyType] = useState<PregnancyType>('singleton');

  const [copied, setCopied] = useState(false);

  const numHeight = parseFloat(height) || 0;
  const numPreWeight = parseFloat(prePregnancyWeight) || 0;
  const numCurrWeight = parseFloat(currentWeight) || 0;
  const numWeeks = parseInt(gestationalWeeks, 10) || 0;
  const numDays = parseInt(gestationalDays, 10) || 0;

  const result: PregnancyResult = calculatePregnancyWeightGain({
    height: numHeight,
    prePregnancyWeight: numPreWeight,
    currentWeight: numCurrWeight,
    gestationalWeeks: numWeeks,
    gestationalDays: numDays,
    system,
    pregnancyType
  });

  const handleCopy = () => {
    const text = `Pregnancy Weight Gain Report (${pregnancyType.toUpperCase()}):
Pre-Pregnancy BMI: ${result.prePregnancyBmi} (${result.bmiCategory})
Gestational Age: ${result.gestationalFormatted}
Actual Weight Gain: ${system === 'metric' ? `${result.actualGainKg} kg` : `${result.actualGainLbs} lbs`}
Recommended Total Gain: ${system === 'metric' ? `${result.minGainKg}–${result.maxGainKg} kg` : `${result.minGainLbs}–${result.maxGainLbs} lbs`}
Status: ${result.status}
`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const rootRef = useRef<HTMLDivElement>(null);

  const handleSavePdf = useCallback(() => {
    const report = BmiFamilyPdfService.generatePregnancyWeightGain({
      result,
      system,
      pregnancyType,
      inputHeight: numHeight,
      inputPreWeight: numPreWeight,
      inputCurrWeight: numCurrWeight
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [result, system, pregnancyType, numHeight, numPreWeight, numCurrWeight]);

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
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-pink-50 text-pink-700 rounded-full text-xs font-semibold tracking-wide uppercase">
          <Baby className="w-4 h-4" /> Glovotools BMI Family • Phase 3
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Pregnancy Weight Gain Calculator
        </h1>
        <p className="text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
          Calculate recommended gestational weight gain ranges based on official 2009 Institute of Medicine (IOM) / National Academies guidelines categorized by pre-pregnancy BMI.
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2 min-w-0">
              <Scale className="w-5 h-5 text-pink-600 shrink-0" /> Measurements & Details
            </h2>
            <div className="w-full sm:w-auto inline-flex p-1 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setSystem('metric')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-center transition-all ${system === 'metric' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Metric (cm/kg)
              </button>
              <button
                type="button"
                onClick={() => setSystem('imperial')}
                className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-center transition-all ${system === 'imperial' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Imperial (in/lb)
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {/* Pregnancy Type */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Pregnancy Type
              </label>
              <select
                value={pregnancyType}
                onChange={(e) => setPregnancyType(e.target.value as PregnancyType)}
                className="w-full max-w-full min-w-0 px-3.5 py-2.5 pr-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
              >
                <option value="singleton">Singleton (Single baby)</option>
                <option value="twins">Twins (Gestational twins)</option>
                <option value="triplets">Triplets or Higher-order</option>
              </select>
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
                placeholder={system === 'metric' ? '165' : '65'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
              />
            </div>

            {/* Pre-pregnancy Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Pre-Pregnancy Weight ({system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={prePregnancyWeight}
                onChange={(e) => setPrePregnancyWeight(e.target.value)}
                placeholder={system === 'metric' ? '60' : '132'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
              />
            </div>

            {/* Current Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Current Pregnancy Weight ({system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={currentWeight}
                onChange={(e) => setCurrentWeight(e.target.value)}
                placeholder={system === 'metric' ? '68' : '150'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
              />
            </div>

            {/* Gestational Age */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Gestational Weeks (0–42)
                </label>
                <input
                  type="number"
                  min="0"
                  max="42"
                  value={gestationalWeeks}
                  onChange={(e) => setGestationalWeeks(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Days (0–6)
                </label>
                <input
                  type="number"
                  min="0"
                  max="6"
                  value={gestationalDays}
                  onChange={(e) => setGestationalDays(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-pink-600" /> Target & Progress Report
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
                {result.gestationalFormatted}
              </span>
            </div>

            {result.isTripletsOrMore ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm text-amber-900">
                  <p className="font-semibold">Higher-Order Pregnancy Notice</p>
                  <p>
                    Official IOM/National Academies guidelines do not establish standard weight gain recommendations for triplets or higher-order pregnancies. Please consult your obstetric specialist for individualized care.
                  </p>
                </div>
              </div>
            ) : !result.isValid ? (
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
                {/* BMI & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">Pre-Pregnancy BMI</span>
                    <div className="text-2xl font-bold text-slate-900">{result.prePregnancyBmi}</div>
                    <span className="inline-block text-xs font-semibold px-2 py-0.5 bg-pink-100 text-pink-800 rounded-full">
                      {result.bmiCategory}
                    </span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">Actual Weight Gained</span>
                    <div className="text-2xl font-bold text-slate-900">
                      {system === 'metric' ? `${result.actualGainKg} kg` : `${result.actualGainLbs} lbs`}
                    </div>
                    <span className="text-xs text-slate-600">
                      ({system === 'metric' ? `${result.actualGainLbs} lbs` : `${result.actualGainKg} kg`})
                    </span>
                  </div>
                </div>

                {/* Recommended Total Gain Range */}
                <div className="p-4 bg-pink-50/60 rounded-xl border border-pink-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-pink-900">
                      Recommended Total Gain ({pregnancyType})
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 bg-pink-200/60 text-pink-900 rounded-full">
                      IOM Standards
                    </span>
                  </div>
                  <div className="text-xl font-bold text-pink-950">
                    {system === 'metric' 
                      ? `${result.minGainKg} kg – ${result.maxGainKg} kg`
                      : `${result.minGainLbs} lbs – ${result.maxGainLbs} lbs`
                    }
                  </div>
                  <p className="text-xs text-pink-900/80">
                    Equivalent: {system === 'metric' ? `${result.minGainLbs}–${result.maxGainLbs} lbs` : `${result.minGainKg}–${result.maxGainKg} kg`}
                  </p>
                </div>

                {/* Progress Status */}
                <div className="p-4 rounded-xl border flex items-center justify-between bg-slate-50 border-slate-200">
                  <div className="space-y-0.5">
                    <span className="text-xs font-medium text-slate-500 uppercase">Status Evaluation</span>
                    <div className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" /> {result.status}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-medium text-slate-500 uppercase block">Remaining to Target</span>
                    <span className="text-sm font-bold text-slate-900">
                      {result.actualGainKg < result.minGainKg 
                        ? `${system === 'metric' ? `${(result.minGainKg - result.actualGainKg).toFixed(1)} kg` : `${(result.minGainLbs - result.actualGainLbs).toFixed(1)} lbs`} below min`
                        : result.actualGainKg > result.maxGainKg
                        ? `${system === 'metric' ? `${(result.actualGainKg - result.maxGainKg).toFixed(1)} kg` : `${(result.actualGainLbs - result.actualGainLbs).toFixed(1)} lbs`} above max`
                        : 'Within target range'}
                    </span>
                  </div>
                </div>

                {/* Weekly Guidance for Singleton */}
                {result.weeklyRate && pregnancyType === 'singleton' && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">2nd & 3rd Trimester Weekly Guidance</span>
                    <div className="text-sm font-semibold text-slate-900">
                      Mean: {system === 'metric' ? `${result.weeklyRate.meanKg} kg/wk` : `${result.weeklyRate.meanLbs} lbs/wk`}
                    </div>
                    <div className="text-xs text-slate-600">
                      Published Range: {system === 'metric' ? `${result.weeklyRate.minKg}–${result.weeklyRate.maxKg} kg/wk` : `${result.weeklyRate.minLbs}–${result.weeklyRate.maxLbs} lbs/wk`}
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
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-[#EA580C] hover:text-white transition-all shadow-sm"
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
            <Info className="w-4 h-4 text-pink-600" /> About IOM Recommendations
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            The 2009 Institute of Medicine (now National Academies) guidelines establish optimal gestational weight gain ranges based on pre-pregnancy Body Mass Index (BMI). Adequate weight gain supports healthy fetal development while minimizing risks of complications, pre-term birth, or postpartum weight retention.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Medical Disclaimer
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            This calculator provides general educational estimates based on published pregnancy weight-gain recommendations. It does not replace individualized medical advice. Consult your obstetric healthcare professional about your pregnancy and weight-gain goals.
          </p>
        </div>
      </div>
    </div>
  );
}

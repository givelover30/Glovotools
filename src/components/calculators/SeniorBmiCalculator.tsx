import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  calculateSeniorBmi, 
  SeniorBmiInput, 
  SeniorBmiResult 
} from '../../engine/seniorBmiEngine';
import { Scale, Activity, UserCheck, Calendar, AlertTriangle, CheckCircle, Info, Copy, FileText, Printer, Check, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { BmiFamilyPdfService } from '../../services/bmiFamilyPdf/bmiFamilyPdfService.ts';

export default function SeniorBmiCalculator() {
  const [system, setSystem] = useState<'metric' | 'imperial'>('metric');
  const [age, setAge] = useState<string>('70');
  const [height, setHeight] = useState<string>('170');
  const [weight, setWeight] = useState<string>('70');
  const [sex, setSex] = useState<'male' | 'female' | 'other'>('female');
  const [waist, setWaist] = useState<string>('');
  const [prevWeight, setPrevWeight] = useState<string>('');

  const [copied, setCopied] = useState(false);

  const numAge = parseInt(age, 10) || 0;
  const numHeight = parseFloat(height) || 0;
  const numWeight = parseFloat(weight) || 0;
  const numWaist = waist !== '' ? parseFloat(waist) : undefined;
  const numPrevWeight = prevWeight !== '' ? parseFloat(prevWeight) : undefined;

  const result: SeniorBmiResult = calculateSeniorBmi({
    age: numAge,
    height: numHeight,
    weight: numWeight,
    system,
    sex,
    waist: numWaist,
    prevWeight: numPrevWeight
  });

  const handleCopy = () => {
    const text = `Senior BMI Assessment Report (Age ${result.age}):
BMI Score: ${result.bmi} (${result.bmiCategory})
Healthy-Weight Reference Range: ${system === 'metric' ? `${result.healthyWeightMinKg}–${result.healthyWeightMaxKg} kg` : `${result.healthyWeightMinLbs.toFixed(1)}–${result.healthyWeightMaxLbs.toFixed(1)} lbs`}
${result.waistSupplied && result.whtr ? `Waist-to-Height Ratio: ${result.whtr} (${result.whtrInterpretation})` : ''}
${result.prevWeightSupplied && result.weightChangeKg !== undefined ? `Weight Change: ${result.weightChangeKg >= 0 ? '+' : ''}${system === 'metric' ? `${result.weightChangeKg} kg` : `${result.weightChangeLbs?.toFixed(1)} lbs`} (${result.weightChangePercent}%)` : ''}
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
    const report = BmiFamilyPdfService.generateSeniorBmi({
      result,
      system,
      sex,
      inputHeight: numHeight,
      inputWeight: numWeight,
      inputWaist: waist.trim() ? numWaist : undefined,
      inputPrevWeight: prevWeight.trim() ? numPrevWeight : undefined
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [result, system, sex, numHeight, numWeight, waist, numWaist, prevWeight, numPrevWeight]);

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
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-semibold tracking-wide uppercase">
          <UserCheck className="w-4 h-4" /> Glovotools BMI Family • Phase 4
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Senior BMI Assessment Calculator
        </h1>
        <p className="text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
          Specialized screening and health context assessment for adults aged 65 and older, incorporating standard adult BMI categories, waist-to-height ratio, and weight change tracking.
        </p>
      </div>

      {/* Age Eligibility Advisory if under 65 */}
      {numAge > 0 && !result.isEligibleForSenior && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-900">
            <p className="font-semibold">Age Under 65 Notice</p>
            <p>
              This Senior BMI Assessment calculator is specifically designed for adults aged 65 and older. For adults aged 20 to 64, please use the standard Adult BMI Calculator.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2 min-w-0">
              <Scale className="w-5 h-5 text-indigo-600 shrink-0" /> Measurements & Inputs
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
            {/* Age */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Age (Years, must be 65+)
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="70"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            {/* Sex */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Sex (Optional Context)
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'male' | 'female' | 'other')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other / Prefer not to say</option>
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
                placeholder={system === 'metric' ? '170' : '67'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                placeholder={system === 'metric' ? '70' : '154'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                placeholder={system === 'metric' ? '85' : '33'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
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
                placeholder={system === 'metric' ? '72' : '158'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-600" /> Assessment & Screening Report
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
                Age {result.age}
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
                    <span className="inline-block text-xs font-semibold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full">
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

                {/* Waist-to-Height Ratio result if supplied */}
                {result.waistSupplied && result.whtr !== undefined && (
                  <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-indigo-900">
                        Waist-to-Height Ratio (WHtR)
                      </span>
                      <span className="text-xs font-bold text-indigo-950 px-2 py-0.5 bg-indigo-200/60 rounded-full">
                        {result.whtr}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-indigo-950">
                      {result.whtrInterpretation}
                    </p>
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
            <Info className="w-4 h-4 text-indigo-600" /> Senior Health Context & Limitations
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            In older adults, body composition naturally shifts with age (loss of muscle mass and bone density, potential increase in visceral fat). Height loss over time can also affect BMI calculations. Therefore, BMI should be interpreted alongside functional strength, waist circumference, and overall clinical history rather than in isolation.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Medical Screening Notice
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your BMI is a screening measurement, not a diagnosis. In older adults, changes in muscle mass, body composition, and height can affect BMI interpretation. Discuss your results with a qualified healthcare professional who can consider your overall health and functional status.
          </p>
        </div>
      </div>
    </div>
  );
}

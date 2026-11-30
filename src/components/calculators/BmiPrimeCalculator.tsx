import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  calculateBmiPrime, 
  BmiPrimeInput, 
  BmiPrimeResult, 
  MeasurementSystem 
} from '../../engine/bmiPrimeEngine';
import { Scale, Activity, Award, Calendar, AlertTriangle, CheckCircle, Info, Copy, FileText, Printer, Check } from 'lucide-react';
import { BmiFamilyPdfService } from '../../services/bmiFamilyPdf/bmiFamilyPdfService.ts';

export default function BmiPrimeCalculator() {
  const [system, setSystem] = useState<MeasurementSystem>('metric');
  const [height, setHeight] = useState<string>('170');
  const [weight, setWeight] = useState<string>('70');
  const [age, setAge] = useState<string>('30');
  const [sex, setSex] = useState<'male' | 'female' | 'other'>('female');

  const [copied, setCopied] = useState(false);

  const numHeight = parseFloat(height) || 0;
  const numWeight = parseFloat(weight) || 0;
  const numAge = parseInt(age, 10) || undefined;

  const result: BmiPrimeResult = calculateBmiPrime({
    height: numHeight,
    weight: numWeight,
    system,
    age: numAge,
    sex
  });

  const handleCopy = () => {
    const text = `BMI Prime Assessment Report:
BMI Prime: ${result.bmiPrime} (${result.interpretation})
Percentage Difference: ${result.percentageDifference > 0 ? `+${result.percentageDifference}%` : `${result.percentageDifference}%`} relative to BMI 25 threshold
Standard BMI: ${result.bmi} (${result.bmiCategory})
Healthy-Weight Reference Range: ${system === 'metric' ? `${result.healthyWeightMinKg}–${result.healthyWeightMaxKg} kg` : `${result.healthyWeightMinLbs.toFixed(1)}–${result.healthyWeightMaxLbs.toFixed(1)} lbs`}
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
    const report = BmiFamilyPdfService.generateBmiPrime({
      result,
      system,
      inputHeight: numHeight,
      inputWeight: numWeight
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [result, system, numHeight, numWeight]);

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

  // Visualization gauge calculation: map bmiPrime from 0.6 to 1.6 to percentage 0% to 100%
  const minPrime = 0.6;
  const maxPrime = 1.6;
  const clampedPrime = Math.max(minPrime, Math.min(maxPrime, result.bmiPrime));
  const gaugePercent = ((clampedPrime - minPrime) / (maxPrime - minPrime)) * 100;

  return (
    <div ref={rootRef} data-custom-pdf-export="true" className="max-w-4xl mx-auto px-4 py-8 space-y-8 text-slate-800">
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-50 text-cyan-700 rounded-full text-xs font-semibold tracking-wide uppercase">
          <Award className="w-4 h-4" /> Glovotools BMI Family • Phase 6
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          BMI Prime Calculator
        </h1>
        <p className="text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
          Calculate BMI Prime — the ratio of your Body Mass Index to the standard adult reference threshold of 25 — providing a clear proportional indicator relative to the upper healthy limit.
        </p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-cyan-600" /> Measurements & Inputs
            </h2>
            <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-medium">
              <button
                onClick={() => setSystem('metric')}
                className={`px-3 py-1.5 rounded-md transition-all ${system === 'metric' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Metric (cm/kg)
              </button>
              <button
                onClick={() => setSystem('imperial')}
                className={`px-3 py-1.5 rounded-md transition-all ${system === 'imperial' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Imperial (in/lb)
              </button>
            </div>
          </div>

          <div className="space-y-4">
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-600"
              />
            </div>

            {/* Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Weight ({system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder={system === 'metric' ? '70' : '154'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-600"
              />
            </div>

            {/* Optional Age & Sex */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Age (Optional)
                </label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="30"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Sex (Optional)
                </label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as 'male' | 'female' | 'other')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-600"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-cyan-600" /> BMI Prime Report
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
                Threshold = 25.0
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
                {/* BMI Prime Score & Category */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">BMI Prime Score</span>
                    <div className="text-3xl font-bold text-slate-900">{result.bmiPrime}</div>
                    <span className="inline-block text-xs font-semibold px-2 py-0.5 bg-cyan-100 text-cyan-800 rounded-full">
                      {result.percentageDifference > 0 ? `+${result.percentageDifference}%` : `${result.percentageDifference}%`} vs 25
                    </span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">Standard BMI</span>
                    <div className="text-2xl font-bold text-slate-900">{result.bmi}</div>
                    <span className="inline-block text-xs font-semibold px-2 py-0.5 bg-slate-200 text-slate-800 rounded-full">
                      {result.bmiCategory}
                    </span>
                  </div>
                </div>

                {/* Interpretation Banner */}
                <div className="p-4 bg-cyan-50/60 rounded-xl border border-cyan-100 space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-cyan-900 block">
                    Threshold Interpretation
                  </span>
                  <p className="text-xs font-medium text-cyan-950">
                    {result.interpretation}
                  </p>
                </div>

                {/* Proportional Scale / Gauge */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-slate-500">
                    <span>0.6 (Underweight)</span>
                    <span className="text-cyan-700 font-bold">1.0 (Threshold)</span>
                    <span>1.6 (Obesity)</span>
                  </div>
                  <div className="relative h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div 
                      className="absolute top-0 bottom-0 bg-cyan-600 rounded-full transition-all duration-300"
                      style={{ width: `${gaugePercent}%` }}
                    />
                  </div>
                  <div className="text-center text-xs text-slate-600 font-medium">
                    Your BMI Prime: <span className="font-bold text-slate-900">{result.bmiPrime}</span>
                  </div>
                </div>

                {/* Healthy-Weight Reference Range */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-medium text-slate-500 uppercase block">Healthy-Weight Range (BMI 18.5–24.99)</span>
                    <div className="text-sm font-bold text-slate-900">
                      {system === 'metric' 
                        ? `${result.healthyWeightMinKg} kg – ${result.healthyWeightMaxKg} kg`
                        : `${result.healthyWeightMinLbs.toFixed(1)} lbs – ${result.healthyWeightMaxLbs.toFixed(1)} lbs`
                      }
                    </div>
                  </div>
                </div>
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
            <Info className="w-4 h-4 text-cyan-600" /> About BMI Prime
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            BMI Prime is the ratio of your measured BMI to the standard adult upper healthy limit of 25. A BMI Prime of 1.0 indicates you are exactly at the threshold of 25. Values below 1.0 are below the threshold, while values above 1.0 exceed it, providing an intuitive percentage comparison.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Screening Notice
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            BMI Prime is an educational screening tool and does not replace professional medical evaluation. Like standard BMI, it does not directly measure body fat or distinguish muscle mass from fat tissue.
          </p>
        </div>
      </div>
    </div>
  );
}

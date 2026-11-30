import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  calculatePonderalIndex, 
  PonderalIndexInput, 
  PonderalIndexResult, 
  MeasurementSystem 
} from '../../engine/ponderalIndexEngine';
import { Scale, Activity, Layers, Calendar, AlertTriangle, CheckCircle, Info, Copy, FileText, Printer, Check, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { BmiFamilyPdfService } from '../../services/bmiFamilyPdf/bmiFamilyPdfService.ts';

export default function PonderalIndexCalculator() {
  const [system, setSystem] = useState<MeasurementSystem>('metric');
  const [age, setAge] = useState<string>('30');
  const [height, setHeight] = useState<string>('175');
  const [weight, setWeight] = useState<string>('70');
  const [sex, setSex] = useState<'male' | 'female' | 'other'>('female');
  const [prevWeight, setPrevWeight] = useState<string>('');

  const [copied, setCopied] = useState(false);

  const numAge = parseInt(age, 10) || 0;
  const numHeight = parseFloat(height) || 0;
  const numWeight = parseFloat(weight) || 0;
  const numPrevWeight = prevWeight !== '' ? parseFloat(prevWeight) : undefined;

  const result: PonderalIndexResult = calculatePonderalIndex({
    age: numAge,
    height: numHeight,
    weight: numWeight,
    system,
    sex,
    prevWeight: numPrevWeight
  });

  const handleCopy = () => {
    const text = `Ponderal Index (Rohrer Index) Report:
Ponderal Index: ${result.ponderalIndex} kg/m³
Standard BMI Comparison: ${result.bmi} kg/m²
Height: ${system === 'metric' ? `${numHeight} cm` : `${numHeight} in`}
Weight: ${system === 'metric' ? `${numWeight} kg` : `${numWeight} lbs`}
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
    const report = BmiFamilyPdfService.generatePonderalIndex({
      result,
      system,
      inputHeight: numHeight,
      inputWeight: numWeight,
      inputPrevWeight: prevWeight.trim() ? numPrevWeight : undefined
    });
    BmiFamilyPdfService.downloadReport(report);
  }, [result, system, numHeight, numWeight, prevWeight, numPrevWeight]);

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
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-violet-50 text-violet-700 rounded-full text-xs font-semibold tracking-wide uppercase">
          <Layers className="w-4 h-4" /> Glovotools BMI Family • Phase 7 (Final)
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Ponderal Index Calculator (Rohrer Index)
        </h1>
        <p className="text-slate-600 max-w-2xl mx-auto text-sm sm:text-base">
          Calculate the Ponderal Index (weight in kilograms divided by height in meters cubed), offering an alternative body-size proportion metric that scales mass to volumetric stature.
        </p>
      </div>

      {/* Age Eligibility Advisory if under 20 */}
      {numAge > 0 && !result.isEligible && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-900">
            <p className="font-semibold">Age Under 20 Notice</p>
            <p>
              This Ponderal Index calculator is configured for adults aged 20 and older. For younger individuals, please use an age-appropriate assessment.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-violet-600" /> Measurements & Inputs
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
            {/* Age */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Age (Years, must be 20+)
              </label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="30"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-600"
              />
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
                placeholder={system === 'metric' ? '175' : '69'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-600"
              />
            </div>

            {/* Current Weight */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Weight ({system === 'metric' ? 'kg' : 'lbs'})
              </label>
              <input
                type="number"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder={system === 'metric' ? '70' : '154'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-600"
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
                placeholder={system === 'metric' ? '68' : '150'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-600"
              />
            </div>
          </div>
        </div>

        {/* Results Card */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-violet-600" /> Ponderal Index Report
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full">
                Rohrer Index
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
                {/* Ponderal Index & BMI Comparison */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-violet-50/60 rounded-xl border border-violet-100 space-y-1">
                    <span className="text-xs font-medium text-violet-800 uppercase">Ponderal Index (PI)</span>
                    <div className="text-2xl font-bold text-violet-950">{result.ponderalIndex}</div>
                    <span className="text-xs text-violet-700 font-medium">kg/m³ (Height Cubed)</span>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-xs font-medium text-slate-500 uppercase">Standard BMI Comparison</span>
                    <div className="text-2xl font-bold text-slate-900">{result.bmi}</div>
                    <span className="text-xs text-slate-500">kg/m² (Height Squared)</span>
                  </div>
                </div>

                {/* Mathematical Note */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 block">
                    Mathematical Difference Note
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    While BMI divides weight by height squared ($m^2$), Ponderal Index divides weight by height cubed ($m^3$). Because height is cubed, PI scales mass more proportionally across varying statures.
                  </p>
                </div>

                {/* Weight change result if supplied */}
                {result.prevWeightSupplied && result.weightChangeKg !== undefined && (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-medium text-slate-500 uppercase block">Weight Trend vs Previous</span>
                      <div className="text-sm font-bold text-slate-900 flex items-center gap-1">
                        {result.weightChangeKg > 0 ? <ArrowUpRight className="w-4 h-4 text-amber-600" /> : result.weightChangeKg < 0 ? <ArrowDownRight className="w-4 h-4 text-violet-600" /> : <Minus className="w-4 h-4 text-slate-600" />}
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
            <Info className="w-4 h-4 text-violet-600" /> About Ponderal Index (Rohrer Index)
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            The Ponderal Index, or Rohrer Index, evaluates body density by dividing mass by stature cubed. Unlike BMI which uses height squared, Ponderal Index remains more consistent across varying body heights, making it particularly useful in pediatric and specific anthropometric research.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Educational Disclaimer
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Ponderal Index is a mathematical body-size index. It is not a diagnosis and does not independently determine body fat, health status, or medical risk. Consult a qualified healthcare professional for individual health interpretation.
          </p>
        </div>
      </div>
    </div>
  );
}

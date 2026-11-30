import { CalculationContract } from '../types.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';

export const PHASE21_CONTRACTS: CalculationContract<any, any>[] = [
  {
    id: 'heat-exchanger-lmtd',
    name: 'Log Mean Temperature Difference (LMTD) Calculator',
    category: 'engineering',
    subcategoryId: 'heat-exchanger',
    formulaMeta: {
      formulaName: 'Log Mean Temperature Difference',
      formulaExpression: 'LMTD = (ΔT₁ - ΔT₂) / ln(ΔT₁ / ΔT₂); Q = U × A × LMTD',
      variables: [
        { symbol: 'LMTD', name: 'Log Mean Temperature Difference', unit: '°C' },
        { symbol: 'Q', name: 'Heat Transfer Rate', unit: 'W' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'hotIn', label: 'Hot Fluid Inlet Temperature (Th,in) [°C]', type: 'number', required: true, defaultValue: 90, min: 0 },
        { name: 'hotOut', label: 'Hot Fluid Outlet Temperature (Th,out) [°C]', type: 'number', required: true, defaultValue: 50, min: 0 },
        { name: 'coldIn', label: 'Cold Fluid Inlet Temperature (Tc,in) [°C]', type: 'number', required: true, defaultValue: 20, min: 0 },
        { name: 'coldOut', label: 'Cold Fluid Outlet Temperature (Tc,out) [°C]', type: 'number', required: true, defaultValue: 45, min: 0 },
        { name: 'flowArrangement', label: 'Flow Arrangement (1 = Counterflow, 2 = Parallel)', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 },
        { name: 'overallU', label: 'Overall Heat Transfer Coefficient U (W/m²·K)', type: 'number', required: true, defaultValue: 500, min: 1 },
        { name: 'areaA', label: 'Heat Transfer Area A (m²)', type: 'number', required: true, defaultValue: 15, min: 0.1 }
      ]
    },
    validate: (inputs: { hotIn: number; hotOut: number; coldIn: number; coldOut: number }) => {
      const errs: any[] = [];
      if (inputs.hotIn <= inputs.hotOut) {
        errs.push({ field: 'hotIn', code: 'CALCULATION_EXECUTION_FAILED', message: 'Hot fluid inlet temperature must be greater than outlet temperature.' });
      }
      if (inputs.coldOut <= inputs.coldIn) {
        errs.push({ field: 'coldOut', code: 'CALCULATION_EXECUTION_FAILED', message: 'Cold fluid outlet temperature must be greater than inlet temperature.' });
      }
      return errs;
    },
    calculate: (inputs: { hotIn: number; hotOut: number; coldIn: number; coldOut: number; flowArrangement: number; overallU: number; areaA: number }) => {
      let dt1: number, dt2: number;
      if (inputs.flowArrangement === 1) {
        // Counterflow: dT1 = Th,in - Tc,out, dT2 = Th,out - Tc,in
        dt1 = inputs.hotIn - inputs.coldOut;
        dt2 = inputs.hotOut - inputs.coldIn;
      } else {
        // Parallel flow: dT1 = Th,in - Tc,in, dT2 = Th,out - Tc,out
        dt1 = inputs.hotIn - inputs.coldIn;
        dt2 = inputs.hotOut - inputs.coldOut;
      }

      if (dt1 <= 0 || dt2 <= 0) {
        throw new Error('Terminal temperature differences must be positive. Check temperatures and flow arrangement.');
      }

      let lmtd: number;
      if (Math.abs(dt1 - dt2) < 1e-4) {
        lmtd = dt1; // Limiting case when dT1 == dT2
      } else {
        lmtd = (dt1 - dt2) / Math.log(dt1 / dt2);
      }

      const heatTransferQ = inputs.overallU * inputs.areaA * lmtd; // Watts
      const heatTransferKW = heatTransferQ / 1000;

      return {
        lmtd: PrecisionEngine.clean(lmtd),
        dt1: PrecisionEngine.clean(dt1),
        dt2: PrecisionEngine.clean(dt2),
        heatTransferQ: PrecisionEngine.clean(heatTransferQ),
        heatTransferKW: PrecisionEngine.clean(heatTransferKW)
      };
    },
    formatResult: (res: { lmtd: number; dt1: number; dt2: number; heatTransferQ: number; heatTransferKW: number }) => ({
      primary: {
        label: 'Log Mean Temperature Difference (LMTD)',
        value: `${res.lmtd.toFixed(2)} °C`,
        numericValue: res.lmtd
      },
      secondary: [
        { label: 'Heat Transfer Rate (Q)', value: `${res.heatTransferKW.toFixed(2)} kW (${Math.round(res.heatTransferQ)} W)` },
        { label: 'Terminal Temp Diff ΔT₁', value: `${res.dt1.toFixed(2)} °C` },
        { label: 'Terminal Temp Diff ΔT₂', value: `${res.dt2.toFixed(2)} °C` }
      ]
    })
  }
];

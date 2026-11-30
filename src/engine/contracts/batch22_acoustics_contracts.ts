import { CalculationContract } from '../types.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';

export const BATCH22_ACOUSTICS_CONTRACTS: CalculationContract<any, any>[] = [
  // 1. Sabine Reverberation Time RT60 (Canonical ID)
  {
    id: 'sabine-reverberation-time-rt60',
    name: 'Sabine Reverberation Time (RT60) Calculator',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Sabine Equation',
      formulaExpression: 'RT60 = (0.161 × V) / A',
      variables: [
        { symbol: 'RT60', name: 'Reverberation Time', unit: 'seconds' },
        { symbol: 'V', name: 'Room Volume', unit: 'm³' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'roomVolumeM3', label: 'Room Volume V (m³)', type: 'number', required: true, defaultValue: 250, min: 1 },
        { name: 'totalAbsorptionSabins', label: 'Total Absorption Area A (Metric Sabins / m²)', type: 'number', required: true, defaultValue: 35, min: 0.1 },
        { name: 'unitSystem', label: 'Unit System (1 = Metric [m³ / m²], 2 = Imperial [ft³ / sabins])', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 }
      ]
    },
    validate: (inputs: { totalAbsorptionSabins: number }) => {
      const errs: any[] = [];
      if (inputs.totalAbsorptionSabins <= 0) {
        errs.push({ field: 'totalAbsorptionSabins', code: 'CALCULATION_EXECUTION_FAILED', message: 'Total absorption area must be greater than zero.' });
      }
      return errs;
    },
    calculate: (inputs: { roomVolumeM3: number; totalAbsorptionSabins: number; unitSystem: number }) => {
      const constant = inputs.unitSystem === 2 ? 0.049 : 0.161;
      const rt60 = (constant * inputs.roomVolumeM3) / inputs.totalAbsorptionSabins;
      return {
        rt60: PrecisionEngine.clean(rt60),
        absorptionArea: inputs.totalAbsorptionSabins,
        volume: inputs.roomVolumeM3
      };
    },
    formatResult: (res: { rt60: number; absorptionArea: number; volume: number }) => ({
      primary: {
        label: 'Reverberation Time (RT60)',
        value: `${res.rt60.toFixed(2)} seconds`,
        numericValue: res.rt60
      },
      secondary: [
        { label: 'Room Volume', value: `${res.volume} units` },
        { label: 'Total Equivalent Absorption', value: `${res.absorptionArea} sabins` }
      ]
    })
  },

  // Sabine RT60 (Catalog Alias ID)
  {
    id: 'adv-acoustics-sabine-reverberation-time-rt60',
    name: 'Sabine & Eyring Reverberation Time (RT60) Room Acoustics',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Sabine Equation',
      formulaExpression: 'RT60 = (0.161 × V) / A',
      variables: [
        { symbol: 'RT60', name: 'Reverberation Time', unit: 'seconds' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'roomVolumeM3', label: 'Room Volume V (m³)', type: 'number', required: true, defaultValue: 250, min: 1 },
        { name: 'totalAbsorptionSabins', label: 'Total Absorption Area A (Metric Sabins / m²)', type: 'number', required: true, defaultValue: 35, min: 0.1 },
        { name: 'unitSystem', label: 'Unit System (1 = Metric [m³ / m²], 2 = Imperial [ft³ / sabins])', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 }
      ]
    },
    validate: (inputs: { totalAbsorptionSabins: number }) => {
      const errs: any[] = [];
      if (inputs.totalAbsorptionSabins <= 0) {
        errs.push({ field: 'totalAbsorptionSabins', code: 'CALCULATION_EXECUTION_FAILED', message: 'Total absorption area must be greater than zero.' });
      }
      return errs;
    },
    calculate: (inputs: { roomVolumeM3: number; totalAbsorptionSabins: number; unitSystem: number }) => {
      const constant = inputs.unitSystem === 2 ? 0.049 : 0.161;
      const rt60 = (constant * inputs.roomVolumeM3) / inputs.totalAbsorptionSabins;
      return {
        rt60: PrecisionEngine.clean(rt60),
        absorptionArea: inputs.totalAbsorptionSabins,
        volume: inputs.roomVolumeM3
      };
    },
    formatResult: (res: { rt60: number; absorptionArea: number; volume: number }) => ({
      primary: {
        label: 'Reverberation Time (RT60)',
        value: `${res.rt60.toFixed(2)} seconds`,
        numericValue: res.rt60
      },
      secondary: [
        { label: 'Room Volume', value: `${res.volume} units` },
        { label: 'Total Equivalent Absorption', value: `${res.absorptionArea} sabins` }
      ]
    })
  },

  // 2. Acoustic Inverse Square Law (Canonical ID)
  {
    id: 'acoustic-inverse-square-law-calc',
    name: 'Acoustic Inverse Square Law & SPL Distance Attenuation',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Distance Attenuation Law',
      formulaExpression: 'ΔSPL = 20 × log₁₀(r₂ / r₁); SPL₂ = SPL₁ - ΔSPL',
      variables: [
        { symbol: 'SPL₂', name: 'Sound Pressure Level at Distance 2', unit: 'dB' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'initialSplDB', label: 'Initial Sound Pressure Level (SPL₁) [dB]', type: 'number', required: true, defaultValue: 90, min: 0 },
        { name: 'distance1M', label: 'Initial Distance (r₁) [meters]', type: 'number', required: true, defaultValue: 1, min: 0.1 },
        { name: 'distance2M', label: 'Target Distance (r₂) [meters]', type: 'number', required: true, defaultValue: 8, min: 0.1 }
      ]
    },
    validate: (inputs: { distance1M: number; distance2M: number }) => {
      const errs: any[] = [];
      if (inputs.distance1M <= 0 || inputs.distance2M <= 0) {
        errs.push({ field: 'distance2M', code: 'CALCULATION_EXECUTION_FAILED', message: 'Distances must be greater than zero.' });
      }
      return errs;
    },
    calculate: (inputs: { initialSplDB: number; distance1M: number; distance2M: number }) => {
      const ratio = inputs.distance2M / inputs.distance1M;
      const decibelDrop = 20 * Math.log10(ratio);
      const targetSplDB = inputs.initialSplDB - decibelDrop;
      const intensityRatio = Math.pow(inputs.distance1M / inputs.distance2M, 2);
      return {
        targetSplDB: PrecisionEngine.clean(targetSplDB),
        decibelDrop: PrecisionEngine.clean(decibelDrop),
        intensityRatio: PrecisionEngine.clean(intensityRatio)
      };
    },
    formatResult: (res: { targetSplDB: number; decibelDrop: number; intensityRatio: number }) => ({
      primary: {
        label: 'Sound Pressure Level at Target Distance',
        value: `${res.targetSplDB.toFixed(1)} dB`,
        numericValue: res.targetSplDB
      },
      secondary: [
        { label: 'Distance Attenuation Loss', value: `${res.decibelDrop.toFixed(1)} dB` },
        { label: 'Relative Sound Intensity Ratio', value: `${(res.intensityRatio * 100).toFixed(2)}% of initial` }
      ]
    })
  },

  // Acoustic Inverse Square Law (Catalog Alias ID)
  {
    id: 'adv-acoustics-inverse-square-distance-sound-pressure-level',
    name: 'Sound Pressure Level (SPL) Distance Attenuation Inverse Square Law',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Distance Attenuation Law',
      formulaExpression: 'ΔSPL = 20 × log₁₀(r₂ / r₁); SPL₂ = SPL₁ - ΔSPL',
      variables: [
        { symbol: 'SPL₂', name: 'Sound Pressure Level at Distance 2', unit: 'dB' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'initialSplDB', label: 'Initial Sound Pressure Level (SPL₁) [dB]', type: 'number', required: true, defaultValue: 90, min: 0 },
        { name: 'distance1M', label: 'Initial Distance (r₁) [meters]', type: 'number', required: true, defaultValue: 1, min: 0.1 },
        { name: 'distance2M', label: 'Target Distance (r₂) [meters]', type: 'number', required: true, defaultValue: 8, min: 0.1 }
      ]
    },
    validate: (inputs: { distance1M: number; distance2M: number }) => {
      const errs: any[] = [];
      if (inputs.distance1M <= 0 || inputs.distance2M <= 0) {
        errs.push({ field: 'distance2M', code: 'CALCULATION_EXECUTION_FAILED', message: 'Distances must be greater than zero.' });
      }
      return errs;
    },
    calculate: (inputs: { initialSplDB: number; distance1M: number; distance2M: number }) => {
      const ratio = inputs.distance2M / inputs.distance1M;
      const decibelDrop = 20 * Math.log10(ratio);
      const targetSplDB = inputs.initialSplDB - decibelDrop;
      const intensityRatio = Math.pow(inputs.distance1M / inputs.distance2M, 2);
      return {
        targetSplDB: PrecisionEngine.clean(targetSplDB),
        decibelDrop: PrecisionEngine.clean(decibelDrop),
        intensityRatio: PrecisionEngine.clean(intensityRatio)
      };
    },
    formatResult: (res: { targetSplDB: number; decibelDrop: number; intensityRatio: number }) => ({
      primary: {
        label: 'Sound Pressure Level at Target Distance',
        value: `${res.targetSplDB.toFixed(1)} dB`,
        numericValue: res.targetSplDB
      },
      secondary: [
        { label: 'Distance Attenuation Loss', value: `${res.decibelDrop.toFixed(1)} dB` },
        { label: 'Relative Sound Intensity Ratio', value: `${(res.intensityRatio * 100).toFixed(2)}% of initial` }
      ]
    })
  },

  // 3. Sound Pressure Level Summation (Canonical ID)
  {
    id: 'sound-pressure-level-summation',
    name: 'Decibel SPL Addition & Energetic Summation Calculator',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Logarithmic SPL Summation',
      formulaExpression: 'SPL_total = 10 × log₁₀(Σ 10^(SPL_i / 10))',
      variables: [
        { symbol: 'SPL_total', name: 'Combined Sound Pressure Level', unit: 'dB' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'spl1', label: 'Source 1 SPL (dB)', type: 'number', required: true, defaultValue: 85, min: 0 },
        { name: 'spl2', label: 'Source 2 SPL (dB)', type: 'number', required: true, defaultValue: 82, min: 0 },
        { name: 'spl3', label: 'Source 3 SPL (dB, optional/0 to ignore)', type: 'number', required: false, defaultValue: 0, min: 0 },
        { name: 'spl4', label: 'Source 4 SPL (dB, optional/0 to ignore)', type: 'number', required: false, defaultValue: 0, min: 0 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { spl1: number; spl2: number; spl3?: number; spl4?: number }) => {
      const sources = [inputs.spl1, inputs.spl2, inputs.spl3 || 0, inputs.spl4 || 0].filter(s => s > 0);
      if (sources.length === 0) {
        return { combinedSpl: 0, sourceCount: 0 };
      }
      let sumPower = 0;
      for (const spl of sources) {
        sumPower += Math.pow(10, spl / 10);
      }
      const combinedSpl = 10 * Math.log10(sumPower);
      return {
        combinedSpl: PrecisionEngine.clean(combinedSpl),
        sourceCount: sources.length
      };
    },
    formatResult: (res: { combinedSpl: number; sourceCount: number }) => ({
      primary: {
        label: 'Combined Total Sound Pressure Level',
        value: `${res.combinedSpl.toFixed(1)} dBA`,
        numericValue: res.combinedSpl
      },
      secondary: [
        { label: 'Active Independent Sources', value: `${res.sourceCount}` }
      ]
    })
  },

  // Sound Pressure Level Summation (Catalog Alias ID)
  {
    id: 'adv-acoustics-ambient-noise-decibel-addition-subtraction',
    name: 'Decibel SPL Addition, Subtraction & Energetic Summation',
    category: 'engineering',
    subcategoryId: 'acoustics',
    formulaMeta: {
      formulaName: 'Logarithmic SPL Summation',
      formulaExpression: 'SPL_total = 10 × log₁₀(Σ 10^(SPL_i / 10))',
      variables: [
        { symbol: 'SPL_total', name: 'Combined Sound Pressure Level', unit: 'dB' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'spl1', label: 'Source 1 SPL (dB)', type: 'number', required: true, defaultValue: 85, min: 0 },
        { name: 'spl2', label: 'Source 2 SPL (dB)', type: 'number', required: true, defaultValue: 82, min: 0 },
        { name: 'spl3', label: 'Source 3 SPL (dB, optional/0 to ignore)', type: 'number', required: false, defaultValue: 0, min: 0 },
        { name: 'spl4', label: 'Source 4 SPL (dB, optional/0 to ignore)', type: 'number', required: false, defaultValue: 0, min: 0 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { spl1: number; spl2: number; spl3?: number; spl4?: number }) => {
      const sources = [inputs.spl1, inputs.spl2, inputs.spl3 || 0, inputs.spl4 || 0].filter(s => s > 0);
      if (sources.length === 0) {
        return { combinedSpl: 0, sourceCount: 0 };
      }
      let sumPower = 0;
      for (const spl of sources) {
        sumPower += Math.pow(10, spl / 10);
      }
      const combinedSpl = 10 * Math.log10(sumPower);
      return {
        combinedSpl: PrecisionEngine.clean(combinedSpl),
        sourceCount: sources.length
      };
    },
    formatResult: (res: { combinedSpl: number; sourceCount: number }) => ({
      primary: {
        label: 'Combined Total Sound Pressure Level',
        value: `${res.combinedSpl.toFixed(1)} dBA`,
        numericValue: res.combinedSpl
      },
      secondary: [
        { label: 'Active Independent Sources', value: `${res.sourceCount}` }
      ]
    })
  }
];

import { CalculationContract } from '../types.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';

export const BATCH26_PHOTONICS_CONTRACTS: CalculationContract<any, any>[] = [
  // 1. Gaussian Beam Waist & Rayleigh Range (Canonical ID)
  {
    id: 'gaussian-beam-waist-rayleigh-range',
    name: 'Gaussian Beam Waist & Rayleigh Range Calculator',
    category: 'engineering',
    subcategoryId: 'photonics',
    formulaMeta: {
      formulaName: 'Gaussian Beam Propagation',
      formulaExpression: 'z_R = (π × w₀²) / λ; w(z) = w₀ × √(1 + (z / z_R)²)',
      variables: [
        { symbol: 'z_R', name: 'Rayleigh Range', unit: 'mm' },
        { symbol: 'w(z)', name: 'Beam Radius at Distance z', unit: 'mm' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'wavelengthNm', label: 'Laser Wavelength λ (nm)', type: 'number', required: true, defaultValue: 632.8, min: 100, max: 12000 },
        { name: 'beamWaistMicrons', label: 'Beam Waist Radius w₀ (μm)', type: 'number', required: true, defaultValue: 1000, min: 1 },
        { name: 'propagationDistanceMm', label: 'Propagation Distance z (mm)', type: 'number', required: true, defaultValue: 500, min: 0 }
      ]
    },
    validate: (inputs: { wavelengthNm: number; beamWaistMicrons: number }) => {
      const errs: any[] = [];
      if (inputs.wavelengthNm <= 0 || inputs.beamWaistMicrons <= 0) {
        errs.push({ field: 'wavelengthNm', code: 'CALCULATION_EXECUTION_FAILED', message: 'Wavelength and beam waist must be positive.' });
      }
      return errs;
    },
    calculate: (inputs: { wavelengthNm: number; beamWaistMicrons: number; propagationDistanceMm: number }) => {
      const lambdaMm = inputs.wavelengthNm * 1e-6; // nm to mm
      const w0Mm = inputs.beamWaistMicrons * 1e-3; // um to mm
      const zRMm = (Math.PI * Math.pow(w0Mm, 2)) / lambdaMm;
      const zMm = inputs.propagationDistanceMm;
      const wzMm = w0Mm * Math.sqrt(1 + Math.pow(zMm / zRMm, 2));

      return {
        rayleighRangeMm: PrecisionEngine.clean(zRMm),
        beamRadiusAtZMm: PrecisionEngine.clean(wzMm),
        beamWaistMm: PrecisionEngine.clean(w0Mm)
      };
    },
    formatResult: (res: { rayleighRangeMm: number; beamRadiusAtZMm: number; beamWaistMm: number }) => ({
      primary: {
        label: 'Rayleigh Range (z_R)',
        value: `${res.rayleighRangeMm.toFixed(2)} mm`,
        numericValue: res.rayleighRangeMm
      },
      secondary: [
        { label: 'Beam Radius at Distance z w(z)', value: `${res.beamRadiusAtZMm.toFixed(3)} mm` },
        { label: 'Initial Beam Waist w₀', value: `${(res.beamWaistMm * 1000).toFixed(1)} μm` }
      ]
    })
  },
  // Catalog Alias for Gaussian Beam
  {
    id: 'optics-laser-beam-divergence-spot-size',
    name: 'Gaussian Laser Beam Divergence & Waist Radius Calculator',
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: 'Gaussian Beam Propagation',
      formulaExpression: 'w(z) = w_0 * sqrt(1 + (z / z_R)^2)',
      variables: [{ symbol: 'z_R', name: 'Rayleigh Range', unit: 'mm' }]
    },
    inputSchema: {
      fields: [
        { name: 'wavelengthNm', label: 'Laser Wavelength λ (nm)', type: 'number', required: true, defaultValue: 632.8, min: 100, max: 12000 },
        { name: 'beamWaistMicrons', label: 'Beam Waist Radius w₀ (μm)', type: 'number', required: true, defaultValue: 1000, min: 1 },
        { name: 'propagationDistanceMm', label: 'Propagation Distance z (mm)', type: 'number', required: true, defaultValue: 500, min: 0 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { wavelengthNm: number; beamWaistMicrons: number; propagationDistanceMm: number }) => {
      const lambdaMm = inputs.wavelengthNm * 1e-6;
      const w0Mm = inputs.beamWaistMicrons * 1e-3;
      const zRMm = (Math.PI * Math.pow(w0Mm, 2)) / lambdaMm;
      const zMm = inputs.propagationDistanceMm;
      const wzMm = w0Mm * Math.sqrt(1 + Math.pow(zMm / zRMm, 2));
      return {
        rayleighRangeMm: PrecisionEngine.clean(zRMm),
        beamRadiusAtZMm: PrecisionEngine.clean(wzMm),
        beamWaistMm: PrecisionEngine.clean(w0Mm)
      };
    },
    formatResult: (res: { rayleighRangeMm: number; beamRadiusAtZMm: number }) => ({
      primary: {
        label: 'Rayleigh Range (z_R)',
        value: `${res.rayleighRangeMm.toFixed(2)} mm`,
        numericValue: res.rayleighRangeMm
      },
      secondary: [
        { label: 'Beam Radius at Distance z w(z)', value: `${res.beamRadiusAtZMm.toFixed(3)} mm` }
      ]
    })
  },

  // 2. Optical Fiber Attenuation & Dispersion (Canonical ID)
  {
    id: 'optical-fiber-attenuation-bandwidth',
    name: 'Optical Fiber Attenuation & Dispersion Calculator',
    category: 'engineering',
    subcategoryId: 'photonics',
    formulaMeta: {
      formulaName: 'Fiber Optic Loss & Numerical Aperture',
      formulaExpression: 'NA = √(n_core² - n_cladding²); P_out = P_in × 10^(-α × L / 10)',
      variables: [
        { symbol: 'NA', name: 'Numerical Aperture', unit: 'dimensionless' },
        { symbol: 'P_out', name: 'Output Optical Power', unit: 'dBm' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'coreIndex', label: 'Core Refractive Index (n_core)', type: 'number', required: true, defaultValue: 1.474, min: 1.0 },
        { name: 'claddingIndex', label: 'Cladding Refractive Index (n_cladding)', type: 'number', required: true, defaultValue: 1.460, min: 1.0 },
        { name: 'inputPowerDBm', label: 'Input Optical Power P_in (dBm)', type: 'number', required: true, defaultValue: 0, min: -50, max: 50 },
        { name: 'attenuationDBCm', label: 'Fiber Attenuation Coefficient α (dB/km)', type: 'number', required: true, defaultValue: 0.2, min: 0.01 },
        { name: 'fiberLengthKm', label: 'Fiber Link Length L (km)', type: 'number', required: true, defaultValue: 25, min: 0.1 }
      ]
    },
    validate: (inputs: { coreIndex: number; claddingIndex: number }) => {
      const errs: any[] = [];
      if (inputs.coreIndex <= inputs.claddingIndex) {
        errs.push({ field: 'coreIndex', code: 'CALCULATION_EXECUTION_FAILED', message: 'Core refractive index must be greater than cladding index for total internal reflection.' });
      }
      return errs;
    },
    calculate: (inputs: { coreIndex: number; claddingIndex: number; inputPowerDBm: number; attenuationDBCm: number; fiberLengthKm: number }) => {
      const na = Math.sqrt(Math.pow(inputs.coreIndex, 2) - Math.pow(inputs.claddingIndex, 2));
      const acceptanceAngleRad = Math.asin(Math.min(1.0, na));
      const acceptanceAngleDeg = (acceptanceAngleRad * 180) / Math.PI;
      
      const totalLossDB = inputs.attenuationDBCm * inputs.fiberLengthKm;
      const outputPowerDBm = inputs.inputPowerDBm - totalLossDB;

      return {
        numericalAperture: PrecisionEngine.clean(na),
        acceptanceAngleDeg: PrecisionEngine.clean(acceptanceAngleDeg),
        totalLossDB: PrecisionEngine.clean(totalLossDB),
        outputPowerDBm: PrecisionEngine.clean(outputPowerDBm)
      };
    },
    formatResult: (res: { numericalAperture: number; acceptanceAngleDeg: number; totalLossDB: number; outputPowerDBm: number }) => ({
      primary: {
        label: 'Numerical Aperture (NA)',
        value: `${res.numericalAperture.toFixed(3)}`,
        numericValue: res.numericalAperture
      },
      secondary: [
        { label: 'Acceptance Angle (θ_max)', value: `${res.acceptanceAngleDeg.toFixed(2)}°` },
        { label: 'Total Fiber Link Loss', value: `${res.totalLossDB.toFixed(2)} dB` },
        { label: 'Output Optical Power', value: `${res.outputPowerDBm.toFixed(2)} dBm` }
      ]
    })
  },
  // Catalog Alias for Fiber Optic
  {
    id: 'optics-fiber-optic-numerical-aperture-attenuation',
    name: 'Fiber Optic Numerical Aperture (NA) & Acceptance Angle',
    category: 'engineering',
    subcategoryId: 'photonics',
    formulaMeta: {
      formulaName: 'Numerical Aperture',
      formulaExpression: 'NA = sqrt(n_core^2 - n_cladding^2)',
      variables: [{ symbol: 'NA', name: 'Numerical Aperture', unit: 'dimensionless' }]
    },
    inputSchema: {
      fields: [
        { name: 'coreIndex', label: 'Core Refractive Index (n_core)', type: 'number', required: true, defaultValue: 1.474, min: 1.0 },
        { name: 'claddingIndex', label: 'Cladding Refractive Index (n_cladding)', type: 'number', required: true, defaultValue: 1.460, min: 1.0 },
        { name: 'inputPowerDBm', label: 'Input Optical Power P_in (dBm)', type: 'number', required: true, defaultValue: 0, min: -50, max: 50 },
        { name: 'attenuationDBCm', label: 'Fiber Attenuation Coefficient α (dB/km)', type: 'number', required: true, defaultValue: 0.2, min: 0.01 },
        { name: 'fiberLengthKm', label: 'Fiber Link Length L (km)', type: 'number', required: true, defaultValue: 25, min: 0.1 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { coreIndex: number; claddingIndex: number; inputPowerDBm: number; attenuationDBCm: number; fiberLengthKm: number }) => {
      const na = Math.sqrt(Math.pow(inputs.coreIndex, 2) - Math.pow(inputs.claddingIndex, 2));
      const acceptanceAngleDeg = (Math.asin(Math.min(1.0, na)) * 180) / Math.PI;
      const totalLossDB = inputs.attenuationDBCm * inputs.fiberLengthKm;
      const outputPowerDBm = inputs.inputPowerDBm - totalLossDB;
      return {
        numericalAperture: PrecisionEngine.clean(na),
        acceptanceAngleDeg: PrecisionEngine.clean(acceptanceAngleDeg),
        totalLossDB: PrecisionEngine.clean(totalLossDB),
        outputPowerDBm: PrecisionEngine.clean(outputPowerDBm)
      };
    },
    formatResult: (res: { numericalAperture: number; totalLossDB: number; outputPowerDBm: number }) => ({
      primary: {
        label: 'Numerical Aperture (NA)',
        value: `${res.numericalAperture.toFixed(3)}`,
        numericValue: res.numericalAperture
      },
      secondary: [
        { label: 'Total Fiber Link Loss', value: `${res.totalLossDB.toFixed(2)} dB` },
        { label: 'Output Optical Power', value: `${res.outputPowerDBm.toFixed(2)} dBm` }
      ]
    })
  },

  // 3. Fiber Bragg Grating Reflection Bandwidth (Canonical ID)
  {
    id: 'fiber-bragg-grating-reflection',
    name: 'Fiber Bragg Grating Reflection Bandwidth',
    category: 'engineering',
    subcategoryId: 'photonics',
    formulaMeta: {
      formulaName: 'Bragg Resonance Condition',
      formulaExpression: 'λ_B = 2 × n_eff × Λ',
      variables: [
        { symbol: 'λ_B', name: 'Bragg Wavelength', unit: 'nm' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'effectiveIndex', label: 'Effective Refractive Index (n_eff)', type: 'number', required: true, defaultValue: 1.45, min: 1.0 },
        { name: 'gratingPeriodNm', label: 'Grating Period Λ (nm)', type: 'number', required: true, defaultValue: 534.48, min: 10 }
      ]
    },
    validate: (inputs: { effectiveIndex: number; gratingPeriodNm: number }) => {
      const errs: any[] = [];
      if (inputs.effectiveIndex <= 0 || inputs.gratingPeriodNm <= 0) {
        errs.push({ field: 'effectiveIndex', code: 'CALCULATION_EXECUTION_FAILED', message: 'Effective index and grating period must be positive.' });
      }
      return errs;
    },
    calculate: (inputs: { effectiveIndex: number; gratingPeriodNm: number }) => {
      const lambdaB = 2 * inputs.effectiveIndex * inputs.gratingPeriodNm; // nm
      return {
        braggWavelengthNm: PrecisionEngine.clean(lambdaB),
        effectiveIndex: inputs.effectiveIndex,
        gratingPeriodNm: inputs.gratingPeriodNm
      };
    },
    formatResult: (res: { braggWavelengthNm: number }) => ({
      primary: {
        label: 'Bragg Resonance Wavelength (λ_B)',
        value: `${res.braggWavelengthNm.toFixed(2)} nm`,
        numericValue: res.braggWavelengthNm
      },
      secondary: [
        { label: 'Reflective Stopband Center', value: `${res.braggWavelengthNm.toFixed(2)} nm` }
      ]
    })
  },
  // Catalog Alias for FBG
  {
    id: 'adv-telecom-bragg-grating-reflection-bandwidth-coupling',
    name: 'Fiber Bragg Grating (FBG) Reflection Bandwidth & Coupling',
    category: 'engineering',
    subcategoryId: 'photonics',
    formulaMeta: {
      formulaName: 'Bragg Resonance Condition',
      formulaExpression: 'Lambda_B = 2 * n_eff * Lambda_period',
      variables: [{ symbol: 'λ_B', name: 'Bragg Wavelength', unit: 'nm' }]
    },
    inputSchema: {
      fields: [
        { name: 'effectiveIndex', label: 'Effective Refractive Index (n_eff)', type: 'number', required: true, defaultValue: 1.45, min: 1.0 },
        { name: 'gratingPeriodNm', label: 'Grating Period Λ (nm)', type: 'number', required: true, defaultValue: 534.48, min: 10 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { effectiveIndex: number; gratingPeriodNm: number }) => {
      const lambdaB = 2 * inputs.effectiveIndex * inputs.gratingPeriodNm;
      return {
        braggWavelengthNm: PrecisionEngine.clean(lambdaB),
        effectiveIndex: inputs.effectiveIndex,
        gratingPeriodNm: inputs.gratingPeriodNm
      };
    },
    formatResult: (res: { braggWavelengthNm: number }) => ({
      primary: {
        label: 'Bragg Resonance Wavelength (λ_B)',
        value: `${res.braggWavelengthNm.toFixed(2)} nm`,
        numericValue: res.braggWavelengthNm
      },
      secondary: [
        { label: 'Reflective Stopband Center', value: `${res.braggWavelengthNm.toFixed(2)} nm` }
      ]
    })
  }
];

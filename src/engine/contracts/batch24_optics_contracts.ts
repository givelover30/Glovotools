import { CalculationContract } from '../types.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';

export const BATCH24_OPTICS_CONTRACTS: CalculationContract<any, any>[] = [
  // 1. Snell's Law of Refraction & Critical Angle
  {
    id: 'snell-law-refraction-calc',
    name: "Snell's Law of Refraction & Critical Angle",
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: "Snell's Law",
      formulaExpression: 'n₁ × sin(θ₁) = n₂ × sin(θ₂); θ_c = arcsin(n₂ / n₁)',
      variables: [
        { symbol: 'θ₂', name: 'Refracted Angle', unit: 'degrees' },
        { symbol: 'θ_c', name: 'Critical Angle', unit: 'degrees' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'n1', label: 'Refractive Index of Medium 1 (n₁)', type: 'number', required: true, defaultValue: 1.0, min: 1.0 },
        { name: 'n2', label: 'Refractive Index of Medium 2 (n₂)', type: 'number', required: true, defaultValue: 1.33, min: 1.0 },
        { name: 'incidentAngleDeg', label: 'Incident Angle (θ₁) [degrees]', type: 'number', required: true, defaultValue: 30, min: 0, max: 90 }
      ]
    },
    validate: (inputs: { n1: number; n2: number; incidentAngleDeg: number }) => {
      const errs: any[] = [];
      if (inputs.n1 < 1.0 || inputs.n2 < 1.0) {
        errs.push({ field: 'n1', code: 'CALCULATION_EXECUTION_FAILED', message: 'Refractive indices cannot be less than 1.0.' });
      }
      return errs;
    },
    calculate: (inputs: { n1: number; n2: number; incidentAngleDeg: number }) => {
      const theta1Rad = (inputs.incidentAngleDeg * Math.PI) / 180;
      const sinTheta2 = (inputs.n1 / inputs.n2) * Math.sin(theta1Rad);
      
      let isTotalInternalReflection = false;
      let refractedAngleDeg = 0;

      if (sinTheta2 > 1.0) {
        isTotalInternalReflection = true;
      } else {
        refractedAngleDeg = (Math.asin(sinTheta2) * 180) / Math.PI;
      }

      let criticalAngleDeg: number | null = null;
      if (inputs.n1 > inputs.n2) {
        criticalAngleDeg = (Math.asin(inputs.n2 / inputs.n1) * 180) / Math.PI;
      }

      return {
        refractedAngleDeg: PrecisionEngine.clean(refractedAngleDeg),
        isTotalInternalReflection,
        criticalAngleDeg: criticalAngleDeg !== null ? PrecisionEngine.clean(criticalAngleDeg) : null
      };
    },
    formatResult: (res: { refractedAngleDeg: number; isTotalInternalReflection: boolean; criticalAngleDeg: number | null }) => ({
      primary: {
        label: res.isTotalInternalReflection ? 'Total Internal Reflection Occurs' : 'Refracted Angle (θ₂)',
        value: res.isTotalInternalReflection ? 'No Refraction (TIR)' : `${res.refractedAngleDeg.toFixed(2)}°`,
        numericValue: res.refractedAngleDeg
      },
      secondary: [
        { label: 'Critical Angle', value: res.criticalAngleDeg !== null ? `${res.criticalAngleDeg.toFixed(2)}°` : 'N/A (n₁ ≤ n₂)' },
        { label: 'Total Internal Reflection', value: res.isTotalInternalReflection ? 'Yes' : 'No' }
      ]
    })
  },
  // Catalog Alias for Snell's Law
  {
    id: 'optics-snell-law-refraction-angle-calc',
    name: "Snell Law of Refraction & Critical Angle Calculator",
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: "Snell's Law",
      formulaExpression: 'n₁ × sin(θ₁) = n₂ × sin(θ₂)',
      variables: [{ symbol: 'θ₂', name: 'Refracted Angle', unit: 'degrees' }]
    },
    inputSchema: {
      fields: [
        { name: 'n1', label: 'Refractive Index of Medium 1 (n₁)', type: 'number', required: true, defaultValue: 1.0, min: 1.0 },
        { name: 'n2', label: 'Refractive Index of Medium 2 (n₂)', type: 'number', required: true, defaultValue: 1.33, min: 1.0 },
        { name: 'incidentAngleDeg', label: 'Incident Angle (θ₁) [degrees]', type: 'number', required: true, defaultValue: 30, min: 0, max: 90 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { n1: number; n2: number; incidentAngleDeg: number }) => {
      const theta1Rad = (inputs.incidentAngleDeg * Math.PI) / 180;
      const sinTheta2 = (inputs.n1 / inputs.n2) * Math.sin(theta1Rad);
      const isTotalInternalReflection = sinTheta2 > 1.0;
      const refractedAngleDeg = isTotalInternalReflection ? 0 : (Math.asin(sinTheta2) * 180) / Math.PI;
      const criticalAngleDeg = inputs.n1 > inputs.n2 ? (Math.asin(inputs.n2 / inputs.n1) * 180) / Math.PI : null;
      return {
        refractedAngleDeg: PrecisionEngine.clean(refractedAngleDeg),
        isTotalInternalReflection,
        criticalAngleDeg: criticalAngleDeg !== null ? PrecisionEngine.clean(criticalAngleDeg) : null
      };
    },
    formatResult: (res: { refractedAngleDeg: number; isTotalInternalReflection: boolean; criticalAngleDeg: number | null }) => ({
      primary: {
        label: res.isTotalInternalReflection ? 'Total Internal Reflection Occurs' : 'Refracted Angle (θ₂)',
        value: res.isTotalInternalReflection ? 'No Refraction (TIR)' : `${res.refractedAngleDeg.toFixed(2)}°`,
        numericValue: res.refractedAngleDeg
      },
      secondary: [
        { label: 'Critical Angle', value: res.criticalAngleDeg !== null ? `${res.criticalAngleDeg.toFixed(2)}°` : 'N/A' },
        { label: 'Total Internal Reflection', value: res.isTotalInternalReflection ? 'Yes' : 'No' }
      ]
    })
  },

  // 2. Thin Lens & Spherical Mirror Equation
  {
    id: 'thin-lens-mirror-calc',
    name: 'Thin Lens & Spherical Mirror Equation',
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: 'Thin Lens Equation',
      formulaExpression: '1/f = 1/d_o + 1/d_i; M = -d_i / d_o',
      variables: [
        { symbol: 'd_i', name: 'Image Distance', unit: 'cm' },
        { symbol: 'M', name: 'Magnification', unit: 'dimensionless' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'focalLength', label: 'Focal Length f (cm)', type: 'number', required: true, defaultValue: 10, min: 0.1 },
        { name: 'objectDistance', label: 'Object Distance d_o (cm)', type: 'number', required: true, defaultValue: 30, min: 0.1 }
      ]
    },
    validate: (inputs: { focalLength: number; objectDistance: number }) => {
      const errs: any[] = [];
      if (Math.abs(inputs.objectDistance - inputs.focalLength) < 1e-4) {
        errs.push({ field: 'objectDistance', code: 'CALCULATION_EXECUTION_FAILED', message: 'Object at focal point results in image at infinity.' });
      }
      return errs;
    },
    calculate: (inputs: { focalLength: number; objectDistance: number }) => {
      const f = inputs.focalLength;
      const doDist = inputs.objectDistance;
      // 1/f = 1/do + 1/di => di = (f * do) / (do - f)
      const diDist = (f * doDist) / (doDist - f);
      const magnification = -diDist / doDist;
      const imageType = diDist > 0 ? 'Real & Inverted' : 'Virtual & Upright';

      return {
        imageDistance: PrecisionEngine.clean(diDist),
        magnification: PrecisionEngine.clean(magnification),
        imageType
      };
    },
    formatResult: (res: { imageDistance: number; magnification: number; imageType: string }) => ({
      primary: {
        label: 'Image Distance (d_i)',
        value: `${res.imageDistance.toFixed(2)} cm`,
        numericValue: res.imageDistance
      },
      secondary: [
        { label: 'Magnification (M)', value: `${res.magnification.toFixed(2)}x` },
        { label: 'Image Characteristics', value: res.imageType }
      ]
    })
  },
  // Catalog Alias for Thin Lens
  {
    id: 'optics-thin-lens-equation-focal-length',
    name: 'Thin Lens & Curved Mirror Equation Calculator',
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: 'Thin Lens Equation',
      formulaExpression: '1/f = 1/d_o + 1/d_i',
      variables: [{ symbol: 'd_i', name: 'Image Distance', unit: 'cm' }]
    },
    inputSchema: {
      fields: [
        { name: 'focalLength', label: 'Focal Length f (cm)', type: 'number', required: true, defaultValue: 10, min: 0.1 },
        { name: 'objectDistance', label: 'Object Distance d_o (cm)', type: 'number', required: true, defaultValue: 30, min: 0.1 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { focalLength: number; objectDistance: number }) => {
      const f = inputs.focalLength;
      const doDist = inputs.objectDistance;
      const diDist = (f * doDist) / (doDist - f);
      const magnification = -diDist / doDist;
      const imageType = diDist > 0 ? 'Real & Inverted' : 'Virtual & Upright';
      return {
        imageDistance: PrecisionEngine.clean(diDist),
        magnification: PrecisionEngine.clean(magnification),
        imageType
      };
    },
    formatResult: (res: { imageDistance: number; magnification: number; imageType: string }) => ({
      primary: {
        label: 'Image Distance (d_i)',
        value: `${res.imageDistance.toFixed(2)} cm`,
        numericValue: res.imageDistance
      },
      secondary: [
        { label: 'Magnification (M)', value: `${res.magnification.toFixed(2)}x` },
        { label: 'Image Characteristics', value: res.imageType }
      ]
    })
  },

  // 3. Diffraction Grating Interference Maxima
  {
    id: 'diffraction-grating-wavelength-calc',
    name: 'Diffraction Grating Interference Maxima',
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: 'Grating Equation',
      formulaExpression: 'd × sin(θ) = m × λ',
      variables: [
        { symbol: 'θ', name: 'Diffraction Angle', unit: 'degrees' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'gratingSpacingMicrons', label: 'Grating Slit Spacing d (μm)', type: 'number', required: true, defaultValue: 2.0, min: 0.1 },
        { name: 'wavelengthNm', label: 'Light Wavelength λ (nm)', type: 'number', required: true, defaultValue: 532, min: 100, max: 2000 },
        { name: 'diffractionOrder', label: 'Diffraction Order (m)', type: 'number', required: true, defaultValue: 1, min: 1, max: 10 }
      ]
    },
    validate: (inputs: { gratingSpacingMicrons: number; wavelengthNm: number; diffractionOrder: number }) => {
      const errs: any[] = [];
      const wavelengthMicrons = inputs.wavelengthNm / 1000;
      const sinTheta = (inputs.diffractionOrder * wavelengthMicrons) / inputs.gratingSpacingMicrons;
      if (sinTheta > 1.0) {
        errs.push({ field: 'diffractionOrder', code: 'CALCULATION_EXECUTION_FAILED', message: 'Diffraction order exceeds physical limit for this grating and wavelength (sin θ > 1).' });
      }
      return errs;
    },
    calculate: (inputs: { gratingSpacingMicrons: number; wavelengthNm: number; diffractionOrder: number }) => {
      const wavelengthMicrons = inputs.wavelengthNm / 1000;
      const sinTheta = (inputs.diffractionOrder * wavelengthMicrons) / inputs.gratingSpacingMicrons;
      const angleDeg = (Math.asin(Math.min(1.0, sinTheta)) * 180) / Math.PI;
      return {
        diffractionAngleDeg: PrecisionEngine.clean(angleDeg),
        sinTheta: PrecisionEngine.clean(sinTheta)
      };
    },
    formatResult: (res: { diffractionAngleDeg: number; sinTheta: number }) => ({
      primary: {
        label: 'Diffraction Angle (θ)',
        value: `${res.diffractionAngleDeg.toFixed(2)}°`,
        numericValue: res.diffractionAngleDeg
      },
      secondary: [
        { label: 'Sine of Angle (sin θ)', value: `${res.sinTheta.toFixed(4)}` }
      ]
    })
  },
  // Catalog Alias for Diffraction Grating
  {
    id: 'optics-double-slit-interference-maxima-minima',
    name: 'Young Double-Slit Interference & Diffraction Grating Calculator',
    category: 'engineering',
    subcategoryId: 'optics',
    formulaMeta: {
      formulaName: 'Grating Equation',
      formulaExpression: 'd × sin(θ) = m × λ',
      variables: [{ symbol: 'θ', name: 'Diffraction Angle', unit: 'degrees' }]
    },
    inputSchema: {
      fields: [
        { name: 'gratingSpacingMicrons', label: 'Grating Slit Spacing d (μm)', type: 'number', required: true, defaultValue: 2.0, min: 0.1 },
        { name: 'wavelengthNm', label: 'Light Wavelength λ (nm)', type: 'number', required: true, defaultValue: 532, min: 100, max: 2000 },
        { name: 'diffractionOrder', label: 'Diffraction Order (m)', type: 'number', required: true, defaultValue: 1, min: 1, max: 10 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { gratingSpacingMicrons: number; wavelengthNm: number; diffractionOrder: number }) => {
      const wavelengthMicrons = inputs.wavelengthNm / 1000;
      const sinTheta = (inputs.diffractionOrder * wavelengthMicrons) / inputs.gratingSpacingMicrons;
      const angleDeg = (Math.asin(Math.min(1.0, sinTheta)) * 180) / Math.PI;
      return {
        diffractionAngleDeg: PrecisionEngine.clean(angleDeg),
        sinTheta: PrecisionEngine.clean(sinTheta)
      };
    },
    formatResult: (res: { diffractionAngleDeg: number; sinTheta: number }) => ({
      primary: {
        label: 'Diffraction Angle (θ)',
        value: `${res.diffractionAngleDeg.toFixed(2)}°`,
        numericValue: res.diffractionAngleDeg
      },
      secondary: [
        { label: 'Sine of Angle (sin θ)', value: `${res.sinTheta.toFixed(4)}` }
      ]
    })
  },

  // 4. Doppler Effect Frequency Shift
  {
    id: 'doppler-effect-frequency-calc',
    name: 'Doppler Effect Frequency Shift',
    category: 'engineering',
    subcategoryId: 'waves',
    formulaMeta: {
      formulaName: 'Doppler Shift Equation',
      formulaExpression: 'f_obs = f_0 × (v ± v_obs) / (v ∓ v_src)',
      variables: [
        { symbol: 'f_obs', name: 'Observed Frequency', unit: 'Hz' },
        { symbol: 'Δf', name: 'Frequency Shift', unit: 'Hz' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'sourceFrequencyHz', label: 'Source Frequency f₀ (Hz)', type: 'number', required: true, defaultValue: 1000, min: 1 },
        { name: 'waveSpeedMS', label: 'Wave Propagation Speed v (m/s)', type: 'number', required: true, defaultValue: 343, min: 1 },
        { name: 'sourceVelocityMS', label: 'Source Velocity v_src (m/s)', type: 'number', required: true, defaultValue: 25, min: 0 },
        { name: 'motionDirection', label: 'Motion Direction (1 = Approaching, 2 = Receding)', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 }
      ]
    },
    validate: (inputs: { waveSpeedMS: number; sourceVelocityMS: number; motionDirection: number }) => {
      const errs: any[] = [];
      if (inputs.motionDirection === 1 && inputs.sourceVelocityMS >= inputs.waveSpeedMS) {
        errs.push({ field: 'sourceVelocityMS', code: 'CALCULATION_EXECUTION_FAILED', message: 'Source velocity cannot equal or exceed wave propagation speed when approaching (sonic barrier).' });
      }
      return errs;
    },
    calculate: (inputs: { sourceFrequencyHz: number; waveSpeedMS: number; sourceVelocityMS: number; motionDirection: number }) => {
      const f0 = inputs.sourceFrequencyHz;
      const v = inputs.waveSpeedMS;
      const vs = inputs.sourceVelocityMS;
      
      let fObs: number;
      if (inputs.motionDirection === 1) {
        // Approaching: f_obs = f0 * (v / (v - vs))
        fObs = f0 * (v / (v - vs));
      } else {
        // Receding: f_obs = f0 * (v / (v + vs))
        fObs = f0 * (v / (v + vs));
      }

      const frequencyShift = fObs - f0;
      return {
        observedFrequencyHz: PrecisionEngine.clean(fObs),
        frequencyShift: PrecisionEngine.clean(frequencyShift)
      };
    },
    formatResult: (res: { observedFrequencyHz: number; frequencyShift: number }) => ({
      primary: {
        label: 'Observed Frequency (f_obs)',
        value: `${res.observedFrequencyHz.toFixed(1)} Hz`,
        numericValue: res.observedFrequencyHz
      },
      secondary: [
        { label: 'Frequency Shift (Δf)', value: `${res.frequencyShift > 0 ? '+' : ''}${res.frequencyShift.toFixed(1)} Hz` }
      ]
    })
  },
  // Catalog Alias for Doppler Shift
  {
    id: 'doppler-frequency-shift-calculator',
    name: 'Doppler Frequency Shift Calculator',
    category: 'engineering',
    subcategoryId: 'waves',
    formulaMeta: {
      formulaName: 'Doppler Shift Equation',
      formulaExpression: 'f_obs = f_0 × (v / (v ∓ v_src))',
      variables: [{ symbol: 'f_obs', name: 'Observed Frequency', unit: 'Hz' }]
    },
    inputSchema: {
      fields: [
        { name: 'sourceFrequencyHz', label: 'Source Frequency f₀ (Hz)', type: 'number', required: true, defaultValue: 1000, min: 1 },
        { name: 'waveSpeedMS', label: 'Wave Propagation Speed v (m/s)', type: 'number', required: true, defaultValue: 343, min: 1 },
        { name: 'sourceVelocityMS', label: 'Source Velocity v_src (m/s)', type: 'number', required: true, defaultValue: 25, min: 0 },
        { name: 'motionDirection', label: 'Motion Direction (1 = Approaching, 2 = Receding)', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { sourceFrequencyHz: number; waveSpeedMS: number; sourceVelocityMS: number; motionDirection: number }) => {
      const f0 = inputs.sourceFrequencyHz;
      const v = inputs.waveSpeedMS;
      const vs = inputs.sourceVelocityMS;
      const fObs = inputs.motionDirection === 1 ? f0 * (v / (v - vs)) : f0 * (v / (v + vs));
      const frequencyShift = fObs - f0;
      return {
        observedFrequencyHz: PrecisionEngine.clean(fObs),
        frequencyShift: PrecisionEngine.clean(frequencyShift)
      };
    },
    formatResult: (res: { observedFrequencyHz: number; frequencyShift: number }) => ({
      primary: {
        label: 'Observed Frequency (f_obs)',
        value: `${res.observedFrequencyHz.toFixed(1)} Hz`,
        numericValue: res.observedFrequencyHz
      },
      secondary: [
        { label: 'Frequency Shift (Δf)', value: `${res.frequencyShift > 0 ? '+' : ''}${res.frequencyShift.toFixed(1)} Hz` }
      ]
    })
  }
];

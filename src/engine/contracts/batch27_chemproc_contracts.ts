import { CalculationContract } from '../types.ts';
import { PrecisionEngine } from '../PrecisionEngine.ts';

export const BATCH27_CHEMPROC_CONTRACTS: CalculationContract<any, any>[] = [
  // 1. Antoine Equation Vapor Pressure & Saturation (Canonical & Catalog Aliases)
  {
    id: 'adv-chemproc-antoine-vapor-pressure-saturation',
    name: 'Antoine Equation Vapor Pressure & Temperature Calculator',
    category: 'engineering',
    subcategoryId: 'chemical-process',
    formulaMeta: {
      formulaName: 'Antoine Equation',
      formulaExpression: 'log₁₀(P) = A - (B / (T + C))',
      variables: [
        { symbol: 'P', name: 'Saturation Vapor Pressure', unit: 'mmHg' },
        { symbol: 'T', name: 'Temperature', unit: '°C' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'calculationMode', label: 'Calculation Mode (1 = Find Pressure P from Temp T, 2 = Find Temp T from Pressure P)', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 },
        { name: 'tempC', label: 'Temperature T (°C)', type: 'number', required: true, defaultValue: 100, min: -273 },
        { name: 'pressureMmHg', label: 'Vapor Pressure P (mmHg)', type: 'number', required: true, defaultValue: 760, min: 0.01 },
        { name: 'antoineA', label: 'Antoine Constant A (water standard ~8.07131)', type: 'number', required: true, defaultValue: 8.07131 },
        { name: 'antoineB', label: 'Antoine Constant B (water standard ~1730.63)', type: 'number', required: true, defaultValue: 1730.63 },
        { name: 'antoineC', label: 'Antoine Constant C (water standard ~233.426)', type: 'number', required: true, defaultValue: 233.426 }
      ]
    },
    validate: (inputs: { calculationMode: number; tempC: number; antoineB: number; antoineC: number }) => {
      const errs: any[] = [];
      if (inputs.calculationMode === 1 && (inputs.tempC + inputs.antoineC) <= 0) {
        errs.push({ field: 'tempC', code: 'CALCULATION_EXECUTION_FAILED', message: 'Temperature plus Antoine constant C must be greater than zero (temperature below singularity).' });
      }
      return errs;
    },
    calculate: (inputs: { calculationMode: number; tempC: number; pressureMmHg: number; antoineA: number; antoineB: number; antoineC: number }) => {
      let resultVal = 0;
      if (inputs.calculationMode === 1) {
        // Find Pressure P: log10(P) = A - B / (T + C) => P = 10^(A - B / (T + C))
        const logP = inputs.antoineA - (inputs.antoineB / (inputs.tempC + inputs.antoineC));
        resultVal = Math.pow(10, logP);
        return {
          vaporPressureMmHg: PrecisionEngine.clean(resultVal),
          vaporPressureKPa: PrecisionEngine.clean(resultVal * 0.133322),
          temperatureC: inputs.tempC
        };
      } else {
        // Find Temperature T: T = B / (A - log10(P)) - C
        const logP = Math.log10(inputs.pressureMmHg);
        const tempC = (inputs.antoineB / (inputs.antoineA - logP)) - inputs.antoineC;
        return {
          vaporPressureMmHg: inputs.pressureMmHg,
          vaporPressureKPa: PrecisionEngine.clean(inputs.pressureMmHg * 0.133322),
          temperatureC: PrecisionEngine.clean(tempC)
        };
      }
    },
    formatResult: (res: { vaporPressureMmHg: number; vaporPressureKPa: number; temperatureC: number }) => ({
      primary: {
        label: 'Saturation Vapor Pressure / Temperature',
        value: `${res.vaporPressureMmHg.toFixed(2)} mmHg (${res.vaporPressureKPa.toFixed(2)} kPa) at ${res.temperatureC.toFixed(1)} °C`,
        numericValue: res.vaporPressureMmHg
      },
      secondary: [
        { label: 'Pressure in kPa', value: `${res.vaporPressureKPa.toFixed(2)} kPa` },
        { label: 'Saturation Temperature', value: `${res.temperatureC.toFixed(2)} °C` }
      ]
    })
  },
  {
    id: 'chem-antoine-equation-vapor-pressure-calc',
    name: 'Antoine Equation Vapor Pressure & Boiling Point Calculator',
    category: 'engineering',
    subcategoryId: 'chemistry',
    formulaMeta: {
      formulaName: 'Antoine Equation',
      formulaExpression: 'log10(P) = A - (B / (T + C))',
      variables: [{ symbol: 'P', name: 'Vapor Pressure', unit: 'mmHg' }]
    },
    inputSchema: {
      fields: [
        { name: 'calculationMode', label: 'Calculation Mode (1 = Find P, 2 = Find T)', type: 'number', required: true, defaultValue: 1, min: 1, max: 2 },
        { name: 'tempC', label: 'Temperature T (°C)', type: 'number', required: true, defaultValue: 100, min: -273 },
        { name: 'pressureMmHg', label: 'Vapor Pressure P (mmHg)', type: 'number', required: true, defaultValue: 760, min: 0.01 },
        { name: 'antoineA', label: 'Antoine Constant A', type: 'number', required: true, defaultValue: 8.07131 },
        { name: 'antoineB', label: 'Antoine Constant B', type: 'number', required: true, defaultValue: 1730.63 },
        { name: 'antoineC', label: 'Antoine Constant C', type: 'number', required: true, defaultValue: 233.426 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { calculationMode: number; tempC: number; pressureMmHg: number; antoineA: number; antoineB: number; antoineC: number }) => {
      if (inputs.calculationMode === 1) {
        const logP = inputs.antoineA - (inputs.antoineB / (inputs.tempC + inputs.antoineC));
        const p = Math.pow(10, logP);
        return { vaporPressureMmHg: PrecisionEngine.clean(p), vaporPressureKPa: PrecisionEngine.clean(p * 0.133322), temperatureC: inputs.tempC };
      } else {
        const logP = Math.log10(inputs.pressureMmHg);
        const t = (inputs.antoineB / (inputs.antoineA - logP)) - inputs.antoineC;
        return { vaporPressureMmHg: inputs.pressureMmHg, vaporPressureKPa: PrecisionEngine.clean(inputs.pressureMmHg * 0.133322), temperatureC: PrecisionEngine.clean(t) };
      }
    },
    formatResult: (res: { vaporPressureMmHg: number; vaporPressureKPa: number; temperatureC: number }) => ({
      primary: { label: 'Saturation Vapor Pressure', value: `${res.vaporPressureMmHg.toFixed(2)} mmHg (${res.vaporPressureKPa.toFixed(2)} kPa)`, numericValue: res.vaporPressureMmHg },
      secondary: [{ label: 'Temperature', value: `${res.temperatureC.toFixed(2)} °C` }]
    })
  },

  // 2. Continuous Stirred Tank Reactor (CSTR) Mass Balance & Conversion
  {
    id: 'adv-chemproc-cst-reactor-mass-balance-conversion',
    name: 'Continuous Stirred Tank Reactor (CSTR) Mass Balance & Conversion',
    category: 'engineering',
    subcategoryId: 'chemical-process',
    formulaMeta: {
      formulaName: 'CSTR Performance Equation',
      formulaExpression: 'V = (F_A0 × X) / (-r_A); -r_A = k × C_A0 × (1 - X)',
      variables: [
        { symbol: 'X', name: 'Reactant Conversion', unit: 'fraction' },
        { symbol: 'V', name: 'Required Reactor Volume', unit: 'liters' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'volumetricFlowRateLMin', label: 'Volumetric Feed Rate v₀ (L/min)', type: 'number', required: true, defaultValue: 10, min: 0.1 },
        { name: 'initialConcentrationMolL', label: 'Initial Concentration C_A0 (mol/L)', type: 'number', required: true, defaultValue: 2.0, min: 0.001 },
        { name: 'reactionRateConstantK', label: 'Reaction Rate Constant k (min⁻¹)', type: 'number', required: true, defaultValue: 0.5, min: 0.0001 },
        { name: 'targetConversion', label: 'Target Reactant Conversion X (0.01 - 0.99)', type: 'number', required: true, defaultValue: 0.80, min: 0.01, max: 0.99 }
      ]
    },
    validate: (inputs: { targetConversion: number }) => {
      const errs: any[] = [];
      if (inputs.targetConversion >= 1.0 || inputs.targetConversion <= 0) {
        errs.push({ field: 'targetConversion', code: 'CALCULATION_EXECUTION_FAILED', message: 'Conversion must be between 0 and 1.' });
      }
      return errs;
    },
    calculate: (inputs: { volumetricFlowRateLMin: number; initialConcentrationMolL: number; reactionRateConstantK: number; targetConversion: number }) => {
      const v0 = inputs.volumetricFlowRateLMin;
      const ca0 = inputs.initialConcentrationMolL;
      const k = inputs.reactionRateConstantK;
      const X = inputs.targetConversion;

      // Rate -rA = k * Ca0 * (1 - X)
      const rateA = k * ca0 * (1 - X);
      const fa0 = v0 * ca0; // mol/min
      // V = (FA0 * X) / (-rA) = (v0 * Ca0 * X) / (k * Ca0 * (1 - X)) = (v0 * X) / (k * (1 - X))
      const volumeL = (v0 * X) / (k * (1 - X));
      const residenceTimeMin = volumeL / v0;

      return {
        reactorVolumeLiters: PrecisionEngine.clean(volumeL),
        residenceTimeMinutes: PrecisionEngine.clean(residenceTimeMin),
        reactionRateAtExit: PrecisionEngine.clean(rateA)
      };
    },
    formatResult: (res: { reactorVolumeLiters: number; residenceTimeMinutes: number; reactionRateAtExit: number }) => ({
      primary: {
        label: 'Required CSTR Volume (V)',
        value: `${res.reactorVolumeLiters.toFixed(2)} liters`,
        numericValue: res.reactorVolumeLiters
      },
      secondary: [
        { label: 'Space Time / Residence Time (τ)', value: `${res.residenceTimeMinutes.toFixed(2)} minutes` },
        { label: 'Reaction Rate at Exit (-r_A)', value: `${res.reactionRateAtExit.toFixed(4)} mol/(L·min)` }
      ]
    })
  },
  {
    id: 'chem-cstr-pfr-reactor-volume-conversion',
    name: 'CSTR & PFR Chemical Reactor Volume & Conversion Calculator',
    category: 'education-science',
    subcategoryId: 'chemical-engineering',
    formulaMeta: {
      formulaName: 'CSTR Performance Equation',
      formulaExpression: 'V = (F_A0 * X) / (-r_A)',
      variables: [{ symbol: 'V', name: 'Volume', unit: 'liters' }]
    },
    inputSchema: {
      fields: [
        { name: 'volumetricFlowRateLMin', label: 'Volumetric Feed Rate v₀ (L/min)', type: 'number', required: true, defaultValue: 10, min: 0.1 },
        { name: 'initialConcentrationMolL', label: 'Initial Concentration C_A0 (mol/L)', type: 'number', required: true, defaultValue: 2.0, min: 0.001 },
        { name: 'reactionRateConstantK', label: 'Reaction Rate Constant k (min⁻¹)', type: 'number', required: true, defaultValue: 0.5, min: 0.0001 },
        { name: 'targetConversion', label: 'Target Reactant Conversion X', type: 'number', required: true, defaultValue: 0.80, min: 0.01, max: 0.99 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { volumetricFlowRateLMin: number; initialConcentrationMolL: number; reactionRateConstantK: number; targetConversion: number }) => {
      const v0 = inputs.volumetricFlowRateLMin;
      const X = inputs.targetConversion;
      const k = inputs.reactionRateConstantK;
      const volumeL = (v0 * X) / (k * (1 - X));
      const residenceTimeMin = volumeL / v0;
      return { reactorVolumeLiters: PrecisionEngine.clean(volumeL), residenceTimeMinutes: PrecisionEngine.clean(residenceTimeMin) };
    },
    formatResult: (res: { reactorVolumeLiters: number; residenceTimeMinutes: number }) => ({
      primary: { label: 'Required CSTR Volume (V)', value: `${res.reactorVolumeLiters.toFixed(2)} liters`, numericValue: res.reactorVolumeLiters },
      secondary: [{ label: 'Residence Time', value: `${res.residenceTimeMinutes.toFixed(2)} min` }]
    })
  },

  // 3. Binary Distillation Column McCabe-Thiele Theoretical Stages
  {
    id: 'adv-chemproc-distillation-column-mccabe-thiele-stages',
    name: 'Binary Distillation Column McCabe-Thiele Theoretical Stages',
    category: 'engineering',
    subcategoryId: 'chemical-process',
    formulaMeta: {
      formulaName: 'Fenske-Underwood Shortcut & McCabe-Thiele Staging',
      formulaExpression: 'N_min = log((xD/(1-xD)) * ((1-xB)/xB)) / log(alpha)',
      variables: [
        { symbol: 'N_min', name: 'Minimum Theoretical Stages', unit: 'stages' },
        { symbol: 'N_actual', name: 'Estimated Actual Stages (Murphree Efficiency)', unit: 'stages' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'distillateMoleFractionXD', label: 'Distillate Mole Fraction (x_D)', type: 'number', required: true, defaultValue: 0.95, min: 0.5, max: 0.999 },
        { name: 'bottomsMoleFractionXB', label: 'Bottoms Mole Fraction (x_B)', type: 'number', required: true, defaultValue: 0.05, min: 0.001, max: 0.4 },
        { name: 'relativeVolatilityAlpha', label: 'Relative Volatility (α)', type: 'number', required: true, defaultValue: 2.5, min: 1.05 },
        { name: 'refluxRatioR', label: 'Operating Reflux Ratio (R)', type: 'number', required: true, defaultValue: 2.0, min: 0.5 }
      ]
    },
    validate: (inputs: { distillateMoleFractionXD: number; bottomsMoleFractionXB: number }) => {
      const errs: any[] = [];
      if (inputs.distillateMoleFractionXD <= inputs.bottomsMoleFractionXB) {
        errs.push({ field: 'distillateMoleFractionXD', code: 'CALCULATION_EXECUTION_FAILED', message: 'Distillate composition must be greater than bottoms composition.' });
      }
      return errs;
    },
    calculate: (inputs: { distillateMoleFractionXD: number; bottomsMoleFractionXB: number; relativeVolatilityAlpha: number; refluxRatioR: number }) => {
      const xD = inputs.distillateMoleFractionXD;
      const xB = inputs.bottomsMoleFractionXB;
      const alpha = inputs.relativeVolatilityAlpha;
      const R = inputs.refluxRatioR;

      // Fenske equation for N_min
      const fenskeNumerator = Math.log((xD / (1 - xD)) * ((1 - xB) / xB));
      const fenskeDenominator = Math.log(alpha);
      const nMin = fenskeNumerator / fenskeDenominator;

      // Minimum reflux ratio approximation: R_min = (xD / alpha - xd) / ... simplified shortcut
      const rMin = (xD / (alpha - 1));
      
      // Gilliland correlation estimation for actual stages N at given R
      const rRatio = (R - rMin) / (R + 1);
      const gillilandFactor = rRatio > 0 ? 1 + (5.44 * (R - rMin) / (R + 1)) / Math.pow(1 + (R - rMin) / (R + 1), 2) : 2.5;
      const nActual = nMin * Math.max(1.2, 1 + (rMin / Math.max(0.1, R)));

      return {
        minTheoreticalStages: PrecisionEngine.clean(Math.ceil(nMin)),
        exactMinStages: PrecisionEngine.clean(nMin),
        estimatedActualStages: PrecisionEngine.clean(Math.ceil(nActual)),
        minimumRefluxRatio: PrecisionEngine.clean(rMin)
      };
    },
    formatResult: (res: { minTheoreticalStages: number; exactMinStages: number; estimatedActualStages: number; minimumRefluxRatio: number }) => ({
      primary: {
        label: 'Minimum Theoretical Stages (N_min)',
        value: `${res.minTheoreticalStages} stages (exact: ${res.exactMinStages.toFixed(2)})`,
        numericValue: res.minTheoreticalStages
      },
      secondary: [
        { label: 'Estimated Actual Stages', value: `${res.estimatedActualStages} stages` },
        { label: 'Estimated Minimum Reflux (R_min)', value: `${res.minimumRefluxRatio.toFixed(2)}` }
      ]
    })
  },
  {
    id: 'chem-mccabe-thiele-distillation-column-stages',
    name: 'McCabe-Thiele Binary Distillation Theoretical Stages Calculator',
    category: 'education-science',
    subcategoryId: 'chemical-engineering',
    formulaMeta: {
      formulaName: 'Fenske Equation',
      formulaExpression: 'N_min = log((xD/(1-xD)) * ((1-xB)/xB)) / log(alpha)',
      variables: [{ symbol: 'N_min', name: 'Min Stages', unit: 'stages' }]
    },
    inputSchema: {
      fields: [
        { name: 'distillateMoleFractionXD', label: 'Distillate Mole Fraction (x_D)', type: 'number', required: true, defaultValue: 0.95, min: 0.5, max: 0.999 },
        { name: 'bottomsMoleFractionXB', label: 'Bottoms Mole Fraction (x_B)', type: 'number', required: true, defaultValue: 0.05, min: 0.001, max: 0.4 },
        { name: 'relativeVolatilityAlpha', label: 'Relative Volatility (α)', type: 'number', required: true, defaultValue: 2.5, min: 1.05 },
        { name: 'refluxRatioR', label: 'Operating Reflux Ratio (R)', type: 'number', required: true, defaultValue: 2.0, min: 0.5 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { distillateMoleFractionXD: number; bottomsMoleFractionXB: number; relativeVolatilityAlpha: number; refluxRatioR: number }) => {
      const nMin = Math.log((inputs.distillateMoleFractionXD / (1 - inputs.distillateMoleFractionXD)) * ((1 - inputs.bottomsMoleFractionXB) / inputs.bottomsMoleFractionXB)) / Math.log(inputs.relativeVolatilityAlpha);
      const nActual = nMin * 1.5;
      return { minTheoreticalStages: PrecisionEngine.clean(Math.ceil(nMin)), estimatedActualStages: PrecisionEngine.clean(Math.ceil(nActual)) };
    },
    formatResult: (res: { minTheoreticalStages: number; estimatedActualStages: number }) => ({
      primary: { label: 'Min Theoretical Stages', value: `${res.minTheoreticalStages} stages`, numericValue: res.minTheoreticalStages },
      secondary: [{ label: 'Estimated Actual Stages', value: `${res.estimatedActualStages} stages` }]
    })
  },

  // 4. Packed Bed Reactor Ergun Equation Pressure Drop
  {
    id: 'adv-chemproc-packed-bed-reactor-ergun-pressure-drop',
    name: 'Packed Bed Reactor Ergun Equation Pressure Drop',
    category: 'engineering',
    subcategoryId: 'chemical-process',
    formulaMeta: {
      formulaName: 'Ergun Equation',
      formulaExpression: 'ΔP/L = 150(μ·v_s(1-ε)²)/(D_p²·ε³) + 1.75(ρ·v_s²(1-ε))/(D_p·ε³)',
      variables: [
        { symbol: 'ΔP/L', name: 'Pressure Drop Gradient', unit: 'Pa/m' },
        { symbol: 'ΔP_total', name: 'Total Bed Pressure Drop', unit: 'kPa' }
      ]
    },
    inputSchema: {
      fields: [
        { name: 'superficialVelocityMS', label: 'Superficial Gas Velocity v_s (m/s)', type: 'number', required: true, defaultValue: 0.15, min: 0.001 },
        { name: 'fluidDensityKgM3', label: 'Fluid Density ρ (kg/m³)', type: 'number', required: true, defaultValue: 1.20, min: 0.01 },
        { name: 'viscosityPaS', label: 'Fluid Dynamic Viscosity μ (Pa·s)', type: 'number', required: true, defaultValue: 1.81e-5, min: 1e-7 },
        { name: 'particleDiameterM', label: 'Catalyst Particle Diameter D_p (meters)', type: 'number', required: true, defaultValue: 0.003, min: 0.0001 },
        { name: 'bedVoidFraction', label: 'Bed Void Fraction / Porosity (ε)', type: 'number', required: true, defaultValue: 0.40, min: 0.1, max: 0.9 },
        { name: 'bedLengthM', label: 'Packed Bed Length L (meters)', type: 'number', required: true, defaultValue: 2.0, min: 0.1 }
      ]
    },
    validate: (inputs: { bedVoidFraction: number }) => {
      const errs: any[] = [];
      if (inputs.bedVoidFraction <= 0 || inputs.bedVoidFraction >= 1.0) {
        errs.push({ field: 'bedVoidFraction', code: 'CALCULATION_EXECUTION_FAILED', message: 'Bed void fraction must be between 0 and 1.' });
      }
      return errs;
    },
    calculate: (inputs: { superficialVelocityMS: number; fluidDensityKgM3: number; viscosityPaS: number; particleDiameterM: number; bedVoidFraction: number; bedLengthM: number }) => {
      const vs = inputs.superficialVelocityMS;
      const rho = inputs.fluidDensityKgM3;
      const mu = inputs.viscosityPaS;
      const dp = inputs.particleDiameterM;
      const eps = inputs.bedVoidFraction;
      const L = inputs.bedLengthM;

      // Ergun equation terms: viscous loss + kinetic loss
      const viscousTerm = (150 * mu * vs * Math.pow(1 - eps, 2)) / (Math.pow(dp, 2) * Math.pow(eps, 3));
      const kineticTerm = (1.75 * rho * Math.pow(vs, 2) * (1 - eps)) / (dp * Math.pow(eps, 3));
      
      const pressureGradientPaM = viscousTerm + kineticTerm;
      const totalPressureDropPa = pressureGradientPaM * L;
      const totalPressureDropKPa = totalPressureDropPa / 1000;
      const totalPressureDropBar = totalPressureDropKPa / 100;

      return {
        pressureGradientPaM: PrecisionEngine.clean(pressureGradientPaM),
        totalPressureDropKPa: PrecisionEngine.clean(totalPressureDropKPa),
        totalPressureDropBar: PrecisionEngine.clean(totalPressureDropBar),
        viscousFraction: PrecisionEngine.clean((viscousTerm / pressureGradientPaM) * 100)
      };
    },
    formatResult: (res: { pressureGradientPaM: number; totalPressureDropKPa: number; totalPressureDropBar: number; viscousFraction: number }) => ({
      primary: {
        label: 'Total Bed Pressure Drop (ΔP)',
        value: `${res.totalPressureDropKPa.toFixed(2)} kPa (${res.totalPressureDropBar.toFixed(4)} bar)`,
        numericValue: res.totalPressureDropKPa
      },
      secondary: [
        { label: 'Pressure Gradient (ΔP/L)', value: `${res.pressureGradientPaM.toFixed(1)} Pa/m` },
        { label: 'Viscous Flow Dominance (Carman-Kozeny)', value: `${res.viscousFraction.toFixed(1)}%` }
      ]
    })
  },
  {
    id: 'adv-chem-packed-bed-catalytic-reactor-pressure-drop',
    name: 'Packed Bed Catalytic Reactor Ergun Pressure Drop & Gradient',
    category: 'engineering',
    subcategoryId: 'chemical-reactors',
    formulaMeta: {
      formulaName: 'Ergun Equation',
      formulaExpression: '-dP/dz = [ 150 * mu * (1-eps)^2 / (d_p^2 * eps^3) ] * U_s + [ 1.75 * rho * (1-eps) / (d_p * eps^3) ] * U_s^2',
      variables: [{ symbol: 'ΔP', name: 'Pressure Drop', unit: 'kPa' }]
    },
    inputSchema: {
      fields: [
        { name: 'superficialVelocityMS', label: 'Superficial Gas Velocity v_s (m/s)', type: 'number', required: true, defaultValue: 0.15, min: 0.001 },
        { name: 'fluidDensityKgM3', label: 'Fluid Density ρ (kg/m³)', type: 'number', required: true, defaultValue: 1.20, min: 0.01 },
        { name: 'viscosityPaS', label: 'Fluid Dynamic Viscosity μ (Pa·s)', type: 'number', required: true, defaultValue: 1.81e-5, min: 1e-7 },
        { name: 'particleDiameterM', label: 'Catalyst Particle Diameter D_p (m)', type: 'number', required: true, defaultValue: 0.003, min: 0.0001 },
        { name: 'bedVoidFraction', label: 'Bed Void Fraction ε', type: 'number', required: true, defaultValue: 0.40, min: 0.1, max: 0.9 },
        { name: 'bedLengthM', label: 'Packed Bed Length L (m)', type: 'number', required: true, defaultValue: 2.0, min: 0.1 }
      ]
    },
    validate: () => [],
    calculate: (inputs: { superficialVelocityMS: number; fluidDensityKgM3: number; viscosityPaS: number; particleDiameterM: number; bedVoidFraction: number; bedLengthM: number }) => {
      const vs = inputs.superficialVelocityMS;
      const rho = inputs.fluidDensityKgM3;
      const mu = inputs.viscosityPaS;
      const dp = inputs.particleDiameterM;
      const eps = inputs.bedVoidFraction;
      const L = inputs.bedLengthM;
      const grad = ((150 * mu * vs * Math.pow(1 - eps, 2)) / (Math.pow(dp, 2) * Math.pow(eps, 3))) + ((1.75 * rho * Math.pow(vs, 2) * (1 - eps)) / (dp * Math.pow(eps, 3)));
      const totalKPa = (grad * L) / 1000;
      return { pressureGradientPaM: PrecisionEngine.clean(grad), totalPressureDropKPa: PrecisionEngine.clean(totalKPa) };
    },
    formatResult: (res: { totalPressureDropKPa: number; pressureGradientPaM: number }) => ({
      primary: { label: 'Total Bed Pressure Drop', value: `${res.totalPressureDropKPa.toFixed(2)} kPa`, numericValue: res.totalPressureDropKPa },
      secondary: [{ label: 'Pressure Gradient', value: `${res.pressureGradientPaM.toFixed(1)} Pa/m` }]
    })
  }
];

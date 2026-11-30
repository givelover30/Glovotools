import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Glovotools Batch 3 Chemical Processing & Thermodynamics Verification', () => {
  CalculationRegistry.initialize();

  describe('1. Antoine Equation Vapor Pressure & Saturation (adv-chemproc-antoine-vapor-pressure-saturation)', () => {
    it('reference case 1: water vapor pressure at 100 °C (standard atmospheric)', () => {
      const result = CalculationExecutor.execute('adv-chemproc-antoine-vapor-pressure-saturation', {
        calculationMode: 1,
        tempC: 100,
        pressureMmHg: 760,
        antoineA: 8.07131,
        antoineB: 1730.63,
        antoineC: 233.426
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.vaporPressureMmHg).toBeCloseTo(760.09, 0);
      expect(data.vaporPressureKPa).toBeCloseTo(101.3, 0);
    });

    it('reference case 2: solve for boiling temperature at given pressure', () => {
      const result = CalculationExecutor.execute('adv-chemproc-antoine-vapor-pressure-saturation', {
        calculationMode: 2,
        tempC: 100,
        pressureMmHg: 760,
        antoineA: 8.07131,
        antoineB: 1730.63,
        antoineC: 233.426
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.temperatureC).toBeCloseTo(100.0, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('chem-antoine-equation-vapor-pressure-calc', {
        calculationMode: 1,
        tempC: 50,
        pressureMmHg: 92,
        antoineA: 8.07131,
        antoineB: 1730.63,
        antoineC: 233.426
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.vaporPressureMmHg).toBeCloseTo(92.5, 0);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('adv-chemproc-antoine-vapor-pressure-saturation');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('2. Continuous Stirred Tank Reactor (CSTR) Mass Balance (adv-chemproc-cst-reactor-mass-balance-conversion)', () => {
    it('reference case 1: standard CSTR sizing for 80% conversion', () => {
      const result = CalculationExecutor.execute('adv-chemproc-cst-reactor-mass-balance-conversion', {
        volumetricFlowRateLMin: 10,
        initialConcentrationMolL: 2.0,
        reactionRateConstantK: 0.5,
        targetConversion: 0.80
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // V = (v0 * X) / (k * (1 - X)) = (10 * 0.8) / (0.5 * 0.2) = 8.0 / 0.1 = 80.0 Liters
      expect(data.reactorVolumeLiters).toBeCloseTo(80.0, 1);
      expect(data.residenceTimeMinutes).toBeCloseTo(8.0, 1);
    });

    it('reference case 2: high conversion CSTR sizing', () => {
      const result = CalculationExecutor.execute('adv-chemproc-cst-reactor-mass-balance-conversion', {
        volumetricFlowRateLMin: 5,
        initialConcentrationMolL: 1.0,
        reactionRateConstantK: 0.2,
        targetConversion: 0.90
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // V = (5 * 0.9) / (0.2 * 0.1) = 4.5 / 0.02 = 225.0 Liters
      expect(data.reactorVolumeLiters).toBeCloseTo(225.0, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('chem-cstr-pfr-reactor-volume-conversion', {
        volumetricFlowRateLMin: 10,
        initialConcentrationMolL: 2.0,
        reactionRateConstantK: 0.5,
        targetConversion: 0.50
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.reactorVolumeLiters).toBeCloseTo(20.0, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('adv-chemproc-cst-reactor-mass-balance-conversion');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('3. Binary Distillation Column McCabe-Thiele Stages (adv-chemproc-distillation-column-mccabe-thiele-stages)', () => {
    it('reference case 1: binary distillation Fenske minimum stages', () => {
      const result = CalculationExecutor.execute('adv-chemproc-distillation-column-mccabe-thiele-stages', {
        distillateMoleFractionXD: 0.95,
        bottomsMoleFractionXB: 0.05,
        relativeVolatilityAlpha: 2.5,
        refluxRatioR: 2.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // N_min = log((0.95/0.05) * (0.95/0.05)) / log(2.5) = log(19 * 19) / log(2.5) = log(361) / 0.9163 = 2.557 / 0.9163 = 5.86 -> 6 stages
      expect(data.exactMinStages).toBeCloseTo(5.86, 1);
      expect(data.minTheoreticalStages).toBe(6);
    });

    it('reference case 2: high purity separation staging', () => {
      const result = CalculationExecutor.execute('adv-chemproc-distillation-column-mccabe-thiele-stages', {
        distillateMoleFractionXD: 0.99,
        bottomsMoleFractionXB: 0.01,
        relativeVolatilityAlpha: 1.8,
        refluxRatioR: 3.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.exactMinStages).toBeGreaterThan(10);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('chem-mccabe-thiele-distillation-column-stages', {
        distillateMoleFractionXD: 0.90,
        bottomsMoleFractionXB: 0.10,
        relativeVolatilityAlpha: 3.0,
        refluxRatioR: 1.5
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.minTheoreticalStages).toBeGreaterThan(3);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('adv-chemproc-distillation-column-mccabe-thiele-stages');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('4. Packed Bed Reactor Ergun Equation Pressure Drop (adv-chemproc-packed-bed-reactor-ergun-pressure-drop)', () => {
    it('reference case 1: catalytic fixed bed pressure drop calculation', () => {
      const result = CalculationExecutor.execute('adv-chemproc-packed-bed-reactor-ergun-pressure-drop', {
        superficialVelocityMS: 0.15,
        fluidDensityKgM3: 1.20,
        viscosityPaS: 1.81e-5,
        particleDiameterM: 0.003,
        bedVoidFraction: 0.40,
        bedLengthM: 2.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.totalPressureDropKPa).toBeGreaterThan(0.1);
      expect(data.pressureGradientPaM).toBeGreaterThan(100);
    });

    it('reference case 2: high velocity gas flow through porous catalyst', () => {
      const result = CalculationExecutor.execute('adv-chemproc-packed-bed-reactor-ergun-pressure-drop', {
        superficialVelocityMS: 0.50,
        fluidDensityKgM3: 2.50,
        viscosityPaS: 2.0e-5,
        particleDiameterM: 0.002,
        bedVoidFraction: 0.35,
        bedLengthM: 1.5
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.totalPressureDropKPa).toBeGreaterThan(1.0);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('adv-chem-packed-bed-catalytic-reactor-pressure-drop', {
        superficialVelocityMS: 0.10,
        fluidDensityKgM3: 1.0,
        viscosityPaS: 1.8e-5,
        particleDiameterM: 0.004,
        bedVoidFraction: 0.45,
        bedLengthM: 1.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(typeof data.totalPressureDropKPa).toBe('number');
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('adv-chemproc-packed-bed-reactor-ergun-pressure-drop');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });
});

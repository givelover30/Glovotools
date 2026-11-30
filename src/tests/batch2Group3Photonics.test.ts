import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Glovotools Batch 2 Group 3 Photonics & Fiber Optics Verification', () => {
  CalculationRegistry.initialize();

  describe('1. Gaussian Beam Waist & Rayleigh Range (gaussian-beam-waist-rayleigh-range)', () => {
    it('reference case 1: HeNe laser beam propagation calculation', () => {
      const result = CalculationExecutor.execute('gaussian-beam-waist-rayleigh-range', {
        wavelengthNm: 632.8,
        beamWaistMicrons: 1000,
        propagationDistanceMm: 500
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // lambda = 0.0006328 mm, w0 = 1.0 mm
      // zR = (pi * 1.0^2) / 0.0006328 = 3.14159 / 0.0006328 = 4964.6 mm
      expect(data.rayleighRangeMm).toBeCloseTo(4964.6, 0);
      expect(data.beamRadiusAtZMm).toBeGreaterThan(1.0);
    });

    it('reference case 2: tight focusing beam propagation', () => {
      const result = CalculationExecutor.execute('gaussian-beam-waist-rayleigh-range', {
        wavelengthNm: 532,
        beamWaistMicrons: 10,
        propagationDistanceMm: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.rayleighRangeMm).toBeCloseTo(0.59, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('optics-laser-beam-divergence-spot-size', {
        wavelengthNm: 1064,
        beamWaistMicrons: 500,
        propagationDistanceMm: 100
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.rayleighRangeMm).toBeCloseTo(738.3, 0);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('gaussian-beam-waist-rayleigh-range');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('2. Optical Fiber Attenuation & Dispersion (optical-fiber-attenuation-bandwidth)', () => {
    it('reference case 1: single-mode telecom fiber link loss', () => {
      const result = CalculationExecutor.execute('optical-fiber-attenuation-bandwidth', {
        coreIndex: 1.474,
        claddingIndex: 1.460,
        inputPowerDBm: 0,
        attenuationDBCm: 0.2,
        fiberLengthKm: 25
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // NA = sqrt(1.474^2 - 1.460^2) = sqrt(2.172676 - 2.1316) = sqrt(0.041076) = 0.20267
      // Total Loss = 0.2 * 25 = 5.0 dB
      // Output Power = 0 - 5.0 = -5.0 dBm
      expect(data.numericalAperture).toBeCloseTo(0.203, 2);
      expect(data.totalLossDB).toBe(5.0);
      expect(data.outputPowerDBm).toBe(-5.0);
    });

    it('reference case 2: multimode high NA fiber link', () => {
      const result = CalculationExecutor.execute('optical-fiber-attenuation-bandwidth', {
        coreIndex: 1.500,
        claddingIndex: 1.400,
        inputPowerDBm: 10,
        attenuationDBCm: 3.0,
        fiberLengthKm: 2
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.numericalAperture).toBeCloseTo(0.538, 2);
      expect(data.outputPowerDBm).toBe(4.0);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('optics-fiber-optic-numerical-aperture-attenuation', {
        coreIndex: 1.48,
        claddingIndex: 1.46,
        inputPowerDBm: 5,
        attenuationDBCm: 0.4,
        fiberLengthKm: 10
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.totalLossDB).toBe(4.0);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('optical-fiber-attenuation-bandwidth');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('3. Fiber Bragg Grating Reflection Bandwidth (fiber-bragg-grating-reflection)', () => {
    it('reference case 1: standard telecommunication FBG resonance', () => {
      const result = CalculationExecutor.execute('fiber-bragg-grating-reflection', {
        effectiveIndex: 1.45,
        gratingPeriodNm: 534.48
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // Lambda_B = 2 * 1.45 * 534.48 = 1550.0 nm
      expect(data.braggWavelengthNm).toBeCloseTo(1550.0, 1);
    });

    it('reference case 2: short wavelength FBG filter', () => {
      const result = CalculationExecutor.execute('fiber-bragg-grating-reflection', {
        effectiveIndex: 1.47,
        gratingPeriodNm: 292.52
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.braggWavelengthNm).toBeCloseTo(860.0, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('adv-telecom-bragg-grating-reflection-bandwidth-coupling', {
        effectiveIndex: 1.45,
        gratingPeriodNm: 344.83
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.braggWavelengthNm).toBeCloseTo(1000.0, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('fiber-bragg-grating-reflection');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });
});

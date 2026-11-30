import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Glovotools Batch 2 Group 2 Classical & Wave Optics Verification', () => {
  CalculationRegistry.initialize();

  describe('1. Snell Law of Refraction & Critical Angle (snell-law-refraction-calc)', () => {
    it('reference case 1: air to water refraction', () => {
      const result = CalculationExecutor.execute('snell-law-refraction-calc', {
        n1: 1.33,
        n2: 1.0,
        incidentAngleDeg: 30
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.isTotalInternalReflection).toBe(false);
      expect(data.criticalAngleDeg).toBeCloseTo(48.75, 1);
    });

    it('reference case 2: total internal reflection condition', () => {
      const result = CalculationExecutor.execute('snell-law-refraction-calc', {
        n1: 1.5,
        n2: 1.0,
        incidentAngleDeg: 50
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.isTotalInternalReflection).toBe(true);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('optics-snell-law-refraction-angle-calc', {
        n1: 1.0,
        n2: 1.5,
        incidentAngleDeg: 45
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.refractedAngleDeg).toBeCloseTo(28.13, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('snell-law-refraction-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('2. Thin Lens & Spherical Mirror Equation (thin-lens-mirror-calc)', () => {
    it('reference case 1: standard convex lens image formation', () => {
      const result = CalculationExecutor.execute('thin-lens-mirror-calc', {
        focalLength: 10,
        objectDistance: 30
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // 1/10 = 1/30 + 1/di => 1/di = 1/10 - 1/30 = 2/30 = 1/15 => di = 15 cm
      // M = -15 / 30 = -0.5
      expect(data.imageDistance).toBeCloseTo(15, 2);
      expect(data.magnification).toBeCloseTo(-0.5, 2);
      expect(data.imageType).toContain('Real');
    });

    it('reference case 2: object inside focal length (virtual image)', () => {
      const result = CalculationExecutor.execute('thin-lens-mirror-calc', {
        focalLength: 15,
        objectDistance: 10
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // 1/15 = 1/10 + 1/di => 1/di = 1/15 - 1/10 = -5/150 = -1/30 => di = -30 cm
      // M = -(-30) / 10 = +3.0
      expect(data.imageDistance).toBeCloseTo(-30, 1);
      expect(data.magnification).toBeCloseTo(3.0, 1);
      expect(data.imageType).toContain('Virtual');
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('optics-thin-lens-equation-focal-length', {
        focalLength: 20,
        objectDistance: 60
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.imageDistance).toBeCloseTo(30, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('thin-lens-mirror-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('3. Diffraction Grating Interference Maxima (diffraction-grating-wavelength-calc)', () => {
    it('reference case 1: green laser diffraction grating calculation', () => {
      const result = CalculationExecutor.execute('diffraction-grating-wavelength-calc', {
        gratingSpacingMicrons: 2.0,
        wavelengthNm: 532,
        diffractionOrder: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // sin(theta) = (1 * 0.532 um) / 2.0 um = 0.266 => theta = arcsin(0.266) = 15.43°
      expect(data.diffractionAngleDeg).toBeCloseTo(15.43, 1);
    });

    it('reference case 2: second order diffraction maximum', () => {
      const result = CalculationExecutor.execute('diffraction-grating-wavelength-calc', {
        gratingSpacingMicrons: 1.5,
        wavelengthNm: 632.8,
        diffractionOrder: 2
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.diffractionAngleDeg).toBeCloseTo(57.51, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('optics-double-slit-interference-maxima-minima', {
        gratingSpacingMicrons: 2.5,
        wavelengthNm: 500,
        diffractionOrder: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.diffractionAngleDeg).toBeCloseTo(11.54, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('diffraction-grating-wavelength-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('4. Doppler Effect Frequency Shift (doppler-effect-frequency-calc)', () => {
    it('reference case 1: approaching sound source frequency shift', () => {
      const result = CalculationExecutor.execute('doppler-effect-frequency-calc', {
        sourceFrequencyHz: 1000,
        waveSpeedMS: 343,
        sourceVelocityMS: 25,
        motionDirection: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // f_obs = 1000 * (343 / (343 - 25)) = 1000 * (343 / 318) = 1078.62 Hz
      expect(data.observedFrequencyHz).toBeCloseTo(1078.6, 1);
      expect(data.frequencyShift).toBeCloseTo(78.6, 1);
    });

    it('reference case 2: receding sound source frequency shift', () => {
      const result = CalculationExecutor.execute('doppler-effect-frequency-calc', {
        sourceFrequencyHz: 1000,
        waveSpeedMS: 343,
        sourceVelocityMS: 30,
        motionDirection: 2
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // f_obs = 1000 * (343 / (343 + 30)) = 1000 * (343 / 373) = 919.57 Hz
      expect(data.observedFrequencyHz).toBeCloseTo(919.6, 1);
      expect(data.frequencyShift).toBeCloseTo(-80.4, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('doppler-frequency-shift-calculator', {
        sourceFrequencyHz: 500,
        waveSpeedMS: 343,
        sourceVelocityMS: 20,
        motionDirection: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.observedFrequencyHz).toBeGreaterThan(500);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('doppler-effect-frequency-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });
});

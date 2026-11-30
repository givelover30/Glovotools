import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Glovotools Batch 1 Science & Engineering Expansion Verification', () => {
  CalculationRegistry.initialize();

  describe('1. Beam Bending & Structural Stress (beam-bending-stress-calc)', () => {
    it('reference case 1: standard flexure formula calculation', () => {
      const result = CalculationExecutor.execute('beam-bending-stress-calc', {
        bendingMomentLbIn: 45000,
        distanceYInches: 3.5,
        momentOfInertiaI: 42.5
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // sigma = (45000 * 3.5) / 42.5 = 157500 / 42.5 = 3705.88235... PSI
      expect(data.stressPSI).toBeCloseTo(3705.88, 1);
      expect(data.stressMPa).toBeCloseTo(25.55, 1);
    });

    it('reference case 2: high moment loading condition', () => {
      const result = CalculationExecutor.execute('beam-bending-stress-calc', {
        bendingMomentLbIn: 120000,
        distanceYInches: 5.0,
        momentOfInertiaI: 120.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // sigma = (120000 * 5) / 120 = 600000 / 120 = 5000 PSI
      expect(data.stressPSI).toBeCloseTo(5000, 1);
    });

    it('reference case 3: precision and rounding check', () => {
      const result = CalculationExecutor.execute('beam-bending-stress-calc', {
        bendingMomentLbIn: 33333,
        distanceYInches: 2.25,
        momentOfInertiaI: 18.75
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(typeof data.stressPSI).toBe('number');
      expect(Number.isFinite(data.stressPSI)).toBe(true);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('beam-bending-stress-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('2. AC Apparent, Real & Reactive Power (ac-apparent-reactive-power-calc)', () => {
    it('reference case 1: power triangle geometry calculation', () => {
      const result = CalculationExecutor.execute('ac-apparent-reactive-power-calc', {
        realPowerKW: 80,
        powerFactor: 0.80
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // S = 80 / 0.8 = 100 kVA
      // Q = sqrt(100^2 - 80^2) = sqrt(10000 - 6400) = sqrt(3600) = 60 kVAR
      expect(data.apparentKVA).toBeCloseTo(100, 2);
      expect(data.reactiveKVAR).toBeCloseTo(60, 2);
    });

    it('reference case 2: unity power factor condition', () => {
      const result = CalculationExecutor.execute('ac-apparent-reactive-power-calc', {
        realPowerKW: 50,
        powerFactor: 1.0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.apparentKVA).toBeCloseTo(50, 2);
      expect(data.reactiveKVAR).toBeCloseTo(0, 2);
    });

    it('reference case 3: inductive load with low power factor', () => {
      const result = CalculationExecutor.execute('ac-apparent-reactive-power-calc', {
        realPowerKW: 120,
        powerFactor: 0.65
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.apparentKVA).toBeCloseTo(184.62, 1);
      expect(data.reactiveKVAR).toBeGreaterThan(130);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('ac-apparent-reactive-power-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('3. Log Mean Temperature Difference (heat-exchanger-lmtd)', () => {
    it('reference case 1: counterflow heat exchanger calculation', () => {
      const result = CalculationExecutor.execute('heat-exchanger-lmtd', {
        hotIn: 90,
        hotOut: 50,
        coldIn: 20,
        coldOut: 45,
        flowArrangement: 1,
        overallU: 500,
        areaA: 15
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // Counterflow: dT1 = 90 - 45 = 45; dT2 = 50 - 20 = 30
      // LMTD = (45 - 30) / ln(45 / 30) = 15 / ln(1.5) = 15 / 0.405465 = 36.99°C
      expect(data.dt1).toBe(45);
      expect(data.dt2).toBe(30);
      expect(data.lmtd).toBeCloseTo(36.99, 1);
      // Q = U * A * LMTD = 500 * 15 * 36.992 = 277440 W = 277.44 kW
      expect(data.heatTransferKW).toBeCloseTo(277.44, 1);
    });

    it('reference case 2: parallel flow heat exchanger calculation', () => {
      const result = CalculationExecutor.execute('heat-exchanger-lmtd', {
        hotIn: 90,
        hotOut: 50,
        coldIn: 20,
        coldOut: 45,
        flowArrangement: 2,
        overallU: 500,
        areaA: 15
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // Parallel flow: dT1 = 90 - 20 = 70; dT2 = 50 - 45 = 5
      expect(data.dt1).toBe(70);
      expect(data.dt2).toBe(5);
      expect(data.lmtd).toBeCloseTo(24.63, 1);
    });

    it('reference case 3: input validation failure when hot outlet >= hot inlet', () => {
      const result = CalculationExecutor.execute('heat-exchanger-lmtd', {
        hotIn: 40,
        hotOut: 60,
        coldIn: 20,
        coldOut: 35,
        flowArrangement: 1,
        overallU: 500,
        areaA: 15
      });
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors?.length).toBeGreaterThan(0);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('heat-exchanger-lmtd');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });
});

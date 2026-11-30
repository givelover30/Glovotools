import { describe, it, expect } from 'vitest';
import { CalculationExecutor } from '../engine/CalculationExecutor.ts';
import { CalculationRegistry } from '../engine/CalculationRegistry.ts';

describe('Glovotools Batch 2 Group 1 Acoustics & Wave Propagation Verification', () => {
  CalculationRegistry.initialize();

  describe('1. Sabine Reverberation Time RT60 (sabine-reverberation-time-rt60 & catalog alias)', () => {
    it('reference case 1: standard metric room acoustics calculation', () => {
      const result = CalculationExecutor.execute('sabine-reverberation-time-rt60', {
        roomVolumeM3: 250,
        totalAbsorptionSabins: 35,
        unitSystem: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // RT60 = (0.161 * 250) / 35 = 40.25 / 35 = 1.15 seconds
      expect(data.rt60).toBeCloseTo(1.15, 2);
    });

    it('reference case 2: large auditorium acoustic treatment', () => {
      const result = CalculationExecutor.execute('sabine-reverberation-time-rt60', {
        roomVolumeM3: 5000,
        totalAbsorptionSabins: 450,
        unitSystem: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // RT60 = (0.161 * 5000) / 450 = 805 / 450 = 1.7888 seconds
      expect(data.rt60).toBeCloseTo(1.79, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('adv-acoustics-sabine-reverberation-time-rt60', {
        roomVolumeM3: 300,
        totalAbsorptionSabins: 40,
        unitSystem: 1
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.rt60).toBeCloseTo(1.21, 2);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('sabine-reverberation-time-rt60');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('2. Acoustic Inverse Square Law & Distance Attenuation (acoustic-inverse-square-law-calc)', () => {
    it('reference case 1: point source distance doubling attenuation (-6 dB)', () => {
      const result = CalculationExecutor.execute('acoustic-inverse-square-law-calc', {
        initialSplDB: 90,
        distance1M: 1,
        distance2M: 2
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // Drop = 20 * log10(2/1) = 20 * 0.30103 = 6.02 dB
      // Target SPL = 90 - 6.02 = 83.98 dB
      expect(data.decibelDrop).toBeCloseTo(6.02, 1);
      expect(data.targetSplDB).toBeCloseTo(83.98, 1);
    });

    it('reference case 2: 8 meter propagation drop from 1 meter', () => {
      const result = CalculationExecutor.execute('acoustic-inverse-square-law-calc', {
        initialSplDB: 100,
        distance1M: 1,
        distance2M: 8
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // Drop = 20 * log10(8) = 20 * 0.90309 = 18.06 dB
      expect(data.targetSplDB).toBeCloseTo(81.94, 1);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('adv-acoustics-inverse-square-distance-sound-pressure-level', {
        initialSplDB: 85,
        distance1M: 2,
        distance2M: 10
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.decibelDrop).toBeCloseTo(13.98, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('acoustic-inverse-square-law-calc');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });

  describe('3. Sound Pressure Level Summation (sound-pressure-level-summation)', () => {
    it('reference case 1: two identical SPL sources (+3 dB rule)', () => {
      const result = CalculationExecutor.execute('sound-pressure-level-summation', {
        spl1: 80,
        spl2: 80,
        spl3: 0,
        spl4: 0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      // 10 * log10(10^8 + 10^8) = 80 + 3.01 = 83.01 dB
      expect(data.combinedSpl).toBeCloseTo(83.0, 1);
    });

    it('reference case 2: multiple disparate noise sources summation', () => {
      const result = CalculationExecutor.execute('sound-pressure-level-summation', {
        spl1: 85,
        spl2: 82,
        spl3: 78,
        spl4: 0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.combinedSpl).toBeGreaterThan(87);
    });

    it('reference case 3: catalog alias ID execution verification', () => {
      const result = CalculationExecutor.execute('adv-acoustics-ambient-noise-decibel-addition-subtraction', {
        spl1: 75,
        spl2: 75,
        spl3: 0,
        spl4: 0
      });
      expect(result.success).toBe(true);
      const data = result.data as any;
      expect(data.combinedSpl).toBeCloseTo(78.0, 1);
    });

    it('validates contract registration and synthetic fallback safeguard', () => {
      const contract = CalculationRegistry.get('sound-pressure-level-summation');
      expect(contract).toBeDefined();
      expect(contract?.isSyntheticFallback).not.toBe(true);
    });
  });
});

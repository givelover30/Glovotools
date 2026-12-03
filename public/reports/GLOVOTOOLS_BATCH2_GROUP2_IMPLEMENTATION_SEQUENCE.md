# Glovotools Batch 2 Group 2 Implementation Sequence

**Scope:** Classical & Wave Optics Sub-Batch (Snell's Law, Thin Lens, Diffraction Grating, Doppler Effect)  
**Date:** November 29, 2026  

## Recommended Group 2 Implementation Sequence
1. **Snell's Law of Refraction & Critical Angle** (`snell-law-refraction-calc`)
2. **Thin Lens & Spherical Mirror Equation** (`thin-lens-mirror-calc`)
3. **Diffraction Grating Interference Maxima** (`diffraction-grating-wavelength-calc`)
4. **Doppler Effect Frequency Shift** (`doppler-effect-frequency-calc`)

## Architectural Constraints
- Protect Group 1 calculators (`sabine-reverberation-time-rt60`, `acoustic-inverse-square-law-calc`, `sound-pressure-level-summation`).
- Protect all financial calculators and production synthetic fallback safeguards.
- Reuse `PrecisionEngine` and `FormulaEngine`.

# Glovotools Batch 2 Group 3 Implementation Sequence

**Scope:** Photonics & Fiber Optics Sub-Batch (Gaussian Beam, Fiber Attenuation, Fiber Bragg Grating)  
**Date:** November 29, 2026  

## Recommended Group 3 Implementation Sequence
1. **Gaussian Beam Waist & Rayleigh Range** (`gaussian-beam-waist-rayleigh-range`)
2. **Optical Fiber Attenuation & Dispersion** (`optical-fiber-attenuation-bandwidth`)
3. **Fiber Bragg Grating Reflection Bandwidth** (`fiber-bragg-grating-reflection`)

## Architectural Constraints
- Protect Group 1 and Group 2 calculators.
- Protect all financial calculators and production synthetic fallback safeguards.
- Reuse `PrecisionEngine` and `FormulaEngine`.

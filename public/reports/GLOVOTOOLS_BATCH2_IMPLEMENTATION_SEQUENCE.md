# Glovotools Batch 2 Implementation Sequence

**Scope:** Acoustics, Optics, and Photonics Calculation Modules  
**Date:** November 29, 2026  

## Recommended Implementation Order
1. **Sub-Batch 2.1: Acoustics & Wave Propagation**
   - `sabine-reverberation-time-rt60`
   - `acoustic-inverse-square-law-calc`
   - `sound-pressure-level-summation`
2. **Sub-Batch 2.2: Classical & Wave Optics**
   - `snell-law-refraction-calc`
   - `thin-lens-mirror-calc`
   - `diffraction-grating-wavelength-calc`
   - `doppler-effect-frequency-calc`
3. **Sub-Batch 2.3: Photonics & Fiber Optics**
   - `gaussian-beam-waist-rayleigh-range`
   - `optical-fiber-attenuation-bandwidth`
   - `fiber-bragg-grating-reflection`

## Shared Services & Utilities
- Reuse `PrecisionEngine` for decimal rounding and artifact cleaning.
- Reuse `FormulaEngine` for trigonometric operations (`sin`, `cos`, `log10`, `ln`).
- Maintain isolated execution contracts following the established Batch 1 template.

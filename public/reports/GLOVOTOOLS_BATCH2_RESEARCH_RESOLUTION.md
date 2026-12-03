# Glovotools Batch 2 Research Resolution Report

**Scope:** Resolution of Category B Research-Dependent Modules (`optical-fiber-attenuation-bandwidth`, `fiber-bragg-grating-reflection`)  
**Date:** November 29, 2026  

## 1. Optical Fiber Attenuation & Dispersion (`optical-fiber-attenuation-bandwidth`)
- **Research Question:** Proper handling of dB/km attenuation coefficients and chromatic/modal dispersion broadening over link distance $L$.
- **Authoritative Reference:** ITU-T G.652 / Corning Optical Fiber Design Specifications.
- **Formula:** $P_{\text{out}} = P_{\text{in}} \cdot 10^{(-\alpha \cdot L / 10)}$; $\Delta t = D(\lambda) \cdot \Delta\lambda \cdot L$.
- **Resolution:** Upgraded to Category A for subsequent photonics sub-batch.

## 2. Fiber Bragg Grating Reflection Bandwidth (`fiber-bragg-grating-reflection`)
- **Research Question:** Effective refractive index modulation and stopband reflection spectra.
- **Authoritative Reference:** Hill & Meltz (1997) Fiber Bragg Grating Technology.
- **Formula:** $\lambda_B = 2 \cdot n_{\text{eff}} \cdot \Lambda$.
- **Resolution:** Maintained as Category B due to specialized coupled-mode grating profile requirements; scheduled for later experimental batch.

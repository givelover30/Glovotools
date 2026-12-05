/**
 * Centralized utility to map verbose tool names to concise, search-friendly display titles without ellipses.
 */
export function getShortToolDisplayName(originalName: string, id?: string): string {
  if (!originalName) return '';

  // Explicit mapping for key converter tools and examples requested in Phase 5
  const explicitMap: Record<string, string> = {
    // Phase 5 specified examples & key converters
    'pressure-converter': 'Pressure Converter',
    'torque-units-converter': 'Torque Converter',
    'torque-units': 'Torque Converter',
    'torque-ft-lbs-nm-converter': 'Torque Converter',
    'dynamic-kinematic-viscosity-converter': 'Viscosity Converter',
    'viscosity-kinematic-dynamic-converter': 'Viscosity Converter',
    'industrial-viscosity-flow-converter': 'Viscosity Converter',
    'electric-charge-unit-converter': 'Electrical Units Converter',
    'machining-surface-speed-converter': 'Machining Calculator',
    'architectural-scale-dimension-converter': 'Architectural Scale Converter',
    'gauge-sheet-metal-thickness-converter': 'Sheet Metal Gauge Converter',
    'magnetic-flux-density-converter': 'Magnetic Field Converter',
    'magnetic-flux-field-converter': 'Magnetic Field Converter',

    // Additional common verbose converter & tool mappings
    'universal-unit-converter': 'Unit Converter',
    'length-converter': 'Length Converter',
    'weight-mass-converter': 'Weight & Mass Converter',
    'temperature-converter': 'Temperature Converter',
    'volume-converter': 'Volume Converter',
    'area-converter': 'Area Converter',
    'digital-storage-converter': 'Digital Storage Converter',
    'speed-converter': 'Speed Converter',
    'time-frequency-converter': 'Time & Frequency Converter',
    'energy-power-converter': 'Energy & Power Converter',
    'angle-conversion-converter': 'Angle Converter',
    'fuel-economy-converter': 'Fuel Economy Converter',
    'force-units-converter': 'Force Converter',
    'cooking-measurement-converter': 'Cooking Converter',
    'typography-units-converter': 'Typography Converter',
    'data-transfer-rate-converter': 'Data Transfer Converter',
    'sound-level-converter': 'Sound Level Converter',
    'shoe-size-converter': 'Shoe Size Converter',
    'clothing-size-converter': 'Clothing Size Converter',
    'image-batch-converter': 'Image Batch Converter',
    'color-converter-picker': 'Color Converter',
    'css-unit-converter-formatter': 'CSS Unit Converter',
    'unix-timestamp-converter': 'Unix Timestamp Converter',
    'network-subnet-mask-converter': 'IP Subnet Converter',
    'json-to-csv-converter': 'JSON to CSV',
    'csv-to-json-converter': 'CSV to JSON',
    'yaml-to-json-syntax-converter': 'YAML to JSON',
    'csv-to-markdown-converter': 'CSV to Markdown',
    'ini-to-json-config-converter': 'INI to JSON',
    'properties-to-yaml-converter': 'Properties to YAML',
    'xml-to-json-attribute-converter': 'XML to JSON',
    'markdown-to-html-converter': 'Markdown to HTML',
    'html-to-markdown-converter': 'HTML to Markdown',
    'asciidoc-to-markdown-converter': 'AsciiDoc to Markdown',
    'bbcode-to-markdown-converter': 'BBCode to Markdown',
    'base64-encoder-decoder': 'Base64 Encoder/Decoder',
    'url-encoder-decoder': 'URL Encoder/Decoder',
    'case-converter-tool': 'Case Converter',
    'number-base-converter': 'Number Base Converter',
    'roman-arabic-numeral-converter-editor': 'Roman Numeral Converter',
    'fraction-to-percent': 'Fraction to Percent',
    'apr-to-apy-calc': 'APR to APY Calculator',
    'markup-to-margin-calc': 'Markup to Margin Calculator',
    'password-generator': 'Password Generator',
    'loan-calculator': 'Loan Calculator',
    'pdf-merge': 'Merge PDF',
    'pdf-compress': 'Compress PDF',
    'pdf-to-word-docx': 'PDF to Word',
    'word-to-pdf-converter': 'Word to PDF',

    // Automotive & Engineering specific verbose examples
    'ev-dc-fast-charger-ccs-nacs-state-of-charge': 'EV Fast Charging',
    'turbocharger-pressure-ratio-air-mass-flow-compressor': 'Turbocharger Performance',
    'suspension-spring-rate-wheel-rate-natural-frequency': 'Suspension Spring Rate',
    'pacejka-magic-formula-tire-lateral-force-slip-angle': 'Tire Lateral Force',
    'dynamic-brake-bias-longitudinal-weight-transfer-stability': 'Brake Bias',
    'manual-dct-gearbox-ratio-step-top-speed-rpm-drop': 'Gearbox Ratio',
    'engine-connecting-rod-angularity-piston-acceleration': 'Engine Kinematics',
    'ev-battery-pack-liquid-cold-plate-heat-transfer-cell': 'EV Battery Cooling',
    'vehicle-crash-crumple-zone-deceleration-energy-absorption': 'Crash Energy Analysis',
    'steering-ackermann-geometry-toe-angle-inner-outer': 'Steering Geometry',
    'cafe-fuel-economy-compliance-fleet-greenhouse-emissions': 'Fleet Fuel Compliance',
    'exhaust-header-primary-pipe-length-helmholtz-resonance': 'Exhaust Header Design',
  };

  if (id && explicitMap[id]) {
    return explicitMap[id];
  }

  let name = originalName;

  // Clean up verbose boilerplates naturally
  name = name
    .replace(/\b(Converter & Comparison Matrix|Unit Converter|Conversion Utility|Calculator & Utility|Converter Utility|Tool & Editor)\b/gi, '')
    .replace(/\b(Calculator|Tool|Generator|Validator|Planner|Tracker|Reference|Simulator|Converter|Checker)\b/gi, '')
    .replace(/\b(Fluid Flow|Rate & Velocity|Dynamic Pressure|Footing & Pier|Syntax & Structure|Atmospheric|Moment of Force|Dynamic and Kinematic)\b/gi, '')
    .replace(/&/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  if (!name || name.length < 3) {
    name = originalName.replace(/\b(Converter|Calculator)\b/gi, '').trim();
  }

  if (name.length > 32) {
    const parts = name.split(/[:–—\-&,\/]/);
    if (parts[0] && parts[0].trim().length >= 3 && parts[0].trim().length <= 30) {
      name = parts[0].trim();
    } else {
      const words = name.split(/\s+/);
      if (words.length > 4) {
        name = words.slice(0, 4).join(' ');
      }
    }
  }

  return name || originalName;
}

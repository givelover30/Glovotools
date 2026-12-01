/**
 * Centralized utility to map verbose tool names to concise, search-friendly names under 28 characters without "&".
 */
export function getShortToolDisplayName(originalName: string, id?: string): string {
  if (!originalName) return '';

  // Explicit mapping for key tools and examples
  const explicitMap: Record<string, string> = {
    'universal-unit-converter': 'Unit Converter',
    'password-generator': 'Password Generator',
    'loan-calculator': 'Loan Calculator',
    'bill-split-calc': 'Bill Split Calculator',
    'concrete-calculator': 'Concrete Calculator',
    'area-perimeter': 'Area Calculator',
    'fraction-arithmetic': 'Fraction Calculator',
    'target-profit': 'Profit Calculator',
    'json-validator': 'JSON Validator',
    'pdf-merge': 'Merge PDF',
    'pdf-split': 'Split PDF',
    'pdf-to-images': 'PDF to Images',
    'pdf-images-to-pdf': 'Images to PDF',
    'pdf-protect-password': 'Protect PDF',
  };

  if (id && explicitMap[id]) {
    return explicitMap[id];
  }

  let name = originalName;

  // Clean up common verbose suffixes
  name = name
    .replace(/\b(Calculator|Tool|Generator|Validator|Planner|Tracker|Reference|Simulator|Converter|Checker)\b/gi, '')
    .replace(/&/g, 'and')
    .replace(/\s+/g, ' ')
    .trim();

  if (!name || name.length < 3) {
    name = originalName.replace(/&/g, '').replace(/\bCalculator\b/gi, '').trim();
  }

  if (name.length > 28) {
    name = name.replace(/\b(Fluid Flow|Rate & Velocity|Dynamic Pressure|Footing & Pier|Syntax & Structure)\b/gi, '').trim();
    name = name.replace(/\s+/g, ' ').trim();
    if (name.length > 28) {
      name = name.substring(0, 25).trim() + '...';
    }
  }

  return name || originalName;
}

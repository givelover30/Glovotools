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
  };

  if (id && explicitMap[id]) {
    return explicitMap[id];
  }

  let name = originalName;

  // Clean up common verbose suffixes
  name = name
    .replace(/\b(Calculator|Tool|Generator|Validator|Planner|Tracker|Reference|Simulator|Converter|Checker)\b/gi, (match, p1) => {
      // Keep essential category terms if short, otherwise drop or simplify
      return '';
    })
    .replace(/&/g, 'and')
    .replace(/\s+/g, ' ')
    .trim();

  // If cleaning stripped too much or name is empty, fall back to smart truncation / cleaning
  if (!name || name.length < 3) {
    name = originalName.replace(/&/g, '').replace(/\bCalculator\b/gi, '').trim();
  }

  // Ensure under 28 characters
  if (name.length > 28) {
    // Try removing common modifiers
    name = name.replace(/\b(Fluid Flow|Rate & Velocity|Dynamic Pressure|Footing & Pier|Syntax & Structure)\b/gi, '').trim();
    name = name.replace(/\s+/g, ' ').trim();
    if (name.length > 28) {
      name = name.substring(0, 25).trim() + '...';
    }
  }

  // Final fallback to clean original if needed
  return name || originalName;
}

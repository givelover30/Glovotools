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
    'pdf-compress': 'Compress PDF',
    'pdf-split': 'Split PDF',
    'pdf-to-word-docx': 'PDF to Word',
    'word-to-pdf-converter': 'Word to PDF',
    'pdf-to-images': 'PDF to JPG',
    'pdf-images-to-pdf': 'JPG to PDF',
    'sign-pdf': 'Sign PDF',
    'pdf-esign': 'Sign PDF',
    'pdf-rotate-pages': 'Rotate PDF',
    'pdf-protect-password': 'Protect PDF',
    'pdf-unlock-password': 'Unlock PDF',
    'pdf-to-excel': 'PDF to Excel',
    'excel-to-pdf-converter': 'Excel to PDF',
    'pdf-extract-pages': 'Extract Pages',
    'pdf-delete-pages': 'Delete Pages',
    'pdf-reorder-pages': 'Reorder Pages',
    'pdf-watermark': 'Add Watermark',
    'pdf-page-numbers': 'Page Numbers',
    'pdf-bates-numbering': 'Bates Numbering',
    'pdf-metadata-editor': 'Edit Metadata',
    'pdf-crop': 'Crop PDF',
    'pdf-ocr': 'OCR PDF',
    'pdf-repair': 'Repair PDF',
    'pdf-comparison': 'Compare PDFs',
    'pdf-sensitive-info-scanner': 'Sensitive Info Scanner',
    'pdf-flatten': 'Flatten PDF',
    'pdf-form-filler': 'Fill PDF Form',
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

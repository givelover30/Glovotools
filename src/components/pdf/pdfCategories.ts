import type React from 'react';
import {
  FileCheck2,
  FileDown,
  FileInput,
  FileOutput,
  FilePenLine,
  FileScan,
  FolderKanban,
  PenTool,
  Shield,
  Wrench
} from 'lucide-react';
import { CALCULATORS } from '../../data/calculators.ts';
import type { CalculatorMeta } from '../../types.ts';

export type VisualPdfCategoryId =
  | 'organize-pdf'
  | 'edit-pdf'
  | 'compress-optimize'
  | 'convert-to-pdf'
  | 'convert-from-pdf'
  | 'extract-ocr'
  | 'protect-secure'
  | 'sign-fill'
  | 'compare-repair'
  | 'pdf-utilities';

export type PdfAccentTone = 'blue' | 'purple' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'teal' | 'slate';

export interface VisualPdfCategoryMeta {
  id: VisualPdfCategoryId;
  titleEn: string;
  titleEs: string;
  descriptionEn: string;
  descriptionEs: string;
  icon: React.ElementType;
  tone: PdfAccentTone;
  toolIds: readonly string[];
}

export interface PopularPdfQuickTool {
  id: string;
  labelEn: string;
  labelEs: string;
  shortDescEn: string;
  shortDescEs: string;
  categoryId: VisualPdfCategoryId;
  tone: PdfAccentTone;
}

/**
 * Authoritative 10-category mapping covering all 63 unique registered
 * PDF tools, document converters, and e-signature tools with zero overlap.
 */
export const VISUAL_PDF_CATEGORIES: readonly VisualPdfCategoryMeta[] = [
  {
    id: 'organize-pdf',
    titleEn: 'Organize PDF',
    titleEs: 'Organizar PDF',
    descriptionEn: 'Merge, split, extract, reorder, rotate, and delete pages.',
    descriptionEs: 'Une, divide, extrae, reordena, rota y elimina páginas.',
    icon: FolderKanban,
    tone: 'blue',
    toolIds: [
      'pdf-merge',
      'pdf-split',
      'pdf-split-by-page-count-tool',
      'pdf-extract-pages',
      'pdf-delete-pages',
      'pdf-rotate-pages',
      'pdf-reorder-pages',
      'pdf-extractor-merger',
      'pdf-alternate-mix-pages'
    ]
  },
  {
    id: 'edit-pdf',
    titleEn: 'Edit PDF',
    titleEs: 'Editar PDF',
    descriptionEn: 'Add text, watermarks, page numbers, crop margins, resize, and flatten.',
    descriptionEs: 'Agrega texto, marcas de agua, numeración, recorte y aplanado.',
    icon: FilePenLine,
    tone: 'purple',
    toolIds: [
      'pdf-add-text',
      'pdf-add-watermark',
      'pdf-add-page-numbers',
      'pdf-page-numbering-header-watermark-tool',
      'pdf-crop-pages',
      'pdf-page-resizer',
      'pdf-overlay',
      'pdf-flatten',
      'pdf-bates-numbering'
    ]
  },
  {
    id: 'compress-optimize',
    titleEn: 'Compress & Optimize',
    titleEs: 'Comprimir y Optimizar',
    descriptionEn: 'Shrink PDF file size and inspect object byte distribution.',
    descriptionEs: 'Reduce el peso del PDF e inspecciona el tamaño por objeto.',
    icon: FileDown,
    tone: 'indigo',
    toolIds: [
      'pdf-compress',
      'pdf-file-size-analyzer'
    ]
  },
  {
    id: 'convert-to-pdf',
    titleEn: 'Convert to PDF',
    titleEs: 'Convertir a PDF',
    descriptionEn: 'Create PDFs from Word, Excel, PowerPoint, images, text, and HTML.',
    descriptionEs: 'Crea PDF desde Word, Excel, PowerPoint, imágenes, texto y HTML.',
    icon: FileInput,
    tone: 'blue',
    toolIds: [
      'pdf-images-to-pdf',
      'word-to-pdf-converter',
      'excel-to-pdf-converter',
      'powerpoint-to-pdf-converter',
      'txt-to-pdf-converter',
      'html-to-pdf-converter',
      'csv-to-pdf-converter',
      'rtf-to-pdf-converter',
      'odt-to-pdf-converter',
      'ods-to-pdf-converter',
      'odp-to-pdf-converter'
    ]
  },
  {
    id: 'convert-from-pdf',
    titleEn: 'Convert from PDF',
    titleEs: 'Convertir desde PDF',
    descriptionEn: 'Export PDF documents to Word, Excel, PowerPoint, CSV, HTML, and images.',
    descriptionEs: 'Exporta PDF a Word, Excel, PowerPoint, CSV, HTML e imágenes.',
    icon: FileOutput,
    tone: 'purple',
    toolIds: [
      'pdf-to-word-docx',
      'pdf-to-excel-xlsx',
      'pdf-to-powerpoint-pptx',
      'pdf-to-csv-converter',
      'pdf-to-html-converter',
      'pdf-to-markdown-converter',
      'pdf-to-images'
    ]
  },
  {
    id: 'extract-ocr',
    titleEn: 'Extract & OCR',
    titleEs: 'Extraer y OCR',
    descriptionEn: 'Run OCR on scans and extract text, embedded images, or attachments.',
    descriptionEs: 'Aplica OCR a escaneos y extrae texto, imágenes o adjuntos.',
    icon: FileScan,
    tone: 'teal',
    toolIds: [
      'pdf-ocr',
      'pdf-to-text',
      'pdf-extract-images',
      'pdf-extract-attachments'
    ]
  },
  {
    id: 'protect-secure',
    titleEn: 'Protect & Secure',
    titleEs: 'Proteger y Asegurar',
    descriptionEn: 'Encrypt with passwords, unlock, permanently redact, and scan PII.',
    descriptionEs: 'Cifra con contraseña, desbloquea, censura y detecta datos sensibles.',
    icon: Shield,
    tone: 'rose',
    toolIds: [
      'pdf-protect-password',
      'pdf-remove-password',
      'pdf-redact',
      'pdf-sensitive-info-scanner'
    ]
  },
  {
    id: 'sign-fill',
    titleEn: 'Sign & Fill',
    titleEs: 'Firmar y Rellenar',
    descriptionEn: 'Sign PDFs, draw signatures, fill forms, add dates, or build fillable PDFs.',
    descriptionEs: 'Firma PDFs, crea firmas, rellena formularios, añade fechas o campos.',
    icon: PenTool,
    tone: 'emerald',
    toolIds: [
      'sign-pdf',
      'create-signature',
      'fill-and-sign',
      'add-date-initials',
      'pdf-create-fillable-form'
    ]
  },
  {
    id: 'compare-repair',
    titleEn: 'Compare & Repair',
    titleEs: 'Comparar y Reparar',
    descriptionEn: 'Diff two PDFs, repair structure, and verify PDF/A or accessibility.',
    descriptionEs: 'Compara dos PDFs, repara estructura y valida PDF/A o accesibilidad.',
    icon: FileCheck2,
    tone: 'amber',
    toolIds: [
      'pdf-comparison',
      'pdf-repair',
      'pdf-accessibility-checker',
      'pdfa-validator'
    ]
  },
  {
    id: 'pdf-utilities',
    titleEn: 'PDF Utilities',
    titleEs: 'Utilidades PDF',
    descriptionEn: 'Inspect metadata, detect blank pages, count pages, and convert office pairs.',
    descriptionEs: 'Edita metadatos, detecta páginas en blanco, cuenta páginas y formatos.',
    icon: Wrench,
    tone: 'slate',
    toolIds: [
      'pdf-metadata-editor',
      'pdf-metadata-viewer',
      'pdf-page-counter',
      'pdf-blank-page-detector',
      'docx-to-html-converter',
      'xlsx-to-csv-converter',
      'xlsx-to-json-converter',
      'pptx-to-images-converter'
    ]
  }
];

export const POPULAR_PDF_QUICK_TOOLS: readonly PopularPdfQuickTool[] = [
  {
    id: 'pdf-merge',
    labelEn: 'Merge PDF',
    labelEs: 'Unir PDF',
    shortDescEn: 'Combine multiple PDFs in custom order',
    shortDescEs: 'Combina varios PDF en el orden que elijas',
    categoryId: 'organize-pdf',
    tone: 'blue'
  },
  {
    id: 'pdf-split',
    labelEn: 'Split PDF',
    labelEs: 'Dividir PDF',
    shortDescEn: 'Separate pages or ranges into files',
    shortDescEs: 'Separa páginas o rangos en nuevos archivos',
    categoryId: 'organize-pdf',
    tone: 'blue'
  },
  {
    id: 'pdf-compress',
    labelEn: 'Compress PDF',
    labelEs: 'Comprimir PDF',
    shortDescEn: 'Reduce file size for sharing and email',
    shortDescEs: 'Reduce el peso del PDF para compartir',
    categoryId: 'compress-optimize',
    tone: 'indigo'
  },
  {
    id: 'pdf-to-word-docx',
    labelEn: 'PDF to Word',
    labelEs: 'PDF a Word',
    shortDescEn: 'Convert PDF content to editable DOCX',
    shortDescEs: 'Convierte archivos PDF a documentos DOCX',
    categoryId: 'convert-from-pdf',
    tone: 'purple'
  },
  {
    id: 'word-to-pdf-converter',
    labelEn: 'Word to PDF',
    labelEs: 'Word a PDF',
    shortDescEn: 'Turn DOCX files into formatted PDFs',
    shortDescEs: 'Transforma documentos DOCX a formato PDF',
    categoryId: 'convert-to-pdf',
    tone: 'purple'
  },
  {
    id: 'sign-pdf',
    labelEn: 'Sign PDF',
    labelEs: 'Firmar PDF',
    shortDescEn: 'Place signatures, initials, and dates',
    shortDescEs: 'Coloca firmas, iniciales y fechas en el PDF',
    categoryId: 'sign-fill',
    tone: 'emerald'
  },
  {
    id: 'pdf-protect-password',
    labelEn: 'Protect PDF',
    labelEs: 'Proteger PDF',
    shortDescEn: 'Lock documents with password encryption',
    shortDescEs: 'Protege documentos con cifrado y contraseña',
    categoryId: 'protect-secure',
    tone: 'rose'
  },
  {
    id: 'pdf-add-text',
    labelEn: 'Edit PDF',
    labelEs: 'Editar PDF',
    shortDescEn: 'Insert text annotations on any PDF page',
    shortDescEs: 'Inserta anotaciones de texto en cualquier página',
    categoryId: 'edit-pdf',
    tone: 'purple'
  }
];

const PDF_ECOSYSTEM_RAW_CATEGORIES = new Set(['pdf-tools', 'document-converters', 'e-signature']);

/**
 * Returns the deduplicated list of all 63 unique registered PDF ecosystem tools.
 */
export function getAllUniquePdfEcosystemTools(): CalculatorMeta[] {
  const seen = new Set<string>();
  const out: CalculatorMeta[] = [];
  for (const calc of CALCULATORS) {
    if (!PDF_ECOSYSTEM_RAW_CATEGORIES.has(calc.category)) continue;
    if (seen.has(calc.id)) continue;
    seen.add(calc.id);
    out.push(calc);
  }
  return out;
}

const TOOL_BY_ID_MAP: Map<string, CalculatorMeta> = (() => {
  const map = new Map<string, CalculatorMeta>();
  for (const tool of getAllUniquePdfEcosystemTools()) {
    map.set(tool.id, tool);
  }
  return map;
})();

const VISUAL_CATEGORY_BY_TOOL_ID: Map<string, VisualPdfCategoryMeta> = (() => {
  const map = new Map<string, VisualPdfCategoryMeta>();
  for (const cat of VISUAL_PDF_CATEGORIES) {
    for (const id of cat.toolIds) {
      map.set(id, cat);
    }
  }
  return map;
})();

export function getVisualPdfCategoryForTool(toolId: string): VisualPdfCategoryMeta | undefined {
  return VISUAL_CATEGORY_BY_TOOL_ID.get(toolId);
}

export function getToolsForVisualPdfCategory(categoryId: VisualPdfCategoryId): CalculatorMeta[] {
  const meta = VISUAL_PDF_CATEGORIES.find((c) => c.id === categoryId);
  if (!meta) return [];
  const tools: CalculatorMeta[] = [];
  for (const id of meta.toolIds) {
    const found = TOOL_BY_ID_MAP.get(id);
    if (found) tools.push(found);
  }
  return tools;
}

export function isPdfEcosystemCategoryId(categoryId: string): boolean {
  return PDF_ECOSYSTEM_RAW_CATEGORIES.has(categoryId);
}

export interface SuggestedUploadAction {
  toolId: string;
  labelEn: string;
  labelEs: string;
}

/**
 * Suggests real canonical PDF tools tailored to dropped file extension(s).
 */
export function getSuggestedToolsForFiles(files: File[]): SuggestedUploadAction[] {
  if (!files.length) return [];
  const exts = files.map((f) => f.name.split('.').pop()?.toLowerCase() || '');
  const allImages = exts.every((e) => ['png', 'jpg', 'jpeg', 'webp'].includes(e));
  const hasMultiplePdfs = files.length > 1 && exts.every((e) => e === 'pdf');

  if (allImages) {
    return [
      { toolId: 'pdf-images-to-pdf', labelEn: 'Images to PDF', labelEs: 'Imágenes a PDF' }
    ];
  }

  if (exts.length === 1) {
    const ext = exts[0];
    if (ext === 'docx' || ext === 'doc') {
      return [
        { toolId: 'word-to-pdf-converter', labelEn: 'Word to PDF', labelEs: 'Word a PDF' },
        { toolId: 'docx-to-html-converter', labelEn: 'DOCX to HTML', labelEs: 'DOCX a HTML' }
      ];
    }
    if (ext === 'xlsx' || ext === 'xls') {
      return [
        { toolId: 'excel-to-pdf-converter', labelEn: 'Excel to PDF', labelEs: 'Excel a PDF' },
        { toolId: 'xlsx-to-csv-converter', labelEn: 'Excel to CSV', labelEs: 'Excel a CSV' },
        { toolId: 'xlsx-to-json-converter', labelEn: 'Excel to JSON', labelEs: 'Excel a JSON' }
      ];
    }
    if (ext === 'pptx' || ext === 'ppt') {
      return [
        { toolId: 'powerpoint-to-pdf-converter', labelEn: 'PowerPoint to PDF', labelEs: 'PowerPoint a PDF' },
        { toolId: 'pptx-to-images-converter', labelEn: 'PPTX to Images', labelEs: 'PPTX a Imágenes' }
      ];
    }
    if (ext === 'txt') return [{ toolId: 'txt-to-pdf-converter', labelEn: 'TXT to PDF', labelEs: 'TXT a PDF' }];
    if (ext === 'html' || ext === 'htm') return [{ toolId: 'html-to-pdf-converter', labelEn: 'HTML to PDF', labelEs: 'HTML a PDF' }];
    if (ext === 'csv') return [{ toolId: 'csv-to-pdf-converter', labelEn: 'CSV to PDF', labelEs: 'CSV a PDF' }];
    if (ext === 'rtf') return [{ toolId: 'rtf-to-pdf-converter', labelEn: 'RTF to PDF', labelEs: 'RTF a PDF' }];
    if (ext === 'odt') return [{ toolId: 'odt-to-pdf-converter', labelEn: 'ODT to PDF', labelEs: 'ODT a PDF' }];
    if (ext === 'ods') return [{ toolId: 'ods-to-pdf-converter', labelEn: 'ODS to PDF', labelEs: 'ODS a PDF' }];
    if (ext === 'odp') return [{ toolId: 'odp-to-pdf-converter', labelEn: 'ODP to PDF', labelEs: 'ODP a PDF' }];
  }

  if (hasMultiplePdfs) {
    return [
      { toolId: 'pdf-merge', labelEn: 'Merge PDFs', labelEs: 'Unir PDFs' },
      { toolId: 'pdf-alternate-mix-pages', labelEn: 'Alternate & Mix', labelEs: 'Alternar páginas' },
      { toolId: 'pdf-comparison', labelEn: 'Compare 2 PDFs', labelEs: 'Comparar 2 PDFs' },
      { toolId: 'pdf-overlay', labelEn: 'Overlay PDFs', labelEs: 'Superponer PDFs' }
    ];
  }

  // Single PDF default quick actions
  return [
    { toolId: 'pdf-compress', labelEn: 'Compress PDF', labelEs: 'Comprimir PDF' },
    { toolId: 'pdf-split', labelEn: 'Split PDF', labelEs: 'Dividir PDF' },
    { toolId: 'sign-pdf', labelEn: 'Sign PDF', labelEs: 'Firmar PDF' },
    { toolId: 'pdf-to-word-docx', labelEn: 'PDF to Word', labelEs: 'PDF a Word' },
    { toolId: 'pdf-protect-password', labelEn: 'Protect PDF', labelEs: 'Proteger PDF' },
    { toolId: 'pdf-add-text', labelEn: 'Edit PDF', labelEs: 'Editar PDF' },
    { toolId: 'pdf-rotate-pages', labelEn: 'Rotate Pages', labelEs: 'Rotar páginas' },
    { toolId: 'pdf-ocr', labelEn: 'Run OCR', labelEs: 'Aplicar OCR' }
  ];
}

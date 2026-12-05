import { CalculatorId, CalculatorMeta, CategoryMeta } from '../../types.ts';
import { CALCULATORS } from '../../data/calculators.ts';
import { getLocalizedCalculator } from '../../i18n/esTranslations.ts';
import type { HubSubjectCategoryAssociation } from '../../data/toolClassification.ts';

export type QuickConversionDomain =
  | 'all'
  | 'units'
  | 'data'
  | 'text'
  | 'web'
  | 'finance';

export interface QuickConversionRouteDef {
  id: string;
  domain: Exclude<QuickConversionDomain, 'all'>;
  sourceId: string;
  sourceLabelEn: string;
  sourceLabelEs: string;
  targetId: string;
  targetLabelEn: string;
  targetLabelEs: string;
  toolId: CalculatorId;
  inversePairKey?: string;
}

export interface ResolvedQuickConversionRoute extends QuickConversionRouteDef {
  tool: CalculatorMeta;
}

export interface ConvertersCategoryBucket {
  category: CategoryMeta;
  tools: CalculatorMeta[];
  toolCount: number;
  verifiedAssociationCount: number;
}

// ============================================================================
// EXPRESS UNIT CONVERTER DIMENSIONS (Backed by CalculationExecutor 'universal-unit-converter')
// ============================================================================

export type ExpressDimensionId =
  | 'length'
  | 'temperature'
  | 'area'
  | 'volume'
  | 'mass'
  | 'speed'
  | 'digital';

export interface ExpressUnitOption {
  code: string;
  labelEn: string;
  labelEs: string;
  shortLabel: string;
  aliases: readonly string[];
}

export interface ExpressDimensionDef {
  id: ExpressDimensionId;
  labelEn: string;
  labelEs: string;
  toolId: CalculatorId;
  defaultFrom: string;
  defaultTo: string;
  defaultValue: number;
  units: readonly ExpressUnitOption[];
}

export const EXPRESS_UNIT_DIMENSIONS: readonly ExpressDimensionDef[] = [
  {
    id: 'length',
    labelEn: 'Length',
    labelEs: 'Longitud',
    toolId: 'length-converter',
    defaultFrom: 'm',
    defaultTo: 'ft',
    defaultValue: 1,
    units: [
      { code: 'm', labelEn: 'Meter (m)', labelEs: 'Metro (m)', shortLabel: 'm', aliases: ['m', 'meter', 'meters', 'metro', 'metros'] },
      { code: 'km', labelEn: 'Kilometer (km)', labelEs: 'Kilómetro (km)', shortLabel: 'km', aliases: ['km', 'kilometer', 'kilometers', 'kilometro'] },
      { code: 'cm', labelEn: 'Centimeter (cm)', labelEs: 'Centímetro (cm)', shortLabel: 'cm', aliases: ['cm', 'centimeter', 'centimeters', 'centimetro'] },
      { code: 'mm', labelEn: 'Millimeter (mm)', labelEs: 'Milímetro (mm)', shortLabel: 'mm', aliases: ['mm', 'millimeter', 'millimeters', 'milimetro'] },
      { code: 'in', labelEn: 'Inch (in)', labelEs: 'Pulgada (in)', shortLabel: 'in', aliases: ['in', 'inch', 'inches', 'pulgada', 'pulgadas'] },
      { code: 'ft', labelEn: 'Foot (ft)', labelEs: 'Pie (ft)', shortLabel: 'ft', aliases: ['ft', 'foot', 'feet', 'pie', 'pies'] },
      { code: 'yd', labelEn: 'Yard (yd)', labelEs: 'Yarda (yd)', shortLabel: 'yd', aliases: ['yd', 'yard', 'yards', 'yarda', 'yardas'] },
      { code: 'mi', labelEn: 'Mile (mi)', labelEs: 'Milla (mi)', shortLabel: 'mi', aliases: ['mi', 'mile', 'miles', 'milla', 'millas'] },
      { code: 'nmi', labelEn: 'Nautical Mile (nmi)', labelEs: 'Milla náutica (nmi)', shortLabel: 'nmi', aliases: ['nmi', 'nautical mile', 'nautical'] }
    ]
  },
  {
    id: 'temperature',
    labelEn: 'Temperature',
    labelEs: 'Temperatura',
    toolId: 'temperature-converter',
    defaultFrom: 'c',
    defaultTo: 'f',
    defaultValue: 20,
    units: [
      { code: 'c', labelEn: 'Celsius (°C)', labelEs: 'Celsius (°C)', shortLabel: '°C', aliases: ['c', 'celsius', 'centigrade', '°c'] },
      { code: 'f', labelEn: 'Fahrenheit (°F)', labelEs: 'Fahrenheit (°F)', shortLabel: '°F', aliases: ['f', 'fahrenheit', '°f'] },
      { code: 'k', labelEn: 'Kelvin (K)', labelEs: 'Kelvin (K)', shortLabel: 'K', aliases: ['k', 'kelvin'] }
    ]
  },
  {
    id: 'area',
    labelEn: 'Area',
    labelEs: 'Área',
    toolId: 'area-converter',
    defaultFrom: 'm2',
    defaultTo: 'sqft',
    defaultValue: 1,
    units: [
      { code: 'm2', labelEn: 'Square Meter (m²)', labelEs: 'Metro cuadrado (m²)', shortLabel: 'm²', aliases: ['m2', 'sqm', 'square meter', 'square meters'] },
      { code: 'sqft', labelEn: 'Square Foot (ft²)', labelEs: 'Pie cuadrado (ft²)', shortLabel: 'ft²', aliases: ['sqft', 'ft2', 'square foot', 'square feet', 'sq ft'] },
      { code: 'sqyd', labelEn: 'Square Yard (yd²)', labelEs: 'Yarda cuadrada (yd²)', shortLabel: 'yd²', aliases: ['sqyd', 'yd2', 'square yard'] },
      { code: 'acre', labelEn: 'Acre (ac)', labelEs: 'Acre (ac)', shortLabel: 'ac', aliases: ['acre', 'acres', 'ac'] },
      { code: 'ha', labelEn: 'Hectare (ha)', labelEs: 'Hectárea (ha)', shortLabel: 'ha', aliases: ['ha', 'hectare', 'hectares', 'hectarea'] },
      { code: 'sqkm', labelEn: 'Square Kilometer (km²)', labelEs: 'Kilómetro cuadrado (km²)', shortLabel: 'km²', aliases: ['sqkm', 'km2', 'square kilometer'] },
      { code: 'sqmi', labelEn: 'Square Mile (mi²)', labelEs: 'Milla cuadrada (mi²)', shortLabel: 'mi²', aliases: ['sqmi', 'mi2', 'square mile'] }
    ]
  },
  {
    id: 'volume',
    labelEn: 'Volume',
    labelEs: 'Volumen',
    toolId: 'volume-converter',
    defaultFrom: 'l',
    defaultTo: 'gal',
    defaultValue: 1,
    units: [
      { code: 'l', labelEn: 'Liter (L)', labelEs: 'Litro (L)', shortLabel: 'L', aliases: ['l', 'liter', 'liters', 'litre', 'litres', 'litro', 'litros'] },
      { code: 'ml', labelEn: 'Milliliter (mL)', labelEs: 'Mililitro (mL)', shortLabel: 'mL', aliases: ['ml', 'milliliter', 'milliliters', 'mililitro'] },
      { code: 'm3', labelEn: 'Cubic Meter (m³)', labelEs: 'Metro cúbico (m³)', shortLabel: 'm³', aliases: ['m3', 'cubic meter', 'cubic meters'] },
      { code: 'gal', labelEn: 'US Gallon (gal)', labelEs: 'Galón EE.UU. (gal)', shortLabel: 'gal', aliases: ['gal', 'gallon', 'gallons', 'galon', 'galones'] },
      { code: 'floz', labelEn: 'Fluid Ounce (fl oz)', labelEs: 'Onza líquida (fl oz)', shortLabel: 'fl oz', aliases: ['floz', 'fl oz', 'fluid ounce', 'fluid ounces'] },
      { code: 'cup', labelEn: 'US Cup (cup)', labelEs: 'Taza EE.UU. (cup)', shortLabel: 'cup', aliases: ['cup', 'cups', 'taza', 'tazas'] },
      { code: 'cuft', labelEn: 'Cubic Foot (ft³)', labelEs: 'Pie cúbico (ft³)', shortLabel: 'ft³', aliases: ['cuft', 'ft3', 'cubic foot', 'cubic feet'] }
    ]
  },
  {
    id: 'mass',
    labelEn: 'Weight',
    labelEs: 'Peso',
    toolId: 'weight-mass-converter',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    defaultValue: 1,
    units: [
      { code: 'kg', labelEn: 'Kilogram (kg)', labelEs: 'Kilogramo (kg)', shortLabel: 'kg', aliases: ['kg', 'kilogram', 'kilograms', 'kilo', 'kilogramo'] },
      { code: 'lb', labelEn: 'Pound (lb)', labelEs: 'Libra (lb)', shortLabel: 'lb', aliases: ['lb', 'lbs', 'pound', 'pounds', 'libra', 'libras'] },
      { code: 'g', labelEn: 'Gram (g)', labelEs: 'Gramo (g)', shortLabel: 'g', aliases: ['g', 'gram', 'grams', 'gramo', 'gramos'] },
      { code: 'mg', labelEn: 'Milligram (mg)', labelEs: 'Miligramo (mg)', shortLabel: 'mg', aliases: ['mg', 'milligram', 'milligrams'] },
      { code: 'oz', labelEn: 'Ounce (oz)', labelEs: 'Onza (oz)', shortLabel: 'oz', aliases: ['oz', 'ounce', 'ounces', 'onza', 'onzas'] },
      { code: 'stone', labelEn: 'Stone (st)', labelEs: 'Stone (st)', shortLabel: 'st', aliases: ['st', 'stone', 'stones'] },
      { code: 'ton', labelEn: 'Metric Ton (t)', labelEs: 'Tonelada métrica (t)', shortLabel: 't', aliases: ['ton', 'tons', 'metric ton', 'tonelada'] }
    ]
  },
  {
    id: 'speed',
    labelEn: 'Speed',
    labelEs: 'Velocidad',
    toolId: 'speed-converter',
    defaultFrom: 'kmh',
    defaultTo: 'mph',
    defaultValue: 100,
    units: [
      { code: 'kmh', labelEn: 'Kilometers/hour (km/h)', labelEs: 'Kilómetros/hora (km/h)', shortLabel: 'km/h', aliases: ['kmh', 'km/h', 'kph'] },
      { code: 'mph', labelEn: 'Miles/hour (mph)', labelEs: 'Millas/hora (mph)', shortLabel: 'mph', aliases: ['mph', 'mi/h'] },
      { code: 'mps', labelEn: 'Meters/second (m/s)', labelEs: 'Metros/segundo (m/s)', shortLabel: 'm/s', aliases: ['mps', 'm/s'] },
      { code: 'knot', labelEn: 'Knot (kn)', labelEs: 'Nudo (kn)', shortLabel: 'kn', aliases: ['knot', 'knots', 'kn', 'nudo', 'nudos'] },
      { code: 'fps', labelEn: 'Feet/second (ft/s)', labelEs: 'Pies/segundo (ft/s)', shortLabel: 'ft/s', aliases: ['fps', 'ft/s'] }
    ]
  },
  {
    id: 'digital',
    labelEn: 'Digital Storage',
    labelEs: 'Almacenamiento',
    toolId: 'digital-storage-converter',
    defaultFrom: 'GB',
    defaultTo: 'MB',
    defaultValue: 1,
    units: [
      { code: 'b', labelEn: 'Bit (b)', labelEs: 'Bit (b)', shortLabel: 'b', aliases: ['bit', 'bits'] },
      { code: 'B', labelEn: 'Byte (B)', labelEs: 'Byte (B)', shortLabel: 'B', aliases: ['byte', 'bytes'] },
      { code: 'KB', labelEn: 'Kilobyte (KB)', labelEs: 'Kilobyte (KB)', shortLabel: 'KB', aliases: ['kb', 'kilobyte', 'kilobytes'] },
      { code: 'MB', labelEn: 'Megabyte (MB)', labelEs: 'Megabyte (MB)', shortLabel: 'MB', aliases: ['mb', 'megabyte', 'megabytes'] },
      { code: 'GB', labelEn: 'Gigabyte (GB)', labelEs: 'Gigabyte (GB)', shortLabel: 'GB', aliases: ['gb', 'gigabyte', 'gigabytes'] },
      { code: 'TB', labelEn: 'Terabyte (TB)', labelEs: 'Terabyte (TB)', shortLabel: 'TB', aliases: ['tb', 'terabyte', 'terabytes'] },
      { code: 'PB', labelEn: 'Petabyte (PB)', labelEs: 'Petabyte (PB)', shortLabel: 'PB', aliases: ['pb', 'petabyte', 'petabytes'] }
    ]
  }
];

// ============================================================================
// FORMAT & TOOL LAUNCHER ROUTES (Documents, Images, Developer & Data)
// ============================================================================

export type ExpressFormatTabId = 'documents' | 'images' | 'developer';

export interface ExpressFormatRouteDef {
  id: string;
  tab: ExpressFormatTabId;
  sourceId: string;
  sourceLabelEn: string;
  sourceLabelEs: string;
  targetId: string;
  targetLabelEn: string;
  targetLabelEs: string;
  toolId: CalculatorId;
  inverseId?: string;
}

export interface ResolvedExpressFormatRoute extends ExpressFormatRouteDef {
  tool: CalculatorMeta;
}

const RAW_EXPRESS_FORMAT_ROUTES: readonly ExpressFormatRouteDef[] = [
  // Documents (Real registered document-converters / pdf-tools)
  {
    id: 'doc-pdf-word',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'docx',
    targetLabelEn: 'Word Document (.docx)',
    targetLabelEs: 'Documento Word (.docx)',
    toolId: 'pdf-to-word-docx',
    inverseId: 'doc-word-pdf'
  },
  {
    id: 'doc-pdf-excel',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'xlsx',
    targetLabelEn: 'Excel Spreadsheet (.xlsx)',
    targetLabelEs: 'Hoja Excel (.xlsx)',
    toolId: 'pdf-to-excel-xlsx',
    inverseId: 'doc-excel-pdf'
  },
  {
    id: 'doc-pdf-ppt',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'pptx',
    targetLabelEn: 'PowerPoint (.pptx)',
    targetLabelEs: 'Presentación PowerPoint (.pptx)',
    toolId: 'pdf-to-powerpoint-pptx',
    inverseId: 'doc-ppt-pdf'
  },
  {
    id: 'doc-pdf-csv',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'csv',
    targetLabelEn: 'CSV Table (.csv)',
    targetLabelEs: 'Tabla CSV (.csv)',
    toolId: 'pdf-to-csv-converter',
    inverseId: 'doc-csv-pdf'
  },
  {
    id: 'doc-pdf-images',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'images',
    targetLabelEn: 'PNG / JPG Images',
    targetLabelEs: 'Imágenes PNG / JPG',
    toolId: 'pdf-to-images'
  },
  {
    id: 'doc-pdf-md',
    tab: 'documents',
    sourceId: 'pdf',
    sourceLabelEn: 'PDF Document (.pdf)',
    sourceLabelEs: 'Documento PDF (.pdf)',
    targetId: 'markdown',
    targetLabelEn: 'Markdown (.md)',
    targetLabelEs: 'Markdown (.md)',
    toolId: 'pdf-to-markdown-converter'
  },
  {
    id: 'doc-word-pdf',
    tab: 'documents',
    sourceId: 'docx',
    sourceLabelEn: 'Word Document (.docx)',
    sourceLabelEs: 'Documento Word (.docx)',
    targetId: 'pdf',
    targetLabelEn: 'PDF Document (.pdf)',
    targetLabelEs: 'Documento PDF (.pdf)',
    toolId: 'word-to-pdf-converter',
    inverseId: 'doc-pdf-word'
  },
  {
    id: 'doc-excel-pdf',
    tab: 'documents',
    sourceId: 'xlsx',
    sourceLabelEn: 'Excel Spreadsheet (.xlsx)',
    sourceLabelEs: 'Hoja Excel (.xlsx)',
    targetId: 'pdf',
    targetLabelEn: 'PDF Document (.pdf)',
    targetLabelEs: 'Documento PDF (.pdf)',
    toolId: 'excel-to-pdf-converter',
    inverseId: 'doc-pdf-excel'
  },
  {
    id: 'doc-ppt-pdf',
    tab: 'documents',
    sourceId: 'pptx',
    sourceLabelEn: 'PowerPoint (.pptx)',
    sourceLabelEs: 'Presentación PowerPoint (.pptx)',
    targetId: 'pdf',
    targetLabelEn: 'PDF Document (.pdf)',
    targetLabelEs: 'Documento PDF (.pdf)',
    toolId: 'powerpoint-to-pdf-converter',
    inverseId: 'doc-pdf-ppt'
  },
  {
    id: 'doc-csv-pdf',
    tab: 'documents',
    sourceId: 'csv',
    sourceLabelEn: 'CSV Table (.csv)',
    sourceLabelEs: 'Tabla CSV (.csv)',
    targetId: 'pdf',
    targetLabelEn: 'PDF Document (.pdf)',
    targetLabelEs: 'Documento PDF (.pdf)',
    toolId: 'csv-to-pdf-converter',
    inverseId: 'doc-pdf-csv'
  },

  // Images & Color
  {
    id: 'img-png-jpg',
    tab: 'images',
    sourceId: 'png',
    sourceLabelEn: 'PNG Image (.png)',
    sourceLabelEs: 'Imagen PNG (.png)',
    targetId: 'jpg-webp',
    targetLabelEn: 'JPG / WebP & Resized',
    targetLabelEs: 'JPG / WebP y redimensionado',
    toolId: 'image-batch-converter'
  },
  {
    id: 'img-jpg-png',
    tab: 'images',
    sourceId: 'jpg',
    sourceLabelEn: 'JPG / JPEG Image (.jpg)',
    sourceLabelEs: 'Imagen JPG / JPEG (.jpg)',
    targetId: 'png-webp',
    targetLabelEn: 'PNG / WebP & Resized',
    targetLabelEs: 'PNG / WebP y redimensionado',
    toolId: 'image-batch-converter'
  },
  {
    id: 'img-hex-rgb',
    tab: 'images',
    sourceId: 'hex',
    sourceLabelEn: 'HEX Color (#RRGGBB)',
    sourceLabelEs: 'Color HEX (#RRGGBB)',
    targetId: 'rgb-hsl',
    targetLabelEn: 'RGB, HSL & CMYK Color',
    targetLabelEs: 'Color RGB, HSL y CMYK',
    toolId: 'color-converter-picker'
  },
  {
    id: 'img-px-rem',
    tab: 'images',
    sourceId: 'px',
    sourceLabelEn: 'CSS Pixels (px)',
    sourceLabelEs: 'Píxeles CSS (px)',
    targetId: 'rem-em',
    targetLabelEn: 'CSS REM, EM & VW',
    targetLabelEs: 'CSS REM, EM y VW',
    toolId: 'css-unit-converter-formatter'
  },

  // Developer, Data & Text
  {
    id: 'dev-json-csv',
    tab: 'developer',
    sourceId: 'json',
    sourceLabelEn: 'JSON',
    sourceLabelEs: 'JSON',
    targetId: 'csv',
    targetLabelEn: 'CSV Spreadsheet',
    targetLabelEs: 'Hoja CSV',
    toolId: 'json-to-csv-converter',
    inverseId: 'dev-csv-json'
  },
  {
    id: 'dev-csv-json',
    tab: 'developer',
    sourceId: 'csv',
    sourceLabelEn: 'CSV',
    sourceLabelEs: 'CSV',
    targetId: 'json',
    targetLabelEn: 'JSON Array / Objects',
    targetLabelEs: 'JSON (arreglo / objetos)',
    toolId: 'csv-to-json-converter',
    inverseId: 'dev-json-csv'
  },
  {
    id: 'dev-yaml-json',
    tab: 'developer',
    sourceId: 'yaml',
    sourceLabelEn: 'YAML',
    sourceLabelEs: 'YAML',
    targetId: 'json-toml',
    targetLabelEn: 'JSON / TOML',
    targetLabelEs: 'JSON / TOML',
    toolId: 'yaml-to-json-syntax-converter'
  },
  {
    id: 'dev-xml-json',
    tab: 'developer',
    sourceId: 'xml',
    sourceLabelEn: 'XML',
    sourceLabelEs: 'XML',
    targetId: 'json',
    targetLabelEn: 'JSON Object',
    targetLabelEs: 'Objeto JSON',
    toolId: 'xml-to-json'
  },
  {
    id: 'dev-md-html',
    tab: 'developer',
    sourceId: 'markdown',
    sourceLabelEn: 'Markdown (.md)',
    sourceLabelEs: 'Markdown (.md)',
    targetId: 'html',
    targetLabelEn: 'Clean HTML',
    targetLabelEs: 'HTML limpio',
    toolId: 'markdown-to-html-converter',
    inverseId: 'dev-html-md'
  },
  {
    id: 'dev-html-md',
    tab: 'developer',
    sourceId: 'html',
    sourceLabelEn: 'HTML Markup',
    sourceLabelEs: 'Marcado HTML',
    targetId: 'markdown',
    targetLabelEn: 'Markdown (.md)',
    targetLabelEs: 'Markdown (.md)',
    toolId: 'html-to-markdown-converter',
    inverseId: 'dev-md-html'
  },
  {
    id: 'dev-base64',
    tab: 'developer',
    sourceId: 'text',
    sourceLabelEn: 'Plain Text / UTF-8',
    sourceLabelEs: 'Texto plano / UTF-8',
    targetId: 'base64',
    targetLabelEn: 'Base64 Encoded / Decoded',
    targetLabelEs: 'Base64 codificado / decodificado',
    toolId: 'base64-encoder-decoder'
  },
  {
    id: 'dev-unix-date',
    tab: 'developer',
    sourceId: 'unix',
    sourceLabelEn: 'Unix Epoch Timestamp',
    sourceLabelEs: 'Timestamp Unix Epoch',
    targetId: 'iso-date',
    targetLabelEn: 'ISO / UTC Human Date',
    targetLabelEs: 'Fecha legible ISO / UTC',
    toolId: 'unix-timestamp-converter'
  },
  {
    id: 'dev-num-base',
    tab: 'developer',
    sourceId: 'decimal',
    sourceLabelEn: 'Decimal (Base 10)',
    sourceLabelEs: 'Decimal (Base 10)',
    targetId: 'bin-hex',
    targetLabelEn: 'Binary, Hexadecimal & Octal',
    targetLabelEs: 'Binario, hexadecimal y octal',
    toolId: 'number-base-converter'
  }
];

function buildRegisteredToolIndex(hubTools: readonly CalculatorMeta[]): Map<string, CalculatorMeta> {
  const byId = new Map<string, CalculatorMeta>();
  for (const c of CALCULATORS) {
    if (c?.id && !byId.has(c.id)) {
      byId.set(c.id, c);
    }
  }
  for (const h of hubTools) {
    if (h?.id && !byId.has(h.id)) {
      byId.set(h.id, h);
    }
  }
  return byId;
}

export function resolveExpressFormatRoutes(
  hubTools: readonly CalculatorMeta[],
  tab?: ExpressFormatTabId
): ResolvedExpressFormatRoute[] {
  const byId = buildRegisteredToolIndex(hubTools);
  const resolved: ResolvedExpressFormatRoute[] = [];
  for (const def of RAW_EXPRESS_FORMAT_ROUTES) {
    if (tab && def.tab !== tab) continue;
    const tool = byId.get(def.toolId);
    if (tool) {
      resolved.push({ ...def, tool });
    }
  }
  return resolved;
}

// ============================================================================
// LEGACY / SHARED QUICK ROUTE RESOLVER
// ============================================================================

const RAW_QUICK_ROUTES: readonly QuickConversionRouteDef[] = [
  { id: 'unit-length', domain: 'units', sourceId: 'length-m', sourceLabelEn: 'Length (m / km / cm)', sourceLabelEs: 'Longitud (m / km / cm)', targetId: 'length-imperial', targetLabelEn: 'Feet, Miles & Inches (ft / mi / in)', targetLabelEs: 'Pies, millas y pulgadas (ft / mi / in)', toolId: 'length-converter' },
  { id: 'unit-mass', domain: 'units', sourceId: 'mass-kg', sourceLabelEn: 'Weight & Mass (kg / g)', sourceLabelEs: 'Peso y masa (kg / g)', targetId: 'mass-lb', targetLabelEn: 'Pounds & Ounces (lb / oz)', targetLabelEs: 'Libras y onzas (lb / oz)', toolId: 'weight-mass-converter' },
  { id: 'unit-temp', domain: 'units', sourceId: 'temp-c', sourceLabelEn: 'Celsius (°C)', sourceLabelEs: 'Celsius (°C)', targetId: 'temp-fk', targetLabelEn: 'Fahrenheit & Kelvin (°F / K)', targetLabelEs: 'Fahrenheit y Kelvin (°F / K)', toolId: 'temperature-converter' },
  { id: 'unit-volume', domain: 'units', sourceId: 'vol-liter', sourceLabelEn: 'Volume (L / mL)', sourceLabelEs: 'Volumen (L / mL)', targetId: 'vol-gal', targetLabelEn: 'Gallons, Cups & Fl Oz', targetLabelEs: 'Galones, tazas y onzas líquidas', toolId: 'volume-converter' },
  { id: 'unit-area', domain: 'units', sourceId: 'area-sqm', sourceLabelEn: 'Area (m² / Hectares)', sourceLabelEs: 'Área (m² / Hectáreas)', targetId: 'area-sqft', targetLabelEn: 'Sq Feet & Acres (ft² / ac)', targetLabelEs: 'Pies cuadrados y acres (ft² / ac)', toolId: 'area-converter' },
  { id: 'unit-speed', domain: 'units', sourceId: 'speed-kmh', sourceLabelEn: 'Speed (km/h / m/s)', sourceLabelEs: 'Velocidad (km/h / m/s)', targetId: 'speed-mph', targetLabelEn: 'MPH & Knots', targetLabelEs: 'MPH y nudos', toolId: 'speed-converter' },
  { id: 'unit-storage', domain: 'units', sourceId: 'storage-mb', sourceLabelEn: 'Digital Storage (KB / MB)', sourceLabelEs: 'Almacenamiento digital (KB / MB)', targetId: 'storage-gb', targetLabelEn: 'GB, TB & Bits', targetLabelEs: 'GB, TB y bits', toolId: 'digital-storage-converter' },
  { id: 'unit-universal', domain: 'units', sourceId: 'any-unit', sourceLabelEn: 'Any Unit Category', sourceLabelEs: 'Cualquier categoría de unidad', targetId: 'all-units', targetLabelEn: 'Universal Unit Matrix', targetLabelEs: 'Matriz universal de unidades', toolId: 'universal-unit-converter' },
  { id: 'data-json-csv', domain: 'data', sourceId: 'json', sourceLabelEn: 'JSON', sourceLabelEs: 'JSON', targetId: 'csv', targetLabelEn: 'CSV Spreadsheet', targetLabelEs: 'Hoja CSV', toolId: 'json-to-csv-converter', inversePairKey: 'data-csv-json' },
  { id: 'data-csv-json', domain: 'data', sourceId: 'csv', sourceLabelEn: 'CSV', sourceLabelEs: 'CSV', targetId: 'json', targetLabelEn: 'JSON Array / Objects', targetLabelEs: 'JSON (arreglo / objetos)', toolId: 'csv-to-json-converter', inversePairKey: 'data-json-csv' },
  { id: 'data-yaml-json', domain: 'data', sourceId: 'yaml', sourceLabelEn: 'YAML', sourceLabelEs: 'YAML', targetId: 'json-toml', targetLabelEn: 'JSON / TOML', targetLabelEs: 'JSON / TOML', toolId: 'yaml-to-json-syntax-converter' },
  { id: 'data-xml-json', domain: 'data', sourceId: 'xml', sourceLabelEn: 'XML', sourceLabelEs: 'XML', targetId: 'json', targetLabelEn: 'JSON Object', targetLabelEs: 'Objeto JSON', toolId: 'xml-to-json' },
  { id: 'text-md-html', domain: 'text', sourceId: 'markdown', sourceLabelEn: 'Markdown (.md)', sourceLabelEs: 'Markdown (.md)', targetId: 'html', targetLabelEn: 'Clean HTML', targetLabelEs: 'HTML limpio', toolId: 'markdown-to-html-converter', inversePairKey: 'text-html-md' },
  { id: 'text-html-md', domain: 'text', sourceId: 'html', sourceLabelEn: 'HTML Markup', sourceLabelEs: 'Marcado HTML', targetId: 'markdown', targetLabelEn: 'Markdown (.md)', targetLabelEs: 'Markdown (.md)', toolId: 'html-to-markdown-converter', inversePairKey: 'text-md-html' },
  { id: 'text-base64', domain: 'text', sourceId: 'plain-text', sourceLabelEn: 'Plain Text / UTF-8', sourceLabelEs: 'Texto plano / UTF-8', targetId: 'base64', targetLabelEn: 'Base64 Encoded / Decoded', targetLabelEs: 'Codificado / decodificado Base64', toolId: 'base64-encoder-decoder' },
  { id: 'web-image-batch', domain: 'web', sourceId: 'image-raster', sourceLabelEn: 'PNG / JPG / WebP Images', sourceLabelEs: 'Imágenes PNG / JPG / WebP', targetId: 'image-resized', targetLabelEn: 'Converted & Resized Image Format', targetLabelEs: 'Formato de imagen convertido y redimensionado', toolId: 'image-batch-converter' },
  { id: 'web-color', domain: 'web', sourceId: 'hex-color', sourceLabelEn: 'HEX Color Code', sourceLabelEs: 'Código de color HEX', targetId: 'rgb-hsl-cmyk', targetLabelEn: 'RGB, HSL & CMYK', targetLabelEs: 'RGB, HSL y CMYK', toolId: 'color-converter-picker' },
  { id: 'web-timestamp', domain: 'web', sourceId: 'unix-epoch', sourceLabelEn: 'Unix Epoch Timestamp', sourceLabelEs: 'Marca de tiempo Unix', targetId: 'iso-date', targetLabelEn: 'ISO / UTC Human Date', targetLabelEs: 'Fecha legible ISO / UTC', toolId: 'unix-timestamp-converter' },
  { id: 'fin-number-base', domain: 'finance', sourceId: 'decimal-num', sourceLabelEn: 'Decimal (Base 10)', sourceLabelEs: 'Decimal (Base 10)', targetId: 'bin-hex-oct', targetLabelEn: 'Binary, Hexadecimal & Octal', targetLabelEs: 'Binario, hexadecimal y octal', toolId: 'number-base-converter' }
];

export function resolveQuickConversionRoutes(
  hubTools: readonly CalculatorMeta[]
): ResolvedQuickConversionRoute[] {
  const byId = new Map<string, CalculatorMeta>();
  for (const tool of hubTools) {
    if (tool?.id && !byId.has(tool.id)) {
      byId.set(tool.id, tool);
    }
  }
  const resolved: ResolvedQuickConversionRoute[] = [];
  for (const def of RAW_QUICK_ROUTES) {
    const tool = byId.get(def.toolId);
    if (tool) {
      resolved.push({ ...def, tool });
    }
  }
  return resolved;
}

export function buildConverterCategoryBuckets(
  hubTools: readonly CalculatorMeta[],
  coreCategories: readonly HubSubjectCategoryAssociation[]
): ConvertersCategoryBucket[] {
  const toolsByCat = new Map<string, CalculatorMeta[]>();
  for (const tool of hubTools) {
    const list = toolsByCat.get(tool.category) || [];
    list.push(tool);
    toolsByCat.set(tool.category, list);
  }

  return coreCategories.map(({ category, count }) => {
    const tools = toolsByCat.get(category.id) || [];
    return {
      category,
      tools,
      toolCount: tools.length,
      verifiedAssociationCount: count
    };
  });
}

// ============================================================================
// FIND THE CONVERTER MATCHING HELPER
// ============================================================================

export interface FindConverterMatch {
  tool: CalculatorMeta;
  matchLabelEn: string;
  matchLabelEs: string;
  expressPreset?: {
    dimension: ExpressDimensionId;
    fromUnit: string;
    toUnit: string;
  };
}

export function findMatchingConverters(
  fromQuery: string,
  toQuery: string,
  hubTools: readonly CalculatorMeta[],
  language: string = 'en',
  limit = 6
): FindConverterMatch[] {
  const fromQ = fromQuery.trim().toLowerCase();
  const toQ = toQuery.trim().toLowerCase();
  if (!fromQ && !toQ) return [];

  const byId = buildRegisteredToolIndex(hubTools);
  const matches: FindConverterMatch[] = [];
  const seenToolIds = new Set<string>();

  // 1. Check Express unit aliases for direct unit-to-unit match
  for (const dim of EXPRESS_UNIT_DIMENSIONS) {
    const fromMatch = fromQ
      ? dim.units.find((u) => u.aliases.some((a) => a === fromQ || a.includes(fromQ)))
      : undefined;
    const toMatch = toQ
      ? dim.units.find((u) => u.aliases.some((a) => a === toQ || a.includes(toQ)))
      : undefined;

    if ((fromMatch && toMatch) || (fromMatch && !toQ) || (!fromQ && toMatch)) {
      const tool = byId.get(dim.toolId);
      if (tool && !seenToolIds.has(tool.id)) {
        seenToolIds.add(tool.id);
        const fUnit = fromMatch || dim.units.find((u) => u.code === dim.defaultFrom) || dim.units[0];
        const tUnit = toMatch || dim.units.find((u) => u.code === dim.defaultTo) || dim.units[1] || dim.units[0];
        matches.push({
          tool,
          matchLabelEn: `${fUnit.shortLabel} → ${tUnit.shortLabel} (${dim.labelEn})`,
          matchLabelEs: `${fUnit.shortLabel} → ${tUnit.shortLabel} (${dim.labelEs})`,
          expressPreset: {
            dimension: dim.id,
            fromUnit: fUnit.code,
            toUnit: tUnit.code
          }
        });
      }
    }
  }

  // 2. Check registered Express Format routes (Documents, Images, Developer/Data)
  for (const r of RAW_EXPRESS_FORMAT_ROUTES) {
    const tool = byId.get(r.toolId);
    if (!tool || seenToolIds.has(tool.id)) continue;
    const srcText = `${r.sourceId} ${r.sourceLabelEn} ${r.sourceLabelEs}`.toLowerCase();
    const dstText = `${r.targetId} ${r.targetLabelEn} ${r.targetLabelEs}`.toLowerCase();

    const hitsFrom = !fromQ || srcText.includes(fromQ);
    const hitsTo = !toQ || dstText.includes(toQ);
    if (hitsFrom && hitsTo) {
      seenToolIds.add(tool.id);
      matches.push({
        tool,
        matchLabelEn: `${r.sourceLabelEn} → ${r.targetLabelEn}`,
        matchLabelEs: `${r.sourceLabelEs} → ${r.targetLabelEs}`
      });
    }
  }

  // 3. Score against all 166 registered Converters Hub tools
  const scored: { tool: CalculatorMeta; score: number }[] = [];
  for (const raw of hubTools) {
    if (seenToolIds.has(raw.id)) continue;
    const loc = getLocalizedCalculator(raw, language);
    const hay = `${raw.id} ${raw.name} ${loc.name} ${raw.shortDesc} ${loc.shortDesc} ${(raw.tags || []).join(' ')}`.toLowerCase();

    let score = 0;
    if (fromQ && toQ) {
      if (hay.includes(fromQ) && hay.includes(toQ)) score += 6;
      else if (hay.includes(fromQ) || hay.includes(toQ)) score += 2;
    } else {
      const q = fromQ || toQ;
      if (loc.name.toLowerCase().includes(q) || raw.name.toLowerCase().includes(q)) score += 5;
      else if (hay.includes(q)) score += 3;
    }

    if (score > 0) {
      scored.push({ tool: raw, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  for (const item of scored) {
    if (matches.length >= limit) break;
    if (!seenToolIds.has(item.tool.id)) {
      seenToolIds.add(item.tool.id);
      const loc = getLocalizedCalculator(item.tool, language);
      matches.push({
        tool: item.tool,
        matchLabelEn: loc.name,
        matchLabelEs: loc.name
      });
    }
  }

  return matches.slice(0, limit);
}

// ============================================================================
// COMMON CONVERSIONS SECTION (Grouped, Strictly Verified Shortcuts)
// ============================================================================

export interface CommonConversionShortcut {
  id: string;
  labelEn: string;
  labelEs: string;
  tool: CalculatorMeta;
  expressPreset?: {
    dimension: ExpressDimensionId;
    fromUnit: string;
    toUnit: string;
  };
}

export interface CommonConversionGroup {
  id: string;
  titleEn: string;
  titleEs: string;
  items: CommonConversionShortcut[];
}

interface CommonConversionCandidate {
  id: string;
  groupId: 'units' | 'engineering' | 'formats';
  labelEn: string;
  labelEs: string;
  toolId: CalculatorId;
  expressPreset?: {
    dimension: ExpressDimensionId;
    fromUnit: string;
    toUnit: string;
  };
}

const COMMON_CONVERSION_CANDIDATES: readonly CommonConversionCandidate[] = [
  // Group 1: Everyday Units
  {
    id: 'cm-to-inches',
    groupId: 'units',
    labelEn: 'cm to inches',
    labelEs: 'cm a pulgadas',
    toolId: 'length-converter',
    expressPreset: { dimension: 'length', fromUnit: 'cm', toUnit: 'in' }
  },
  {
    id: 'inches-to-cm',
    groupId: 'units',
    labelEn: 'inches to cm',
    labelEs: 'pulgadas a cm',
    toolId: 'length-converter',
    expressPreset: { dimension: 'length', fromUnit: 'in', toUnit: 'cm' }
  },
  {
    id: 'meters-to-feet',
    groupId: 'units',
    labelEn: 'meters to feet',
    labelEs: 'metros a pies',
    toolId: 'length-converter',
    expressPreset: { dimension: 'length', fromUnit: 'm', toUnit: 'ft' }
  },
  {
    id: 'feet-to-meters',
    groupId: 'units',
    labelEn: 'feet to meters',
    labelEs: 'pies a metros',
    toolId: 'length-converter',
    expressPreset: { dimension: 'length', fromUnit: 'ft', toUnit: 'm' }
  },
  {
    id: 'kg-to-lbs',
    groupId: 'units',
    labelEn: 'kg to lbs',
    labelEs: 'kg a libras',
    toolId: 'weight-mass-converter',
    expressPreset: { dimension: 'mass', fromUnit: 'kg', toUnit: 'lb' }
  },
  {
    id: 'lbs-to-kg',
    groupId: 'units',
    labelEn: 'lbs to kg',
    labelEs: 'libras a kg',
    toolId: 'weight-mass-converter',
    expressPreset: { dimension: 'mass', fromUnit: 'lb', toUnit: 'kg' }
  },
  {
    id: 'celsius-to-fahrenheit',
    groupId: 'units',
    labelEn: 'Celsius to Fahrenheit',
    labelEs: 'Celsius a Fahrenheit',
    toolId: 'temperature-converter',
    expressPreset: { dimension: 'temperature', fromUnit: 'c', toUnit: 'f' }
  },
  {
    id: 'fahrenheit-to-celsius',
    groupId: 'units',
    labelEn: 'Fahrenheit to Celsius',
    labelEs: 'Fahrenheit a Celsius',
    toolId: 'temperature-converter',
    expressPreset: { dimension: 'temperature', fromUnit: 'f', toUnit: 'c' }
  },

  // Group 2: Volume, Area, Speed & Storage
  {
    id: 'liters-to-gallons',
    groupId: 'engineering',
    labelEn: 'liters to gallons',
    labelEs: 'litros a galones',
    toolId: 'volume-converter',
    expressPreset: { dimension: 'volume', fromUnit: 'l', toUnit: 'gal' }
  },
  {
    id: 'gallons-to-liters',
    groupId: 'engineering',
    labelEn: 'gallons to liters',
    labelEs: 'galones a litros',
    toolId: 'volume-converter',
    expressPreset: { dimension: 'volume', fromUnit: 'gal', toUnit: 'l' }
  },
  {
    id: 'sqft-to-sqm',
    groupId: 'engineering',
    labelEn: 'sq ft to sq meters',
    labelEs: 'pies² a metros²',
    toolId: 'area-converter',
    expressPreset: { dimension: 'area', fromUnit: 'sqft', toUnit: 'm2' }
  },
  {
    id: 'kmh-to-mph',
    groupId: 'engineering',
    labelEn: 'km/h to mph',
    labelEs: 'km/h a mph',
    toolId: 'speed-converter',
    expressPreset: { dimension: 'speed', fromUnit: 'kmh', toUnit: 'mph' }
  },
  {
    id: 'mph-to-kmh',
    groupId: 'engineering',
    labelEn: 'mph to km/h',
    labelEs: 'mph a km/h',
    toolId: 'speed-converter',
    expressPreset: { dimension: 'speed', fromUnit: 'mph', toUnit: 'kmh' }
  },
  {
    id: 'gb-to-mb',
    groupId: 'engineering',
    labelEn: 'GB to MB',
    labelEs: 'GB a MB',
    toolId: 'digital-storage-converter',
    expressPreset: { dimension: 'digital', fromUnit: 'GB', toUnit: 'MB' }
  },
  {
    id: 'kw-to-hp',
    groupId: 'engineering',
    labelEn: 'kW to Horsepower',
    labelEs: 'kW a caballos de fuerza',
    toolId: 'energy-power-converter'
  },
  {
    id: 'psi-to-bar',
    groupId: 'engineering',
    labelEn: 'PSI to Bar / kPa',
    labelEs: 'PSI a Bar / kPa',
    toolId: 'pressure-converter'
  },

  // Group 3: Images, Documents & Developer Data
  {
    id: 'png-to-jpg',
    groupId: 'formats',
    labelEn: 'PNG to JPG',
    labelEs: 'PNG a JPG',
    toolId: 'image-batch-converter'
  },
  {
    id: 'pdf-to-word',
    groupId: 'formats',
    labelEn: 'PDF to Word',
    labelEs: 'PDF a Word',
    toolId: 'pdf-to-word-docx'
  },
  {
    id: 'word-to-pdf',
    groupId: 'formats',
    labelEn: 'Word to PDF',
    labelEs: 'Word a PDF',
    toolId: 'word-to-pdf-converter'
  },
  {
    id: 'csv-to-json',
    groupId: 'formats',
    labelEn: 'CSV to JSON',
    labelEs: 'CSV a JSON',
    toolId: 'csv-to-json-converter'
  },
  {
    id: 'json-to-csv',
    groupId: 'formats',
    labelEn: 'JSON to CSV',
    labelEs: 'JSON a CSV',
    toolId: 'json-to-csv-converter'
  },
  {
    id: 'markdown-to-html',
    groupId: 'formats',
    labelEn: 'Markdown to HTML',
    labelEs: 'Markdown a HTML',
    toolId: 'markdown-to-html-converter'
  },
  {
    id: 'html-to-markdown',
    groupId: 'formats',
    labelEn: 'HTML to Markdown',
    labelEs: 'HTML a Markdown',
    toolId: 'html-to-markdown-converter'
  },
  {
    id: 'hex-to-rgb',
    groupId: 'formats',
    labelEn: 'HEX to RGB Color',
    labelEs: 'Color HEX a RGB',
    toolId: 'color-converter-picker'
  }
];

export function resolveCommonConversionGroups(
  hubTools: readonly CalculatorMeta[]
): CommonConversionGroup[] {
  const byId = buildRegisteredToolIndex(hubTools);

  const groups: Record<'units' | 'engineering' | 'formats', CommonConversionGroup> = {
    units: {
      id: 'units',
      titleEn: 'Length, Weight & Temperature',
      titleEs: 'Longitud, peso y temperatura',
      items: []
    },
    engineering: {
      id: 'engineering',
      titleEn: 'Volume, Area, Speed & Data',
      titleEs: 'Volumen, área, velocidad y datos',
      items: []
    },
    formats: {
      id: 'formats',
      titleEn: 'Images, Documents & Developer',
      titleEs: 'Imágenes, documentos y código',
      items: []
    }
  };

  for (const item of COMMON_CONVERSION_CANDIDATES) {
    const tool = byId.get(item.toolId);
    if (tool) {
      groups[item.groupId].items.push({
        id: item.id,
        labelEn: item.labelEn,
        labelEs: item.labelEs,
        tool,
        expressPreset: item.expressPreset
      });
    }
  }

  return [groups.units, groups.engineering, groups.formats].filter((g) => g.items.length > 0);
}

// ============================================================================
// FULL CONVERTER DIRECTORY (Strictly Disjoint Partition of All 166 Hub Tools)
// ============================================================================

export interface ConverterDirectoryGroup {
  id: string;
  titleEn: string;
  titleEs: string;
  primaryCategoryId: string;
  tools: CalculatorMeta[];
}

const COMMON_UNIT_SUBCATS = new Set([
  'universal-conversions',
  'length-distance',
  'mass-weight',
  'temperature-units',
  'volume-capacity',
  'area-surface',
  'digital-storage',
  'speed-velocity',
  'cooking-measurements',
  'typography-units',
  'shoe-sizes',
  'clothing-sizes',
  'p22-sub-conv',
  'p23-sub-conv'
]);

const ENGINEERING_SUBCATS = new Set([
  'pressure-stress',
  'energy-power',
  'angle-conversion',
  'fuel-economy',
  'torque-units',
  'force-units',
  'p12-conv',
  'p13-sub-mech',
  'p13b-sub-conv',
  'p16a-sub-conv',
  'p16b-sub-conv',
  'p16c-sub-conv',
  'p16d-sub-conv',
  'p16e-sub-conv',
  'p16f-sub-conv',
  'p16g-sub-conv',
  'p19-sub-conv',
  'p20-sub-conv'
]);

const SCIENCE_ELECTRIC_TIME_SUBCATS = new Set([
  'p16h-sub-conv',
  'p16i-sub-conv',
  'p16j-sub-conv',
  'p21-sub-conv',
  'p15b-sub-conv',
  'p15c-sub-conv',
  'p15g-sub-conv',
  'p15j-sub-conv',
  'data-transfer',
  'sound-level'
]);

const DEVELOPER_CONVERTER_SUBCATS = new Set([
  'p15a-sub-conv',
  'p15e-sub-conv',
  'p15f-sub-conv',
  'p15i-sub-conv',
  'p18-sub-conv'
]);

export function buildConverterDirectoryGroups(
  hubTools: readonly CalculatorMeta[]
): ConverterDirectoryGroup[] {
  const buckets: Record<string, ConverterDirectoryGroup> = {
    'common-units': {
      id: 'common-units',
      titleEn: 'Common & Everyday Unit Converters',
      titleEs: 'Conversores comunes y de uso diario',
      primaryCategoryId: 'converter',
      tools: []
    },
    'engineering-industrial': {
      id: 'engineering-industrial',
      titleEn: 'Engineering, Construction & Industrial',
      titleEs: 'Ingeniería, construcción e industria',
      primaryCategoryId: 'converter',
      tools: []
    },
    'science-electricity-time': {
      id: 'science-electricity-time',
      titleEn: 'Science, Electricity & Time',
      titleEs: 'Ciencia, electricidad y tiempo',
      primaryCategoryId: 'converter',
      tools: []
    },
    'developer-data-web': {
      id: 'developer-data-web',
      titleEn: 'Developer, Data & Web Formats',
      titleEs: 'Desarrollo, datos y formatos web',
      primaryCategoryId: 'developer-it',
      tools: []
    },
    'images-text-documents': {
      id: 'images-text-documents',
      titleEn: 'Images, Text & Productivity Utilities',
      titleEs: 'Imágenes, texto y productividad',
      primaryCategoryId: 'additional-tools',
      tools: []
    },
    'finance-numbers': {
      id: 'finance-numbers',
      titleEn: 'Finance, Business & Number Systems',
      titleEs: 'Finanzas, negocios y sistemas numéricos',
      primaryCategoryId: 'financial',
      tools: []
    }
  };

  const placed = new Set<string>();

  for (const tool of hubTools) {
    if (!tool?.id || placed.has(tool.id)) continue;
    placed.add(tool.id);

    const cat = tool.category;
    const sub = tool.subcategoryId || '';

    if (cat === 'converter') {
      if (COMMON_UNIT_SUBCATS.has(sub)) {
        buckets['common-units'].tools.push(tool);
      } else if (ENGINEERING_SUBCATS.has(sub)) {
        buckets['engineering-industrial'].tools.push(tool);
      } else if (SCIENCE_ELECTRIC_TIME_SUBCATS.has(sub)) {
        buckets['science-electricity-time'].tools.push(tool);
      } else if (DEVELOPER_CONVERTER_SUBCATS.has(sub)) {
        buckets['developer-data-web'].tools.push(tool);
      } else if (sub.startsWith('p17')) {
        buckets['finance-numbers'].tools.push(tool);
      } else if (sub === 'p15d-sub-conv' || sub === 'p15h-sub-conv') {
        buckets['images-text-documents'].tools.push(tool);
      } else {
        buckets['common-units'].tools.push(tool);
      }
    } else if (cat === 'developer-it' || cat === 'tools' || cat === 'generators') {
      buckets['developer-data-web'].tools.push(tool);
    } else if (cat === 'additional-tools' || cat === 'text-writing') {
      buckets['images-text-documents'].tools.push(tool);
    } else if (cat === 'datetime' || cat === 'education-science' || cat === 'trigonometry' || cat === 'statistics') {
      buckets['science-electricity-time'].tools.push(tool);
    } else if (cat === 'financial' || cat === 'basic-math' || cat === 'business') {
      buckets['finance-numbers'].tools.push(tool);
    } else {
      buckets['common-units'].tools.push(tool);
    }
  }

  return Object.values(buckets).filter((g) => g.tools.length > 0);
}

// Retained helper exports for compatibility with any existing imports
export function getCuratedPopularConverters(
  hubTools: readonly CalculatorMeta[],
  limit = 8
): CalculatorMeta[] {
  const popular = hubTools.filter((t) => t.isPopular);
  const rest = hubTools.filter((t) => !t.isPopular);
  return [...popular, ...rest].slice(0, limit);
}

export interface PopularConversionShortcut {
  id: string;
  labelEn: string;
  labelEs: string;
  subtitleEn: string;
  subtitleEs: string;
  tool: CalculatorMeta;
}

export function resolvePopularConversionShortcuts(
  hubTools: readonly CalculatorMeta[],
  limit = 4
): PopularConversionShortcut[] {
  const byId = buildRegisteredToolIndex(hubTools);
  const defs: Array<{
    id: string;
    labelEn: string;
    labelEs: string;
    subtitleEn: string;
    subtitleEs: string;
    toolId: CalculatorId;
  }> = [
    { id: 'pdf-word', labelEn: 'PDF → Word', labelEs: 'PDF → Word', subtitleEn: 'Convert PDF to DOCX', subtitleEs: 'Convierte PDF a DOCX', toolId: 'pdf-to-word-docx' },
    { id: 'png-jpg', labelEn: 'PNG → JPG', labelEs: 'PNG → JPG', subtitleEn: 'Image format & resize', subtitleEs: 'Formato y tamaño de imagen', toolId: 'image-batch-converter' },
    { id: 'csv-json', labelEn: 'CSV → JSON', labelEs: 'CSV → JSON', subtitleEn: 'Structured data export', subtitleEs: 'Exportación de datos', toolId: 'csv-to-json-converter' },
    { id: 'meters-feet', labelEn: 'Meters → Feet', labelEs: 'Metros → Pies', subtitleEn: 'Length & distance units', subtitleEs: 'Unidades de longitud', toolId: 'length-converter' }
  ];
  const out: PopularConversionShortcut[] = [];
  for (const d of defs) {
    const tool = byId.get(d.toolId);
    if (tool) {
      out.push({ ...d, tool });
      if (out.length >= limit) break;
    }
  }
  return out;
}

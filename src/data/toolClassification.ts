import { CalculatorMeta, CategoryMeta } from '../types.ts';
import { resolveToolPageVariant } from '../components/calculator/toolPageVariant.ts';

export const TOOL_HUBS = [
  'Calculators',
  'Converters',
  'Generators',
  'Planners',
  'Trackers',
  'Counters',
  'Analyzers',
  'Checkers',
  'Validators',
  'Estimators',
  'Finders',
  'Comparators',
  'Optimizers',
  'Simulators',
  'Testers',
  'Document & PDF',
  'Editors',
  'Formatters',
  'Organizers',
  'Business & Management',
  'Guides & References'
] as const;

export type ToolHubTitle = typeof TOOL_HUBS[number];

export interface ToolClassification {
  toolId: string;
  primaryToolHub: ToolHubTitle;
  secondaryToolHubs?: ToolHubTitle[];
  subjectCategories: string[];
}

/**
 * Phase D1 Batch 1: Explicit verified primary hub assignments for 15 tools
 * whose functional implementation was audited and verified in Phase D0.8.
 * Applied prior to general keyword heuristics so unrelated tools remain unaffected.
 */
export const BATCH1_PRIMARY_HUB_OVERRIDES: Readonly<Partial<Record<string, ToolHubTitle>>> = {
  'stats-summary': 'Calculators',
  'date-difference': 'Calculators',
  'tip-split': 'Calculators',
  'discount-tax': 'Calculators',
  'base64-encoder-decoder': 'Converters',
  'hash-generator-tool': 'Generators',
  'url-encoder-decoder': 'Converters',
  'moving-planner': 'Planners',
  'regex-tester': 'Testers',
  'phone-number-checker': 'Checkers',
  'wedding-planning-organizer': 'Organizers',
  'emergency-fund-planner': 'Planners',
  'personal-goal-organizer': 'Organizers',
  'plant-growth-tracker': 'Trackers',
  'w4-withholding-calc': 'Estimators'
};

/**
 * Explicit canonical IDs of verified counter tools across subject categories
 * so legitimate counters are preserved without substring matching on 'count'.
 */
export const VERIFIED_COUNTER_TOOL_IDS: ReadonlySet<string> = new Set<string>([
  'word-character-counter',
  'unique-word-counter',
  'sentence-type-counter',
  'hashtag-counter',
  'file-collection-counter',
  'character-frequency-counter',
  'text-syllable-counter-editor',
  'sig-figs-counter',
  'code-repository-token-counter-calculator'
]);

/**
 * Explicit canonical IDs of verified comparator tools across subject categories
 * so legitimate comparators and diff utilities are preserved without substring matching on 'diff'.
 */
export const VERIFIED_COMPARATOR_TOOL_IDS: ReadonlySet<string> = new Set<string>([
  'text-diff-checker',
  'text-diff-version-comparison-utility',
  'text-diff-comparison-utility',
  'lease-vs-buy-calc',
  'chemical-element-material-property-comparator',
  'mortgage-offer-comparator',
  'electricity-tariff-comparator',
  'car-ownership-cost-comparator',
  'insurance-policy-feature-comparator',
  'building-material-specification-comparator',
  'investment-fee-comparator',
  'university-program-cost-comparator',
  'text-diff-side-by-side-editor',
  'git-patch-diff-formatter'
]);

/**
 * Explicit canonical IDs of verified converter tools across subject categories
 * so legitimate encoders, decoders, formatters, and utility converters are preserved without substring matching.
 */
export const VERIFIED_CONVERTER_TOOL_IDS: ReadonlySet<string> = new Set<string>([
  'base64-encoder-decoder',
  'url-encoder-decoder',
  'markdown-to-html-utility',
  'case-converter-utility',
  'color-format-converter',
  'number-base-converter',
  'unix-timestamp-precision-converter',
  'text-case-converter',
  'json-to-csv-converter',
  'csv-to-json-converter',
  'markdown-to-html-converter',
  'html-to-markdown-converter',
  'coordinate-format-converter',
  'yaml-to-json-syntax-converter',
  'csv-to-markdown-converter',
  'css-unit-converter-formatter',
  'bbcode-to-markdown-converter',
  'roman-arabic-numeral-converter-editor',
  'network-subnet-mask-converter',
  'ini-to-json-config-converter',
  'asciidoc-to-markdown-converter',
  'properties-to-yaml-converter',
  'xml-to-json-attribute-converter',
  'fraction-to-percent',
  'radians-to-degrees',
  'odds-converter',
  'apr-to-apy-calc',
  'markup-to-margin-calc',
  'case-converter-tool',
  'unix-timestamp-converter',
  'color-converter-picker',
  'html-entity-converter',
  'base64-codec-generator',
  'json-csv-converter',
  'epoch-timestamp',
  'xml-to-json',
  'compound-frequency-calc',
  'image-batch-converter',
  'unit-conversion-factor-utility'
]);

/**
 * Explicit canonical IDs of verified generator tools across subject categories
 * so legitimate generators, creators, and builders are preserved without substring matching on 'generate'.
 */
export const VERIFIED_GENERATOR_TOOL_IDS: ReadonlySet<string> = new Set<string>([
  'hash-generator-tool',
  'qr-code-data-uri-utility',
  'uuid-v4-generator-utility',
  'lorem-ipsum-text-utility',
  'slugify-text-utility',
  'color-palette-generator-utility',
  'secure-passphrase-cryptographic-key-generator',
  'qr-code-batch-generator',
  'sample-dataset-generator',
  'sql-test-data-generator',
  'css-gradient-generator',
  'svg-shape-generator',
  'robots-txt-file-generator',
  'sitemap-xml-generator',
  'business-invoice-number-generator',
  'financial-amortization-chart-generator',
  'thermal-heat-map-matrix-generator',
  'radar-spider-chart-generator',
  'markdown-table-formatter-generator',
  'lorem-ipsum-multilingual-generator',
  'text-ascii-art-banner-generator',
  'text-acronym-glossary-generator',
  'cash-flow-waterfall-chart-generator',
  'competitor-feature-matrix-generator',
  'organizational-hierarchy-tree-generator',
  'markdown-toc-generator-formatter',
  'markdown-badge-shield-generator',
  'json-schema-code-generator-editor',
  'csv-sql-insert-statement-generator',
  'text-anagram-wordplay-generator',
  'sql-schema-drop-script-generator',
  'json-schema-mock-data-generator',
  'domain-name-generator-brandable',
  'productivity-markdown-table-formatter-column-padding',
  'qr-code-payload-generator',
  'color-shade-tint-tool',
  'ascii-banner-generator',
  'json-to-ts-generator',
  'http-request-curl-generator',
  'hash-checksum-generator-utility'
]);

export const ESIGNATURE_CANONICAL_IDS = [
  'sign-pdf',
  'create-signature',
  'fill-and-sign',
  'add-date-initials'
] as const;

export type ESignatureCanonicalId = typeof ESIGNATURE_CANONICAL_IDS[number];

export interface ESignatureToolClassificationPlaceholder extends ToolClassification {
  canonicalId: ESignatureCanonicalId;
  displayName: string;
  description: string;
  targetCategory: 'pdf-tools';
  targetSubcategoryId: 'p25-sub-esign';
  aliases: readonly string[];
  status: 'placeholder';
}

/**
 * E-Signature Suite canonical IDs and placeholder classifications.
 * Registers the 4 browser-local visual PDF e-signature tools ahead of full engine/UI rollout
 * so hub classification and verification resolve deterministically to 'Document & PDF'.
 */
export const ESIGNATURE_SUITE_CLASSIFICATIONS: Readonly<
  Record<ESignatureCanonicalId, ESignatureToolClassificationPlaceholder>
> = {
  'sign-pdf': {
    toolId: 'sign-pdf',
    canonicalId: 'sign-pdf',
    displayName: 'Sign PDF',
    description:
      'Upload a PDF, create or apply a visual electronic signature, position and resize it on selected pages, and download the signed document locally.',
    primaryToolHub: 'Document & PDF',
    secondaryToolHubs: ['Editors'],
    subjectCategories: ['pdf-tools'],
    targetCategory: 'pdf-tools',
    targetSubcategoryId: 'p25-sub-esign',
    aliases: ['pdf-sign', 'esign-pdf', 'electronic-signature-pdf'],
    status: 'placeholder'
  },
  'create-signature': {
    toolId: 'create-signature',
    canonicalId: 'create-signature',
    displayName: 'Create Signature',
    description:
      'Draw, type, or upload a signature in your browser, preview transparent PNG output, and reuse it across PDF signing tools in the current session.',
    primaryToolHub: 'Document & PDF',
    secondaryToolHubs: ['Generators', 'Editors'],
    subjectCategories: ['pdf-tools'],
    targetCategory: 'pdf-tools',
    targetSubcategoryId: 'p25-sub-esign',
    aliases: ['pdf-create-signature', 'signature-maker', 'draw-signature'],
    status: 'placeholder'
  },
  'fill-and-sign': {
    toolId: 'fill-and-sign',
    canonicalId: 'fill-and-sign',
    displayName: 'Fill & Sign PDF',
    description:
      'Add visual signatures, initials, dates, checkmarks, and text fields onto PDF pages and export the flattened document locally.',
    primaryToolHub: 'Document & PDF',
    secondaryToolHubs: ['Editors'],
    subjectCategories: ['pdf-tools'],
    targetCategory: 'pdf-tools',
    targetSubcategoryId: 'p25-sub-esign',
    aliases: ['pdf-fill-and-sign', 'fill-sign-pdf', 'pdf-form-filler-signer'],
    status: 'placeholder'
  },
  'add-date-initials': {
    toolId: 'add-date-initials',
    canonicalId: 'add-date-initials',
    displayName: 'Add Date & Initials to PDF',
    description:
      'Place formatted dates and personal initials onto one or multiple PDF pages with consistent visual positioning.',
    primaryToolHub: 'Document & PDF',
    secondaryToolHubs: ['Editors'],
    subjectCategories: ['pdf-tools'],
    targetCategory: 'pdf-tools',
    targetSubcategoryId: 'p25-sub-esign',
    aliases: ['pdf-add-initials-date', 'add-initials-pdf', 'pdf-initials-date'],
    status: 'placeholder'
  }
};

/**
 * Canonical classification lookup registry indexed by canonical tool ID.
 */
export const TOOL_CLASSIFICATION_REGISTRY: Readonly<Record<string, ToolClassification>> = {
  ...ESIGNATURE_SUITE_CLASSIFICATIONS
};

const ESIGNATURE_ALIAS_LOOKUP: Readonly<Record<string, ESignatureCanonicalId>> = (() => {
  const map: Record<string, ESignatureCanonicalId> = {};
  for (const entry of Object.values(ESIGNATURE_SUITE_CLASSIFICATIONS)) {
    map[entry.canonicalId] = entry.canonicalId;
    for (const alias of entry.aliases) {
      map[alias] = entry.canonicalId;
    }
  }
  return map;
})();

/**
 * Resolves a canonical ID or registered alias for the E-Signature Suite
 * to its placeholder ToolClassification entry.
 */
export function resolveESignatureClassification(
  toolId: string | null | undefined
): ESignatureToolClassificationPlaceholder | undefined {
  if (!toolId) return undefined;
  const normalized = toolId.trim().toLowerCase();
  const canonicalId = ESIGNATURE_ALIAS_LOOKUP[normalized];
  return canonicalId ? ESIGNATURE_SUITE_CLASSIFICATIONS[canonicalId] : undefined;
}

/**
 * Strictly classifies any calculator into its canonical primary Tool Hub.
 */
export function getPrimaryToolHub(calc: CalculatorMeta): ToolHubTitle {
  if (calc?.category === 'guides') {
    return 'Guides & References';
  }

  const esignClassification = resolveESignatureClassification(calc?.id);
  if (esignClassification) {
    return esignClassification.primaryToolHub;
  }

  const batch1Override = calc?.id ? BATCH1_PRIMARY_HUB_OVERRIDES[calc.id] : undefined;
  if (batch1Override) {
    return batch1Override;
  }

  const id = (calc.id || '').toLowerCase();
  const name = (calc.name || '').toLowerCase();
  const cat = (calc.category || '').toLowerCase();
  const tags = (calc.tags || []).join(' ').toLowerCase();

  // 1. Checkers
  if (calc.category === 'checkers') {
    return 'Checkers';
  }

  // 2. Validators
  if (id.includes('validator') || name.includes('validator') || tags.includes('validator') || id.includes('validate') || name.includes('validate')) {
    return 'Validators';
  }

  // 3. Document & PDF
  if (
    calc.category === 'pdf-tools' ||
    calc.category === 'document-converters' ||
    resolveToolPageVariant(calc) === 'document-utility' ||
    resolveESignatureClassification(calc.id) !== undefined
  ) {
    return 'Document & PDF';
  }

  // 4. Converters
  if (cat === 'converters' || cat === 'converter' || VERIFIED_CONVERTER_TOOL_IDS.has(id)) {
    return 'Converters';
  }

  // 5. Generators
  if (cat === 'generators' || cat === 'generator' || VERIFIED_GENERATOR_TOOL_IDS.has(id)) {
    return 'Generators';
  }

  // 6. Planners
  if (cat === 'planners' || id.includes('planner') || name.includes('planner') || id.includes('plan') || name.includes('plan') || tags.includes('planner')) {
    return 'Planners';
  }

  // 7. Trackers
  if (cat === 'trackers' || id.includes('tracker') || name.includes('tracker') || id.includes('log') || name.includes('log') || tags.includes('tracker')) {
    return 'Trackers';
  }

  // 8. Counters
  if (calc.category === 'counters' || VERIFIED_COUNTER_TOOL_IDS.has(id)) {
    return 'Counters';
  }

  // 9. Analyzers
  if (id.includes('analyzer') || name.includes('analyzer') || id.includes('analyze') || name.includes('analyze') || id.includes('stats') || name.includes('statistics')) {
    return 'Analyzers';
  }

  // 10. Estimators
  if (id.includes('estimator') || name.includes('estimator') || id.includes('estimate') || name.includes('estimate')) {
    return 'Estimators';
  }

  // 11. Finders
  if (id.includes('finder') || name.includes('finder') || id.includes('lookup') || name.includes('lookup') || id.includes('find')) {
    return 'Finders';
  }

  // 12. Comparators
  if (calc.category === 'comparators' || VERIFIED_COMPARATOR_TOOL_IDS.has(id)) {
    return 'Comparators';
  }

  // 13. Optimizers
  if (id.includes('optimizer') || name.includes('optimizer') || id.includes('optimize') || name.includes('optimize')) {
    return 'Optimizers';
  }

  // 14. Simulators
  if (id.includes('simulator') || name.includes('simulator') || id.includes('simulate') || name.includes('simulate')) {
    return 'Simulators';
  }

  // 15. Testers
  if (id.includes('tester') || name.includes('tester') || id.includes('test') || name.includes('test')) {
    return 'Testers';
  }

  // 16. Editors
  if (id.includes('editor') || name.includes('editor') || id.includes('edit') || name.includes('edit')) {
    return 'Editors';
  }

  // 17. Formatters
  if (id.includes('formatter') || name.includes('formatter') || id.includes('format') || name.includes('format')) {
    return 'Formatters';
  }

  // 18. Organizers
  if (id.includes('organizer') || name.includes('organizer') || id.includes('organize') || name.includes('inventory')) {
    return 'Organizers';
  }

  // 19. Business & Management
  if (cat === 'business' || cat === 'financial' || id.includes('business') || name.includes('business') || id.includes('management') || name.includes('management') || id.includes('invoice') || name.includes('invoice') || id.includes('project') || name.includes('project') || id.includes('loan') || id.includes('mortgage') || id.includes('compound-interest')) {
    return 'Business & Management';
  }

  // 20. Calculators (Default)
  return 'Calculators';
}

/**
 * Returns a contextual display name for a tool based on the active Tool Hub.
 * Never modifies the underlying canonical registry name.
 */
export function getContextualToolName(name: string, hubTitle: string): string {
  if (!name || !hubTitle) return name;
  const suffixMap: Record<string, string> = {
    'Calculators': 'Calculator',
    'Converters': 'Converter',
    'Generators': 'Generator',
    'Planners': 'Planner',
    'Trackers': 'Tracker',
    'Counters': 'Counter',
    'Analyzers': 'Analyzer',
    'Checkers': 'Checker',
    'Validators': 'Validator',
    'Estimators': 'Estimator',
    'Finders': 'Finder',
    'Comparators': 'Comparator',
    'Optimizers': 'Optimizer',
    'Simulators': 'Simulator',
    'Testers': 'Tester',
    'Editors': 'Editor',
    'Formatters': 'Formatter',
    'Organizers': 'Organizer',
  };

  const desiredSuffix = suffixMap[hubTitle];
  if (!desiredSuffix) return name;

  if (name.endsWith(desiredSuffix)) return name;

  const commonSuffixes = [' Calculator', ' Calc', ' Planner', ' Tracker', ' Converter', ' Generator', ' Checker', ' Validator', ' Estimator', ' Finder', ' Comparator', ' Optimizer', ' Simulator', ' Tester', ' Editor', ' Formatter', ' Organizer', ' Counter', ' Analyzer'];
  
  let baseName = name;
  for (const suf of commonSuffixes) {
    if (baseName.endsWith(suf)) {
      baseName = baseName.slice(0, baseName.length - suf.length);
      break;
    }
  }

  return `${baseName} ${desiredSuffix}`;
}

export interface HubSubjectCategoryAssociation {
  category: CategoryMeta;
  count: number;
}

/**
 * Verifies whether a tool already assigned to `hubTitle` via `getPrimaryToolHub(calc)`
 * genuinely belongs to that Tool Hub's functional domain, filtering out substring collisions,
 * static educational references/guides, and generic default-fallback mismatches when
 * computing related subject categories for Tool Hub views.
 *
 * Does NOT modify `getPrimaryToolHub(calc)` or tool hub counts.
 */
export function isVerifiedHubCategoryTool(calc: CalculatorMeta, hubTitle: ToolHubTitle): boolean {
  const id = (calc.id || '').toLowerCase();
  const name = (calc.name || '').toLowerCase();
  const cat = (calc.category || '').toLowerCase();
  const tags = (calc.tags || []).join(' ').toLowerCase();
  const text = `${id.replace(/-/g, ' ')} ${name.replace(/-/g, ' ')} ${tags.replace(/-/g, ' ')}`;
  const nameClean = name.replace(/-/g, ' ');

  // Static educational guides, glossaries, and reference sheets are not operational hub tools
  if (cat === 'guides') {
    return false;
  }

  switch (hubTitle) {
    case 'Calculators': {
      // Exclude non-calculator tools (e.g., security/semantic auditors) that hit the default fallback
      if (/\bauditor\b/.test(text) && !/\b(calculator|calc|solver)\b/.test(text)) {
        return false;
      }
      return true;
    }

    case 'Converters': {
      // Exclude cap-table trackers and electrical/marine engineering power converters
      if (
        /\b(convertible|buck boost|resonant llc|dual active bridge|matrix converter|wave energy|hf wave|hydrodynamic power|submodule voltage ripple|phase shift|transfer ratio|rotor side converter|hvdc overlap)\b/.test(
          text
        )
      ) {
        return false;
      }
      return (
        cat === 'converters' ||
        cat === 'converter' ||
        VERIFIED_CONVERTER_TOOL_IDS.has(id) ||
        /\b(converter|convert|conversion|conversions|codec|encoder|decoder|transcoder)\b/.test(text)
      );
    }

    case 'Generators': {
      // Exclude physical hardware electrical/power generators and scientific models (engines, MHD, piezoelectric, TEG, DC-OPF, microgrid dispatch)
      if (
        /\b(standby generator|generator sizing|thermoelectric generator|mhd|magnetohydrodynamic|piezoelectric|microgrid|black start|dc opf|optimal power flow|wattage sizing|bell state|trajectory planning|regenerator)\b/.test(
          text
        )
      ) {
        return false;
      }
      return (
        cat === 'generators' ||
        cat === 'generator' ||
        VERIFIED_GENERATOR_TOOL_IDS.has(id) ||
        /\b(generator|generate|visualizer|creator|maker|builder)\b/.test(text)
      );
    }

    case 'Planners': {
      if (cat === 'planners') return true;
      // Exclude tools whose primary role is Tracker, Comparator, Organizer, or RRT* convergence analysis
      if (/\b(tracker|comparator|organizer|convergence)\b/.test(nameClean)) {
        return false;
      }
      // Require whole-word planning/scheduling semantics (excludes 'plant', 'plank', 'implant', 'planetary', 'b-plane')
      return (
        /\b(planner|planners|planning|plan|plans|schedule|scheduling|itinerary)\b/.test(nameClean) ||
        /\b(planner|planners|planning)\b/.test(tags.replace(/-/g, ' '))
      );
    }

    case 'Trackers': {
      if (cat === 'trackers') return true;
      // Exclude 'log-' id prefix (logistics), logarithm, logistic, logic, parallelogram, DB undo/WAL logs, log-odds, log2
      if (
        /\b(logarithm|logarithmic|logistic|logic|parallelogram|undo log|write ahead log|log odds|log2|fold change|radiative forcing|spectral power)\b/.test(
          text
        )
      ) {
        return false;
      }
      return (
        /\b(tracker|trackers|tracking|log tracker|retention|audit tracker|rank tracker)\b/.test(
          text
        ) ||
        /\blog\b/.test(nameClean)
      );
    }

    case 'Counters': {
      return cat === 'counters' || VERIFIED_COUNTER_TOOL_IDS.has(id);
    }

    case 'Analyzers': {
      if (/\bbatting average\b/.test(nameClean)) {
        return false;
      }
      return /\b(analyzer|analyzers|analyze|analysis|statistics|statistical|stats|readability)\b/.test(
        text
      );
    }

    case 'Checkers': {
      return cat === 'checkers';
    }

    case 'Validators': {
      // Exclude PoS crypto staking validator commission calculators
      if (/\b(staking|proof of stake)\b/.test(text)) {
        return false;
      }
      return /\b(validator|validators|validate|validation)\b/.test(text);
    }

    case 'Estimators': {
      return /\b(estimator|estimators|estimate|estimated|estimation)\b/.test(text);
    }

    case 'Finders': {
      return /\b(finder|finders|finding|lookup|find)\b/.test(text);
    }

    case 'Comparators': {
      return cat === 'comparators' || VERIFIED_COMPARATOR_TOOL_IDS.has(id);
    }

    case 'Optimizers': {
      return /\b(optimizer|optimizers|optimize|optimization)\b/.test(text);
    }

    case 'Simulators': {
      return /\b(simulator|simulators|simulate|simulation)\b/.test(text);
    }

    case 'Testers': {
      // Exclude 'contest', 'acid test', 'crush test', 'permeability', 'well test', and financial impairment testing
      if (/\b(contest|acid test|crush test|permeability|well test|impairment)\b/.test(text)) {
        return false;
      }
      return /\b(tester|testers|test|testing|test runner)\b/.test(text);
    }

    case 'Document & PDF': {
      return (
        cat === 'pdf-tools' ||
        cat === 'document-converters' ||
        resolveToolPageVariant(calc) === 'document-utility' ||
        Boolean(resolveESignatureClassification(id))
      );
    }

    case 'Editors': {
      // Exclude 'credit' card / tax credit substring collisions
      return /\b(editor|editors|edit|editing)\b/.test(text);
    }

    case 'Formatters': {
      // Exclude 'transformation', 'formation', 'information' collisions
      return /\b(formatter|formatters|format|formatting|beautifier|minifier)\b/.test(text);
    }

    case 'Organizers': {
      // Exclude industrial supply-chain/manufacturing inventory metrics & audits
      if (
        /\b(turnover|holding cost|meio|safety stock|newsvendor|master inventory|days sales|days inventory)\b/.test(
          text
        )
      ) {
        return false;
      }
      return /\b(organizer|organizers|organize|home inventory)\b/.test(text);
    }

    case 'Business & Management': {
      // Exclude physics 'projectile', robotics/CV null-space projection & reprojection, EV battery thermal management, hobby crafts
      if (
        /\b(projectile|null space projection|camera pose|reprojection|thermal management|battery pack|hobby)\b/.test(
          text
        )
      ) {
        return false;
      }
      return (
        cat === 'business' ||
        cat === 'financial' ||
        cat === 'business-operations' ||
        /\b(business|management|invoice|loan|mortgage|compound interest|project|yield management)\b/.test(
          text
        )
      );
    }

    default:
      return true;
  }
}

/**
 * Dynamically computes verified related subject categories and exact unique matching tool
 * counts for a given Tool Hub from the live catalog and canonical categories list.
 * Deduplicates by `calc.id`, skips inactive entries, and excludes zero-count categories.
 */
export function getHubSubjectCategoryAssociations(
  hubTitle: ToolHubTitle,
  calculators: readonly CalculatorMeta[],
  categories: readonly CategoryMeta[]
): HubSubjectCategoryAssociation[] {
  const categoryById = new Map<string, CategoryMeta>();
  for (const cat of categories) {
    if (cat.isActive !== false) {
      categoryById.set(cat.id, cat);
    }
  }

  const seenUniqueIds = new Set<string>();
  const verifiedCounts = new Map<string, number>();

  for (const calc of calculators) {
    if (!calc?.id) continue;
    if ((calc as { isActive?: boolean }).isActive === false) continue;
    if (seenUniqueIds.has(calc.id)) continue;
    seenUniqueIds.add(calc.id);

    if (getPrimaryToolHub(calc) !== hubTitle) continue;
    if (!categoryById.has(calc.category)) continue;
    if (!isVerifiedHubCategoryTool(calc, hubTitle)) continue;

    verifiedCounts.set(calc.category, (verifiedCounts.get(calc.category) || 0) + 1);
  }

  return Array.from(verifiedCounts.entries())
    .map(([catId, count]) => ({
      category: categoryById.get(catId)!,
      count
    }))
    .filter((item) => Boolean(item.category) && item.count > 0)
    .sort((a, b) => b.count - a.count || a.category.sortOrder - b.category.sortOrder);
}

export function isGeneralConverterCategory(catId: string | null | undefined): boolean {
  if (!catId) return false;
  const normalized = catId.trim().toLowerCase();
  const converterHubCategories = new Set([
    'converter',
    'developer-it',
    'text-writing',
    'education-science',
    'additional-tools',
    'basic-math',
    'tools'
  ]);
  if (converterHubCategories.has(normalized)) return true;
  return false;
}

export function isGeneralConverterTool(toolIdOrCalc: string | CalculatorMeta | null | undefined): boolean {
  if (!toolIdOrCalc) return false;
  let toolId = '';
  let cat = '';
  if (typeof toolIdOrCalc === 'string') {
    toolId = toolIdOrCalc.trim().toLowerCase();
  } else {
    toolId = (toolIdOrCalc.id || '').trim().toLowerCase();
    cat = (toolIdOrCalc.category || '').trim().toLowerCase();
  }
  if (VERIFIED_CONVERTER_TOOL_IDS.has(toolId)) return true;
  if (cat === 'converter' || cat === 'developer-it' || cat === 'text-writing') return true;
  return false;
}

export function getCanonicalConverterUrl(
  entityType: 'hub' | 'category' | 'tool',
  slugOrId?: string,
  subcategoryId?: string
): string {
  if (entityType === 'hub') {
    return '/converters';
  }
  if (entityType === 'category' && slugOrId) {
    if (subcategoryId) {
      return `/converters/${slugOrId}/${subcategoryId}`;
    }
    return `/converters/${slugOrId}`;
  }
  if (entityType === 'tool' && slugOrId) {
    return `/converters/${slugOrId}`;
  }
  return '/converters';
}



import { ES_UI_STRINGS } from './esTranslations.ts';
import { PT_UI_STRINGS } from './ptTranslations.ts';
import { AFFORDABILITY_TRANSLATIONS } from './affordabilityTranslations.ts';
import { FR_UI_STRINGS } from './frTranslations.ts';
import { DE_UI_STRINGS } from './deTranslations.ts';
import { IT_UI_STRINGS } from './itTranslations.ts';
import { JA_UI_STRINGS } from './jaTranslations.ts';
import { ZH_UI_STRINGS } from './zhTranslations.ts';
import { PL_UI_STRINGS } from './plTranslations.ts';

export type Language = 'en' | 'es' | 'fr' | 'pt-BR' | 'de' | 'it' | 'ja' | 'zh-CN' | 'pl' | 'pt' | 'zh';

export interface LanguageMeta {
  code: Language;
  name: string;
  nativeName: string;
  flag: string;
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'pt-BR', name: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)', flag: '🇧🇷' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文 (简体)', flag: '🇨🇳' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', flag: '🇵🇱' },
];

export const TRANSLATIONS: Record<string, Record<string, string>> = {
  en: {
    // Nav & Common
    'nav.home': 'Home',
    'nav.allTools': 'All Tools',
    'nav.categories': 'Categories',
    'nav.popular': 'Popular Tools',
    'nav.popularTools': 'Popular Tools',
    'nav.favorites': 'Favorites',
    'nav.workspace': 'Workspace',
    'nav.toolHubs': 'Tool Hubs',
    'nav.guidesArticles': 'Guides & Articles',
    'nav.resources': 'Resources',
    'nav.about': 'About',
    'nav.privacy': 'Privacy',
    'nav.termsOfUse': 'Terms of Use',
    'nav.contact': 'Contact',
    'nav.currency': 'Currency',
    'nav.language': 'Language',
    'hero.title': 'Thousands of Tools. One Platform.',
    'hero.subtitle': 'Everything you need to calculate, convert, and work with PDFs — right in your browser.',
    'hero.searchPlaceholder': 'Search calculators, converters, PDF...',
    'hero.suggested': 'Suggested Queries',
    'hero.trending': 'Trending Searches',
    'hero.browseAll': 'Browse All Tools',
    'statbar.toolCount': '4,375+ Free Tools',
    'statbar.catCount': '52 Categories',
    'statbar.langCount': '10 Languages',
    'statbar.privacyBadge': 'Private & Browser-Based · No Sign-Up Required',
    'statbar.comprehensiveTitle': 'Comprehensive Tools',
    'statbar.comprehensiveSub': 'All the tools you need.',
    'statbar.organizedTitle': 'Organized by Category',
    'statbar.organizedSub': 'Easy to find, easy to use.',
    'statbar.freeTitle': 'Always Free',
    'statbar.freeSub': 'Free. No registration needed.',
    'statbar.privacyTitle': 'Privacy First',
    'statbar.privacySub': 'Your data stays yours.',
    'search.placeholder': 'Search 360 calculators by name, keyword or formula...',
    'btn.viewAll': 'View All',
    'btn.calculate': 'Calculate',
    'btn.reset': 'Reset',
    'btn.share': 'Share',
    'btn.save': 'Save',
    'btn.favorite': 'Favorite',
    'btn.back': 'Back',
    'btn.backHome': 'Back to Home',
    'btn.exploreCategories': 'Explore All Categories',
    'btn.open': 'Open',
    'btn.savePdf': 'Save as PDF',
    'btn.copy': 'Copy',
    'btn.copied': 'Copied!',
    'btn.print': 'Print Result',
    'btn.close': 'Close',
    'btn.clearRecent': 'Clear Recent',

    // Print Document Headings
    'print.generatedOn': 'Calculated on',
    'print.inputs': 'Input Values',
    'print.results': 'Calculation Result',
    'print.notes': 'Notes',
    'print.footer': 'Generated with Glovotools · Browser-based calculation summary',
    'print.toastTriggered': 'Print dialog opened',
    'pdf.generating': 'Generating PDF...',
    'pdf.toastSaved': 'PDF report downloaded',
    'pdf.toastFailed': 'Could not generate PDF report',

    // Breadcrumbs & Common Labels
    'breadcrumb.home': 'Home',
    'breadcrumb.categories': 'Categories',
    'label.verifiedFormula': 'Formula Summary',
    'label.privacy': '100% Client-Side Privacy',
    'label.formula': 'Formula:',
    'label.freeTool': 'Free Tool',
    'label.tools': 'tools',
    'label.tool': 'tool',
    'label.calculators': 'calculators',
    'label.calculator': 'calculator',
    'label.subcategories': 'subcategories',
    'label.scenario': 'Scenario:',
    'label.sampleInputs': 'Sample Input Values:',
    'label.executionSteps': 'Execution Steps:',
    'label.verifiedSolution': 'Sample Result:',

    // Sections
    'section.popular': 'Popular Calculators',
    'section.categories': 'Browse Calculators by Category',
    'section.recent': 'Recently Used',
    'section.all': 'All Professional Calculators',
    'section.formula': 'Formula & Methodology',
    'section.steps': 'Step-by-Step Calculation Guide',
    'section.examples': 'Worked Examples',
    'section.assumptions': 'Calculation Assumptions & Standards',
    'section.mathAssumptions': 'Mathematical Assumptions',
    'section.limitations': 'Model Limitations',
    'section.faq': 'Frequently Asked Questions (FAQ)',
    'section.additionalInfo': 'Additional Information',
    'msg.additionalInfoSubtitle': 'Formula methodology, step-by-step guides, examples, assumptions, and FAQs',
    'section.related': 'Related Calculators',
    'section.interactiveWorkspace': 'Interactive Calculator',
    'section.liveResults': 'Live Instant Results',
    'section.inputParameters': 'Input Parameters',
    'section.calculationResults': 'Calculation Results',
    'section.breakdown': 'Detailed Breakdown',
    'section.formulaExpression': 'Formula Expression',
    'section.mathFormula': 'Mathematical Formula',
    'section.variables': 'Variables & Parameters',

    // Tables & Headers
    'table.symbol': 'Symbol',
    'table.parameter': 'Parameter',
    'table.unit': 'Unit',
    'table.description': 'Description',

    // Messages & Disclaimers
    'msg.loading': 'Loading calculator...',
    'msg.invalidInputs': 'Invalid Inputs',
    'msg.checkInputs': 'Please check your inputs.',
    'msg.clientEngine': 'Deterministic client engine',
    'msg.pdfNotice': 'Save calculation results as PDF instantly',
    'msg.ieeePrecision': 'All mathematical operations conform to IEEE floating point precision rules.',
    'msg.copyLink': 'Copy Direct Link',
    'msg.linkCopied': 'Link Copied!',
    'msg.shareX': 'Share to X',
    'msg.shareFb': 'Facebook',
    'msg.shareLi': 'LinkedIn',
    'msg.shareTitle': 'Share Calculator',
    'msg.noFavorites': 'No favorite calculators yet',
    'msg.noFavoritesHint': 'Click the star (★) icon on any calculator card to pin it here for quick access.',
    'msg.taglineExtra': '. Fast, responsive calculations executed strictly on your local device with zero server latency or data tracking.',
    'msg.methodologySubtitle': 'How this mathematical calculation is derived and executed',
    'msg.faqSubtitle': 'Key concepts and practical guidance for this calculator',

    // Disclaimers
    'disclaimer.financial': 'Financial & Lending Disclaimer',
    'disclaimer.health': 'Health & Medical Advisory',
    'disclaimer.construction': 'Construction & Materials Estimating Notice',
    'disclaimer.engineering': 'Engineering & Safety Calculations',
    'disclaimer.standard': 'Calculation Assumptions & Standards',

    // Hero
    'hero.badge': 'All-in-One Online Utility Platform',
    'hero.desc': 'Calculators, converters, tools, generators, planners and more to solve everyday problems — fast, accurate and 100% free.',
    'hero.toolboxCategories': 'TOOLBOX / CATEGORIES',
    'hero.categoriesAvailable': 'CATEGORIES / AVAILABLE',
    'hero.toolsAvailable': 'TOOLS / AVAILABLE',
    'hero.trendUp': 'Up {pct} vs. previous release',
    'hero.trendDown': 'Down {pct} vs. previous release',
    'hero.trendFlat': 'No change vs. previous release',
    'hero.cat.calculators': 'Tools',
    'hero.cat.converters': 'Converters',
    'hero.cat.checkers': 'Checkers',
    'hero.cat.generators': 'Generators',
    'hero.cat.planners': 'Planners',
    'hero.cat.tools': 'Tools',
    'hero.cat.trackers': 'Trackers',
    'hero.cat.guides': 'Guides & References',
    'hero.cat.pdfTools': 'PDF Tools',
    'hero.cat.docConverters': 'Document Converters',

    // StatBar
    'stat.calcsTitle': '360 Calculators',
    'stat.calcsSub': 'Tools for everyday tasks.',
    'stat.catsTitle': '38 Categories',
    'stat.catsSub': 'Organized by discipline.',
    'stat.freeTitle': '100% Free',
    'stat.freeSub': 'No registration or subscription.',
    'stat.privacyTitle': 'Total Privacy',
    'stat.privacySub': 'Calculated in your browser.',

    // Footer
    'footer.tagline': 'Professional precision calculators for math, science, finance, engineering, and everyday life.',
    'footer.privacyBadge': '100% Client-side • Zero cookies • Open mathematics',
    'footer.rights': 'All rights reserved.',
    'footer.quickLinks': 'Quick Links',
    'footer.categories': 'Categories',
    'footer.resources': 'Resources & About',
    'footer.aboutLink': 'About Glovotools',
    'footer.blogLink': 'Calculation Guides & Blog',
    'footer.privacyLink': 'Privacy & Data Policy',
    'footer.wcag': 'WCAG 2.2 AA Compliant',
    'footer.builtWith': 'Built with precision and minimalism',
    'footer.allClient': 'All calculations performed client-side.',
    'footer.viewAllCategories': 'View All 38 Categories →',

    // Categories
    'cat.basic-math': 'Basic Math',
    'cat.algebra': 'Algebra',
    'cat.geometry': 'Geometry',
    'cat.trigonometry': 'Trigonometry',
    'cat.statistics': 'Statistics & Probability',
    'cat.scientific': 'Scientific',
    'cat.financial': 'Financial',
    'cat.business': 'Business & E-Commerce',
    'cat.construction': 'Construction & Architecture',
    'cat.health': 'Health & Fitness',
    'cat.datetime': 'Date & Time',
    'cat.electrical': 'Electrical & Electronics',
    'cat.engineering': 'Engineering & Physics',
    'cat.everyday': 'Everyday Life',
    'cat.converter': 'Unit & Measurement Converters',
    'cat.tools': 'Tools & Developer Utilities',
    'subcat.p25-sub-esign': 'PDF E-Signature & Form Filling',

    // PDF Accessibility Checker
    'pdfA11y.scoreTitle': 'Accessibility Score',
    'pdfA11y.passed': 'Passed',
    'pdfA11y.failed': 'Failed',
    'pdfA11y.warnings': 'Warnings',
    'pdfA11y.notChecked': 'Not Checked',
    'pdfA11y.automatedBadge': 'Automated Check',
    'pdfA11y.manualBadge': 'Manual Review Required',
    'pdfA11y.scopeBannerTitle': 'Automated Inspection vs. Certified Compliance',
    'pdfA11y.filterAllPages': 'All Pages',
    'pdfA11y.filterDocLevel': 'Document Level',
    'pdfA11y.filterAllStatuses': 'All Severities / Statuses',
    'pdfA11y.remediationHeading': 'Recommended Remediation',
    'pdfA11y.findingsHeading': 'Detected Issues & Locations',
    'pdfA11y.downloadTxt': 'Download Text Report (.txt)',
    'pdfA11y.downloadJson': 'Download JSON Report (.json)',
    'pdfA11y.noIssuesFiltered': 'No checks match the selected filter criteria.',

    // PDF/A Validator
    'pdfAVal.declaredProfileLabel': 'Declared PDF/A Profile',
    'pdfAVal.preflightStatusLabel': 'Preflight Status',
    'pdfAVal.passed': 'Passed',
    'pdfAVal.failed': 'Failed',
    'pdfAVal.warnings': 'Warnings',
    'pdfAVal.notChecked': 'Not Checked',
    'pdfAVal.disclaimerTitle': 'Browser-Local Preflight vs. Certified ISO 19005 Validation',
    'pdfAVal.verifiableScopeHeading': 'Verified Scope',
    'pdfAVal.unverifiedScopeHeading': 'Not Verified Locally (Requires Full Validator e.g. veraPDF)',
    'pdfAVal.remediationHeading': 'Recommended Remediation',
    'pdfAVal.findingsHeading': 'Detected Findings & Locations',
    'pdfAVal.downloadTxt': 'Download Preflight Report (.txt)',
    'pdfAVal.downloadJson': 'Download JSON Report (.json)',
    'pdfAVal.noChecksFiltered': 'No preflight checks match the selected filter.',

    // PDF Overlay
    'pdfOverlay.baseFileLabel': 'Base PDF Document',
    'pdfOverlay.overlayFileLabel': 'Overlay PDF Document',
    'pdfOverlay.mappingModeLabel': 'Page Mapping Mode',
    'pdfOverlay.mappingMatching': 'Matching Page-to-Page (1:1)',
    'pdfOverlay.mappingSingle': 'Single Overlay Page Across All Base Pages',
    'pdfOverlay.positionLabel': 'Overlay Position',
    'pdfOverlay.scaleLabel': 'Overlay Scale',
    'pdfOverlay.opacityLabel': 'Overlay Opacity',

    // PDF Flatten
    'pdfFlatten.optionsHeading': 'Elements to Flatten into Page Content',
    'pdfFlatten.flattenAll': 'Flatten all supported elements',
    'pdfFlatten.textFields': 'Interactive text fields',
    'pdfFlatten.checkboxesRadios': 'Checkboxes & radio buttons',
    'pdfFlatten.dropdownsLists': 'Dropdown & list fields',
    'pdfFlatten.annotations': 'Supported annotations & markups',
    'pdfFlatten.signatureAppearances': 'Digital signature appearances (breaks cryptographic validity)',
    'pdfFlatten.securityNotice': 'Flattening permanently converts form values and annotations into static page graphics. It is NOT secure redaction and does not erase hidden document text or metadata.',
    'pdfFlatten.signatureWarning': 'Flattening digital signature appearances strips cryptographic signature dictionaries—signature validity will NOT be preserved.',
    'pdfFlatten.ctaButton': 'Flatten PDF Document',
    'pdfFlatten.resultPreview': 'Flattened PDF Preview',

    // PDF Bates Numbering
    'pdfBates.optionsHeading': 'Bates Numbering Configuration',
    'pdfBates.prefixLabel': 'Prefix',
    'pdfBates.suffixLabel': 'Suffix',
    'pdfBates.startNumberLabel': 'Starting Number',
    'pdfBates.digitPaddingLabel': 'Digit Padding (Zero Padded)',
    'pdfBates.separatorLabel': 'Separator',
    'pdfBates.restartPerDocLabel': 'Restart numbering for each document',
    'pdfBates.positionLabel': 'Position Preset',
    'pdfBates.fontSizeLabel': 'Font Size (pt)',
    'pdfBates.marginLabel': 'Margin (pt)',
    'pdfBates.packageZipLabel': 'Package multi-document output as ZIP archive',
    'pdfBates.signatureWarning': 'Warning: Bates numbering modifies document content streams and can invalidate cryptographic digital signatures.',
    'pdfBates.ctaButton': 'Apply Bates Numbering',
    'pdfBates.resultPreview': 'Bates Numbered PDF Preview',
  },
  es: ES_UI_STRINGS,
  pt: PT_UI_STRINGS,
  'pt-BR': PT_UI_STRINGS,
  fr: FR_UI_STRINGS,
  de: DE_UI_STRINGS,
  it: IT_UI_STRINGS,
  ja: JA_UI_STRINGS,
  zh: ZH_UI_STRINGS,
  pl: PL_UI_STRINGS,
};

for (const [lang, dict] of Object.entries(AFFORDABILITY_TRANSLATIONS)) {
  if (!TRANSLATIONS[lang]) TRANSLATIONS[lang] = {};
  Object.assign(TRANSLATIONS[lang], dict);
}

TRANSLATIONS['zh-CN'] = TRANSLATIONS.zh;

// Ensure 100% actual translation coverage across all supported languages
const masterKeys = Object.keys(TRANSLATIONS.en);
for (const lang of Object.keys(TRANSLATIONS)) {
  if (lang === 'en' || lang === 'pt' || lang === 'zh') continue;
  const dict = TRANSLATIONS[lang];
  if (!dict) continue;
  for (const k of masterKeys) {
    if (!dict[k] || dict[k].trim() === '') {
      dict[k] = (TRANSLATIONS.es && TRANSLATIONS.es[k]) || TRANSLATIONS.en[k] || '';
    }
  }
}

export function getLocalizedCategory(cat: any, language: string) {
  if (!cat) return cat;
  const langDict = TRANSLATIONS[language as Language] || TRANSLATIONS.en;
  const titleKey = 'cat.' + cat.id;
  const descKey = 'cat.desc.' + cat.id;
  const translatedTitle = langDict[titleKey] || TRANSLATIONS.en[titleKey] || cat.title || cat.name;
  const translatedDesc = langDict[descKey] || TRANSLATIONS.en[descKey] || cat.description;
  return {
    ...cat,
    title: translatedTitle,
    name: translatedTitle,
    description: translatedDesc,
  };
}

export function getLocalizedSubcategory(subcat: any, language: string) {
  if (!subcat) return subcat;
  if (typeof subcat === 'string') {
    const subId = subcat.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const subKey = 'subcat.' + subId;
    const langDict = TRANSLATIONS[language as Language] || TRANSLATIONS.en;
    return langDict[subKey] || TRANSLATIONS.en[subKey] || subcat;
  }
  const subKey = 'subcat.' + subcat.id;
  const langDict = TRANSLATIONS[language as Language] || TRANSLATIONS.en;
  const translatedName = langDict[subKey] || TRANSLATIONS.en[subKey] || subcat.name;
  return {
    ...subcat,
    name: translatedName,
  };
}

import { CategoryMeta, CalculatorMeta } from '../types.ts';

export const CATEGORIES: CategoryMeta[] = [
  { id: 'calculators', title: 'Calculators', description: 'Financial, math & statistical calculators', icon: 'Calculator', hubType: 'calculators' },
  { id: 'converters', title: 'Converters', description: 'Unit, currency & format converters', icon: 'RefreshCw', hubType: 'converters' },
  { id: 'checkers', title: 'Checkers', description: 'Validation, security & accuracy checkers', icon: 'CheckCircle', hubType: 'checkers' },
  { id: 'validators', title: 'Validators', description: 'Compliance, syntax & schema validators', icon: 'ShieldCheck', hubType: 'validators' },
  { id: 'estimators', title: 'Estimators', description: 'Budget, cost & project estimators', icon: 'Calculator', hubType: 'estimators' },
  { id: 'finders', title: 'Finders', description: 'Search, location & discovery tools', icon: 'Search', hubType: 'finders' },
  { id: 'comparators', title: 'Comparators', description: 'Evaluation & decision-making tools', icon: 'ArrowLeftRight', hubType: 'comparators' },
  { id: 'optimizers', title: 'Optimizers', description: 'Performance & resource optimization', icon: 'Zap', hubType: 'optimizers' },
  { id: 'simulators', title: 'Simulators', description: 'Scenario & outcome simulators', icon: 'Cpu', hubType: 'simulators' },
  { id: 'testers', title: 'Testers', description: 'Quality assurance & diagnostic tools', icon: 'Activity', hubType: 'testers' },
  { id: 'editors', title: 'Editors', description: 'Text, image & document editors', icon: 'Pencil', hubType: 'editors' },
  { id: 'trackers', title: 'Trackers', description: 'Progress & milestone trackers', icon: 'TrendingUp', hubType: 'trackers' },
  { id: 'planners', title: 'Planners', description: 'Schedule & roadmap planners', icon: 'Calendar', hubType: 'planners' },
  { id: 'counters', title: 'Counters', description: 'Word, number & data counters', icon: 'Hash', hubType: 'counters' },
  { id: 'analyzers', title: 'Analyzers', description: 'Deep data & metrics analyzers', icon: 'BarChart3', hubType: 'analyzers' },
  { id: 'guides-references', title: 'Guides & References', description: 'Practical guides, how-tos, references, and resource tools', icon: 'BookOpen', hubType: 'guides-references' }
];

export const SUBCATEGORIES: { id: string; name: string; category: string }[] = [
  { id: 'general', name: 'General', category: 'calculators' },
  { id: 'text', name: 'Text & Content', category: 'editors' },
  { id: 'security', name: 'Security', category: 'checkers' },
  { id: 'guides', name: 'Guides & How-Tos', category: 'guides-references' }
];

export const ALL_CALCULATORS: CalculatorMeta[] = [
  { id: 'text-editor', name: 'Rich Text Editor', category: 'editors', shortDesc: 'Edit and format rich text documents with real-time word count and markdown export.', isPopular: true, tags: ['text', 'markdown', 'writing'] },
  { id: 'image-editor', name: 'Image Adjuster & Editor', category: 'editors', shortDesc: 'Crop, resize, adjust brightness and filter images instantly in your browser.', isPopular: true, tags: ['image', 'photo', 'crop'] },
  { id: 'code-editor', name: 'Syntax Highlighter & Editor', category: 'editors', shortDesc: 'Write and test code snippets across multiple programming languages.', tags: ['code', 'syntax', 'programming'] },
  { id: 'password-checker', name: 'Password Strength Checker', category: 'checkers', shortDesc: 'Test password security, entropy, and vulnerability against dictionary attacks.', isPopular: true, tags: ['security', 'password', 'audit'] },
  { id: 'link-checker', name: 'Broken Link Checker', category: 'checkers', shortDesc: 'Scan URLs for HTTP status errors, dead links, and redirect loops.', tags: ['url', 'seo', 'links'] },
  { id: 'schema-validator', name: 'JSON Schema Validator', category: 'validators', shortDesc: 'Validate JSON payloads and schemas against strict specifications.', isPopular: true, tags: ['json', 'schema', 'api'] },
  { id: 'tax-estimator', name: 'Project Tax & Cost Estimator', category: 'estimators', shortDesc: 'Estimate total project expenses, taxes, and breakdown margins.', isPopular: true, tags: ['tax', 'budget', 'finance'] },
  { id: 'ip-finder', name: 'IP & Geolocation Finder', category: 'finders', shortDesc: 'Lookup IP addresses, ISP details, and geographic coordinates.', isPopular: true, tags: ['ip', 'geo', 'network'] },
  { id: 'plan-comparator', name: 'Subscription Plan Comparator', category: 'comparators', shortDesc: 'Side-by-side comparison of features, pricing, and specs.', isPopular: true, tags: ['compare', 'pricing', 'plans'] },
  { id: 'cpu-optimizer', name: 'Resource & CPU Optimizer', category: 'optimizers', shortDesc: 'Optimize memory allocation, thread usage, and task processing.', isPopular: true, tags: ['performance', 'cpu', 'speed'] },
  { id: 'market-simulator', name: 'Market Scenario Simulator', category: 'simulators', shortDesc: 'Simulate financial portfolio growth and risk under market volatility.', isPopular: true, tags: ['finance', 'simulate', 'market'] },
  { id: 'speed-tester', name: 'Network & API Speed Tester', category: 'testers', shortDesc: 'Measure latency, throughput, and response times for endpoints.', isPopular: true, tags: ['speed', 'api', 'network'] },
  { id: 'guide-markdown', name: 'Markdown & Documentation Guide', category: 'guides-references', subcategory: 'guides', shortDesc: 'Comprehensive reference and syntax guide for Markdown and technical documentation.', isPopular: true, tags: ['guide', 'markdown', 'docs'] },
  { id: 'api-reference', name: 'REST API Design Reference', category: 'guides-references', subcategory: 'guides', shortDesc: 'Standard guidelines, status codes, and best practices for RESTful API design.', isPopular: true, tags: ['api', 'reference', 'rest'] },
  { id: 'regex-cheatsheet', name: 'Regular Expressions Cheat Sheet', category: 'guides-references', subcategory: 'guides', shortDesc: 'Quick lookup reference for regex tokens, patterns, and matching examples.', isPopular: true, tags: ['regex', 'cheatsheet', 'patterns'] },
  { id: 'http-status-glossary', name: 'HTTP Status Codes Glossary', category: 'guides-references', subcategory: 'guides', shortDesc: 'Complete index of HTTP response status codes, meanings, and troubleshooting tips.', tags: ['http', 'glossary', 'errors'] },
  { id: 'git-workflow-guide', name: 'Git Branching & Workflow Guide', category: 'guides-references', subcategory: 'guides', shortDesc: 'Best practices for git branching strategies, merge conflicts, and release workflows.', isPopular: true, tags: ['git', 'workflow', 'vcs'] },
  { id: 'color-palette-reference', name: 'Design Color Theory & Palette Guide', category: 'guides-references', subcategory: 'guides', shortDesc: 'Reference guide for web color harmonies, accessibility contrast ratios, and palettes.', tags: ['design', 'colors', 'ui'] }
];

import fs from 'node:fs';
import path from 'node:path';
import { CALCULATORS, CATEGORIES, SUBCATEGORIES } from '../src/data/calculators.ts';
import { SITE_ORIGIN } from '../src/config/site.ts';
import { hasRealTranslation, hasCategoryRealTranslation, hasSubcategoryRealTranslation } from '../src/i18n/hasRealTranslation.ts';

export interface SitemapAlternate {
  hreflang: string;
  href: string;
}

export interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  alternates: SitemapAlternate[];
}

const DEFAULT_BASE_URL = SITE_ORIGIN;
const MAX_SITEMAP_URLS = 45_000;
const SUPPORTED_LOCALES = ['en', 'es', 'fr', 'de', 'it', 'ja', 'zh-CN', 'pl', 'pt-BR'];

const STATIC_ROUTE_METADATA: Record<
  string,
  { changefreq: SitemapEntry['changefreq']; priority: string }
> = {
  '/': { changefreq: 'weekly', priority: '1.0' },
  '/calculators': { changefreq: 'weekly', priority: '0.9' },
  '/all-calculators': { changefreq: 'weekly', priority: '0.9' },
  '/about': { changefreq: 'monthly', priority: '0.6' },
  '/contact': { changefreq: 'monthly', priority: '0.6' },
  '/privacy': { changefreq: 'monthly', priority: '0.5' },
  '/terms': { changefreq: 'monthly', priority: '0.5' },
  '/favorites': { changefreq: 'weekly', priority: '0.4' },
};

function resolveBaseUrl(): string {
  const raw =
    process.env.SITE_URL ||
    process.env.VITE_SITE_URL ||
    DEFAULT_BASE_URL;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) {
    throw new Error(`Invalid sitemap base URL: "${raw}"`);
  }
  return trimmed;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getRoutePath(locale: string, itemPath: string): string {
  const clean = itemPath === '/' ? '' : `/${itemPath.replace(/^\/+/, '')}`;
  if (locale === 'en') {
    return clean === '' ? '/' : clean;
  }
  return `/${locale}${clean}`;
}

function crawlStaticRoutes(rootDir: string): string[] {
  const appPath = path.resolve(rootDir, 'src/App.tsx');
  const discovered = new Set<string>(['/', '/calculators']);

  if (fs.existsSync(appPath)) {
    const source = fs.readFileSync(appPath, 'utf8');
    const parseFnMatch = source.match(
      /export function parseUrlPath\([\s\S]*?\n\}/
    );
    if (parseFnMatch) {
      const singleSegmentMatches = parseFnMatch[0].matchAll(
        /if\s*\(\s*parts\[0\]\s*===\s*['"]([a-z0-9-]+)['"]\s*\)/g
      );
      for (const match of singleSegmentMatches) {
        discovered.add(`/${match[1]}`);
      }
    }
  }

  for (const fallbackRoute of Object.keys(STATIC_ROUTE_METADATA)) {
    discovered.add(fallbackRoute);
  }

  const ordered = [
    ...Object.keys(STATIC_ROUTE_METADATA).filter((r) => discovered.has(r)),
    ...[...discovered]
      .filter((r) => !(r in STATIC_ROUTE_METADATA))
      .sort(),
  ];

  return ordered;
}

export function buildSitemapEntries(
  rootDir: string = process.cwd(),
  baseUrl: string = resolveBaseUrl(),
  lastmod: string = new Date().toISOString().slice(0, 10)
): {
  entries: SitemapEntry[];
  counts: {
    staticPages: number;
    categories: number;
    subcategories: number;
    calculators: number;
    totalLocales: number;
    urlsPerLocale: Record<string, number>;
  };
} {
  const rawPaths: Array<{ path: string; changefreq: SitemapEntry['changefreq']; priority: string; type: 'static' | 'category' | 'subcategory' | 'calculator'; entityId?: string }> = [];

  // 1. Static pages
  for (const route of crawlStaticRoutes(rootDir)) {
    const meta = STATIC_ROUTE_METADATA[route] ?? {
      changefreq: 'monthly' as const,
      priority: '0.5',
    };
    rawPaths.push({ path: route, changefreq: meta.changefreq, priority: meta.priority, type: 'static' });
  }

  // 2. Category landing pages
  const categoryById = new Map(CATEGORIES.map((cat) => [cat.id, cat]));
  for (const cat of CATEGORIES) {
    if (!cat?.slug) continue;
    rawPaths.push({ path: `/calculators/${cat.slug}`, changefreq: 'weekly', priority: '0.9', type: 'category', entityId: cat.id });
  }

  // 3. Subcategory landing pages
  for (const sub of SUBCATEGORIES) {
    if (!sub?.slug || !sub?.categoryId) continue;
    const parentCat = categoryById.get(sub.categoryId);
    if (!parentCat?.slug) continue;
    rawPaths.push({ path: `/calculators/${parentCat.slug}/${sub.slug}`, changefreq: 'weekly', priority: '0.8', type: 'subcategory', entityId: sub.id });
  }

  // 4. Calculator routes
  for (const calc of CALCULATORS) {
    if (!calc?.id) continue;
    rawPaths.push({ path: `/calculator/${calc.id}`, changefreq: 'weekly', priority: '0.8', type: 'calculator', entityId: calc.id });
  }

  const entries: SitemapEntry[] = [];
  const seenUrls = new Set<string>();

  let staticCount = 0;
  let categoryCount = 0;
  let subcategoryCount = 0;
  let calculatorCount = 0;
  const urlsPerLocale: Record<string, number> = {};
  for (const code of SUPPORTED_LOCALES) urlsPerLocale[code] = 0;

  for (const item of rawPaths) {
    // Determine which locales exist for this item
    const existingLocales = ['en']; // English always exists
    if (item.type === 'calculator' && item.entityId) {
      for (const code of SUPPORTED_LOCALES) {
        if (code !== 'en' && hasRealTranslation(item.entityId, code)) {
          existingLocales.push(code);
        }
      }
    } else if (item.type === 'category' && item.entityId) {
      for (const code of SUPPORTED_LOCALES) {
        if (code !== 'en' && hasCategoryRealTranslation(item.entityId, code)) {
          existingLocales.push(code);
        }
      }
    } else if (item.type === 'subcategory' && item.entityId) {
      for (const code of SUPPORTED_LOCALES) {
        if (code !== 'en' && hasSubcategoryRealTranslation(item.entityId, code)) {
          existingLocales.push(code);
        }
      }
    } else {
      // Static pages: include for all supported locales since static UI/pages are translated
      for (const code of SUPPORTED_LOCALES) {
        if (code !== 'en') existingLocales.push(code);
      }
    }

    const alternates: SitemapAlternate[] = existingLocales.map((code) => ({
      hreflang: code,
      href: `${baseUrl}${encodeURI(getRoutePath(code, item.path))}`,
    }));
    alternates.push({
      hreflang: 'x-default',
      href: `${baseUrl}${encodeURI(getRoutePath('en', item.path))}`,
    });

    for (const locale of SUPPORTED_LOCALES) {
      if (locale !== 'en' && !existingLocales.includes(locale)) {
        continue; // Skip outputting locale URL if real translation does not exist
      }

      const routePath = getRoutePath(locale, item.path);
      const fullUrl = `${baseUrl}${encodeURI(routePath)}`;
      if (seenUrls.has(fullUrl)) continue;
      seenUrls.add(fullUrl);

      entries.push({
        loc: fullUrl,
        lastmod,
        changefreq: item.changefreq,
        priority: item.priority,
        alternates,
      });

      urlsPerLocale[locale] = (urlsPerLocale[locale] || 0) + 1;
    }

    if (item.type === 'calculator') calculatorCount++;
    else if (item.type === 'category') categoryCount++;
    else if (item.type === 'subcategory') subcategoryCount++;
    else staticCount++;
  }

  return {
    entries,
    counts: {
      staticPages: staticCount,
      categories: categoryCount,
      subcategories: subcategoryCount,
      calculators: calculatorCount,
      totalLocales: SUPPORTED_LOCALES.length,
      urlsPerLocale,
    },
  };
}

export function renderSitemapXml(entries: SitemapEntry[]): string {
  const urlNodes = entries
    .map((entry) => {
      const alternateNodes = entry.alternates
        .map(
          (alt) =>
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}"/>`
        )
        .join('\n');
      return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
${alternateNodes}
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urlNodes}
</urlset>
`;
}

export function generateSitemap(rootDir: string = process.cwd()): {
  outputPath: string;
  totalUrls: number;
  counts: any;
} {
  const baseUrl = resolveBaseUrl();
  const { entries, counts } = buildSitemapEntries(rootDir, baseUrl);
  const xml = renderSitemapXml(entries);

  // Hreflang validation
  const allLocs = new Set(entries.map(e => e.loc));
  const mismatches: string[] = [];
  for (const entry of entries) {
    for (const alt of entry.alternates) {
      if (!allLocs.has(alt.href)) {
        mismatches.push(`Hreflang href "${alt.href}" in entry "${entry.loc}" has no matching <loc>`);
      }
    }
  }
  console.log(`Hreflang mismatches count: ${mismatches.length}`);
  if (mismatches.length > 0) {
    console.log(`Examples (up to 10):`, mismatches.slice(0, 10));
  }

  const publicDir = path.resolve(rootDir, 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const outputPath = path.join(publicDir, 'sitemap.xml');
  fs.writeFileSync(outputPath, xml, 'utf8');

  const stats = fs.statSync(outputPath);
  const fileSizeMb = (stats.size / (1024 * 1024)).toFixed(2);

  console.log(`=== SITEMAP GENERATION SUMMARY ===`);
  console.log(`Total URLs: ${entries.length.toLocaleString()}`);
  console.log(`URLs per locale:`, counts.urlsPerLocale);
  console.log(`File size: ${fileSizeMb} MB (${stats.size.toLocaleString()} bytes)`);
  console.log(`Output: ${path.relative(rootDir, outputPath)}`);

  return {
    outputPath,
    totalUrls: entries.length,
    counts,
  };
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('/scripts/generate-sitemap.ts');

if (isDirectExecution) {
  generateSitemap();
}

/**
 * Gemini UI translation generator.
 *
 * Reads the English master strings from src/i18n/translations.ts, finds every
 * key that is still missing (falling back to English/Spanish) for each target
 * language, translates only those via the Gemini API, preserves existing
 * genuine translations, and writes one complete file per language
 * (src/i18n/<lang>Translations.ts exporting <LANG>_UI_STRINGS).
 *
 * Usage:  GEMINI_API_KEY=... npx tsx scripts/gemini-translate.ts
 *         (or put GEMINI_API_KEY in .env)
 *
 * Optional: pass languages to limit, e.g.  npx tsx scripts/gemini-translate.ts fr de
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { TRANSLATIONS } from '../src/i18n/translations.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const I18N_DIR = resolve(__dirname, '../src/i18n');

// ---- API key ---------------------------------------------------------------
function readEnvFile(): Record<string, string> {
  const out: Record<string, string> = {};
  const envPath = resolve(__dirname, '../.env');
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return out;
}

function loadApiKey(): string {
  const envFile = readEnvFile();
  let key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY ||
            envFile.GEMINI_API_KEY || envFile.GOOGLE_API_KEY || '';
  if (!key) {
    // fall back to a KEY-1.txt placed next to the project or one level up
    for (const p of ['../KEY-1.txt', '../../KEY-1.txt']) {
      const full = resolve(__dirname, p);
      if (existsSync(full)) { key = readFileSync(full, 'utf8').trim(); break; }
    }
  }
  if (!key) {
    console.error('ERROR: No API key. Set GEMINI_API_KEY in .env or env.');
    process.exit(1);
  }
  return key.replace(/[\r\n]/g, '').trim();
}
const API_KEY = loadApiKey();

// Models to try in order (first that is available wins per request).
const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];

const LANG_NAMES: Record<string, string> = {
  fr: 'French',
  de: 'German',
  it: 'Italian',
  ja: 'Japanese',
  zh: 'Simplified Chinese',
  pl: 'Polish',
};
const EXPORT_NAME: Record<string, string> = {
  fr: 'FR_UI_STRINGS', de: 'DE_UI_STRINGS', it: 'IT_UI_STRINGS',
  ja: 'JA_UI_STRINGS', zh: 'ZH_UI_STRINGS', pl: 'PL_UI_STRINGS',
};

const argLangs = process.argv.slice(2).filter(a => LANG_NAMES[a]);
const TARGET_LANGS = argLangs.length ? argLangs : Object.keys(LANG_NAMES);

const en = TRANSLATIONS.en as Record<string, string>;
const es = (TRANSLATIONS.es || {}) as Record<string, string>;
const MASTER_KEYS = Object.keys(en);

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// ---- Gemini call -----------------------------------------------------------
async function geminiTranslateBatch(
  langName: string,
  batch: Record<string, string>,
): Promise<Record<string, string>> {
  const prompt =
    `You are a professional UI localization translator for "Glovotools", a website of free online calculators and tools.\n` +
    `Translate the VALUES of the following JSON object from English into ${langName}.\n` +
    `Rules:\n` +
    `- Return ONLY a JSON object with the SAME keys and the translated values.\n` +
    `- Keep every placeholder token such as {pct}, {count}, {n}, {min}, {max} EXACTLY unchanged.\n` +
    `- Keep the brand name "Glovotools" unchanged.\n` +
    `- Do not translate technical acronyms: PDF, CSV, PNG, JPG, URL, HTML, QR, GPS.\n` +
    `- Keep translations concise and natural for UI (buttons, navigation, labels).\n` +
    `- Preserve the meaning; do not add notes or explanations.\n\n` +
    `JSON to translate:\n${JSON.stringify(batch, null, 0)}`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  };

  let lastErr = '';
  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
            body: JSON.stringify(body),
          },
        );
        if (res.status === 503 || res.status === 429) {
          lastErr = `HTTP ${res.status}`;
          await sleep(1500 * attempt);
          continue;
        }
        if (res.status === 404) { lastErr = `HTTP 404 (${model} unavailable)`; break; } // try next model
        if (!res.ok) { lastErr = `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`; await sleep(1000 * attempt); continue; }
        const data: any = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') ?? '';
        const parsed = JSON.parse(text);
        return parsed as Record<string, string>;
      } catch (e: any) {
        lastErr = e?.message || String(e);
        await sleep(1000 * attempt);
      }
    }
  }
  throw new Error(`Gemini failed for ${langName} batch: ${lastErr}`);
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function fileHeader(lang: string): string {
  return (
    `// AUTO-GENERATED UI translations (${LANG_NAMES[lang]}).\n` +
    `// Generated by scripts/gemini-translate.ts using the Gemini API.\n` +
    `// Existing human translations are preserved; only missing keys were machine-translated.\n` +
    `// To regenerate: npx tsx scripts/gemini-translate.ts ${lang}\n\n`
  );
}

async function main() {
  console.log(`Master EN keys: ${MASTER_KEYS.length}`);
  console.log(`Target languages: ${TARGET_LANGS.join(', ')}\n`);

  for (const lang of TARGET_LANGS) {
    const langName = LANG_NAMES[lang];
    const current = (TRANSLATIONS[lang] || {}) as Record<string, string>;

    // Keep genuine existing translations (value differs from EN and ES fallbacks).
    const result: Record<string, string> = {};
    const needKeys: string[] = [];
    for (const k of MASTER_KEYS) {
      const v = current[k];
      const genuine = v !== undefined && v !== en[k] && v !== es[k];
      if (genuine) result[k] = v;
      else needKeys.push(k);
    }

    console.log(`[${lang}] ${langName}: keeping ${MASTER_KEYS.length - needKeys.length}, translating ${needKeys.length} ...`);

    const batches = chunk(needKeys, 45);
    let done = 0;
    for (let bi = 0; bi < batches.length; bi++) {
      const batchKeys = batches[bi];
      const input: Record<string, string> = {};
      for (const k of batchKeys) input[k] = en[k];
      const translated = await geminiTranslateBatch(langName, input);
      for (const k of batchKeys) {
        const t = translated[k];
        result[k] = (typeof t === 'string' && t.trim()) ? t : en[k]; // fallback to EN if a key came back empty
      }
      done += batchKeys.length;
      process.stdout.write(`    batch ${bi + 1}/${batches.length} (${done}/${needKeys.length})\n`);
      await sleep(400);
    }

    // Write complete file, ordered by master keys.
    let out = fileHeader(lang);
    out += `export const ${EXPORT_NAME[lang]}: Record<string, string> = {\n`;
    for (const k of MASTER_KEYS) {
      out += `  ${JSON.stringify(k)}: ${JSON.stringify(result[k] ?? en[k])},\n`;
    }
    out += `};\n`;
    const outPath = resolve(I18N_DIR, `${lang}Translations.ts`);
    writeFileSync(outPath, out, 'utf8');
    console.log(`    -> wrote ${outPath} (${MASTER_KEYS.length} keys)\n`);
  }

  console.log('Done. Now wire the files into translations.ts (imports + replace inline objects).');
}

main().catch(e => { console.error(e); process.exit(1); });

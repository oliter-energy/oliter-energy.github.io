#!/usr/bin/env node
/**
 * SEO / GEO gate for the generated static site.
 *
 * Phase A — content checks (source of truth in src/data and src/content)
 *   - Answer-first summaries are 40–80 words
 *   - required SEO fields exist, titles/descriptions are unique across content
 *   - references (category, related products, images, PDF attachments) resolve
 *   - no leftover TBD / TODO / XXX / FIXME / lorem ipsum placeholders
 *
 * Phase B — built output checks (dist/) after `astro build`
 *   - exactly one non-empty <h1>, non-empty <title>, non-empty unique meta description
 *   - absolute <link rel="canonical"> on the configured siteUrl and matching the page URL
 *   - valid JSON-LD (and at least Organization + one page-level block on indexable pages)
 *   - sitemap.xml / robots.txt exist, sitemap lists ONLY indexable pages with lastmod
 *   - internal links, images and PDF attachments resolve (no 404s)
 *   - images declare width/height/alt; LCP images are eager with fetchpriority=high
 *   - no placeholder text left in rendered pages
 *
 * Usage:
 *   node scripts/verify-seo.mjs                 # content + dist
 *   node scripts/verify-seo.mjs --content-only  # content only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');
const ARGS = new Set(process.argv.slice(2));
const CONTENT_ONLY = ARGS.has('--content-only');

const errors = [];
const warnings = [];
const stats = {};
const err = (scope, message) => errors.push(scope ? `[${scope}] ${message}` : message);
const warn = (scope, message) => warnings.push(scope ? `[${scope}] ${message}` : message);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const readText = (abs) => fs.readFileSync(abs, 'utf8');
const readJson = (rel) => JSON.parse(readText(path.join(ROOT, rel)));
const readFrontmatter = (text) => {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const out = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value === '') continue;
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[kv[1]] = value;
  }
  return out;
};
const countWords = (text) =>
  String(text ?? '')
    .trim()
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
const isIsoDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(value));

const decodeEntities = (value) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

const parseAttrs = (tag) => {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>`]+)))?/g;
  let m;
  while ((m = re.exec(tag))) {
    const name = m[1].toLowerCase();
    if (name === 'meta' || name === 'link' || name === 'a' || name === 'img' || name === 'script' || name === 'html' || name === 'br' || name === 'input') continue;
    attrs[name] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
};
const wellFormedUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

const PLACEHOLDER_RE = /\b(?:TBD|TODO|XXX|FIXME)\b/;
const PLACEHOLDER_LOREM_RE = /lorem ipsum/i;
const findPlaceholder = (text) => {
  const value = String(text ?? '');
  const upper = value.match(PLACEHOLDER_RE);
  if (upper) return upper[0];
  const lorem = value.match(PLACEHOLDER_LOREM_RE);
  return lorem ? lorem[0] : null;
};

/* ------------------------------------------------------------------ */
/* i18n model (mirror of src/lib/i18n.ts — keep both in sync)          */
/* ------------------------------------------------------------------ */

const I18N_LOCALES = [
  { code: 'en', segment: '', htmlLang: 'en', hreflang: 'en', ogLocale: 'en_US', dir: 'ltr' },
  { code: 'es', segment: 'es', htmlLang: 'es', hreflang: 'es', ogLocale: 'es_ES', dir: 'ltr' },
  { code: 'zh-CN', segment: 'zh', htmlLang: 'zh-CN', hreflang: 'zh-Hans', ogLocale: 'zh_CN', dir: 'ltr' },
];
const TRANSLATED_LOCALE_DEFS = I18N_LOCALES.filter((l) => l.code !== 'en');
const LOCALE_BY_SEGMENT = Object.fromEntries(I18N_LOCALES.filter((l) => l.segment).map((l) => [l.segment, l]));
const LOCALE_BY_CODE = Object.fromEntries(I18N_LOCALES.map((l) => [l.code, l]));

/** Core commercial pages that exist in every active locale (same rule as isTranslatedBase in i18n.ts). */
const isTranslatedBase = (basePath) =>
  basePath === '/' ||
  ['/products/', '/solutions/', '/about/', '/contact/', '/faq/', '/privacy/'].includes(basePath) ||
  /^\/products\/category\/[a-z0-9-]+\/$/.test(basePath) ||
  /^\/products\/[a-z0-9-]+\/$/.test(basePath) ||
  /^\/solutions\/[a-z0-9-]+\/$/.test(basePath);

/** URL pathname (no trailing-slash surprises) of basePath in a locale. */
const localeUrlFor = (basePath, def) => {
  if (!def.segment) return basePath;
  return basePath === '/' ? `/${def.segment}/` : `/${def.segment}${basePath}`;
};
const slugify = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const deepLeafPaths = (value, prefix = '', acc = []) => {
  if (Array.isArray(value)) {
    if (value.length === 0 && prefix) acc.push(prefix);
    value.forEach((item, i) => {
      if (item && typeof item === 'object') deepLeafPaths(item, `${prefix}[${i}]`, acc);
      else acc.push(`${prefix}[${i}]`);
    });
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) deepLeafPaths(v, prefix ? `${prefix}.${k}` : k, acc);
  } else if (prefix) {
    acc.push(prefix);
  }
  return acc;
};
const valueAtPath = (obj, keyPath) => {
  const parts = keyPath.replace(/\[(\d+)\]/g, '.$1').split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur == null) return undefined;
    cur = cur[part];
  }
  return cur;
};
const isBlank = (v) =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);
/** Returns [{ key, path, value }] for every leaf in the reference that is missing/blank in the translation. */
const missingTranslations = (reference, translation) => {
  const out = [];
  for (const keyPath of deepLeafPaths(reference)) {
    let value;
    try {
      value = valueAtPath(translation, keyPath);
    } catch {
      value = undefined;
    }
    if (isBlank(value)) out.push({ key: keyPath, value: valueAtPath(reference, keyPath) });
  }
  return out;
};

/* ------------------------------------------------------------------ */
/* Phase A — content checks                                            */
/* ------------------------------------------------------------------ */

const site = readJson('src/data/site.json');
/** Locales this site actually publishes: `en` plus every code listed in site.json#locales. */
const SITE_LOCALE_CODES = Array.isArray(site.locales) ? site.locales.filter((c) => typeof c === 'string') : [];
const ACTIVE_LOCALES = I18N_LOCALES.filter((l) => l.code === 'en' || SITE_LOCALE_CODES.includes(l.code));
const ACTIVE_TRANSLATED_DEFS = ACTIVE_LOCALES.filter((l) => l.code !== 'en');
const MULTI_LOCALE = ACTIVE_TRANSLATED_DEFS.length > 0;
const categories = readJson('src/data/categories.json');
const faqData = readJson('src/data/faq.json');
const about = readJson('src/data/about.json');

const SITE_URL = String(site.siteUrl ?? '').replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9.-]+$/i.test(SITE_URL)) {
  err('site.json', `siteUrl must be an absolute https origin without trailing slash, got "${site.siteUrl}"`);
}
for (const key of ['brand', 'legalName', 'tagline']) {
  if (!site[key]) err('site.json', `missing "${key}"`);
}
if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(site.contact?.email ?? '')) err('site.json', 'contact.email is missing or invalid');
if (!site.forms || typeof site.forms.provider !== 'string') err('site.json', 'forms config block is missing');
else {
  const formProvider = site.forms.provider;
  const formEndpoint = String(site.forms.endpoint ?? '').trim();
  const relayEndpoint = String(site.forms.relayEndpoint ?? '').trim();
  if (!['none', 'formspree', 'webhook'].includes(formProvider)) {
    err('site.json', `forms.provider must be "none", "formspree" or "webhook" (got "${formProvider}")`);
  }
  if (formProvider !== 'none') {
    // Three accepted endpoint shapes: absolute https URL, localhost (local testing),
    // or the same-origin relay path served by server/serve.mjs (`/api/inquiry`).
    const sameOriginRelay = /^\/api\/inquiry\/?$/.test(formEndpoint);
    if (!sameOriginRelay && !/^(https:\/\/[^\s]+|http:\/\/localhost(:\d+)?\/?[^\s]*)$/i.test(formEndpoint)) {
      err('site.json', `forms.endpoint must be an absolute https:// URL, a localhost URL for testing, or "/api/inquiry" for the built-in Node relay (got "${formEndpoint}")`);
    }
    if (/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook/i.test(formEndpoint)) {
      err('site.json', 'forms.endpoint must not be a WeCom group-robot webhook URL (browsers are blocked by CORS and the key would leak). Use an external relay (Worker / Vercel function) or server/serve.mjs instead');
    }
    if (relayEndpoint) {
      if (!/^(https:\/\/[^\[\]\s]+|http:\/\/localhost(:\d+)?\/[^\s]*)$/i.test(relayEndpoint)) {
        err('site.json', `forms.relayEndpoint must be an absolute https:// URL (or a localhost URL for testing), got "${relayEndpoint}"`);
      }
      if (/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook/i.test(relayEndpoint)) {
        err('site.json', 'forms.relayEndpoint must not be a WeCom group-robot webhook URL; the key would leak to the browser');
      }
    }
    if (sameOriginRelay && formProvider !== 'webhook') {
      err('site.json', 'forms.endpoint "/api/inquiry" requires forms.provider = "webhook"');
    }
    // A same-origin /api/inquiry needs a running Node process. Static hosts
    // (GitHub Pages / Cloudflare Pages / Netlify / S3 + CDN) cannot run one,
    // but they CAN call an external relay URL via forms.relayEndpoint.
    const deployTarget = String(site.deploy?.target ?? 'static').trim();
    if (sameOriginRelay && deployTarget !== 'node' && !relayEndpoint) {
      // Non-blocking: relayEndpoint is a deploy-time value that is filled in once the
      // Vercel Worker/function URL exists. Local `npm start` and Vercel full-site
      // deployments already work with the same-origin endpoint. Static hosts fall
      // back to the email draft until relayEndpoint is configured.
      warn('site.json', 'forms.endpoint "/api/inquiry" on a static host needs forms.relayEndpoint (external https relay) before going live; until then submissions fall back to an email draft');
    }
    if (formProvider === 'formspree' && !/^https:\/\/formspree\.io\/f\//i.test(formEndpoint)) {
      warn('site.json', 'forms.provider is "formspree" but forms.endpoint does not look like https://formspree.io/f/<id>');
    }
  } else if (formEndpoint || relayEndpoint) {
    warn('site.json', 'forms.provider is "none"; forms.endpoint / forms.relayEndpoint are ignored and the form falls back to an email draft');
  }
  // Source label: a plain string for a single-language site, or a per-locale map so the
  // group card identifies which language site the lead came from (active locales must all differ).
  const sourceLabel = site.forms.sourceLabel;
  if (typeof sourceLabel === 'string') {
    if (!sourceLabel.trim()) err('site.json', 'forms.sourceLabel must not be empty');
  } else if (sourceLabel && typeof sourceLabel === 'object' && !Array.isArray(sourceLabel)) {
    const activeLocales = Array.isArray(site.locales) && site.locales.length ? site.locales : ['en'];
    const labels = [];
    for (const code of activeLocales) {
      const value = String(sourceLabel[code] ?? '').trim();
      if (!value) err('site.json', `forms.sourceLabel is missing a label for active locale "${code}"`);
      else labels.push(value);
    }
    if (new Set(labels).size !== labels.length) {
      err('site.json', `forms.sourceLabel labels must be distinct per locale so leads can be told apart (got ${labels.join(', ')})`);
    }
  } else if (sourceLabel !== undefined) {
    err('site.json', 'forms.sourceLabel must be a string or an object keyed by locale code');
  }
}

// Deployment target decides which relay shape is legal. Static hosting (GitHub Pages etc.)
// cannot run server/serve.mjs: /api/inquiry is only valid with an external relayEndpoint.
if (site.deploy !== undefined) {
  if (typeof site.deploy !== 'object' || site.deploy === null || Array.isArray(site.deploy)) {
    err('site.json', 'deploy must be an object');
  } else if (!['static', 'node'].includes(String(site.deploy.target ?? ''))) {
    err('site.json', `deploy.target must be "static" (GitHub Pages / static CDN) or "node" (server/VPS running npm start), got "${site.deploy.target}"`);
  } else if (site.deploy.target === 'node' && !fs.existsSync(path.join(ROOT, 'server', 'serve.mjs'))) {
    err('site.json', 'deploy.target is "node" but server/serve.mjs is missing');
  }
}

// Optional email link-open tracking (site.tracking). Missing block = disabled, which is valid.
if (site.tracking !== undefined) {
  if (typeof site.tracking !== 'object' || site.tracking === null || Array.isArray(site.tracking)) {
    err('site.json', 'tracking must be an object');
  } else if (site.tracking.enabled === true) {
    if (!['webhook', 'formspree'].includes(site.tracking.provider)) {
      err('site.json', `tracking.provider must be "webhook" or "formspree" when tracking is enabled (got "${site.tracking.provider}")`);
    }
    const endpoint = String(site.tracking.endpoint ?? '').trim();
    if (!/^(https:\/\/[^\s]+|http:\/\/localhost(:\d+)?\/[^\s]*)$/i.test(endpoint)) {
      err('site.json', 'tracking.endpoint must be an absolute https:// URL when tracking is enabled (http://localhost is allowed for local testing)');
    }
    if (/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook/i.test(endpoint)) {
      err('site.json', 'tracking.endpoint must not be a WeCom group-robot webhook URL (the key would leak to the browser). Use an external relay instead');
    }
    const dedupe = site.tracking.dedupeMinutes;
    if (dedupe !== undefined && (typeof dedupe !== 'number' || !Number.isFinite(dedupe) || dedupe < 0)) {
      err('site.json', 'tracking.dedupeMinutes must be a number >= 0');
    }
  } else if (site.tracking.enabled === false && String(site.tracking.endpoint ?? '').trim() !== '') {
    warn('site.json', 'tracking.enabled is false; the configured tracking.endpoint is ignored and not emitted into the site');
  }
}

// Optional web analytics (site.analytics). Missing block or provider "none" = disabled, which is valid.
const analyticsConfig = (() => {
  const a = site.analytics;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return { active: false, consentRequired: false };
  const provider = String(a.provider ?? 'none');
  const id = String(a.id ?? '').trim();
  const scriptUrl = String(a.scriptUrl ?? '').trim();
  const valid =
    provider === 'ga4'
      ? /^G-[A-Z0-9]{6,}$/i.test(id)
      : provider === 'plausible'
        ? /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(id)
        : provider === 'umami'
          ? id.length >= 8 && /^https:\/\/[^\s]+$/i.test(scriptUrl)
          : false;
  const consentRequired =
    provider === 'ga4' ? a.requireConsent !== false : provider === 'plausible' || provider === 'umami' ? a.requireConsent === true : false;
  return { active: valid, provider, id, consentRequired };
})();

if (site.analytics !== undefined) {
  const a = site.analytics;
  if (typeof a !== 'object' || a === null || Array.isArray(a)) {
    err('site.json', 'analytics must be an object');
  } else {
    const provider = String(a.provider ?? 'none');
    const id = String(a.id ?? '').trim();
    if (!['none', 'ga4', 'plausible', 'umami'].includes(provider)) {
      err('site.json', `analytics.provider must be "none", "ga4", "plausible" or "umami" (got "${provider}")`);
    } else if (provider === 'none') {
      if (id !== '') warn('site.json', 'analytics.provider is "none"; analytics.id is ignored and no analytics script is emitted');
    } else {
      if (provider === 'ga4' && !/^G-[A-Z0-9]{6,}$/i.test(id)) {
        err('site.json', `analytics.id must be a GA4 Measurement ID like "G-XXXXXXXXXX" when provider is "ga4" (got "${id}")`);
      }
      if (provider === 'plausible' && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(id)) {
        err('site.json', `analytics.id must be the site domain (e.g. "oliter-energy.github.io") when provider is "plausible" (got "${id}")`);
      }
      if (provider === 'umami') {
        if (id.length < 8) err('site.json', 'analytics.id must be the Umami website ID when provider is "umami"');
        if (!/^https:\/\/[^\s]+$/i.test(String(a.scriptUrl ?? '').trim())) {
          err('site.json', 'analytics.scriptUrl must be an absolute https:// URL when provider is "umami" (e.g. https://cloud.umami.is/script.js)');
        }
      }
      if (a.requireConsent !== undefined && typeof a.requireConsent !== 'boolean') {
        err('site.json', 'analytics.requireConsent must be a boolean');
      }
    }
  }
}

if (!Array.isArray(site.nav) || site.nav.length < 3) err('site.json', 'nav must contain at least 3 links');
if (!Array.isArray(site.footer?.columns) || site.footer.columns.length < 2) err('site.json', 'footer.columns missing');

const publicExists = (webPath) => fs.existsSync(path.join(PUBLIC, webPath.replace(/^\/+/, '')));

// Categories
const categorySlugs = new Set();
for (const c of categories) {
  const scope = `categories/${c.slug ?? '?'}`;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug ?? '')) err(scope, 'slug must be kebab-case');
  if (categorySlugs.has(c.slug)) err(scope, 'duplicate category slug');
  categorySlugs.add(c.slug);
  for (const field of ['name', 'h1', 'seoTitle', 'metaDescription', 'summary', 'image', 'imageAlt']) {
    if (!c[field]) err(scope, `missing field "${field}"`);
  }
  const words = countWords(c.summary);
  if (words < 40 || words > 80) err(scope, `summary must be 40–80 words (got ${words})`);
  if (!publicExists(c.image)) err(scope, `image not found in public/: ${c.image}`);
  if (String(c.seoTitle).length > 75) warn(scope, `seoTitle is ${String(c.seoTitle).length} chars (target <= 75)`);
  if (String(c.metaDescription).length > 175) warn(scope, `metaDescription is ${String(c.metaDescription).length} chars (target <= 175)`);
}

// Products
const productDir = path.join(ROOT, 'src/content/products');
const productFiles = fs.readdirSync(productDir).filter((f) => f.endsWith('.json'));
const products = [];
for (const file of productFiles) {
  const raw = readText(path.join(productDir, file));
  let p;
  try {
    p = JSON.parse(raw);
  } catch (e) {
    err(`products/${file}`, `invalid JSON: ${e.message}`);
    continue;
  }
  products.push(p);
  const scope = `products/${p.slug ?? file}`;
  if (`${p.slug}.json` !== file) err(scope, `file name must equal slug (${p.slug}.json)`);
  for (const field of ['title', 'slug', 'category', 'summary', 'featuredImage', 'seoTitle', 'metaDescription', 'lastmod']) {
    if (!p[field]) err(scope, `missing field "${field}"`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug ?? '')) err(scope, 'slug must be kebab-case');
  if (!categorySlugs.has(p.category)) err(scope, `unknown category "${p.category}"`);
  const words = countWords(p.summary);
  if (words < 40 || words > 80) err(scope, `summary must be 40–80 words (got ${words})`);
  if (!publicExists(p.featuredImage ?? '')) err(scope, `featuredImage not found: ${p.featuredImage}`);
  for (const g of p.gallery ?? []) if (!publicExists(g)) err(scope, `gallery image not found: ${g}`);
  for (const a of p.attachments ?? []) if (!publicExists(a.file ?? '')) err(scope, `attachment not found: ${a.file}`);
  if (!Array.isArray(p.specs) || p.specs.length < 4) err(scope, 'specs must have at least 4 rows');
  for (const s of p.specs ?? []) if (!s.label || !s.value) err(scope, 'spec row with empty label/value');
  if (!Array.isArray(p.faq) || p.faq.length < 1) err(scope, 'at least one FAQ item is required');
  for (const f of p.faq ?? []) if (!f.question || !f.answer) err(scope, 'FAQ item missing question or answer');
  if (p.published !== true) warn(scope, 'product is not published');
  if (!isIsoDate(p.lastmod)) err(scope, `lastmod must be YYYY-MM-DD (got ${p.lastmod})`);
  if (typeof p.noindex !== 'boolean') err(scope, 'noindex must be boolean');
  if (typeof p.published !== 'boolean') err(scope, 'published must be boolean');
  if (String(p.seoTitle ?? '').length > 75) warn(scope, `seoTitle is ${String(p.seoTitle).length} chars (target <= 75)`);
  const descLen = String(p.metaDescription ?? '').length;
  if (descLen < 50 || descLen > 175) err(scope, `metaDescription length ${descLen} outside 50–175`);
  else if (descLen < 120 || descLen > 165) warn(scope, `metaDescription length ${descLen} outside ideal 120–165`);
}
const productSlugs = new Set(products.map((p) => p.slug));
for (const p of products) {
  for (const rel of p.relatedProducts ?? []) {
    if (!productSlugs.has(rel)) err(`products/${p.slug}`, `relatedProducts references unknown slug "${rel}"`);
    if (rel === p.slug) err(`products/${p.slug}`, 'relatedProducts must not reference itself');
  }
  if (p.featured === true && !p.published) err(`products/${p.slug}`, 'featured product must be published');
}
for (const c of categories) {
  if (!products.some((p) => p.category === c.slug && p.published)) err(`categories/${c.slug}`, 'no published product in this category');
}

// Markdown collections
const MD_COLLECTIONS = [
  { name: 'solutions', minWords: 250, required: ['title', 'summary', 'seoTitle', 'metaDescription', 'lastmod', 'image', 'imageAlt'] },
  { name: 'compliance', minWords: 250, required: ['title', 'summary', 'seoTitle', 'metaDescription', 'lastmod', 'certificateName', 'certificateNumber', 'issuedBy', 'validFrom', 'validUntil', 'scope'] },
  { name: 'guides', minWords: 300, required: ['title', 'summary', 'seoTitle', 'metaDescription', 'lastmod', 'category', 'readingTime'] },
];
const mdEntries = {};
for (const collection of MD_COLLECTIONS) {
  const dir = path.join(ROOT, 'src/content', collection.name);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  mdEntries[collection.name] = [];
  if (files.length === 0) err(collection.name, 'no markdown entries found');
  for (const file of files) {
    const text = readText(path.join(dir, file));
    const scope = `${collection.name}/${file.replace(/\.md$/, '')}`;
    const fm = readFrontmatter(text);
    if (!fm) {
      err(scope, 'missing YAML frontmatter');
      continue;
    }
    mdEntries[collection.name].push({ slug: file.replace(/\.md$/, ''), fm, text });
    for (const field of collection.required) {
      if (!fm[field]) err(scope, `missing frontmatter field "${field}"`);
    }
    if (fm.published !== 'true') warn(scope, 'entry is not published');
    if (!isIsoDate(fm.lastmod)) err(scope, `lastmod must be YYYY-MM-DD (got ${fm.lastmod})`);
    const words = countWords(fm.summary);
    if (words < 40 || words > 80) err(scope, `summary must be 40–80 words (got ${words})`);
    const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
    const bodyWords = countWords(body.replace(/[#*|>`\-]/g, ' '));
    if (bodyWords < collection.minWords) err(scope, `body is thin: ${bodyWords} words (min ${collection.minWords})`);
    const descLen = String(fm.metaDescription ?? '').length;
    if (descLen < 50 || descLen > 175) err(scope, `metaDescription length ${descLen} outside 50–175`);
    else if (descLen < 120 || descLen > 165) warn(scope, `metaDescription length ${descLen} outside ideal 120–165`);
    if (String(fm.seoTitle ?? '').length > 75) warn(scope, `seoTitle is ${String(fm.seoTitle).length} chars (target <= 75)`);
    if (collection.name === 'solutions' && fm.image && !publicExists(fm.image)) err(scope, `image not found: ${fm.image}`);
    const attMatches = [...text.matchAll(/file:\s*"([^"]+)"/g)].map((m) => m[1]);
    for (const file_ of attMatches) if (!publicExists(file_)) err(scope, `attachment not found: ${file_}`);
  }
}

// FAQ page data
let faqCount = 0;
if (!Array.isArray(faqData) || faqData.length === 0) err('faq.json', 'expected a non-empty array of groups');
for (const group of faqData ?? []) {
  if (!group.category || !Array.isArray(group.items) || group.items.length === 0) err('faq.json', 'group needs category and at least one item');
  for (const item of group.items ?? []) {
    faqCount += 1;
    if (!item.question || !item.answer) err('faq.json', 'item missing question or answer');
    if (String(item.answer ?? '').length < 40) warn('faq.json', `short answer: "${String(item.question).slice(0, 40)}..."`);
  }
}

// About data
for (const field of ['title', 'h1', 'summary', 'seoTitle', 'metaDescription', 'lastmod', 'image', 'imageAlt']) {
  if (!about[field]) err('about.json', `missing field "${field}"`);
}
{
  const words = countWords(about.summary);
  if (words < 40 || words > 80) err('about.json', `summary must be 40–80 words (got ${words})`);
  if (!publicExists(about.image ?? '')) err('about.json', `image not found: ${about.image}`);
  if (!isIsoDate(about.lastmod)) err('about.json', 'lastmod must be YYYY-MM-DD');
}

// Unique titles & descriptions across content-driven pages
const titleSeen = new Map();
const descSeen = new Map();
const registerSeo = (scope, title, desc) => {
  if (title) {
    if (titleSeen.has(title)) err(scope, `duplicate seoTitle also used by ${titleSeen.get(title)}: "${title}"`);
    else titleSeen.set(title, scope);
  }
  if (desc) {
    if (descSeen.has(desc)) err(scope, `duplicate metaDescription also used by ${descSeen.get(desc)}`);
    else descSeen.set(desc, scope);
  }
};
for (const c of categories) registerSeo(`categories/${c.slug}`, c.seoTitle, c.metaDescription);
for (const p of products) registerSeo(`products/${p.slug}`, p.seoTitle, p.metaDescription);
for (const { name } of MD_COLLECTIONS) {
  for (const entry of mdEntries[name]) registerSeo(`${name}/${entry.slug}`, entry.fm.seoTitle, entry.fm.metaDescription);
}
registerSeo('about.json', about.seoTitle, about.metaDescription);

// Placeholder scan in source content
const listFilesRecursive = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFilesRecursive(full) : [full];
  });
const scanTargets = [
  ...productFiles.map((f) => `src/content/products/${f}`),
  ...['solutions', 'compliance', 'guides']
    .filter((name) => fs.existsSync(path.join(ROOT, 'src/content', name)))
    .flatMap((name) =>
      listFilesRecursive(path.join(ROOT, 'src/content', name))
        .filter((f) => f.endsWith('.md'))
        .map((f) => path.relative(ROOT, f).split(path.sep).join('/')),
    ),
  ...ACTIVE_TRANSLATED_DEFS.flatMap((def) => {
    const packDir = path.join(ROOT, 'src/i18n', def.code);
    if (!fs.existsSync(packDir)) return [];
    return fs
      .readdirSync(packDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => `src/i18n/${def.code}/${f}`);
  }),
  'src/data/site.json',
  'src/data/categories.json',
  'src/data/faq.json',
  'src/data/about.json',
];
for (const rel of scanTargets) {
  const text = readText(path.join(ROOT, rel));
  const hit = findPlaceholder(text);
  if (hit) err(rel, `placeholder token "${hit}" found in content`);
}

/* ------------------------------------------------------------------ */
/* Phase A (continued) — multilingual completeness                     */
/* ------------------------------------------------------------------ */

const PLACEHOLDER_KEY = /\{[a-zA-Z][a-zA-Z0-9]*\}/g;
const tokensOf = (value) => [...String(value).matchAll(PLACEHOLDER_KEY)].map((m) => m[0]).sort().join(',');
const i18nStats = { locales: 0, packs: 0, solutionTranslations: 0 };
const uiDefaults = readJson('src/data/ui-defaults.json');
const pagesDefaults = readJson('src/data/pages.json');

if (!Array.isArray(site.locales) || site.locales.length < 1) {
  err('site.json', 'site.locales must list the active locales and start with "en" (e.g. ["en"], or ["en","es"] once translated)');
} else {
  if (site.locales[0] !== 'en') err('site.json', 'site.locales must start with the default locale "en"');
  const seenLocales = new Set();
  for (const code of site.locales) {
    if (!LOCALE_BY_CODE[code]) err('site.json', `site.locales contains "${code}" which is not defined in the i18n model (src/lib/i18n.ts / verify-seo.mjs)`);
    if (seenLocales.has(code)) err('site.json', `site.locales lists "${code}" twice`);
    seenLocales.add(code);
  }
}
for (const def of TRANSLATED_LOCALE_DEFS) {
  if (fs.existsSync(path.join(ROOT, 'src/i18n', def.code)) && !SITE_LOCALE_CODES.includes(def.code)) {
    err('site.json', `translation packs exist for "${def.code}" but it is not listed in site.locales`);
  }
}
if (site.reservedLocales !== undefined) {
  if (!Array.isArray(site.reservedLocales)) err('site.json', 'site.reservedLocales must be an array');
  else {
    for (const code of site.reservedLocales) {
      if (site.locales?.includes(code)) err('site.json', `reserved locale "${code}" is also listed in site.locales`);
      if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(code)) err('site.json', `site.reservedLocales entry "${code}" is not a valid language tag`);
    }
  }
}

const MODEL_LABEL_RE = /^(51\.2V|64V|76\.8V) \d+Ah$|^OLT-\d+[CH]$/;
const UNIT_STRIP_RE = /Wh\/kg|kWh|MWh|Hz|Vac|IP\d+|mm|kg|mΩ|°C|Ah|kW|PCS|BMS|EMS|RS485|CAN|LAN|ETH|USB|LFP|UN|IEC|CE|TUV|APP|WiFi|±|≤|≥|×/g;

for (const def of ACTIVE_TRANSLATED_DEFS) {
  const locale = def.code;
  const dir = path.join(ROOT, 'src/i18n', locale);
  if (!fs.existsSync(dir)) {
    err(`i18n/${locale}`, 'translation pack directory is missing');
    continue;
  }
  i18nStats.locales += 1;
  const pack = (name) => {
    const file = path.join(dir, `${name}.json`);
    if (!fs.existsSync(file)) {
      err(`i18n/${locale}/${name}.json`, 'translation pack is missing');
      return null;
    }
    try {
      i18nStats.packs += 1;
      return JSON.parse(readText(file));
    } catch (e) {
      err(`i18n/${locale}/${name}.json`, `invalid JSON: ${e.message}`);
      return null;
    }
  };

  // ui.json — every UI string used by the templates must be translated.
  const uiPack = pack('ui');
  if (uiPack) {
    // Form option values stay English (they are submitted/parsed as stable identifiers); only labels translate.
    const missing = missingTranslations(uiDefaults, uiPack).filter((m) => !/^contact\.sourceOptions\[\d+\]\.value$/.test(m.key));
    for (const m of missing.slice(0, 15)) err(`i18n/${locale}/ui.json`, `missing UI string "${m.key}"`);
    if (missing.length > 15) err(`i18n/${locale}/ui.json`, `...and ${missing.length - 15} more missing UI strings`);
    for (const key of ['common.quickAnswer', 'common.getQuote', 'common.faqHeading', 'header.languageAria', 'footer.privacy']) {
      const enVal = valueAtPath(uiDefaults, key);
      const trVal = valueAtPath(uiPack, key);
      if (trVal && enVal && trVal === enVal) err(`i18n/${locale}/ui.json`, `"${key}" is identical to the English default`);
    }
    // Placeholder tokens ({title}, {count}, …) must survive translation.
    for (const keyPath of deepLeafPaths(uiDefaults)) {
      const enVal = valueAtPath(uiDefaults, keyPath);
      const trVal = valueAtPath(uiPack, keyPath);
      if (typeof enVal !== 'string' || typeof trVal !== 'string') continue;
      if (tokensOf(enVal) !== tokensOf(trVal)) {
        err(`i18n/${locale}/ui.json`, `placeholder mismatch at "${keyPath}" (expected ${tokensOf(enVal) || 'none'}, got ${tokensOf(trVal) || 'none'})`);
      }
    }
  }

  // pages.json — page-level copy (headings, leads, resources).
  const pagesPack = pack('pages');
  if (pagesPack) {
    // productPage.resources points at English-only guides and is intentionally emptied in translations;
    // complianceIndex / guidesIndex describe English-only sections and are not translated.
    // `ui` lives in ui.json (checked above), productPage.resources points at English-only guides,
    // usefulPages may be shorter (English-only guides/compliance are dropped), and complianceIndex /
    // guidesIndex describe English-only sections.
    const pagesMissing = missingTranslations(pagesDefaults, pagesPack).filter(
      (m) => !/^(ui\.|productPage\.resources|complianceIndex|guidesIndex|contactPage\.usefulPages)/.test(m.key),
    );
    for (const m of pagesMissing.slice(0, 15)) {
      err(`i18n/${locale}/pages.json`, `missing page copy "${m.key}"`);
    }
    const useful = pagesPack.contactPage?.usefulPages;
    if (!Array.isArray(useful) || useful.length < 2) {
      err(`i18n/${locale}/pages.json`, 'contactPage.usefulPages must keep at least 2 localized links');
    } else {
      for (const item of useful) {
        if (isBlank(item?.label) || isBlank(item?.href)) err(`i18n/${locale}/pages.json`, 'contactPage.usefulPages entry missing label or href');
      }
    }
  }

  // site.json — tagline, nav, footer columns, contact wording, address.
  const sitePack = pack('site');
  if (sitePack) {
    for (const key of ['tagline', 'nav', 'footer', 'contact', 'address']) {
      if (isBlank(sitePack[key])) err(`i18n/${locale}/site.json`, `missing "${key}"`);
    }
    if (Array.isArray(sitePack.nav)) {
      // Translations may drop links to English-only sections (compliance, guides) but must keep
      // at least 3 of the English nav destinations and translate only the visible label.
      const enNav = new Map((site.nav ?? []).map((item) => [item.href, item.label]));
      // FAQ / Contact exist in every locale even though the English header links them elsewhere.
      if (!enNav.has('/faq/')) enNav.set('/faq/', uiDefaults.nav.faq);
      if (!enNav.has('/contact/')) enNav.set('/contact/', uiDefaults.nav.contact);
      // FAQ / Contact exist in every locale even though the English header links them elsewhere.
      if (!enNav.has('/faq/')) enNav.set('/faq/', uiDefaults.nav.faq);
      if (!enNav.has('/contact/')) enNav.set('/contact/', uiDefaults.nav.contact);
      if (sitePack.nav.length < 3) err(`i18n/${locale}/site.json`, `nav needs at least 3 links (got ${sitePack.nav.length})`);
      const seenHrefs = new Set();
      sitePack.nav.forEach((item, i) => {
        if (!item?.href || !enNav.has(item.href)) {
          err(`i18n/${locale}/site.json`, `nav[${i}] href "${item?.href ?? ''}" is not one of the English nav links`);
        } else if (seenHrefs.has(item.href)) {
          err(`i18n/${locale}/site.json`, `nav[${i}] repeats href "${item.href}"`);
        } else if (isBlank(item.label) || item.label === enNav.get(item.href)) {
          err(`i18n/${locale}/site.json`, `nav[${i}] (${item.href}) label is empty or still English`);
        }
        seenHrefs.add(item?.href);
      });
    }
    const cols = sitePack.footer?.columns;
    if (!Array.isArray(cols) || cols.length < 2) err(`i18n/${locale}/site.json`, 'footer.columns must contain at least 2 translated columns');
  }

  // about.json — About page text.
  const aboutPack = pack('about');
  if (aboutPack) {
    // Structural fields (lastmod, image, order, flags) stay in the English source; only text is translated.
    const aboutTextRef = Object.fromEntries(
      Object.entries(about).filter(([k]) => !['lastmod', 'image', 'published', 'noindex', 'order'].includes(k)),
    );
    for (const m of missingTranslations(aboutTextRef, aboutPack)) err(`i18n/${locale}/about.json`, `missing "${m.key}"`);
    for (const key of ['title', 'h1', 'summary', 'seoTitle', 'metaDescription', 'imageAlt']) {
      if (aboutPack[key] === about[key]) err(`i18n/${locale}/about.json`, `"${key}" is identical to the English source`);
    }
    for (const key of ['story', 'stats', 'capabilities', 'qualityPoints', 'markets']) {
      if (Array.isArray(about[key]) && Array.isArray(aboutPack[key]) && aboutPack[key].length !== about[key].length) {
        err(`i18n/${locale}/about.json`, `"${key}" has ${aboutPack[key].length} items, English has ${about[key].length}`);
      }
    }
  }

  // faq.json — same groups and item counts as the English FAQ, every Q/A translated.
  const faqPack = pack('faq');
  if (faqPack) {
    if (!Array.isArray(faqPack) || faqPack.length !== faqData.length) {
      err(`i18n/${locale}/faq.json`, `expected ${faqData.length} FAQ groups, got ${Array.isArray(faqPack) ? faqPack.length : typeof faqPack}`);
    } else {
      faqPack.forEach((group, gi) => {
        const en = faqData[gi];
        if (!group.category || isBlank(group.category) || group.category === en.category) {
          err(`i18n/${locale}/faq.json`, `group ${gi + 1} needs a translated category`);
        }
        if (!Array.isArray(group.items) || group.items.length !== en.items.length) {
          err(`i18n/${locale}/faq.json`, `group ${gi + 1} has ${group.items?.length ?? 0} items, English has ${en.items.length}`);
          return;
        }
        group.items.forEach((item, ii) => {
          if (isBlank(item.question) || isBlank(item.answer)) err(`i18n/${locale}/faq.json`, `group ${gi + 1} item ${ii + 1} missing question/answer`);
          else if (item.question === en.items[ii].question || item.answer === en.items[ii].answer) {
            err(`i18n/${locale}/faq.json`, `group ${gi + 1} item ${ii + 1} is still English`);
          }
        });
      });
    }
  }

  // categories.json — same four category pages, keyed by slug.
  const catPack = pack('categories');
  if (catPack) {
    for (const c of categories) {
      const tr = catPack[c.slug];
      if (!tr) {
        err(`i18n/${locale}/categories.json`, `missing category translation "${c.slug}"`);
        continue;
      }
      for (const field of ['name', 'h1', 'seoTitle', 'metaDescription', 'summary', 'imageAlt']) {
        if (isBlank(tr[field])) err(`i18n/${locale}/categories.json`, `"${c.slug}" missing "${field}"`);
        else if (tr[field] === c[field]) err(`i18n/${locale}/categories.json`, `"${c.slug}.${field}" is identical to English`);
      }
      for (const field of ['intro', 'highlights']) {
        if (!Array.isArray(tr[field]) || tr[field].length < 2) err(`i18n/${locale}/categories.json`, `"${c.slug}.${field}" needs at least 2 translated items`);
      }
      if (Array.isArray(c.faq) && (!Array.isArray(tr.faq) || tr.faq.length !== c.faq.length)) {
        err(`i18n/${locale}/categories.json`, `"${c.slug}.faq" must have ${c.faq.length} translated items`);
      }
    }
  }

  // privacy.json — copy keys consumed by views/Privacy.astro.
  const privacyPack = pack('privacy');
  if (privacyPack) {
    const required = [
      'eyebrow', 'seoTitle', 'title', 'description', 'heroLead', 'lastUpdated', 'updatedLabel', 'navHome', 'breadcrumb',
      'whoHeading', 'whoText', 'collectHeading', 'collectLead', 'collectTech', 'analyticsWhat', 'collectTail',
      'cookiesHeading', 'cookiesIntro', 'cookiesTable', 'useHeading', 'useLead', 'analyticsUse', 'useTail',
      'sharingHeading', 'sharingText', 'processors', 'retentionHeading', 'retentionText', 'analyticsRetention',
      'rightsHeading', 'rightsText', 'rightsMode', 'changesHeading', 'changesText', 'contactHeading', 'contactText', 'contactNote',
    ];
    for (const key of required) if (isBlank(privacyPack[key])) err(`i18n/${locale}/privacy.json`, `missing "${key}"`);
    for (const variant of ['consent', 'direct', 'off']) {
      for (const field of ['description', 'heroLead', 'analyticsWhat', 'cookiesIntro', 'contactNote']) {
        if (isBlank(privacyPack[field]?.[variant])) err(`i18n/${locale}/privacy.json`, `"${field}.${variant}" is missing`);
      }
    }
    for (const variant of ['consent', 'direct']) {
      for (const field of ['analyticsRetention', 'rightsMode', 'analyticsUse']) {
        if (isBlank(privacyPack[field]?.[variant])) err(`i18n/${locale}/privacy.json`, `"${field}.${variant}" is missing`);
      }
    }
    for (const key of ['gaName', 'colName', 'colPurpose', 'colDuration', 'consentName']) {
      if (isBlank(privacyPack.cookiesTable?.[key])) err(`i18n/${locale}/privacy.json`, `"cookiesTable.${key}" is missing`);
    }
  }

  // products.json — items and spec dictionaries for every product.
  const prodPack = pack('products');
  if (prodPack) {
    const labels = new Set();
    const values = new Set();
    const certs = new Set();
    const atts = new Set();
    for (const p of products) {
      for (const s of p.specs ?? []) {
        labels.add(s.label);
        if (/[A-Za-z]{4,}/.test(String(s.value).replace(UNIT_STRIP_RE, ''))) values.add(s.value);
      }
      for (const c of p.certifications ?? []) certs.add(c);
      for (const a of p.attachments ?? []) atts.add(a.label);
    }
    for (const label of labels) {
      if (!MODEL_LABEL_RE.test(label) && isBlank(prodPack.specLabels?.[label])) {
        err(`i18n/${locale}/products.json`, `specLabels missing "${label}"`);
      }
    }
    for (const value of values) {
      if (isBlank(prodPack.specValues?.[value])) err(`i18n/${locale}/products.json`, `specValues missing "${value}"`);
    }
    for (const c of certs) if (isBlank(prodPack.certifications?.[c])) err(`i18n/${locale}/products.json`, `certifications missing "${c}"`);
    for (const a of atts) if (isBlank(prodPack.attachments?.[a])) err(`i18n/${locale}/products.json`, `attachments missing "${a}"`);
    for (const p of products) {
      const tr = prodPack.items?.[p.slug];
      if (!tr) {
        err(`i18n/${locale}/products.json`, `missing product translation "${p.slug}"`);
        continue;
      }
      for (const field of ['title', 'seoTitle', 'metaDescription', 'summary']) {
        if (isBlank(tr[field])) err(`i18n/${locale}/products.json`, `${p.slug}: missing "${field}"`);
        else if (tr[field] === p[field]) err(`i18n/${locale}/products.json`, `${p.slug}: "${field}" is identical to English`);
      }
      for (const field of ['highlights', 'applications']) {
        if (!Array.isArray(tr[field]) || tr[field].length !== (p[field]?.length ?? 0)) {
          err(`i18n/${locale}/products.json`, `${p.slug}: "${field}" must have ${p[field]?.length ?? 0} translated items`);
        } else if (tr[field].some((x, i) => isBlank(x) || x === p[field][i])) {
          err(`i18n/${locale}/products.json`, `${p.slug}: "${field}" contains an untranslated item`);
        }
      }
      if (!Array.isArray(tr.faq) || tr.faq.length !== (p.faq?.length ?? 0)) {
        err(`i18n/${locale}/products.json`, `${p.slug}: "faq" must have ${p.faq?.length ?? 0} translated items`);
      } else {
        tr.faq.forEach((f, i) => {
          if (isBlank(f.question) || isBlank(f.answer)) err(`i18n/${locale}/products.json`, `${p.slug}: faq[${i}] missing question/answer`);
          else if (f.question === p.faq[i].question || f.answer === p.faq[i].answer) err(`i18n/${locale}/products.json`, `${p.slug}: faq[${i}] is still English`);
        });
      }
      if (p.compare) {
        const c = tr.compare;
        if (!c || isBlank(c.heading) || c.heading === p.compare.heading) {
          err(`i18n/${locale}/products.json`, `${p.slug}: compare.heading is missing or untranslated`);
        } else if (!Array.isArray(c.columns) || c.columns.length !== p.compare.columns.length || !Array.isArray(c.rows) || c.rows.length !== p.compare.rows.length) {
          err(`i18n/${locale}/products.json`, `${p.slug}: compare must keep ${p.compare.columns.length} columns and ${p.compare.rows.length} rows`);
        } else {
          c.rows.forEach((row, i) => {
            if (isBlank(row.label) || !Array.isArray(row.values) || row.values.length !== p.compare.rows[i].values.length) {
              err(`i18n/${locale}/products.json`, `${p.slug}: compare row ${i + 1} is malformed`);
            }
          });
        }
        if (Array.isArray(c?.columns)) {
          for (const col of c.columns) {
            if (isBlank(col)) err(`i18n/${locale}/products.json`, `${p.slug}: compare column label is empty`);
          }
        }
      }
    }
  }

  // solutions/<segment>/*.md — translated Markdown with locale-aware internal links.
  const solRoot = path.join(ROOT, 'src/content/solutions');
  const enSolutions = fs.readdirSync(solRoot).filter((f) => f.endsWith('.md'));
  const solDir = path.join(solRoot, def.segment);
  for (const file of enSolutions) {
    const target = path.join(solDir, file);
    if (!fs.existsSync(target)) {
      err(`solutions/${def.segment}/${file}`, 'translated solution entry is missing');
      continue;
    }
    const enText = readText(path.join(solRoot, file));
    const trText = readText(target);
    const enFm = readFrontmatter(enText) ?? {};
    const trFm = readFrontmatter(trText);
    if (!trFm) {
      err(`solutions/${def.segment}/${file}`, 'missing YAML frontmatter');
      continue;
    }
    i18nStats.solutionTranslations += 1;
    for (const field of ['title', 'summary', 'seoTitle', 'metaDescription', 'lastmod', 'image', 'imageAlt', 'published', 'order']) {
      if (isBlank(trFm[field])) err(`solutions/${def.segment}/${file}`, `missing frontmatter field "${field}"`);
    }
    for (const field of ['title', 'summary', 'seoTitle', 'metaDescription', 'imageAlt']) {
      if (trFm[field] && trFm[field] === enFm[field]) err(`solutions/${def.segment}/${file}`, `"${field}" is identical to English`);
    }
    if (trFm.image !== enFm.image) err(`solutions/${def.segment}/${file}`, `"image" must match English (${enFm.image})`);
    if (trFm.lastmod !== enFm.lastmod) err(`solutions/${def.segment}/${file}`, `"lastmod" must match English (${enFm.lastmod})`);
    const body = trText.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
    if (body.replace(/[#*|>`\-|\s]/g, '').length < 400) err(`solutions/${def.segment}/${file}`, 'translated body looks too short');
    if ((body.match(/^##\s+/gm) ?? []).length < 3) err(`solutions/${def.segment}/${file}`, 'translated body needs at least 3 section headings');
    const linksInBody = [...body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
    if (linksInBody.length === 0) err(`solutions/${def.segment}/${file}`, 'translated body lost its internal links');
    for (const href of linksInBody) {
      if (/^\/(guides|compliance|sitemap\.xml|images|docs)\//.test(href)) continue; // English-only sections stay at the root
      if (!href.startsWith(`/${def.segment}/`)) {
        err(`solutions/${def.segment}/${file}`, `internal link "${href}" must point inside /${def.segment}/ (or be an English-only guide/compliance URL)`);
      }
    }
  }
}
/* ------------------------------------------------------------------ */
/* Content report (short-circuit if --content-only)                    */
/* ------------------------------------------------------------------ */

const contentErrorCount = errors.length;
if (CONTENT_ONLY) {
  report({ contentOnly: true });
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* Phase B — built output checks                                       */
/* ------------------------------------------------------------------ */

if (!fs.existsSync(DIST)) {
  err('dist', 'dist/ not found. Run `npm run build` before verifying the built output.');
} else {
  runDistChecks();
}

/* ------------------------------------------------------------------ */
/* Phase B implementation                                              */
/* ------------------------------------------------------------------ */

function walk(dir, predicate, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, predicate, acc);
    else if (predicate(full)) acc.push(full);
  }
  return acc;
}

function pagePathFromRel(rel) {
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return '/' + rel.slice(0, -'/index.html'.length) + '/';
  return '/' + rel;
}

/** Map a URL pathname to a file inside dist, or return null when missing. */
function resolveDistFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }
  const clean = decoded.replace(/^\/+/, '');
  const candidate = path.join(DIST, clean);
  if (decoded.endsWith('/')) {
    const indexFile = path.join(candidate, 'index.html');
    return fs.existsSync(indexFile) ? indexFile : null;
  }
  if (decoded === '') {
    const indexFile = path.join(DIST, 'index.html');
    return fs.existsSync(indexFile) ? indexFile : null;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  // Directory without trailing slash — report as missing so the trailing-slash policy is enforced.
  return null;
}

function runDistChecks() {
  const htmlFiles = walk(DIST, (f) => {
    if (!f.endsWith('.html')) return false;
    const rel = path.relative(DIST, f).split(path.sep).join('/');
    // Root-level files other than index.html / 404.html are third-party verification
    // tokens (e.g. google0123abcd.html for Search Console), not site pages.
    if (!rel.includes('/') && rel !== 'index.html' && rel !== '404.html') return false;
    return true;
  }).sort();
  if (htmlFiles.length === 0) {
    err('dist', 'no HTML files found in dist/. Did the build succeed?');
    return;
  }

  const pages = [];
  const titleMap = new Map();
  const descMap = new Map();
  let linkCount = 0;
  let imageCount = 0;
  let pdfLinkCount = 0;
  let jsonLdBlocks = 0;
  const trackingEnabled = site.tracking?.enabled === true;
  const trackingActive =
    trackingEnabled &&
    ['webhook', 'formspree'].includes(site.tracking?.provider) &&
    String(site.tracking?.endpoint ?? '').trim() !== '';
  let trackerPages = 0;
  let analyticsPages = 0;
  let switcherPages = 0;
  let secretScannedFiles = 0;

  for (const file of htmlFiles) {
    const rel = path.relative(DIST, file).split(path.sep).join('/');
    const pagePath = pagePathFromRel(rel);
    const is404 = rel === '404.html';
    const html = readText(file);
    const scope = `dist/${rel}`;

    // ---- locale of this page (path prefix decides; independent of <html lang>) ----
    const firstSeg = pagePath.split('/').filter(Boolean)[0] ?? '';
    const pageLocale = LOCALE_BY_SEGMENT[firstSeg] ?? LOCALE_BY_CODE.en;
    const basePath = pageLocale.segment
      ? pagePath === `/${pageLocale.segment}/`
        ? '/'
        : pagePath.slice(pageLocale.segment.length + 1)
      : pagePath;
    const translatedBase = !is404 && isTranslatedBase(basePath);

    // ---- security: no robot webhook / key may ever reach the public bundle ----
    if (/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook/i.test(html)) {
      err(scope, 'a WeCom group-robot webhook URL is present in the built HTML (secret leak)');
    }
    if (/[?&]key=[a-z0-9-]{16,}/i.test(html)) {
      err(scope, 'a robot key pattern (key=<token>) is present in the built HTML (secret leak)');
    }

    // ---- email link-open tracker ----
    const hasTrackerHook = html.includes('data-open-tracker');
    if (hasTrackerHook) trackerPages += 1;
    if (trackingActive && !hasTrackerHook) {
      err(scope, 'tracking is enabled in site.json but this page has no open-tracker hook');
    }
    if (!trackingEnabled && hasTrackerHook) {
      err(scope, 'tracking is disabled in site.json but this page still renders the open-tracker hook');
    }

    // ---- web analytics (GA4 / Plausible / Umami) ----
    const hasAnalyticsHook = html.includes('data-analytics');
    if (hasAnalyticsHook) analyticsPages += 1;
    if (analyticsConfig.active) {
      if (!hasAnalyticsHook) {
        err(scope, 'analytics is enabled in site.json but this page has no analytics hook');
      } else if (!html.includes(`data-id="${analyticsConfig.id}"`)) {
        err(scope, `analytics hook does not carry the configured id "${analyticsConfig.id}" (stale build?)`);
      }
      const hasBanner = /data-cookie-banner[\s=>]/.test(html); // markup attribute, not the querySelector string in the inline script
      if (analyticsConfig.consentRequired && !hasBanner) {
        err(scope, 'analytics consent is required but this page has no cookie banner');
      }
      if (!analyticsConfig.consentRequired && hasBanner) {
        err(scope, 'analytics consent is not required but this page still renders the cookie banner');
      }
      if (analyticsConfig.consentRequired && /<script\b[^>]*\bsrc=["'][^"']*googletagmanager\.com\/(gtag\/js|gtm\.js)/i.test(html)) {
        err(scope, 'GA4 script is hard-coded in the HTML even though consent is required (it must only load after the visitor accepts)');
      }
    } else if (hasAnalyticsHook) {
      err(scope, 'analytics is disabled in site.json but this page still renders an analytics hook');
    }

    // ---- enquiry form wiring (contact page must reflect site.json#forms) ----
    if (basePath === '/contact/') {
      const localeField = html.match(/<input\b[^>]*name="locale"[^>]*>/i);
      if (!localeField) err(scope, 'contact form is missing the hidden "locale" field');
      else {
        const value = parseAttrs(localeField[0]).value;
        if (value !== pageLocale.htmlLang) err(scope, `contact hidden locale="${value}" should be "${pageLocale.htmlLang}"`);
      }
      const langField = html.match(/<input\b[^>]*name="page_language"[^>]*>/i);
      if (!langField) err(scope, 'contact form is missing the hidden "page_language" field');
      else {
        const value = parseAttrs(langField[0]).value;
        if (value !== pageLocale.htmlLang) err(scope, `contact hidden page_language="${value}" should be "${pageLocale.htmlLang}"`);
      }
      const expectedSource =
        typeof site.forms.sourceLabel === 'string'
          ? site.forms.sourceLabel
          : site.forms.sourceLabel && typeof site.forms.sourceLabel === 'object'
            ? site.forms.sourceLabel[pageLocale.code]
            : '';
      if (expectedSource) {
        const sourceField = html.match(/<input\b[^>]*name="source"[^>]*>/i);
        if (!sourceField) err(scope, 'contact form is missing the hidden "source" field');
        else {
          const value = parseAttrs(sourceField[0]).value;
          if (value !== expectedSource) err(scope, `contact hidden source="${value}" should be "${expectedSource}"`);
        }
      }
      const providerMatch = html.match(/data-provider="([^"]*)"/);
      const renderedProvider = providerMatch ? providerMatch[1] : '';
      if (renderedProvider !== site.forms.provider) {
        err(scope, `contact form data-provider="${renderedProvider}" does not match site.json forms.provider="${site.forms.provider}" (stale build?)`);
      }
      if (site.forms.provider !== 'none') {
        const endpointMatch = html.match(/data-endpoint="([^"]*)"/);
        if (!endpointMatch || !endpointMatch[1].trim()) {
          err(scope, 'forms.provider is set in site.json but the contact form renders no data-endpoint');
        }
        const relayMatch = html.match(/data-relay-endpoint="([^"]*)"/);
        const renderedRelay = relayMatch ? relayMatch[1] : '';
        const expectedRelay = String(site.forms.relayEndpoint ?? '').trim();
        if (renderedRelay !== expectedRelay) {
          err(scope, `contact form data-relay-endpoint="${renderedRelay}" does not match site.json forms.relayEndpoint="${expectedRelay}" (stale build?)`);
        }
      }
    }

    // ---- head ----
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : '';

    const metas = [];
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) metas.push(parseAttrs(m[0]));
    const descMetas = metas.filter((a) => (a.name ?? '').toLowerCase() === 'description');
    const desc = descMetas.length ? decodeEntities(descMetas[0].content ?? '').trim() : '';
    const robots = metas.find((a) => (a.name ?? '').toLowerCase() === 'robots');
    const noindex = robots ? /noindex/i.test(robots.content ?? '') : false;
    const ogImage = metas.find((a) => (a.property ?? '').toLowerCase() === 'og:image');

    const links = [];
    for (const m of html.matchAll(/<link\b[^>]*>/gi)) links.push(parseAttrs(m[0]));
    const canonicals = links.filter((a) => (a.rel ?? '').toLowerCase().split(/\s+/).includes('canonical'));

    // ---- h1 ----
    const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
    const h1CountRaw = (html.match(/<h1[\s>]/gi) ?? []).length;
    const h1Text = h1Matches[0] ? decodeEntities(h1Matches[0][1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : '';
    if (h1CountRaw !== 1) err(scope, `expected exactly one <h1>, found ${h1CountRaw}`);
    else if (!h1Text) err(scope, '<h1> is empty');

    // ---- title / description ----
    if (!title) err(scope, '<title> is empty or missing');
    if (title.length > 75) warn(scope, `<title> is ${title.length} chars`);
    if (!desc) err(scope, '<meta name="description"> is empty or missing');
    if (descMetas.length > 1) err(scope, `multiple meta description tags (${descMetas.length})`);
    if (desc.length > 180) warn(scope, `meta description is ${desc.length} chars`);
    if (desc && !noindex) {
      if (descMap.has(desc)) err(scope, `meta description duplicates ${descMap.get(desc)}`);
      else descMap.set(desc, scope);
    }
    if (title && !noindex) {
      if (titleMap.has(title)) err(scope, `<title> duplicates ${titleMap.get(title)}`);
      else titleMap.set(title, scope);
    }

    // ---- canonical ----
    if (!is404) {
      if (canonicals.length !== 1) {
        err(scope, `expected exactly one canonical link, found ${canonicals.length}`);
      } else {
        const href = canonicals[0].href ?? '';
        const expected = SITE_URL + pagePath;
        if (!wellFormedUrl(href) || !href.startsWith(SITE_URL + '/')) {
          err(scope, `canonical must be absolute on ${SITE_URL}: got "${href}"`);
        } else if (href !== expected) {
          err(scope, `canonical "${href}" does not match page URL "${expected}"`);
        }
      }
    }

    // ---- html lang / dir, hreflang alternates, og:locale ----
    if (!is404) {
      const htmlTag = (html.match(/<html\b[^>]*>/i) ?? [''])[0];
      const htmlAttrs = parseAttrs(htmlTag);
      if ((htmlAttrs.lang ?? '') !== pageLocale.htmlLang) {
        err(scope, `<html lang> must be "${pageLocale.htmlLang}" for this URL, got "${htmlAttrs.lang ?? ''}"`);
      }
      if ((htmlAttrs.dir ?? '') !== pageLocale.dir) {
        err(scope, `<html dir> must be "${pageLocale.dir}" for this URL, got "${htmlAttrs.dir ?? ''}"`);
      }
      const altLinks = links.filter((a) => (a.rel ?? '').toLowerCase().split(/\s+/).includes('alternate') && a.hreflang);
      const actualAlts = new Map();
      for (const a of altLinks) {
        if (actualAlts.has(a.hreflang)) err(scope, `duplicate hreflang="${a.hreflang}" alternate link`);
        actualAlts.set(a.hreflang, a.href ?? '');
      }
      const expectedAlts = new Map();
      if (translatedBase && MULTI_LOCALE) {
        for (const def of ACTIVE_LOCALES) {
          expectedAlts.set(def.hreflang, SITE_URL + localeUrlFor(basePath, def));
        }
        expectedAlts.set('x-default', SITE_URL + basePath);
      } else {
        expectedAlts.set(pageLocale.hreflang, SITE_URL + pagePath);
        expectedAlts.set('x-default', SITE_URL + pagePath);
      }
      for (const [hreflang, href] of expectedAlts) {
        if (!actualAlts.has(hreflang)) err(scope, `missing hreflang="${hreflang}" alternate (expected ${href})`);
        else if (actualAlts.get(hreflang) !== href) err(scope, `hreflang="${hreflang}" points to "${actualAlts.get(hreflang)}", expected "${href}"`);
      }
      for (const hreflang of actualAlts.keys()) {
        if (!expectedAlts.has(hreflang)) {
          err(scope, `unexpected hreflang="${hreflang}" alternate on ${translatedBase ? 'this core page' : 'an English-only page'}`);
        }
      }
      const ogLocales = metas.filter((a) => (a.property ?? '') === 'og:locale').map((a) => a.content ?? '');
      if (ogLocales.length !== 1 || ogLocales[0] !== pageLocale.ogLocale) {
        err(scope, `og:locale must be a single "${pageLocale.ogLocale}", got ${JSON.stringify(ogLocales)}`);
      }
      const ogAltActual = metas
        .filter((a) => (a.property ?? '') === 'og:locale:alternate')
        .map((a) => a.content ?? '')
        .sort();
      const ogAltExpected = (translatedBase && MULTI_LOCALE ? ACTIVE_LOCALES.filter((d) => d.code !== pageLocale.code).map((d) => d.ogLocale) : []).sort();
      if (JSON.stringify(ogAltActual) !== JSON.stringify(ogAltExpected)) {
        err(scope, `og:locale:alternate must be ${JSON.stringify(ogAltExpected)}, got ${JSON.stringify(ogAltActual)}`);
      }
    }

    // ---- robots / noindex ----
    if (noindex && !is404 && !site.demoMode) {
      // indexable-by-default pages should not silently be noindex; only explicit content noindex is expected
      const plannedNoindex = basePath !== pagePath ? false : [...products].some((p) => p.noindex && pagePath === `/products/${p.slug}/`);
      if (!plannedNoindex) warn(scope, 'page is marked noindex');
    }

    // ---- og:image ----
    if (ogImage && !(ogImage.content ?? '').startsWith(SITE_URL + '/')) {
      err(scope, `og:image must be an absolute URL on ${SITE_URL}: got "${ogImage.content}"`);
    }

    // ---- JSON-LD ----
    const jsonLdTypes = [];
    const jsonLdLanguages = [];
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const attrs = parseAttrs('<script ' + m[1] + '>');
      if ((attrs.type ?? '').toLowerCase() !== 'application/ld+json') continue;
      const body = m[2].trim();
      if (!body) {
        err(scope, 'empty JSON-LD block');
        continue;
      }
      try {
        const parsed = JSON.parse(body);
        jsonLdBlocks += 1;
        const list = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of list) {
          const t = item?.['@type'];
          if (typeof t === 'string') jsonLdTypes.push(t);
          else if (Array.isArray(t)) jsonLdTypes.push(...t);
          if (item && typeof item === 'object' && typeof item.inLanguage === 'string') jsonLdLanguages.push(item.inLanguage);
        }
      } catch (e) {
        err(scope, `invalid JSON-LD: ${e.message}`);
      }
    }
    if (!is404) {
      if (jsonLdBlocks === 0 || !jsonLdTypes.includes('Organization')) err(scope, 'missing Organization JSON-LD');
      if (jsonLdTypes.length < 2) err(scope, 'expected at least one page-level JSON-LD entity besides Organization');
      if (!noindex && !/index,\s*follow/.test(robots?.content ?? '')) warn(scope, 'robots meta does not explicitly allow indexing');
      // Structured data must declare the page language: translated pages need at least one
      // block carrying their htmlLang; every declared inLanguage must match the page locale.
      if (pageLocale.code !== 'en' && jsonLdBlocks > 0 && !jsonLdLanguages.includes(pageLocale.htmlLang)) {
        err(scope, `JSON-LD is missing inLanguage="${pageLocale.htmlLang}" on a translated page`);
      }
      for (const declared of jsonLdLanguages) {
        if (declared !== pageLocale.htmlLang) {
          err(scope, `JSON-LD inLanguage="${declared}" does not match <html lang="${pageLocale.htmlLang}">`);
        }
      }
    }

    // ---- visible text placeholders ----
    const visible = decodeEntities(
      html
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<[^>]+>/g, ' '),
    )
      .replace(/\s+/g, ' ')
      .trim();
    const placeholder = findPlaceholder(visible);
    if (placeholder) {
      const idx = Math.max(0, visible.indexOf(placeholder));
      const snippet = visible.slice(Math.max(0, idx - 40), idx + 50);
      err(scope, `placeholder text "${placeholder}" rendered in page: ...${snippet}...`);
    }

    // ---- anchors: internal links + PDFs + language switcher ----
    const switchCounts = new Map();
    let switcherLinks = 0;
    for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
      const attrs = parseAttrs(m[0]);
      const href = (attrs.href ?? '').trim();
      if (!href) continue;
      if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) continue;
      if (href.startsWith('#')) continue;

      const isSwitch = 'data-locale-switch' in attrs;
      if (isSwitch) {
        const targetCode = attrs['data-locale-switch'];
        const targetDef = LOCALE_BY_CODE[targetCode];
        switcherLinks += 1;
        switchCounts.set(targetCode, (switchCounts.get(targetCode) ?? 0) + 1);
        if (!targetDef) {
          err(scope, `language switcher has unknown locale "${targetCode}"`);
        } else {
          const expectedSwitch = translatedBase ? localeUrlFor(basePath, targetDef) : targetDef.code === 'en' ? '/' : `/${targetDef.segment}/`;
          if (href !== expectedSwitch) {
            err(scope, `language switcher (${targetCode}) points to "${href}", expected "${expectedSwitch}"`);
          }
          if ((attrs.hreflang ?? '') !== targetDef.hreflang) {
            err(scope, `language switcher (${targetCode}) hreflang should be "${targetDef.hreflang}", got "${attrs.hreflang ?? ''}"`);
          }
        }
        continue; // switcher links intentionally cross locales and are verified above
      }

      let urlPath;
      if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
        if (!href.startsWith(SITE_URL + '/')) continue; // external link — not checked offline
        try {
          const u = new URL(href);
          urlPath = u.pathname;
        } catch {
          err(scope, `malformed internal link: ${href}`);
          continue;
        }
      } else {
        try {
          const u = new URL(href, 'https://internal.invalid' + pagePath);
          urlPath = u.pathname;
        } catch {
          err(scope, `malformed link: ${href}`);
          continue;
        }
      }

      // Locale discipline: a translated page must not leak into the default (or another)
      // locale for core pages that exist under a prefix. English-only sections (guides,
      // compliance, PDFs, sitemap.xml) stay un-prefixed and are allowed from any locale.
      {
        const seg = urlPath.split('/').filter(Boolean)[0] ?? '';
        const pathLocale = LOCALE_BY_SEGMENT[seg] ?? LOCALE_BY_CODE.en;
        const targetBase = pathLocale.segment
          ? urlPath === `/${pathLocale.segment}/`
            ? '/'
            : urlPath.slice(pathLocale.segment.length + 1)
          : urlPath;
        if (pageLocale.code !== 'en') {
          if (pathLocale.code !== pageLocale.code && isTranslatedBase(targetBase)) {
            err(scope, `link "${href}" leaves the ${pageLocale.code} locale for a page that exists in ${pathLocale.code} (use the locale-prefixed URL or the language switcher)`);
          }
        } else if (pathLocale.code !== 'en' && !is404) {
          err(scope, `English page links to "${href}" which belongs to the ${pathLocale.code} locale`);
        }
      }

      linkCount += 1;
      const hasExtension = /\.[a-z0-9]{2,5}$/i.test(urlPath);
      if (!hasExtension && !urlPath.endsWith('/')) {
        err(scope, `internal link missing trailing slash: ${href}`);
      }
      const target = resolveDistFile(urlPath);
      if (!target) {
        err(scope, `broken internal link: ${href}`);
      }
      if (/\.pdf$/i.test(urlPath)) {
        pdfLinkCount += 1;
        if (target && fs.statSync(target).size < 500) err(scope, `PDF attachment looks empty: ${href}`);
      }
    }

    if (!is404) {
      if (switcherLinks > 0) switcherPages += 1;
      if (MULTI_LOCALE) {
        for (const def of ACTIVE_LOCALES) {
          if (!switchCounts.get(def.code)) {
            err(scope, `language switcher is missing a link to "${def.label}" (${def.code})`);
          }
        }
      } else if (switcherLinks > 0) {
        err(scope, 'single-locale site must not render language switcher links');
      }
    }

    // ---- images ----
    for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
      const attrs = parseAttrs(m[0]);
      imageCount += 1;
      const src = (attrs.src ?? '').trim();
      const label = src || '(no src)';
      if (!('alt' in attrs) || attrs.alt === undefined) err(scope, `image missing alt attribute: ${label}`);
      if (!attrs.width || !/^\d+$/.test(attrs.width) || Number(attrs.width) <= 0) err(scope, `image missing numeric width: ${label}`);
      if (!attrs.height || !/^\d+$/.test(attrs.height) || Number(attrs.height) <= 0) err(scope, `image missing numeric height: ${label}`);
      if (!src) {
        err(scope, 'image with empty src');
        continue;
      }
      if (/^data:/i.test(src)) continue;
      if (/^https?:\/\//i.test(src)) {
        warn(scope, `external image not verified offline: ${src}`);
        continue;
      }
      let imgPath;
      try {
        imgPath = new URL(src, 'https://internal.invalid' + pagePath).pathname;
      } catch {
        err(scope, `malformed image src: ${src}`);
        continue;
      }
      if (!resolveDistFile(imgPath)) err(scope, `broken image: ${src}`);
      if ('data-lcp' in attrs) {
        if ((attrs.fetchpriority ?? '') !== 'high') err(scope, `LCP image must set fetchpriority="high": ${src}`);
        if ((attrs.loading ?? '') === 'lazy') err(scope, `LCP image must not be lazy-loaded: ${src}`);
      }
    }

    pages.push({ rel, pagePath, is404, noindex, title, desc, jsonLdTypes });
  }

  // ---- sitemap.xml ----
  const sitemapFile = path.join(DIST, 'sitemap.xml');
  if (!fs.existsSync(sitemapFile)) {
    err('sitemap.xml', 'file not found in dist/');
  } else {
    const xml = readText(sitemapFile);
    if (!/<urlset\b/i.test(xml)) err('sitemap.xml', 'missing <urlset> root element');
    const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
    if (blocks.length === 0) err('sitemap.xml', 'contains no <url> entries');
    const sitemapPaths = new Set();
    const sitemapAlternates = new Map();
    for (const block of blocks) {
      const loc = (block.match(/<loc>\s*([^<]+?)\s*<\/loc>/) ?? [])[1];
      const lastmod = (block.match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/) ?? [])[1];
      if (!loc) {
        err('sitemap.xml', '<url> without <loc>');
        continue;
      }
      if (!loc.startsWith(SITE_URL + '/')) err('sitemap.xml', `<loc> must be on ${SITE_URL}: ${loc}`);
      if (!lastmod || !isIsoDate(lastmod)) err('sitemap.xml', `<url> without valid <lastmod>: ${loc}`);
      let pathname;
      try {
        pathname = new URL(loc).pathname;
      } catch {
        err('sitemap.xml', `invalid <loc>: ${loc}`);
        continue;
      }
      if (sitemapPaths.has(pathname)) err('sitemap.xml', `duplicate <loc>: ${loc}`);
      sitemapPaths.add(pathname);
      const page = pages.find((p) => p.pagePath === pathname);
      if (!page) err('sitemap.xml', `lists a URL that was not built: ${loc}`);
      else if (page.noindex) err('sitemap.xml', `noindex page must not be listed: ${loc}`);
      if (pathname === '/404/' || pathname === '/404.html') err('sitemap.xml', '404 page must not be listed');

      // hreflang alternates declared inside the sitemap entry
      const altTags = [...block.matchAll(/<xhtml:link\b[^>]*>/g)].map((m) => parseAttrs(m[0]));
      const altActual = new Map();
      for (const a of altTags) {
        if (!a.hreflang || !a.href) {
          err('sitemap.xml', `malformed xhtml:link alternate for ${loc}`);
          continue;
        }
        if (altActual.has(a.hreflang)) err('sitemap.xml', `duplicate xhtml:link hreflang="${a.hreflang}" for ${loc}`);
        altActual.set(a.hreflang, a.href);
      }
      const firstSeg = pathname.split('/').filter(Boolean)[0] ?? '';
      const locDef = LOCALE_BY_SEGMENT[firstSeg] ?? LOCALE_BY_CODE.en;
      const locBase = locDef.segment ? (pathname === `/${locDef.segment}/` ? '/' : pathname.slice(locDef.segment.length + 1)) : pathname;
      const expectedAlt = new Map();
      if (isTranslatedBase(locBase) && MULTI_LOCALE) {
        for (const def of ACTIVE_LOCALES) expectedAlt.set(def.hreflang, SITE_URL + localeUrlFor(locBase, def));
        expectedAlt.set('x-default', SITE_URL + locBase);
      }
      for (const [hreflang, href] of expectedAlt) {
        if (!altActual.has(hreflang)) err('sitemap.xml', `${pathname}: missing xhtml:link hreflang="${hreflang}"`);
        else if (altActual.get(hreflang) !== href) err('sitemap.xml', `${pathname}: xhtml:link hreflang="${hreflang}" points to "${altActual.get(hreflang)}", expected "${href}"`);
      }
      for (const hreflang of altActual.keys()) {
        if (!expectedAlt.has(hreflang)) err('sitemap.xml', `${pathname}: xhtml:link hreflang="${hreflang}" listed on a page that has no translation set`);
      }
      sitemapAlternates.set(pathname, { altActual, expectedAlt });
    }
    // hreflang sets must be reciprocal and every alternate must itself be in the sitemap.
    for (const [pathname, { altActual }] of sitemapAlternates) {
      for (const href of altActual.values()) {
        let targetPath;
        try {
          targetPath = new URL(href).pathname;
        } catch {
          err('sitemap.xml', `${pathname}: invalid xhtml:link href "${href}"`);
          continue;
        }
        if (!sitemapPaths.has(targetPath)) err('sitemap.xml', `${pathname}: alternate "${href}" is not listed in the sitemap`);
        else if (targetPath !== pathname) {
          const target = sitemapAlternates.get(targetPath);
          if (!target || JSON.stringify([...target.altActual.entries()].sort()) !== JSON.stringify([...altActual.entries()].sort())) {
            err('sitemap.xml', `${pathname}: alternate set is not reciprocal with ${targetPath}`);
          }
        }
      }
    }
    // Every indexable page must be in the sitemap; noindex pages must not be.
    for (const page of pages) {
      if (page.is404 || page.noindex) {
        if (sitemapPaths.has(page.pagePath)) err('sitemap.xml', `noindex/error page present: ${page.pagePath}`);
      } else if (!sitemapPaths.has(page.pagePath)) {
        err('sitemap.xml', `indexable page missing from sitemap: ${page.pagePath}`);
      }
    }
  }

  // ---- llms.txt / llms-full.txt (root + one pair per active translated locale) ----
  const llmsRoot = path.join(DIST, 'llms.txt');
  const llmsFullRoot = path.join(DIST, 'llms-full.txt');
  if (!fs.existsSync(llmsRoot)) err('llms.txt', 'file not found in dist/');
  else {
    const txt = readText(llmsRoot);
    if (!txt.startsWith('# ')) err('llms.txt', 'must start with a Markdown H1');
    if (!txt.includes(`${SITE_URL}/llms-full.txt`)) err('llms.txt', `missing link to ${SITE_URL}/llms-full.txt`);
    for (const def of ACTIVE_LOCALES.filter((l) => l.segment)) {
      const locUrl = `${SITE_URL}/${def.segment}/llms.txt`;
      if (!txt.includes(locUrl)) err('llms.txt', `missing link to localized LLM index ${locUrl}`);
    }
  }
  if (!fs.existsSync(llmsFullRoot)) err('llms-full.txt', 'file not found in dist/');
  for (const def of ACTIVE_LOCALES.filter((l) => l.segment)) {
    for (const name of ['llms.txt', 'llms-full.txt']) {
      const scope = `${def.segment}/${name}`;
      const file = path.join(DIST, def.segment, name);
      if (!fs.existsSync(file)) {
        err(scope, 'file not found in dist/ (run npm run llms)');
        continue;
      }
      const txt = readText(file);
      if (txt.trim().length < 200) err(scope, 'looks empty');
      if (!txt.includes(`${SITE_URL}/${def.segment}/`)) {
        err(scope, `does not reference localized URLs under ${SITE_URL}/${def.segment}/`);
      }
    }
  }

  // ---- robots.txt ----
  const robotsFile = path.join(DIST, 'robots.txt');
  if (!fs.existsSync(robotsFile)) {
    err('robots.txt', 'file not found in dist/');
  } else {
    const txt = readText(robotsFile);
    if (!/User-agent:\s*\*/i.test(txt)) err('robots.txt', 'missing "User-agent: *"');
    if (!txt.includes(`Sitemap: ${SITE_URL}/sitemap.xml`)) err('robots.txt', `missing "Sitemap: ${SITE_URL}/sitemap.xml"`);
    if (/^\s*Disallow:\s*\/\s*$/im.test(txt)) err('robots.txt', 'contains "Disallow: /" which blocks the whole site');
  }

  // ---- security: dist/ must never contain env files or secret material ----
  const distFiles = walk(DIST, () => true);
  for (const file of distFiles) {
    const rel = path.relative(DIST, file).split(path.sep).join('/');
    if (/(^|\/)\.env(\.[A-Za-z0-9_-]+)?$/.test(rel)) {
      err(`dist/${rel}`, 'environment file leaked into the public build output');
    }
    if (/\.(mjs|js|json|html|css|txt|xml)$/i.test(rel)) {
      const text = readText(file);
      secretScannedFiles += 1;
      if (/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook/i.test(text) || /[?&]key=[a-z0-9-]{16,}/i.test(text)) {
        err(`dist/${rel}`, 'WeCom robot webhook URL or key leaked into the public build output');
      }
    }
  }
  // .env must be ignored, .env.example must stay committable as documentation.
  const gitignorePath = path.join(ROOT, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const gitignore = readText(gitignorePath);
    if (!/^\.env$/im.test(gitignore)) err('.gitignore', 'missing ".env" ignore rule (the robot key must not be committed)');
    if (!/^!\.env\.example$/im.test(gitignore)) warn('.gitignore', 'missing "!.env.example" exception (documentation template should be committed)');
  } else {
    // Some CI/build environments (e.g. Vercel) do not ship dotfiles such as
    // .gitignore. Secret safety is already enforced by the dist/ leak scan
    // above, so do not fail the build solely because this file is absent.
    warn('.gitignore', 'not present in this build environment; secret safety is enforced by the dist/ leak scan');
  }

  // ---- summary counters ----
  stats.pages = pages.length;
  stats.indexable = pages.filter((p) => !p.noindex && !p.is404).length;
  stats.jsonLd = jsonLdBlocks;
  stats.links = linkCount;
  stats.pdfLinks = pdfLinkCount;
  stats.images = imageCount;
  stats.trackerPages = trackerPages;
  stats.analyticsPages = analyticsPages;
  stats.switcherPages = switcherPages;
  stats.securityFiles = secretScannedFiles;
  stats.faqItems = faqCount;
  stats.products = products.length;
  stats.solutions = mdEntries.solutions.length;
  stats.compliance = mdEntries.compliance.length;
  stats.guides = mdEntries.guides.length;
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function report({ contentOnly = false } = {}) {
  const scopeLabel = contentOnly ? 'Content checks only' : 'Content + dist';
  console.log('');
  console.log('SEO / GEO verification');
  console.log(`  mode: ${scopeLabel}`);
  if (!contentOnly && stats.pages) {
    console.log(`  pages built: ${stats.pages} (${stats.indexable} indexable)`);
    console.log(`  JSON-LD blocks parsed: ${stats.jsonLd}`);
    console.log(`  internal links checked: ${stats.links} (PDF links: ${stats.pdfLinks})`);
    console.log(`  images checked: ${stats.images}`);
    console.log(`  secret-leak scan: ${stats.securityFiles} built files (no robot URL / key / .env allowed)`);
    if (site.tracking?.enabled === true) {
      console.log(`  email link-open tracker: ${stats.trackerPages} pages (provider: ${site.tracking.provider})`);
    }
    if (analyticsConfig.active) {
      console.log(
        `  web analytics: ${stats.analyticsPages} pages (provider: ${analyticsConfig.provider}, id: ${analyticsConfig.id}, consent: ${analyticsConfig.consentRequired ? 'required — cookie banner' : 'not required'})`,
      );
    }
    console.log(
      `  languages: ${ACTIVE_LOCALES.map((l) => (l.segment ? `${l.code} -> /${l.segment}/` : `${l.code} -> /`)).join(', ')}${MULTI_LOCALE ? '' : ' (single-locale)'} | pages with language switcher: ${stats.switcherPages}`,
    );
    if (site.forms?.provider && site.forms.provider !== 'none') {
      let endpointHost = String(site.forms.relayEndpoint || site.forms.endpoint || '');
      try {
        endpointHost = new URL(endpointHost).host;
      } catch {
        /* keep raw value */
      }
      console.log(`  enquiry form delivery: ${site.forms.provider} -> ${endpointHost || '(no endpoint)'}`);
    }
  }
  console.log(`  content: ${products.length} products, ${mdEntries.solutions.length} solutions, ${mdEntries.compliance.length} compliance records, ${mdEntries.guides.length} guides, ${faqCount} FAQ items`);
  console.log(
    `  translations: ${i18nStats.locales} locales, ${i18nStats.packs} packs, ${i18nStats.solutionTranslations} solution documents`,
  );

  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings.slice(0, 25)) console.log(`  - ${w}`);
    if (warnings.length > 25) console.log(`  ... and ${warnings.length - 25} more`);
  }
  if (errors.length) {
    console.log(`\nErrors (${errors.length}):`);
    for (const e of errors) console.log(`  x ${e}`);
    console.log('\nRESULT: FAILED');
  } else {
    console.log('\nRESULT: PASSED — no SEO/GEO gate violations found.');
  }
  console.log('');
}

report();
if (errors.length) {
  process.exitCode = 1;
}

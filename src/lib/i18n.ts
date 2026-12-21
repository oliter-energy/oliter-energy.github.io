import pages from '@/data/pages.json';
import defaults from '@/data/ui-defaults.json';
import site from '@/data/site.json';
import aboutData from '@/data/about.json';
import faqData from '@/data/faq.json';
import { absUrl, normalizePath } from '@/lib/seo';
import type { UiCopy } from '@/lib/ui';

/**
 * Public-site locales.
 *  - `en` is the default locale and is served from the root (no prefix).
 *  - Every other locale is served from `/<segment>/…` (e.g. `es` -> `/es/…`,
 *    `zh-CN` -> `/zh/…`: short directory, full language tag in `hreflang`/`lang`).
 * Adding a locale = add its entry to `LOCALE_DEFS` (plus the `Locale` union) and create
 * `src/i18n/<code>/*.json`; routing, hreflang, the switcher and the copy loader all derive
 * from `LOCALE_DEFS` (and the gate mirrors it in `scripts/verify-seo.mjs`).
 */
export type Locale = 'en' | 'es' | 'zh-CN';

export interface LocaleDef {
  code: Locale;
  /** First path segment ('' for the default English locale). */
  segment: string;
  htmlLang: string;
  /** Value used in hreflang links (zh-Hans for Simplified Chinese). */
  hreflang: string;
  ogLocale: string;
  /** Name shown in the language switcher, in the language itself. */
  label: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LOCALE_DEFS: LocaleDef[] = [
  { code: 'en', segment: '', htmlLang: 'en', hreflang: 'en', ogLocale: 'en_US', label: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'es', segment: 'es', htmlLang: 'es', hreflang: 'es', ogLocale: 'es_ES', label: 'Español', shortLabel: 'ES', dir: 'ltr' },
  { code: 'zh-CN', segment: 'zh', htmlLang: 'zh-CN', hreflang: 'zh-Hans', ogLocale: 'zh_CN', label: '简体中文', shortLabel: '中文', dir: 'ltr' },
];

/** Locales switched on in site.json#locales (the default `en` is always published). */
const SITE_LOCALES: string[] = Array.isArray((site as { locales?: unknown }).locales)
  ? ((site as { locales: string[] }).locales)
  : ['en'];

/**
 * Locale definitions this site actually publishes. Add a locale to LOCALE_DEFS, list its
 * code in site.json#locales and provide `src/i18n/<code>/*.json`; nothing else is needed.
 */
export const ACTIVE_LOCALE_DEFS: LocaleDef[] = LOCALE_DEFS.filter(
  (d) => d.code === 'en' || SITE_LOCALES.includes(d.code),
);

/** Locales that have translated pages in the current batch (used by getStaticPaths). */
export const TRANSLATED_LOCALES: Locale[] = ACTIVE_LOCALE_DEFS.filter((d) => d.code !== 'en').map((d) => d.code);

const SEGMENT_TO_LOCALE: Record<string, Locale> = Object.fromEntries(
  LOCALE_DEFS.filter((d) => d.segment).map((d) => [d.segment.toLowerCase(), d.code]),
);
const SEGMENT_RE = new RegExp(`^/(${LOCALE_DEFS.map((d) => d.segment).filter(Boolean).join('|')})(?=/|$)`, 'i');

export function localeDef(code: Locale): LocaleDef {
  return LOCALE_DEFS.find((d) => d.code === code) ?? LOCALE_DEFS[0];
}

export function normalizeLocale(value: string | undefined | null): Locale {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return 'en';
  const def = LOCALE_DEFS.find(
    (d) =>
      d.code.toLowerCase() === v ||
      d.htmlLang.toLowerCase() === v ||
      d.hreflang.toLowerCase() === v ||
      (d.segment && d.segment.toLowerCase() === v),
  );
  return def?.code ?? 'en';
}

/** Resolve a first path segment (e.g. "es", "zh") to a locale. */
export function localeFromSegment(segment: string | undefined | null): Locale | undefined {
  if (!segment) return undefined;
  return SEGMENT_TO_LOCALE[segment.toLowerCase()];
}

/** Locale of a pathname ("/zh/products/" -> "zh-CN", "/products/" -> "en"). */
export function localeFromPath(pathname: string): Locale {
  const first = pathname.split('/').filter(Boolean)[0] ?? '';
  return SEGMENT_TO_LOCALE[first.toLowerCase()] ?? 'en';
}

/** Remove the locale prefix from a pathname ("/es/products/" -> "/products/"). */
export function stripLocale(pathname: string): string {
  const m = pathname.match(SEGMENT_RE);
  if (!m) return pathname || '/';
  const rest = pathname.slice(m[0].length);
  return rest === '' ? '/' : rest.startsWith('/') ? rest : '/' + rest;
}

/**
 * Prefix an internal site path with the locale segment.
 * External URLs, anchors, mailto:/tel: and files are left untouched.
 */
export function localePath(path: string, locale: Locale = 'en'): string {
  if (!path) return path;
  if (/^(https?:|mailto:|tel:|javascript:|data:|\/\/)/i.test(path)) return path;
  const hashIndex = path.indexOf('#');
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  if (withoutHash.startsWith('#')) return path;
  const queryIndex = withoutHash.indexOf('?');
  const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : '';
  const rawPath = (queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash) || '/';
  const isFile = /\.[a-z0-9]{2,5}$/i.test(rawPath.split('/').pop() ?? '');
  const normalized = isFile ? (rawPath.startsWith('/') ? rawPath : '/' + rawPath) : normalizePath(rawPath);
  if (locale === 'en') return normalized + query + hash;
  // English-only sections (guides, compliance records) have no localized copies and keep their root URL.
  if (/^\/(guides|compliance)(\/|$)/.test(normalized)) return normalized + query + hash;
  const seg = localeDef(locale).segment;
  return `/${seg}${normalized}` + query + hash;
}

/**
 * Whether a locale-independent base path is part of the translated core page set
 * (home, products, categories, product pages, solutions, about, contact, faq, privacy).
 * Guides and compliance stay English-only in this batch, so they never advertise
 * hreflang alternates and keep a single canonical URL.
 */
export function isTranslatedBase(basePath: string): boolean {
  const p = normalizePath(basePath);
  if (
    p === '/' ||
    p === '/products/' ||
    p === '/solutions/' ||
    p === '/about/' ||
    p === '/contact/' ||
    p === '/faq/' ||
    p === '/privacy/'
  ) {
    return true;
  }
  return /^\/products\/category\/[a-z0-9-]+\/$/.test(p) || /^\/solutions\/[a-z0-9-]+\/$/.test(p) || /^\/products\/[a-z0-9-]+\/$/.test(p);
}

/** Locale-aware date formatting without relying on the build machine's locale data. */
const DATE_MONTHS: Record<Locale, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  'zh-CN': ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
};

export function formatLocaleDate(d: Date | string, locale: Locale = 'en'): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const day = date.getUTCDate();
  if (locale === 'zh-CN') return `${y}年${m + 1}月${day}日`;
  const months = DATE_MONTHS[locale] ?? DATE_MONTHS.en;
  // English puts the month first; the other locales use day-month-year.
  return locale === 'en' ? `${months[m]} ${day}, ${y}` : `${day} ${months[m]} ${y}`;
}

export interface AlternateLink {
  hreflang: string;
  href: string;
  code: Locale;
  label: string;
}

/**
 * hreflang alternates for a page that exists in every active locale.
 * `basePath` is the English (unprefixed) path, e.g. "/products/".
 */
export function translatedAlternates(basePath: string): AlternateLink[] {
  const base = normalizePath(basePath);
  return [
    ...ACTIVE_LOCALE_DEFS.map((d) => ({
      hreflang: d.hreflang,
      href: absUrl(localePath(base, d.code)),
      code: d.code,
      label: d.label,
    })),
    { hreflang: 'x-default', href: absUrl(base), code: 'en' as Locale, label: 'English' },
  ];
}

/** Language switcher targets for the current pathname (locale-agnostic base path). */
export function switchLinks(pathname: string): { code: Locale; label: string; shortLabel: string; hreflang: string; htmlLang: string; href: string; current: boolean }[] {
  const base = stripLocale(pathname);
  const current = localeFromPath(pathname);
  return ACTIVE_LOCALE_DEFS.map((d) => ({
    code: d.code,
    label: d.label,
    shortLabel: d.shortLabel,
    hreflang: d.hreflang,
    htmlLang: d.htmlLang,
    href: localePath(base, d.code),
    current: d.code === current,
  }));
}

/* ---------------------------------- copy ---------------------------------- */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function deepMerge<T>(base: T, override: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return (override === undefined ? base : override) as T;
  }
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    out[key] = key in base ? deepMerge((base as Record<string, unknown>)[key], value) : value;
  }
  return out as T;
}

const EN_UI: UiCopy = deepMerge(defaults, (pages as { ui?: unknown }).ui) as UiCopy;

/**
 * Translation packs live in `src/i18n/<locale>/<pack>.json`. They are discovered at build
 * time with a glob so a new locale only needs its directory, not edits to this file.
 */
type PackName = 'ui' | 'pages' | 'site' | 'about' | 'faq' | 'privacy';
const PACKS: Record<PackName, Record<string, unknown>> = {
  ui: import.meta.glob('../i18n/*/ui.json', { eager: true, import: 'default' }) as Record<string, unknown>,
  pages: import.meta.glob('../i18n/*/pages.json', { eager: true, import: 'default' }) as Record<string, unknown>,
  site: import.meta.glob('../i18n/*/site.json', { eager: true, import: 'default' }) as Record<string, unknown>,
  about: import.meta.glob('../i18n/*/about.json', { eager: true, import: 'default' }) as Record<string, unknown>,
  faq: import.meta.glob('../i18n/*/faq.json', { eager: true, import: 'default' }) as Record<string, unknown>,
  privacy: import.meta.glob('../i18n/*/privacy.json', { eager: true, import: 'default' }) as Record<string, unknown>,
};

/** Override pack for a locale (`undefined` for English or a missing pack). */
function localePack<T = Record<string, any>>(name: PackName, locale: Locale): T | undefined {
  if (locale === 'en') return undefined;
  return PACKS[name][`../i18n/${locale}/${name}.json`] as T | undefined;
}

/** UI strings (labels, buttons, form copy) for a locale; untranslated leaves fall back to English. */
export function getUi(locale: Locale = 'en'): UiCopy {
  if (locale === 'en') return EN_UI;
  return deepMerge(EN_UI, localePack('ui', locale) ?? {}) as UiCopy;
}

export type PageCopy = typeof pages;

/** Page-level copy blocks (home, productsIndex, faqPage, contactPage …) for a locale. */
export function getCopy(locale: Locale = 'en'): PageCopy {
  if (locale === 'en') return pages;
  return deepMerge(pages, localePack('pages', locale) ?? {}) as PageCopy;
}

/** Site chrome strings (nav, footer, contact hours, country name) for a locale. */
export function getSite(locale: Locale = 'en') {
  if (locale === 'en') return site;
  const o = localePack('site', locale) ?? {};
  return {
    ...site,
    tagline: o.tagline ?? site.tagline,
    nav: o.nav ?? site.nav,
    footer: o.footer ?? site.footer,
    contact: { ...site.contact, ...(o.contact ?? {}) },
    address: { ...site.address, ...(o.address ?? {}) },
    heroImage: { ...site.heroImage, ...(o.heroImage ?? {}) },
    ogImage: { ...site.ogImage, ...(o.ogImage ?? {}) },
  } as typeof site;
}

/** About page data merged over the English base (structure, image paths, hrefs stay English). */
export function getAbout(locale: Locale = 'en') {
  if (locale === 'en') return aboutData;
  return deepMerge(aboutData, localePack('about', locale) ?? {});
}

export interface FaqGroup {
  category: string;
  items: { question: string; answer: string }[];
}
/** FAQ groups for a locale (English base when a translation is missing). */
export function getFaq(locale: Locale = 'en'): FaqGroup[] {
  if (locale === 'en') return faqData as FaqGroup[];
  const raw = localePack('faq', locale);
  return Array.isArray(raw) && raw.length > 0 ? (raw as FaqGroup[]) : (faqData as FaqGroup[]);
}

export function getPrivacyCopy(locale: Locale = 'en'): Record<string, any> {
  return (locale === 'en' ? {} : (localePack('privacy', locale) ?? {})) as Record<string, any>;
}

import { getCollection, type CollectionEntry } from 'astro:content';
import categoriesData from '@/data/categories.json';
import { localeDef, type Locale } from '@/lib/i18n';

export type ProductEntry = CollectionEntry<'products'>;
export type SolutionEntry = CollectionEntry<'solutions'>;
export type ComplianceEntry = CollectionEntry<'compliance'>;
export type GuideEntry = CollectionEntry<'guides'>;

export interface Category {
  slug: string;
  name: string;
  h1: string;
  seoTitle: string;
  metaDescription: string;
  summary: string;
  intro: string[];
  highlights: string[];
  image: string;
  imageAlt: string;
  order: number;
  /** Optional FAQ block rendered on the category page and exposed as FAQPage JSON-LD. */
  faq?: { question: string; answer: string }[];
  /** Optional ISO date (YYYY-MM-DD) used for the WebPage JSON-LD dateModified. */
  lastmod?: string;
}

export const categories: Category[] = [...(categoriesData as Category[])].sort(
  (a, b) => a.order - b.order,
);

const CATEGORY_PACKS = import.meta.glob('../i18n/*/categories.json', {
  eager: true,
  import: 'default',
}) as Record<string, Record<string, Partial<Category>>>;

const categoryPack = (locale: Locale): Record<string, Partial<Category>> =>
  CATEGORY_PACKS[`../i18n/${locale}/categories.json`] ?? {};

/** Categories for a locale: translated text fields merged over the English structure by slug. */
export function getCategories(locale: Locale = 'en'): Category[] {
  if (locale === 'en') return categories;
  const pack = categoryPack(locale);
  return categories.map((c) => ({ ...c, ...(pack[c.slug] ?? {}) }));
}

function byOrder<T extends { data: { order: number; title: string } }>(entries: T[]): T[] {
  return [...entries].sort(
    (a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title),
  );
}

interface ProductPack {
  specLabels?: Record<string, string>;
  specValues?: Record<string, string>;
  certifications?: Record<string, string>;
  attachments?: Record<string, string>;
  items?: Record<string, Record<string, unknown>>;
}

const PRODUCT_PACKS = import.meta.glob('../i18n/*/products.json', {
  eager: true,
  import: 'default',
}) as Record<string, ProductPack>;

const productPack = (locale: Locale): ProductPack =>
  PRODUCT_PACKS[`../i18n/${locale}/products.json`] ?? {};

/**
 * Merge a translated product text pack over the English entry.
 * Structural fields (slug, category, images, attachment files, spec order, numeric spec values,
 * order, featured, lastmod, published) always come from the English source so the data can never
 * drift between languages. Labels and human-readable text (title, summary, FAQ, compare table,
 * spec labels, textual spec values such as "Prismatic LFP cell") are replaced when translated.
 */
export function localizeProduct(entry: ProductEntry, locale: Locale): ProductEntry {
  if (locale === 'en') return entry;
  const pack = productPack(locale);
  const tr = (pack.items?.[entry.data.slug] ?? {}) as Record<string, any>;
  const d = entry.data;
  const pick = <K extends string>(key: K, fallback: any) => (tr[key] !== undefined ? tr[key] : fallback);
  const data = {
    ...d,
    title: pick('title', d.title),
    seoTitle: pick('seoTitle', d.seoTitle),
    metaDescription: pick('metaDescription', d.metaDescription),
    summary: pick('summary', d.summary),
    highlights: pick('highlights', d.highlights),
    applications: pick('applications', d.applications),
    faq: pick('faq', d.faq),
    ...(tr.compare !== undefined ? { compare: tr.compare } : d.compare !== undefined ? { compare: d.compare } : {}),
    specs: d.specs.map((s) => ({
      label: pack.specLabels?.[s.label] ?? s.label,
      value: pack.specValues?.[s.value] ?? s.value,
    })),
    certifications: d.certifications.map((c) => pack.certifications?.[c] ?? c),
    attachments: d.attachments.map((a) => ({ ...a, label: pack.attachments?.[a.label] ?? a.label })),
  };
  return { ...entry, data } as ProductEntry;
}

export async function getProducts(locale: Locale = 'en'): Promise<ProductEntry[]> {
  const entries = await getCollection('products', (e) => e.data.published);
  return byOrder(entries).map((entry) => localizeProduct(entry, locale));
}

export async function getFeaturedProducts(locale: Locale = 'en'): Promise<ProductEntry[]> {
  return (await getProducts(locale)).filter((p) => p.data.featured);
}

/** Solution entries for a locale (English at the collection root, translations under `/<segment>/`). */
export async function getSolutions(locale: Locale = 'en'): Promise<SolutionEntry[]> {
  const entries = await getCollection('solutions', (e) => e.data.published);
  const segment = localeDef(locale).segment;
  const filtered =
    locale === 'en'
      ? entries.filter((e) => !e.id.includes('/'))
      : entries.filter((e) => e.id.startsWith(`${segment}/`));
  return byOrder(filtered);
}

/** Base slug of a solution entry ("zh/solar-storage-microgrids" -> "solar-storage-microgrids"). */
export function solutionSlug(entry: SolutionEntry): string {
  return entry.id.split('/').pop() ?? entry.id;
}

export async function getCompliance(): Promise<ComplianceEntry[]> {
  const entries = await getCollection('compliance', (e) => e.data.published);
  return byOrder(entries);
}

export async function getGuides(): Promise<GuideEntry[]> {
  const entries = await getCollection('guides', (e) => e.data.published);
  return byOrder(entries);
}

export function getCategory(slug: string, locale: Locale = 'en'): Category | undefined {
  return getCategories(locale).find((c) => c.slug === slug);
}

export function productsInCategory(products: ProductEntry[], categorySlug: string): ProductEntry[] {
  return products.filter((p) => p.data.category === categorySlug);
}

export function pickProducts(products: ProductEntry[], slugs: string[]): ProductEntry[] {
  return slugs
    .map((slug) => products.find((p) => p.data.slug === slug))
    .filter((p): p is ProductEntry => Boolean(p));
}

export function findProduct(products: ProductEntry[], slug: string): ProductEntry | undefined {
  return products.find((p) => p.data.slug === slug);
}

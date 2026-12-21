import { getCollection, type CollectionEntry } from 'astro:content';
import categoriesData from '@/data/categories.json';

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

function byOrder<T extends { data: { order: number; title: string } }>(entries: T[]): T[] {
  return [...entries].sort(
    (a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title),
  );
}

export async function getProducts(): Promise<ProductEntry[]> {
  const entries = await getCollection('products', (e) => e.data.published);
  return byOrder(entries);
}

export async function getFeaturedProducts(): Promise<ProductEntry[]> {
  return (await getProducts()).filter((p) => p.data.featured);
}

export async function getSolutions(): Promise<SolutionEntry[]> {
  const entries = await getCollection('solutions', (e) => e.data.published);
  return byOrder(entries);
}

export async function getCompliance(): Promise<ComplianceEntry[]> {
  const entries = await getCollection('compliance', (e) => e.data.published);
  return byOrder(entries);
}

export async function getGuides(): Promise<GuideEntry[]> {
  const entries = await getCollection('guides', (e) => e.data.published);
  return byOrder(entries);
}

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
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

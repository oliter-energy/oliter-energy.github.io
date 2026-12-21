import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * SEO fields shared by every collection. Every page built from these
 * collections must declare its own title, description, indexability and
 * last-modified date so the sitemap and canonical logic stay deterministic.
 */
const seoFields = {
  seoTitle: z.string().min(10).max(75),
  metaDescription: z.string().min(50).max(175),
  canonicalUrl: z.string().url().optional(),
  noindex: z.boolean().default(false),
  lastmod: z.coerce.date(),
  published: z.boolean().default(false),
};

const faqItem = z.object({
  question: z.string().min(5),
  answer: z.string().min(10),
});

const attachment = z.object({
  label: z.string(),
  file: z.string().startsWith('/'),
});

const products = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/products' }),
  schema: z.object({
    title: z.string(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    category: z.string(),
    /** 40–80 word Answer-first summary, rendered above the fold and in Product JSON-LD. */
    summary: z.string(),
    featuredImage: z.string().startsWith('/'),
    gallery: z.array(z.string().startsWith('/')).default([]),
    certifications: z.array(z.string()).default([]),
    attachments: z.array(attachment).default([]),
    /** Dynamic specification rows. The industry-neutral replacement for fixed columns. */
    specs: z.array(z.object({ label: z.string(), value: z.string() })).min(1),
    highlights: z.array(z.string()).default([]),
    applications: z.array(z.string()).default([]),
    relatedProducts: z.array(z.string()).default([]),
    faq: z.array(faqItem).default([]),
    /** Optional comparison table rendered under the specification table (same product family). */
    compare: z
      .object({
        heading: z.string().min(10),
        columns: z.array(z.string()).min(2).max(4),
        rows: z.array(z.object({ label: z.string(), values: z.array(z.string()).min(2) })).min(2),
      })
      .optional(),
    order: z.number().default(100),
    featured: z.boolean().default(false),
    ...seoFields,
  }),
});

const solutions = defineCollection({
  // Root files are English; translated copies live in language folders (e.g. solutions/zh/*.md).
  loader: glob({ pattern: '**/*.md', base: './src/content/solutions' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number().default(100),
    image: z.string().startsWith('/'),
    imageAlt: z.string(),
    industries: z.array(z.string()).default([]),
    recommendedProducts: z.array(z.string()).default([]),
    stats: z.array(z.object({ value: z.string(), label: z.string() })).default([]),
    faq: z.array(faqItem).default([]),
    ...seoFields,
  }),
});

const compliance = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/compliance' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number().default(100),
    certificateName: z.string(),
    /** Short label used by footer badges, e.g. "ISO 9001:2015". Falls back to certificateName. */
    badgeLabel: z.string().optional(),
    certificateNumber: z.string(),
    issuedBy: z.string(),
    validFrom: z.string(),
    validUntil: z.string(),
    scope: z.string(),
    attachments: z.array(attachment).default([]),
    relatedProducts: z.array(z.string()).default([]),
    faq: z.array(faqItem).default([]),
    ...seoFields,
  }),
});

const guides = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number().default(100),
    category: z.string(),
    readingTime: z.number(),
    tags: z.array(z.string()).default([]),
    relatedProducts: z.array(z.string()).default([]),
    faq: z.array(faqItem).default([]),
    ...seoFields,
  }),
});

export const collections = { products, solutions, compliance, guides };

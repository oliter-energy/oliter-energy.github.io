import site from '@/data/site.json';

export const SITE_URL = site.siteUrl.replace(/\/+$/, '');

/** Normalise a site path: leading slash, trailing slash for pages, untouched for files. */
export function normalizePath(input: string): string {
  let p = input.trim();
  if (!p.startsWith('/')) p = '/' + p;
  const last = p.split('/').pop() ?? '';
  if (last.includes('.')) return p; // static file such as /docs/a.pdf or /images/a.svg
  return p.endsWith('/') ? p : p + '/';
}

/** Absolute URL for a site path. */
export function absUrl(path: string): string {
  return SITE_URL + normalizePath(path);
}

export function breadcrumbLd(items: { name: string; href: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absUrl(item.href),
    })),
  };
}

/** Normalised public profile URLs (empty / placeholder entries are dropped). */
function sameAsList(): string[] {
  const raw: unknown = (site as { sameAs?: unknown }).sameAs;
  if (!Array.isArray(raw)) return [];
  return raw.filter((u): u is string => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u));
}

/** "600+" -> 600; returns undefined when no number can be parsed. */
function employeeCount(): number | undefined {
  const n = parseInt(String((site as { employees?: unknown }).employees ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Names the brand is known by besides `site.brand` (wordmark, legal short forms). */
function alternateNames(): string[] {
  const extra: unknown = (site as { alternateName?: unknown }).alternateName;
  const names = [site.wordmark, ...(Array.isArray(extra) ? extra : [])].filter(
    (n): n is string => typeof n === 'string' && n.trim().length > 0,
  );
  return [...new Set(names)].filter((n) => n !== site.brand);
}

export function organizationLd(options: { description?: string; knowsLanguage?: string[] } = {}) {
  const sameAs = sameAsList();
  const employees = employeeCount();
  const alternateName = alternateNames();
  const description = String(options.description ?? '').trim() || site.tagline;
  const knowsLanguage = (options.knowsLanguage ?? []).map((l) => String(l).trim()).filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: site.brand,
    legalName: site.legalName,
    url: `${SITE_URL}/`,
    ...(alternateName.length > 0 ? { alternateName } : {}),
    ...(employees ? { numberOfEmployees: { '@type': 'QuantitativeValue', value: employees } } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    logo: {
      '@type': 'ImageObject',
      url: absUrl(site.logo.path),
      width: site.logo.width,
      height: site.logo.height,
    },
    image: absUrl(site.ogImage.path),
    description,
    ...(knowsLanguage.length > 0 ? { knowsLanguage } : {}),
    foundingDate: String(site.foundedYear),
    email: site.contact.email,
    telephone: site.contact.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      postalCode: site.address.postalCode,
      addressCountry: site.address.country,
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'sales',
        email: site.contact.email,
        telephone: site.contact.phone,
        availableLanguage: ['English', 'Chinese'],
      },
    ],
    areaServed: site.markets,
  };
}

export function websiteLd(inLanguage: string = 'en', description?: string) {
  const desc = String(description ?? '').trim();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: site.brand,
    url: `${SITE_URL}/`,
    inLanguage,
    ...(desc ? { description: desc } : {}),
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function faqLd(faq: { question: string; answer: string }[], inLanguage?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    ...(inLanguage ? { inLanguage } : {}),
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export interface ProductLdInput {
  url: string;
  title: string;
  summary: string;
  categoryName: string;
  image: string;
  gallery?: string[];
  specs: { label: string; value: string }[];
  certifications?: string[];
  /** Manufacturer model / part number when the datasheet provides a code (e.g. FH-241). */
  sku?: string;
  /** ISO date (YYYY-MM-DD) of the last content revision. */
  dateModified?: string;
  /** BCP 47 language of the localized product copy (omitted for the default English source). */
  inLanguage?: string;
}

export function productLd(p: ProductLdInput) {
  const images = [p.image, ...(p.gallery ?? [])].map((img) => absUrl(img));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${absUrl(p.url)}#product`,
    name: p.title,
    description: p.summary,
    url: absUrl(p.url),
    image: images,
    category: p.categoryName,
    brand: { '@type': 'Brand', name: site.brand },
    manufacturer: { '@id': `${SITE_URL}/#organization` },
    ...(p.sku ? { sku: p.sku, mpn: p.sku } : {}),
    ...(p.dateModified ? { dateModified: p.dateModified } : {}),
    ...(p.inLanguage ? { inLanguage: p.inLanguage } : {}),
    additionalProperty: p.specs.map((s) => ({
      '@type': 'PropertyValue',
      name: s.label,
      value: s.value,
    })),
    hasCertification: (p.certifications ?? []).map((name) => ({
      '@type': 'Certification',
      name,
      issuedBy: { '@type': 'Organization', name: site.brand },
    })),
  };
}

export function techArticleLd(input: {
  url: string;
  headline: string;
  description: string;
  date: string;
  section?: string;
  tags?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${absUrl(input.url)}#article`,
    headline: input.headline,
    description: input.description,
    url: absUrl(input.url),
    mainEntityOfPage: absUrl(input.url),
    datePublished: input.date,
    dateModified: input.date,
    inLanguage: 'en',
    articleSection: input.section,
    keywords: (input.tags ?? []).join(', ') || undefined,
    author: { '@id': `${SITE_URL}/#organization` },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: site.brand,
      logo: { '@type': 'ImageObject', url: absUrl(site.logo.path) },
    },
  };
}

export function webPageLd(input: { url: string; name: string; description: string; date?: string; inLanguage?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${absUrl(input.url)}#webpage`,
    url: absUrl(input.url),
    name: input.name,
    description: input.description,
    inLanguage: input.inLanguage ?? 'en',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
    dateModified: input.date,
  };
}

export function isoDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Deterministic human-readable date (UTC) so builds do not depend on server locale. */
export function formatDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

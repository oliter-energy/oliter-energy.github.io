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

export function organizationLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: site.brand,
    legalName: site.legalName,
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: absUrl(site.logo.path),
      width: site.logo.width,
      height: site.logo.height,
    },
    image: absUrl(site.ogImage.path),
    description: site.tagline,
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

export function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: site.brand,
    url: `${SITE_URL}/`,
    inLanguage: 'en',
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function faqLd(faq: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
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

export function webPageLd(input: { url: string; name: string; description: string; date?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${absUrl(input.url)}#webpage`,
    url: absUrl(input.url),
    name: input.name,
    description: input.description,
    inLanguage: 'en',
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

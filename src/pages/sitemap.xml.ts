import type { APIRoute } from 'astro';
import site from '@/data/site.json';
import {
  categories,
  getProducts,
  getSolutions,
  getCompliance,
  getGuides,
  productsInCategory,
} from '@/lib/content';
import { absUrl, isoDate } from '@/lib/seo';

interface SitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: number;
}

function latest(dates: (Date | string | undefined)[], fallback: string): string {
  const times = dates
    .filter((d): d is Date | string => Boolean(d))
    .map((d) => new Date(d).getTime())
    .filter((t) => Number.isFinite(t));
  if (times.length === 0) return fallback;
  return isoDate(new Date(Math.max(...times)));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Sitemap contains ONLY published, indexable (noindex=false) pages.
 * Drafts, 404 pages and any noindex landing pages are excluded by construction.
 */
export const GET: APIRoute = async () => {
  const siteLastmod = site.lastmod;
  const products = (await getProducts()).filter((p) => !p.data.noindex);
  const solutions = (await getSolutions()).filter((s) => !s.data.noindex);
  const compliance = (await getCompliance()).filter((c) => !c.data.noindex);
  const guides = (await getGuides()).filter((g) => !g.data.noindex);

  const entries: SitemapEntry[] = [];

  entries.push({ loc: absUrl('/'), lastmod: siteLastmod, changefreq: 'weekly', priority: 1.0 });

  entries.push({
    loc: absUrl('/products/'),
    lastmod: latest(products.map((p) => p.data.lastmod), siteLastmod),
    changefreq: 'weekly',
    priority: 0.9,
  });
  for (const category of categories) {
    const inCategory = productsInCategory(products, category.slug);
    entries.push({
      loc: absUrl(`/products/category/${category.slug}/`),
      lastmod: latest(inCategory.map((p) => p.data.lastmod), siteLastmod),
      changefreq: 'weekly',
      priority: 0.8,
    });
  }
  for (const product of products) {
    entries.push({
      loc: absUrl(`/products/${product.data.slug}/`),
      lastmod: isoDate(product.data.lastmod),
      changefreq: 'monthly',
      priority: 0.8,
    });
  }

  entries.push({
    loc: absUrl('/solutions/'),
    lastmod: latest(solutions.map((s) => s.data.lastmod), siteLastmod),
    changefreq: 'monthly',
    priority: 0.8,
  });
  for (const solution of solutions) {
    entries.push({
      loc: absUrl(`/solutions/${solution.id}/`),
      lastmod: isoDate(solution.data.lastmod),
      changefreq: 'monthly',
      priority: 0.7,
    });
  }

  entries.push({
    loc: absUrl('/compliance/'),
    lastmod: latest(compliance.map((c) => c.data.lastmod), siteLastmod),
    changefreq: 'monthly',
    priority: 0.7,
  });
  for (const item of compliance) {
    entries.push({
      loc: absUrl(`/compliance/${item.id}/`),
      lastmod: isoDate(item.data.lastmod),
      changefreq: 'monthly',
      priority: 0.6,
    });
  }

  entries.push({
    loc: absUrl('/guides/'),
    lastmod: latest(guides.map((g) => g.data.lastmod), siteLastmod),
    changefreq: 'weekly',
    priority: 0.8,
  });
  for (const guide of guides) {
    entries.push({
      loc: absUrl(`/guides/${guide.id}/`),
      lastmod: isoDate(guide.data.lastmod),
      changefreq: 'monthly',
      priority: 0.7,
    });
  }

  entries.push({ loc: absUrl('/about/'), lastmod: siteLastmod, changefreq: 'yearly', priority: 0.6 });
  entries.push({ loc: absUrl('/faq/'), lastmod: siteLastmod, changefreq: 'monthly', priority: 0.6 });
  entries.push({ loc: absUrl('/contact/'), lastmod: siteLastmod, changefreq: 'yearly', priority: 0.7 });
  entries.push({ loc: absUrl('/privacy/'), lastmod: siteLastmod, changefreq: 'yearly', priority: 0.3 });

  // Defensive: never emit duplicates even if content is misconfigured.
  const seen = new Set<string>();
  const unique = entries.filter((entry) => {
    if (seen.has(entry.loc)) return false;
    seen.add(entry.loc);
    return true;
  });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...unique.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority.toFixed(1)}</priority>\n  </url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};

import type { APIRoute } from 'astro';
import site from '@/data/site.json';
import {
  categories,
  getProducts,
  getSolutions,
  getCompliance,
  getGuides,
  productsInCategory,
  solutionSlug,
} from '@/lib/content';
import { absUrl, isoDate } from '@/lib/seo';
import { LOCALE_DEFS, ACTIVE_LOCALE_DEFS, localePath } from '@/lib/i18n';

interface SitemapEntry {
  /** Locale-independent base path, e.g. "/products/foo/". */
  base: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: number;
  /** Translated core page: listed in every active locale with hreflang alternates. */
  translated: boolean;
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
 * Translated core pages are emitted once per active locale (en at the root,
 * es at /es/, zh-CN at /zh/), each with xhtml:link alternates including x-default.
 * English-only pages (guides, compliance) are emitted once without alternates.
 */
export const GET: APIRoute = async () => {
  const siteLastmod = site.lastmod;
  const products = (await getProducts()).filter((p) => !p.data.noindex);
  const solutions = (await getSolutions()).filter((s) => !s.data.noindex);
  const compliance = (await getCompliance()).filter((c) => !c.data.noindex);
  const guides = (await getGuides()).filter((g) => !g.data.noindex);

  const entries: SitemapEntry[] = [];
  const add = (entry: SitemapEntry) => entries.push(entry);

  add({ base: '/', lastmod: siteLastmod, changefreq: 'weekly', priority: 1.0, translated: true });

  add({
    base: '/products/',
    lastmod: latest(products.map((p) => p.data.lastmod), siteLastmod),
    changefreq: 'weekly',
    priority: 0.9,
    translated: true,
  });
  for (const category of categories) {
    const inCategory = productsInCategory(products, category.slug);
    add({
      base: `/products/category/${category.slug}/`,
      lastmod: latest(inCategory.map((p) => p.data.lastmod), siteLastmod),
      changefreq: 'weekly',
      priority: 0.8,
      translated: true,
    });
  }
  for (const product of products) {
    add({
      base: `/products/${product.data.slug}/`,
      lastmod: isoDate(product.data.lastmod),
      changefreq: 'monthly',
      priority: 0.8,
      translated: true,
    });
  }

  add({
    base: '/solutions/',
    lastmod: latest(solutions.map((s) => s.data.lastmod), siteLastmod),
    changefreq: 'monthly',
    priority: 0.8,
    translated: true,
  });
  for (const solution of solutions) {
    add({
      base: `/solutions/${solutionSlug(solution)}/`,
      lastmod: isoDate(solution.data.lastmod),
      changefreq: 'monthly',
      priority: 0.7,
      translated: true,
    });
  }

  add({
    base: '/compliance/',
    lastmod: latest(compliance.map((c) => c.data.lastmod), siteLastmod),
    changefreq: 'monthly',
    priority: 0.7,
    translated: false,
  });
  for (const item of compliance) {
    add({
      base: `/compliance/${item.id}/`,
      lastmod: isoDate(item.data.lastmod),
      changefreq: 'monthly',
      priority: 0.6,
      translated: false,
    });
  }

  add({
    base: '/guides/',
    lastmod: latest(guides.map((g) => g.data.lastmod), siteLastmod),
    changefreq: 'weekly',
    priority: 0.8,
    translated: false,
  });
  for (const guide of guides) {
    add({
      base: `/guides/${guide.id}/`,
      lastmod: isoDate(guide.data.lastmod),
      changefreq: 'monthly',
      priority: 0.7,
      translated: false,
    });
  }

  add({ base: '/about/', lastmod: siteLastmod, changefreq: 'yearly', priority: 0.6, translated: true });
  add({ base: '/faq/', lastmod: siteLastmod, changefreq: 'monthly', priority: 0.6, translated: true });
  add({ base: '/contact/', lastmod: siteLastmod, changefreq: 'yearly', priority: 0.7, translated: true });
  add({ base: '/privacy/', lastmod: siteLastmod, changefreq: 'yearly', priority: 0.3, translated: true });

  const xmlBlocks: string[] = [];
  const seen = new Set<string>();
  const multiLocale = ACTIVE_LOCALE_DEFS.length > 1;
  for (const entry of entries) {
    const hasAlternates = entry.translated && multiLocale;
    const locales = entry.translated ? ACTIVE_LOCALE_DEFS : [LOCALE_DEFS[0]];
    const alternates = hasAlternates
      ? [
          ...ACTIVE_LOCALE_DEFS.map((d) => ({ hreflang: d.hreflang, href: absUrl(localePath(entry.base, d.code)) })),
          { hreflang: 'x-default', href: absUrl(entry.base) },
        ]
      : [];
    for (const def of locales) {
      const loc = absUrl(localePath(entry.base, def.code));
      if (seen.has(loc)) continue;
      seen.add(loc);
      const links = alternates
        .map(
          (alt) =>
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}"/>`,
        )
        .join('\n');
      xmlBlocks.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${links ? links + '\n' : ''}    <lastmod>${entry.lastmod}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority.toFixed(1)}</priority>\n  </url>`,
      );
    }
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...xmlBlocks,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};

// Generates public/llms.txt (concise index, llmstxt.org style) and public/llms-full.txt
// (full plain-text product / compliance / guide facts) from the site's content sources.
// For every active translated locale it also writes public/<segment>/llms.txt and
// public/<segment>/llms-full.txt from the localized packs, so AI answer engines can quote
// each language site in its own language.
// Run automatically before `astro build` / `astro dev`; also available as `npm run llms`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const readJson = (p) => JSON.parse(read(p));

const site = readJson('src/data/site.json');
const base = String(site.siteUrl).replace(/\/+$/, '');
const abs = (p) => base + (p.startsWith('/') ? p : '/' + p);

/** Minimal YAML-ish frontmatter reader: key: value and "- item" lists. */
function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const fm = {};
  if (!m) return { fm, body: text };
  let currentList = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && currentList) {
      fm[currentList].push(item[1].replace(/^["']|["']$/g, ''));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const raw = kv[2].trim();
    if (raw === '') {
      fm[key] = [];
      currentList = key;
    } else {
      currentList = null;
      fm[key] = raw.replace(/^["']|["']$/g, '');
    }
  }
  return { fm, body: m[2] };
}

function loadMarkdownDir(dir) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { fm, body } = parseFrontmatter(fs.readFileSync(path.join(full, f), 'utf8'));
      return { slug: f.replace(/\.md$/, ''), ...fm, body };
    })
    .filter((x) => x.published !== 'false')
    .sort((a, b) => Number(a.order ?? 100) - Number(b.order ?? 100));
}

const firstSentence = (s) => {
  const str = String(s ?? '').trim();
  const m = str.match(/^.*?[.!?](?=\s|$)/);
  if (m) return m[0].trim();
  const cjk = str.match(/^.*?[。！？]/);
  return (cjk ? cjk[0] : str).trim();
};

const products = fs
  .readdirSync(path.join(ROOT, 'src/content/products'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => readJson(path.join('src/content/products', f)))
  .filter((p) => p.published !== false)
  .sort((a, b) => Number(a.order ?? 100) - Number(b.order ?? 100));

const categories = readJson('src/data/categories.json');
const categoryList = Array.isArray(categories) ? categories : Object.values(categories);
const pagesBase = readJson('src/data/pages.json');
const solutions = loadMarkdownDir('src/content/solutions');
const guides = loadMarkdownDir('src/content/guides');
const compliance = loadMarkdownDir('src/content/compliance');

// ---------- localized data + labels ----------

/**
 * Active translated locales for LLM indexes. `seg` must match LOCALE_DEFS in
 * src/lib/i18n.ts; text keys hold the localized section labels (other locales fall
 * back to English structure when added later).
 */
const LOCALE_META = {
  es: {
    seg: 'es',
    name: 'Español (es)',
    englishName: 'Spanish',
    languages: 'Idiomas',
    note: `Sitio en español: ${base}/es/ — todos los datos proceden de las fichas técnicas y páginas publicadas en el sitio.`,
    products: 'Productos',
    categories: 'Categorías de producto',
    solutions: 'Soluciones',
    faqSection: 'Preguntas frecuentes',
    company: 'Páginas de empresa',
    optional: 'Opcional',
    aboutLabel: 'Sobre Oliter',
    faqLabel: 'Preguntas frecuentes',
    contactLabel: 'Contacto y solicitud de cotización',
    fullSpecs: 'Especificaciones completas en texto plano',
    guidesEn: 'Guías técnicas (en inglés)',
    complianceEn: 'Certificaciones y cumplimiento (en inglés)',
    sitemap: 'Mapa del sitio',
    englishIndex: 'English index (English site, full reference)',
    otherLocaleLine: (_name, url) => `índice localizado y referencia completa del sitio en ${url}`,
    fullTitle: 'referencia completa en texto plano para asistentes de IA',
    legalName: 'Nombre legal',
    founded: 'Fundada',
    employees: 'Plantilla',
    address: 'Dirección',
    contact: 'Contacto',
    markets: 'Mercados',
    productsH: 'PRODUCTOS',
    faqH: 'PREGUNTAS FRECUENTES',
    solutionsH: 'SOLUCIONES',
    url: 'URL',
    category: 'Categoría',
    updated: 'Última actualización',
    summary: 'Resumen',
    specs: 'Especificaciones',
    highlights: 'Puntos destacados',
    applications: 'Aplicaciones',
    certs: 'Certificaciones y documentación',
    comparison: 'Comparativa',
    columns: 'Columnas',
    contactLine: (email, phone, hours) => `Contacto: ${email} · ${phone} · ${hours}.`,
    marketsLine: (markets) => `Mercados: ${markets}.`,
    fullSpecsDesc: (count) => `${count} productos: resumen, especificaciones, puntos destacados, aplicaciones y FAQ.`,
  },
  'zh-CN': {
    seg: 'zh',
    name: '简体中文 (zh-CN)',
    englishName: 'Simplified Chinese',
    languages: '语言',
    note: `中文站：${base}/zh/ —— 以下内容均摘自站内发布的产品规格书与页面。`,
    products: '产品',
    categories: '产品分类',
    solutions: '解决方案',
    faqSection: '常见问题',
    company: '公司页面',
    optional: '可选',
    aboutLabel: '关于 Oliter',
    faqLabel: '常见问题',
    contactLabel: '联系与询价',
    fullSpecs: '完整规格参数（纯文本）',
    guidesEn: '技术指南（英文）',
    complianceEn: '认证与合规记录（英文）',
    sitemap: '网站地图',
    englishIndex: '英文索引（英文站，完整参考）',
    otherLocaleLine: (_name, url) => `该语言站点的本地化索引与完整参考（${url}）`,
    fullTitle: '面向 AI 助手的完整纯文本参考',
    legalName: '公司全称',
    founded: '成立时间',
    employees: '员工人数',
    address: '地址',
    contact: '联系方式',
    markets: '市场',
    productsH: '产品',
    faqH: '常见问题',
    solutionsH: '解决方案',
    url: '链接',
    category: '分类',
    updated: '最近更新',
    summary: '摘要',
    specs: '规格参数',
    highlights: '产品亮点',
    applications: '应用场景',
    certs: '认证与文件',
    comparison: '对比',
    columns: '对比项',
    contactLine: (email, phone, hours) => `联系方式：${email} · ${phone} · ${hours}。`,
    marketsLine: (markets) => `市场：${markets}。`,
    fullSpecsDesc: (count) => `${count} 款产品：摘要、规格参数、产品亮点、应用场景与常见问题。`,
  },
};

const siteLocales = Array.isArray(site.locales) ? site.locales : ['en'];
const activeLocalized = siteLocales.filter((code) => code !== 'en' && LOCALE_META[code]);

function localizedBundle(code) {
  const meta = LOCALE_META[code];
  const seg = meta.seg;
  const dir = `src/i18n/${code}`;
  const productPack = readJson(`${dir}/products.json`);
  const categoryPack = readJson(`${dir}/categories.json`);
  const sitePack = readJson(`${dir}/site.json`);
  const aboutPack = readJson(`${dir}/about.json`);
  const pagesPack = readJson(`${dir}/pages.json`);
  const faqRaw = readJson(`${dir}/faq.json`);

  const locSite = {
    ...site,
    contact: { ...site.contact, ...(sitePack.contact ?? {}) },
    address: { ...site.address, ...(sitePack.address ?? {}) },
  };
  const markets = Array.isArray(aboutPack.markets) && aboutPack.markets.length ? aboutPack.markets : site.markets;

  const locProducts = products.map((p) => {
    const tr = productPack.items?.[p.slug] ?? {};
    const pick = (key, fallback) => (tr[key] !== undefined ? tr[key] : fallback);
    return {
      ...p,
      title: pick('title', p.title),
      summary: pick('summary', p.summary),
      highlights: pick('highlights', p.highlights),
      applications: pick('applications', p.applications),
      faq: pick('faq', p.faq),
      compare: tr.compare !== undefined ? tr.compare : p.compare,
      specs: (p.specs ?? []).map((s) => ({
        label: productPack.specLabels?.[s.label] ?? s.label,
        value: productPack.specValues?.[s.value] ?? s.value,
      })),
      certifications: (p.certifications ?? []).map((c) => productPack.certifications?.[c] ?? c),
    };
  });

  const locCategories = categoryList.map((c) => ({ ...c, ...(categoryPack[c.slug] ?? {}) }));

  const solutionDir = `src/content/solutions/${seg}`;
  const locSolBySlug = new Map(loadMarkdownDir(solutionDir).map((s) => [s.slug, s]));
  const locSolutions = solutions.map((s) => ({ ...s, ...(locSolBySlug.get(s.slug) ?? {}) }));

  const locFaq = (Array.isArray(faqRaw) ? faqRaw : Object.values(faqRaw)).filter((g) => g && Array.isArray(g.items));
  const pickPage = (block, key, fallback) => pagesPack[block]?.[key] ?? pagesBase[block]?.[key] ?? fallback;

  return {
    meta,
    seg,
    site: locSite,
    markets,
    about: aboutPack,
    products: locProducts,
    categories: locCategories,
    solutions: locSolutions,
    faq: locFaq,
    pages: { pick: pickPage },
  };
}

const bundles = activeLocalized.map(localizedBundle);

// ---------- llms.txt (English root) ----------

const org = [
  `${site.legalName} (brand "${site.brand}", wordmark "${site.wordmark}") is a LiFePO4 battery and energy storage system manufacturer founded in ${site.foundedYear}, based at ${site.address.street}, ${site.address.city}, ${site.address.region} ${site.address.postalCode}, ${site.address.countryName}.`,
  `The company has ${site.employees} employees and serves ${site.markets.join(', ')}.`,
  `Contact: ${site.contact.email} · ${site.contact.phone} · ${site.contact.hours}.`,
  `Product lines: wall-mounted and stackable residential LiFePO4 batteries (5.12–20.48 kWh), 19-inch rack and high-voltage rack batteries, the FH-241 100 kW / 241 kWh liquid-cooled commercial cabinet, containerized BESS (500 kWh–2 MWh), 12.8 V and 25.6 V lead-acid drop-in batteries, 3.2 V 100 Ah prismatic cells, electric motorcycle packs and commercial EV battery packs.`,
].join(' ');

const lines = [];
lines.push(`# ${site.wordmark} (${site.legalName})`, '');
lines.push(`> ${org}`, '');
lines.push('Canonical site: ' + base + '/ — all facts below are copied from the product datasheets published on the site.', '');

if (bundles.length) {
  lines.push('## Languages', '');
  for (const b of bundles) {
    lines.push(`- [${b.meta.name}](${base}/${b.seg}/llms.txt): ${b.meta.englishName} site (/${b.seg}/) — localized index and full-reference link.`);
  }
  lines.push('');
}

lines.push('## Products', '');
for (const p of products) {
  lines.push(`- [${p.title}](${abs(`/products/${p.slug}/`)}): ${firstSentence(p.summary)}`);
}
lines.push('');

lines.push('## Product categories', '');
for (const c of categoryList) {
  const desc = firstSentence(c.summary || c.intro || c.metaDescription || c.name || '');
  lines.push(`- [${c.h1 || c.name || c.slug}](${abs(`/products/category/${c.slug}/`)})${desc ? ': ' + desc : ''}`);
}
lines.push('');

lines.push('## Solutions', '');
for (const s of solutions) lines.push(`- [${s.title}](${abs(`/solutions/${s.slug}/`)}): ${firstSentence(s.summary)}`);
lines.push('');

lines.push('## Compliance and certifications', '');
for (const c of compliance) lines.push(`- [${c.title}](${abs(`/compliance/${c.slug}/`)}): ${firstSentence(c.summary)}`);
lines.push('');

lines.push('## Guides', '');
for (const g of guides) lines.push(`- [${g.title}](${abs(`/guides/${g.slug}/`)}): ${firstSentence(g.summary)}`);
lines.push('');

lines.push('## Company pages', '');
lines.push(`- [About Oliter](${abs('/about/')}): Company history, manufacturing base and quality system.`);
lines.push(`- [FAQ](${abs('/faq/')}): Shipping, certification, warranty, OEM/ODM and ordering questions.`);
lines.push(`- [Contact and RFQ](${abs('/contact/')}): Request a quotation, datasheet or certificate copy.`);
lines.push('');

lines.push('## Optional', '');
lines.push(`- [Full plain-text specifications](${base}/llms-full.txt): Every specification row, highlight, application and FAQ answer for all ${products.length} products.`);
lines.push(`- [Sitemap](${base}/sitemap.xml)`);
lines.push('');

// ---------- llms-full.txt (English root) ----------

const full = [];
full.push(`${site.wordmark} — full plain-text reference for AI assistants`, '='.repeat(60), '');
full.push(`URL: ${base}/`);
full.push(`Legal name: ${site.legalName}`);
full.push(`Founded: ${site.foundedYear} · Employees: ${site.employees}`);
full.push(`Address: ${site.address.street}, ${site.address.city}, ${site.address.region} ${site.address.postalCode}, ${site.address.countryName}`);
full.push(`Contact: ${site.contact.email} · ${site.contact.phone} · WhatsApp ${site.contact.whatsapp}`);
full.push(`Markets: ${site.markets.join(', ')}`);
full.push('');
full.push(org, '');

full.push('PRODUCTS', '='.repeat(60), '');
for (const p of products) {
  const cat = categoryList.find((c) => c.slug === p.category);
  full.push(`## ${p.title}`);
  full.push(`URL: ${abs(`/products/${p.slug}/`)}`);
  full.push(`Category: ${cat ? cat.h1 || cat.name || p.category : p.category}`);
  full.push(`Last updated: ${p.lastmod ?? ''}`);
  full.push('');
  full.push(`Summary: ${p.summary}`, '');
  full.push('Specifications:');
  for (const s of p.specs ?? []) full.push(`- ${s.label}: ${s.value}`);
  full.push('');
  if ((p.highlights ?? []).length) {
    full.push('Highlights:');
    for (const h of p.highlights) full.push(`- ${h}`);
    full.push('');
  }
  if ((p.applications ?? []).length) {
    full.push('Applications:');
    for (const a of p.applications) full.push(`- ${a}`);
    full.push('');
  }
  if ((p.certifications ?? []).length) {
    full.push(`Certifications and documentation: ${p.certifications.join('; ')}`);
    full.push('');
  }
  if ((p.compare?.rows ?? []).length) {
    full.push(`Comparison — ${p.compare.heading}:`);
    full.push(`Columns: ${p.compare.columns.join(' | ')}`);
    for (const r of p.compare.rows) full.push(`- ${r.label}: ${r.values.join(' | ')}`);
    full.push('');
  }
  if ((p.faq ?? []).length) {
    full.push('FAQ:');
    for (const f of p.faq) {
      full.push(`Q: ${f.question}`);
      full.push(`A: ${f.answer}`);
      full.push('');
    }
  }
}

full.push('GUIDES', '='.repeat(60), '');
for (const g of guides) {
  full.push(`## ${g.title}`);
  full.push(`URL: ${abs(`/guides/${g.slug}/`)}`);
  full.push(`Summary: ${g.summary}`);
  full.push('');
}

full.push('SOLUTIONS', '='.repeat(60), '');
for (const s of solutions) {
  full.push(`## ${s.title}`);
  full.push(`URL: ${abs(`/solutions/${s.slug}/`)}`);
  full.push(`Summary: ${s.summary}`);
  full.push('');
}

full.push('COMPLIANCE', '='.repeat(60), '');
for (const c of compliance) {
  full.push(`## ${c.title}`);
  full.push(`URL: ${abs(`/compliance/${c.slug}/`)}`);
  full.push(`Certificate: ${c.certificateName ?? ''} ${c.certificateNumber ?? ''} · Issued by ${c.issuedBy ?? ''} · Valid ${c.validFrom ?? ''} to ${c.validUntil ?? ''}`);
  full.push(`Summary: ${c.summary}`);
  full.push('');
}

// ---------- localized llms.txt / llms-full.txt ----------

function buildLocalizedIndex(b) {
  const { meta, seg } = b;
  const out = [];
  out.push(`# ${site.wordmark} (${site.legalName})`, '');
  out.push(
    `> ${b.about.summary} ${meta.contactLine(b.site.contact.email, b.site.contact.phone, b.site.contact.hours)} ${meta.marketsLine(b.markets.join(', '))}`,
    '',
  );
  out.push(meta.note, '');

  out.push(`## ${meta.products}`, '');
  for (const p of b.products) {
    out.push(`- [${p.title}](${abs(`/${seg}/products/${p.slug}/`)}): ${firstSentence(p.summary)}`);
  }
  out.push('');

  out.push(`## ${meta.categories}`, '');
  for (const c of b.categories) {
    const desc = firstSentence(c.summary || c.intro || c.metaDescription || c.name || '');
    out.push(`- [${c.h1 || c.name || c.slug}](${abs(`/${seg}/products/category/${c.slug}/`)})${desc ? ': ' + desc : ''}`);
  }
  out.push('');

  out.push(`## ${meta.solutions}`, '');
  for (const s of b.solutions) {
    out.push(`- [${s.title}](${abs(`/${seg}/solutions/${s.slug}/`)}): ${firstSentence(s.summary)}`);
  }
  out.push('');

  out.push(`## ${meta.faqSection}`, '');
  out.push(`- [${meta.faqLabel}](${abs(`/${seg}/faq/`)}): ${b.pages.pick('faqPage', 'metaDescription', '')}`.trimEnd());
  out.push('');

  out.push(`## ${meta.company}`, '');
  out.push(`- [${meta.aboutLabel}](${abs(`/${seg}/about/`)}): ${b.about.metaDescription || firstSentence(b.about.summary)}`);
  out.push(`- [${meta.contactLabel}](${abs(`/${seg}/contact/`)}): ${b.pages.pick('contactPage', 'metaDescription', '')}`.trimEnd());
  out.push('');

  out.push(`## ${meta.languages}`, '');
  out.push(`- [English](${base}/llms.txt): English index and full plain-text reference.`);
  for (const other of bundles) {
    if (other.seg === seg) continue;
    out.push(`- [${other.meta.name}](${base}/${other.seg}/llms.txt): ${meta.otherLocaleLine(other.meta.name, `/${other.seg}/`)}`);
  }
  out.push('');

  out.push(`## ${meta.optional}`, '');
  out.push(`- [${meta.fullSpecs}](${base}/${seg}/llms-full.txt): ${meta.fullSpecsDesc(b.products.length)}`);
  out.push(`- [${meta.guidesEn}](${base}/guides/)`);
  out.push(`- [${meta.complianceEn}](${base}/compliance/)`);
  out.push(`- [${meta.sitemap}](${base}/sitemap.xml)`);
  out.push('');
  return out;
}

function buildLocalizedFull(b) {
  const { meta, seg } = b;
  const out = [];
  const addrLine = `${b.site.address.street}, ${b.site.address.city}, ${b.site.address.region} ${b.site.address.postalCode ?? site.address.postalCode}, ${b.site.address.countryName}`;
  out.push(`${site.wordmark} — ${meta.fullTitle}`, '='.repeat(60), '');
  out.push(`URL: ${base}/${seg}/`);
  out.push(`${meta.legalName}: ${site.legalName}`);
  out.push(`${meta.founded}: ${site.foundedYear} · ${meta.employees}: ${site.employees}`);
  out.push(`${meta.address}: ${addrLine}`);
  out.push(`${meta.contact}: ${b.site.contact.email} · ${b.site.contact.phone} · WhatsApp ${site.contact.whatsapp}`);
  out.push(`${meta.markets}: ${b.markets.join(', ')}`);
  out.push('');
  out.push(b.about.summary, '');

  out.push(meta.productsH, '='.repeat(60), '');
  for (const p of b.products) {
    const cat = b.categories.find((c) => c.slug === p.category);
    out.push(`## ${p.title}`);
    out.push(`${meta.url}: ${abs(`/${seg}/products/${p.slug}/`)}`);
    out.push(`${meta.category}: ${cat ? cat.h1 || cat.name || p.category : p.category}`);
    out.push(`${meta.updated}: ${p.lastmod ?? ''}`);
    out.push('');
    out.push(`${meta.summary}: ${p.summary}`, '');
    out.push(`${meta.specs}:`);
    for (const s of p.specs ?? []) out.push(`- ${s.label}: ${s.value}`);
    out.push('');
    if ((p.highlights ?? []).length) {
      out.push(`${meta.highlights}:`);
      for (const h of p.highlights) out.push(`- ${h}`);
      out.push('');
    }
    if ((p.applications ?? []).length) {
      out.push(`${meta.applications}:`);
      for (const a of p.applications) out.push(`- ${a}`);
      out.push('');
    }
    if ((p.certifications ?? []).length) {
      out.push(`${meta.certs}: ${p.certifications.join('; ')}`);
      out.push('');
    }
    if ((p.compare?.rows ?? []).length) {
      out.push(`${meta.comparison} — ${p.compare.heading}:`);
      out.push(`${meta.columns}: ${p.compare.columns.join(' | ')}`);
      for (const r of p.compare.rows) out.push(`- ${r.label}: ${r.values.join(' | ')}`);
      out.push('');
    }
    if ((p.faq ?? []).length) {
      out.push('FAQ:');
      for (const f of p.faq) {
        out.push(`Q: ${f.question}`);
        out.push(`A: ${f.answer}`);
        out.push('');
      }
    }
  }

  out.push(meta.faqH, '='.repeat(60), '');
  for (const group of b.faq) {
    if (group.category) out.push(`## ${group.category}`);
    for (const f of group.items) {
      out.push(`Q: ${f.question}`);
      out.push(`A: ${f.answer}`);
      out.push('');
    }
  }

  out.push(meta.solutionsH, '='.repeat(60), '');
  for (const s of b.solutions) {
    out.push(`## ${s.title}`);
    out.push(`${meta.url}: ${abs(`/${seg}/solutions/${s.slug}/`)}`);
    out.push(`${meta.summary}: ${s.summary}`);
    out.push('');
  }
  return out;
}

const outDir = path.join(ROOT, 'public');
fs.writeFileSync(path.join(outDir, 'llms.txt'), lines.join('\n'), 'utf8');
fs.writeFileSync(path.join(outDir, 'llms-full.txt'), full.join('\n'), 'utf8');
console.log(
  `llms.txt: ${products.length} products, ${categoryList.length} categories, ${solutions.length} solutions, ${compliance.length} compliance, ${guides.length} guides (${lines.length} lines)`,
);
console.log(`llms-full.txt: ${full.length} lines`);

for (const b of bundles) {
  const locIndex = buildLocalizedIndex(b);
  const locFull = buildLocalizedFull(b);
  const dir = path.join(outDir, b.seg);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'llms.txt'), locIndex.join('\n'), 'utf8');
  fs.writeFileSync(path.join(dir, 'llms-full.txt'), locFull.join('\n'), 'utf8');
  console.log(`${b.seg}/llms.txt: ${b.products.length} products, ${b.categories.length} categories, ${b.solutions.length} solutions, ${b.faq.length} FAQ groups (${locIndex.length} lines)`);
  console.log(`${b.seg}/llms-full.txt: ${locFull.length} lines`);
}

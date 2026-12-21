// Generates public/llms.txt (concise index, llmstxt.org style) and public/llms-full.txt
// (full plain-text product / compliance / guide facts) from the site's content sources.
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
  const m = String(s ?? '').match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : String(s ?? '')).trim();
};

const products = fs
  .readdirSync(path.join(ROOT, 'src/content/products'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => readJson(path.join('src/content/products', f)))
  .filter((p) => p.published !== false)
  .sort((a, b) => Number(a.order ?? 100) - Number(b.order ?? 100));

const categories = readJson('src/data/categories.json');
const categoryList = Array.isArray(categories) ? categories : Object.values(categories);
const solutions = loadMarkdownDir('src/content/solutions');
const guides = loadMarkdownDir('src/content/guides');
const compliance = loadMarkdownDir('src/content/compliance');

// ---------- llms.txt ----------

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

// ---------- llms-full.txt ----------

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

const outDir = path.join(ROOT, 'public');
fs.writeFileSync(path.join(outDir, 'llms.txt'), lines.join('\n'), 'utf8');
fs.writeFileSync(path.join(outDir, 'llms-full.txt'), full.join('\n'), 'utf8');
console.log(
  `llms.txt: ${products.length} products, ${categoryList.length} categories, ${solutions.length} solutions, ${compliance.length} compliance, ${guides.length} guides (${lines.length} lines)`,
);
console.log(`llms-full.txt: ${full.length} lines`);

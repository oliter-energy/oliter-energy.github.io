#!/usr/bin/env node
/**
 * Build tracked website links for outreach emails.
 *
 * A tracked link points at a normal page of the site and carries the recipient identity in the
 * query string. When the recipient clicks it, the site's OpenTracker beacon notifies the configured
 * endpoint (see site.json#tracking) and stores the attribution for the contact form.
 *
 * Usage (single link):
 *   node scripts/make-tracked-link.mjs --email buyer@example.com --name "Jane Doe" --campaign spring-outreach --path /products/
 *
 * Usage (batch, CSV columns: email,name,campaign,path — only email is required):
 *   node scripts/make-tracked-link.mjs --batch contacts.csv --out tracked-links.csv
 *
 * Options:
 *   --email <addr>       Recipient email (required unless --batch)
 *   --name "<name>"      Recipient name (optional, prefills the contact form together with the email)
 *   --campaign <label>   Campaign / batch label, e.g. "2026-spring-outreach" (optional, recommended)
 *   --path <path>        Site path to land on, default "/" (may be written "/about/" or "about/")
 *   --base <url>         Site origin, default read from src/data/site.json#siteUrl
 *   --encode             Combine email/name/campaign into one opaque "?e=b64.<token>" parameter
 *                        (keeps the address out of plain sight when the link is forwarded)
 *   --batch <file.csv>   Build one tracked link per row of a CSV file
 *   --out <file.csv>     With --batch: write "email,name,campaign,url" rows to a CSV file
 *   --help               Show this help
 *
 * Windows note: in Git Bash, arguments that start with "/" can be rewritten into Windows paths by
 * MSYS. Either install/use PowerShell or cmd, or prefix the command with MSYS_NO_PATHCONV=1, or
 * simply write --path without the leading slash (e.g. --path products/).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function usage(exitCode = 0) {
  const text = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const block = text.match(/\/\*\*([\s\S]*?)\*\//);
  const body = block ? block[1].split('\n').map((line) => line.replace(/^\s*\*\s?/, '')).join('\n').trim() : '';
  console.log(body);
  process.exit(exitCode);
}

function parseArgs(argv) {
  const args = { encode: false };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`Unexpected argument: ${token}`);
    const key = token.slice(2);
    if (key === 'help') {
      usage(0);
    } else if (key === 'encode') {
      args.encode = true;
    } else {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for --${key}`);
      args[key] = value;
    }
  }
  return args;
}

function siteBase() {
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'site.json'), 'utf8'));
  const base = String(site.siteUrl ?? '').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+$/i.test(base)) throw new Error(`src/data/site.json#siteUrl is not a usable origin: "${site.siteUrl}"`);
  return base;
}

function normalizePath(input) {
  let p = String(input ?? '/').trim();
  if (!p) p = '/';
  if (!p.startsWith('/')) p = '/' + p;
  // Keep generator-page URL rules (trailing slash) for extension-less paths.
  const last = p.split('/').pop() ?? '';
  if (last && !last.includes('.') && !p.endsWith('/')) p += '/';
  return p;
}

function toBase64Url(text) {
  return Buffer.from(text, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function buildUrl({ email, name = '', campaign = '', path: targetPath = '/', base, encode = false }) {
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) throw new Error(`Invalid email address: "${email}"`);
  const cleanName = String(name ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
  const cleanCampaign = String(campaign ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80);
  const origin = String(base ?? siteBase()).replace(/\/+$/, '');
  const url = new URL(normalizePath(targetPath), origin + '/');

  if (encode) {
    const payload = { e: cleanEmail };
    if (cleanName) payload.n = cleanName;
    if (cleanCampaign) payload.c = cleanCampaign;
    url.searchParams.set('e', 'b64.' + toBase64Url(JSON.stringify(payload)));
  } else {
    url.searchParams.set('e', cleanEmail);
    if (cleanCampaign) url.searchParams.set('c', cleanCampaign);
    if (cleanName) url.searchParams.set('n', cleanName);
  }
  return { email: cleanEmail, name: cleanName, campaign: cleanCampaign, url: url.toString() };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = args.base || siteBase();

  if (args.batch) {
    const csvPath = path.resolve(process.cwd(), args.batch);
    const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
    if (rows.length < 2) throw new Error(`Batch CSV has no data rows: ${csvPath}`);
    const header = rows[0].map((cell) => cell.trim().toLowerCase());
    const col = (name) => header.indexOf(name);
    const emailCol = col('email');
    if (emailCol === -1) throw new Error(`Batch CSV must contain an "email" column. Found: ${header.join(', ')}`);
    const out = [['email', 'name', 'campaign', 'url']];
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const get = (name) => {
        const index = col(name);
        return index === -1 ? '' : String(cells[index] ?? '').trim();
      };
      try {
        const link = buildUrl({
          email: get('email'),
          name: get('name'),
          campaign: get('campaign') || args.campaign || '',
          path: get('path') || args.path || '/',
          base,
          encode: args.encode,
        });
        out.push([link.email, link.name, link.campaign, link.url]);
      } catch (error) {
        throw new Error(`Row ${r + 1}: ${error.message}`);
      }
    }
    const csv = out.map((cells) => cells.map(csvCell).join(',')).join('\n') + '\n';
    if (args.out) {
      const outPath = path.resolve(process.cwd(), args.out);
      fs.writeFileSync(outPath, '\uFEFF' + csv, 'utf8');
      console.log(`Wrote ${out.length - 1} tracked link(s) to ${outPath}`);
    } else {
      process.stdout.write(csv);
    }
    return;
  }

  if (!args.email) throw new Error('--email is required (or use --batch <file.csv>). Try --help.');
  const link = buildUrl({
    email: args.email,
    name: args.name,
    campaign: args.campaign,
    path: args.path,
    base,
    encode: args.encode,
  });
  console.log(link.url);
}

try {
  main();
} catch (error) {
  console.error(`make-tracked-link: ${error.message}`);
  process.exit(1);
}

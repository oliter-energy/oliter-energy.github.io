#!/usr/bin/env node
/**
 * Upsert the Vercel relay environment variables (production + preview) via the Vercel REST API.
 *
 * Usage: npm run env:vercel -- <project-name>
 *
 * Reads:
 *   - .vercel-token            Vercel access token (never logged)
 *   - .env                     WECOM_WEBHOOK (and optional SITE_ORIGIN)
 *   - src/data/site.json       forms.endpoint / forms.relayEndpoint / siteUrl / forms.sourceLabel
 *
 * Writes (encrypted):
 *   WECOM_WEBHOOK            WeCom group-robot webhook (server-side only)
 *   INQUIRY_SOURCE           base/English source label shown in the group card
 *   INQUIRY_SOURCE_ES/_ZH/_DE/_RU/_AR   per-language labels from forms.sourceLabel
 *   ALLOWED_ORIGIN           comma-separated origins allowed to POST (derived from the site config)
 *
 * After changing env vars, redeploy the relay (`vercel deploy --prod`) so the function picks them up.
 * On networks where api.vercel.com is blocked, set VERCEL_API_BASE=https://vercel.com/api.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const token =
  String(process.env.VERCEL_TOKEN ?? '').trim() || fs.readFileSync(path.join(ROOT, '.vercel-token'), 'utf8').trim();
const apiBase = String(process.env.VERCEL_API_BASE ?? 'https://api.vercel.com').replace(/\/+$/, '');

const envPath = path.join(ROOT, '.env');
const envText = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const getEnv = (key) => {
  const m = envText.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
};

const webhook = String(process.env.WECOM_WEBHOOK ?? '').trim() || getEnv('WECOM_WEBHOOK');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/site.json'), 'utf8'));
const originOf = (u) => {
  try {
    return new URL(u).origin;
  } catch {
    return '';
  }
};
const allowedOrigin = [
  ...new Set(
    [
      originOf(site.forms?.relayEndpoint),
      originOf(site.forms?.endpoint),
      originOf(site.siteUrl),
      originOf(String(process.env.SITE_ORIGIN ?? '').trim() || getEnv('SITE_ORIGIN')),
    ].filter(Boolean),
  ),
].join(',');

// Source labels: forms.sourceLabel is a per-locale map (legacy: a single string for English).
const rawLabel = site.forms?.sourceLabel;
const labels = typeof rawLabel === 'string' ? { en: rawLabel } : rawLabel && typeof rawLabel === 'object' ? rawLabel : {};
const SOURCE_ENV_SUFFIX = { es: 'ES', 'zh-CN': 'ZH', de: 'DE', ru: 'RU', ar: 'AR' };

const vars = [
  { key: 'WECOM_WEBHOOK', value: webhook },
  { key: 'INQUIRY_SOURCE', value: String(labels.en ?? '').trim() || '英语独立站1' },
  ...Object.entries(SOURCE_ENV_SUFFIX).map(([code, suffix]) => ({
    key: `INQUIRY_SOURCE_${suffix}`,
    value: String(labels[code] ?? '').trim(),
  })),
  { key: 'ALLOWED_ORIGIN', value: allowedOrigin },
];

async function api(method, urlPath, body) {
  const res = await fetch(`${apiBase}${urlPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
}

const project = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'oliter-site';
console.log(`== Resolving project ${project} (${apiBase}) ==`);
const p = await api('GET', `/v9/projects/${encodeURIComponent(project)}`);
if (p.status !== 200) {
  console.error('Failed to resolve project:', p.status, JSON.stringify(p.body).slice(0, 400));
  process.exit(1);
}
const projectId = p.body.id;
console.log('projectId:', projectId);

const listed = await api('GET', `/v10/projects/${encodeURIComponent(projectId)}/env`);
const existing = Array.isArray(listed.body?.envs) ? listed.body.envs : Array.isArray(listed.body) ? listed.body : [];

let failed = 0;
for (const v of vars) {
  if (!v.value) {
    console.log(`SKIP ${v.key} (empty value)`);
    continue;
  }
  const payload = { key: v.key, value: v.value, target: ['production', 'preview'], type: 'encrypted' };
  const found = existing.find((e) => e.key === v.key);
  const r = found
    ? await api('PATCH', `/v10/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(found.id)}`, payload)
    : await api('POST', `/v10/projects/${encodeURIComponent(projectId)}/env`, payload);
  const ok = r.status === 200 || r.status === 201;
  if (!ok) failed += 1;
  // Never print secret values; label values are non-secret display strings but keep logs short.
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${v.key} (${found ? 'updated' : 'created'}): ${r.status}${ok ? '' : ' ' + JSON.stringify(r.body).slice(0, 200)}`);
}
if (failed) {
  console.error(`${failed} env var(s) failed to update.`);
  process.exit(1);
}
console.log('Done. Env vars are set for production + preview. Redeploy the relay to apply them.');

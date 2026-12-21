#!/usr/bin/env node
/**
 * Upsert the Vercel relay environment variables through the Vercel REST API, keeping secrets out
 * of argv and logs. Reads:
 *   .vercel-token          Vercel access token (git-ignored) or env VERCEL_TOKEN
 *   .env                   WECOM_WEBHOOK, INQUIRY_SOURCE, optional SITE_ORIGIN (git-ignored)
 *   src/data/site.json     siteUrl + forms.endpoint / forms.relayEndpoint -> ALLOWED_ORIGIN
 *                          forms.sourceLabel (per-locale map or string) -> INQUIRY_SOURCE_<LANG>
 *
 * Usage:
 *   npm run env:vercel                       # project name = current folder name
 *   npm run env:vercel -- my-project         # explicit Vercel project name
 *   npm run env:vercel -- my-project --redeploy   # also trigger a production redeploy (env changes
 *                                                 # only take effect after a new deployment)
 *   npm run env:vercel -- --dry-run          # print what would be sent (values masked), no API calls
 *
 * Vercel API DNS is polluted on some networks; by default requests go to a fixed API IP with SNI
 * (override with VERCEL_API_IP). If the API host is unreachable but https://vercel.com is allowed
 * through your proxy, set VERCEL_API_BASE=https://vercel.com/api (uses fetch + HTTPS_PROXY).
 */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const dryRun = has('--dry-run');
const redeployFlag = has('--redeploy');
const positional = args.filter((a) => !a.startsWith('--'));

const tokenPath = path.join(ROOT, '.vercel-token');
const token = (process.env.VERCEL_TOKEN || (fs.existsSync(tokenPath) ? fs.readFileSync(tokenPath, 'utf8') : '')).trim();
const envPath = path.join(ROOT, '.env');
const envText = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const getEnv = (key) => {
  const m = envText.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
};

const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/site.json'), 'utf8'));
const webhook = getEnv('WECOM_WEBHOOK');

// Source labels: forms.sourceLabel is a per-locale map (legacy: a single string for English).
const rawLabel = site.forms?.sourceLabel;
const labels = typeof rawLabel === 'string' ? { en: rawLabel } : rawLabel && typeof rawLabel === 'object' ? rawLabel : {};
const SOURCE_ENV_SUFFIX = { es: 'ES', 'zh-CN': 'ZH', de: 'DE', ru: 'RU', ar: 'AR' };
const source = getEnv('INQUIRY_SOURCE') || String(labels.en ?? '').trim() || '独立站';

const originOf = (u) => { try { return new URL(u).origin; } catch { return ''; } };
const allowedOrigin = [...new Set([
  originOf(site.forms?.relayEndpoint),
  originOf(site.forms?.endpoint),
  originOf(site.siteUrl),
  originOf(String(process.env.SITE_ORIGIN ?? '').trim() || getEnv('SITE_ORIGIN')),
])].filter(Boolean).join(',');

const vars = [
  { key: 'WECOM_WEBHOOK', value: webhook },
  { key: 'INQUIRY_SOURCE', value: source },
  ...Object.entries(SOURCE_ENV_SUFFIX).map(([code, suffix]) => ({
    key: `INQUIRY_SOURCE_${suffix}`,
    value: String(labels[code] ?? '').trim(),
  })),
  { key: 'ALLOWED_ORIGIN', value: allowedOrigin },
];

const mask = (v) => (!v ? '(empty)' : v.length <= 12 ? '***' : `${v.slice(0, 8)}…(${v.length} chars)`);
if (dryRun) {
  console.log('DRY RUN — would upsert for project:', positional[0] || process.env.VERCEL_PROJECT || path.basename(ROOT));
  for (const v of vars) console.log(`  ${v.key} = ${v.key === 'ALLOWED_ORIGIN' ? v.value : mask(v.value)}${v.value ? '' : '  [skipped]'}`);
  if (redeployFlag) console.log('  --redeploy: would trigger a production redeploy afterwards');
  process.exit(0);
}
if (!token) {
  console.error('Missing Vercel token: put it in .vercel-token (git-ignored) or set VERCEL_TOKEN.');
  process.exit(2);
}

const API_BASE = String(process.env.VERCEL_API_BASE ?? '').replace(/\/+$/, '');
const API_IP = process.env.VERCEL_API_IP || '76.76.21.61';
async function apiFetch(urlPath, method, body) {
  const res = await fetch(`${API_BASE}${urlPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: res.status, body: parsed };
}
function apiDirect(urlPath, method, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = https.request(
      {
        host: API_IP,
        port: 443,
        path: urlPath,
        method,
        servername: 'api.vercel.com',
        headers: {
          Host: 'api.vercel.com',
          Authorization: `Bearer ${token}`,
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          let parsed;
          try { parsed = JSON.parse(data); } catch { parsed = data; }
          resolve({ status: res.statusCode, body: parsed });
        });
      },
    );
    req.on('error', reject);
    req.setTimeout(20000, () => req.destroy(new Error('timeout')));
    if (payload) req.write(payload);
    req.end();
  });
}
const api = (method, urlPath, body) => (API_BASE ? apiFetch(urlPath, method, body) : apiDirect(urlPath, method, body));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const project = positional[0] || process.env.VERCEL_PROJECT || path.basename(ROOT);
console.log(`== Resolving project ${project} ==`);
const p = await api('GET', `/v9/projects/${encodeURIComponent(project)}`);
if (p.status !== 200) {
  console.error('Failed to resolve project:', p.status, JSON.stringify(p.body).slice(0, 400));
  process.exit(1);
}
const projectId = p.body.id;
console.log('projectId:', projectId);

const listed = await api('GET', `/v10/projects/${encodeURIComponent(projectId)}/env`);
const existing = Array.isArray(listed.body?.envs)
  ? listed.body.envs
  : Array.isArray(listed.body)
    ? listed.body
    : [];

let envFailed = false;
for (const v of vars) {
  if (!v.value) { console.log(`SKIP ${v.key} (empty value)`); continue; }
  const payload = { key: v.key, value: v.value, target: ['production', 'preview'], type: 'encrypted' };
  const found = existing.find((e) => e.key === v.key);
  const r = found
    ? await api('PATCH', `/v10/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(found.id)}`, payload)
    : await api('POST', `/v10/projects/${encodeURIComponent(projectId)}/env`, payload);
  const ok = r.status === 200 || r.status === 201;
  if (!ok) envFailed = true;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${v.key} (${found ? 'updated' : 'created'}): ${r.status}${ok ? '' : ' ' + JSON.stringify(r.body).slice(0, 200)}`);
}
console.log('Env vars are set for production + preview.');
if (envFailed) process.exitCode = 1;

if (redeployFlag) {
  console.log('== Triggering production redeploy so the new env vars take effect ==');
  const list = await api('GET', `/v6/deployments?projectId=${encodeURIComponent(projectId)}&target=production&limit=1`);
  const dep = Array.isArray(list.body?.deployments) ? list.body.deployments[0] : null;
  if (!dep) {
    console.error('No production deployment found — deploy the project once from the Vercel dashboard first.');
    process.exitCode = 1;
  } else {
    const depId = dep.uid || dep.id;
    console.log('latest production deployment:', depId);
    const r = await api('POST', '/v13/deployments?forceNew=1', { name: project, deploymentId: depId, target: 'production' });
    if (r.status !== 200 && r.status !== 201) {
      console.error('Redeploy failed:', r.status, JSON.stringify(r.body).slice(0, 300));
      process.exitCode = 1;
    } else {
      const newId = r.body?.id || r.body?.uid;
      console.log('redeploy created:', newId);
      let state = r.body?.readyState || r.body?.status || 'QUEUED';
      for (let i = 0; i < 36 && state !== 'READY' && state !== 'ERROR' && state !== 'CANCELED'; i++) {
        await sleep(5000);
        const s = await api('GET', `/v13/deployments/${encodeURIComponent(newId)}`);
        state = s.body?.readyState || s.body?.status || state;
        if (i % 3 === 0) console.log('  state:', state);
      }
      console.log('final state:', state);
      if (state !== 'READY') {
        console.error('Deployment did not reach READY — check the Vercel dashboard.');
        process.exitCode = 1;
      }
    }
  }
}

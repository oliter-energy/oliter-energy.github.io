#!/usr/bin/env node
/** One-off helper: upsert Vercel project env vars via REST API, keeping secrets out of argv/logs. */
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const token = fs.readFileSync(path.join(ROOT, '.vercel-token'), 'utf8').trim();
const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const getEnv = (key) => {
  const m = envText.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
};

const webhook = getEnv('WECOM_WEBHOOK');
const source = getEnv('INQUIRY_SOURCE') || '英语独立站1';
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/site.json'), 'utf8'));
const originOf = (u) => { try { return new URL(u).origin; } catch { return ''; } };
const allowedOrigin = [...new Set([
  originOf(site.forms?.relayEndpoint),
  originOf(site.forms?.endpoint),
  originOf(site.siteUrl),
])].filter(Boolean).join(',');

const vars = [
  { key: 'WECOM_WEBHOOK', value: webhook },
  { key: 'INQUIRY_SOURCE', value: source },
  { key: 'ALLOWED_ORIGIN', value: allowedOrigin },
];

const API_IP = '76.76.21.61';
function api(method, urlPath, body) {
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
    req.setTimeout(15000, () => req.destroy(new Error('timeout')));
    if (payload) req.write(payload);
    req.end();
  });
}

const project = process.argv[2] || 'oliter-site';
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

for (const v of vars) {
  if (!v.value) { console.error(`WARN empty value for ${v.key}, skipping`); continue; }
  const payload = { key: v.key, value: v.value, target: ['production', 'preview'], type: 'encrypted' };
  const found = existing.find((e) => e.key === v.key);
  let r;
  if (found) {
    r = await api('PATCH', `/v10/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(found.id)}`, payload);
  } else {
    r = await api('POST', `/v10/projects/${encodeURIComponent(projectId)}/env`, payload);
  }
  const ok = r.status === 200 || r.status === 201;
  console.log(`${ok ? 'OK' : 'FAIL'} ${v.key} (${found ? 'updated' : 'created'}): ${r.status}${ok ? '' : ' ' + JSON.stringify(r.body).slice(0, 200)}`);
}
console.log('Done. Env vars are set for production + preview.');

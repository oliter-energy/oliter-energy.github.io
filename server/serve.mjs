#!/usr/bin/env node
/**
 * Zero-dependency static server + inquiry relay for a generated trade site.
 * Requires Node 18+ (global fetch / FormData / Response).
 *
 *   npm start                                  # serves dist/ + POST /api/inquiry
 *   node server/serve.mjs --port 4420 --host 127.0.0.1
 *
 * Why a server: browsers cannot POST cross-origin to qyapi.weixin.qq.com, and the
 * group-robot webhook key must NEVER ship in the public bundle. This process keeps the
 * key server-side (.env / environment) and forwards each validated inquiry as a
 * WeCom Markdown card.
 *
 * Environment (.env / .env.local at the project root; real env wins):
 *   WECOM_WEBHOOK      WeCom group robot webhook (required to deliver inquiries).
 *                      Must be https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...
 *   INQUIRY_SOURCE     Label shown in the group message (default: 英语独立站1)
 *   SITE_ORIGIN        Production origin, e.g. https://www.example.com. Used as the
 *                      default origin allowlist when ALLOWED_ORIGIN is unset.
 *   ALLOWED_ORIGIN     Comma-separated origins allowed to POST /api/inquiry.
 *                      Overrides SITE_ORIGIN. Empty = open relay (startup warns).
 *   TRUST_PROXY        Set to 1 ONLY behind a trusted reverse proxy; then the first
 *                      X-Forwarded-For entry is used for rate limiting. Default off,
 *                      because trusting that header directly lets anyone bypass the limiter.
 *   INQUIRY_RATE_MAX   Max submissions per IP per 10 minutes (default: 10)
 *   TZ_OFFSET_MIN      UTC offset in minutes for message timestamps (default: 480)
 *   PORT / HOST        Listen address (default: 4420 / 127.0.0.1; 0.0.0.0 when PORT
 *                      is provided by a hosting platform)
 */

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SOURCE,
  buildInquiryMarkdown,
  isAllowedWebhook,
  normalizeInquiry,
} from '../integrations/wecom-relay/inquiry-format.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// ---------------------------------------------------------------- configuration

function loadDotEnv(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv(path.join(ROOT, '.env'));
loadDotEnv(path.join(ROOT, '.env.local'));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' || arg === '-p') out.port = argv[++i];
    else if (arg === '--host' || arg === '-H') out.host = argv[++i];
    else if (arg.startsWith('--port=')) out.port = arg.slice(7);
    else if (arg.startsWith('--host=')) out.host = arg.slice(7);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const HOST = args.host || process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const PORT = Number(args.port || process.env.PORT || 4420);

const WECOM_WEBHOOK = String(process.env.WECOM_WEBHOOK ?? '').trim();
const INQUIRY_SOURCE = String(process.env.INQUIRY_SOURCE ?? '').trim() || DEFAULT_SOURCE;
const TZ_OFFSET_MIN = process.env.TZ_OFFSET_MIN === undefined ? 480 : Number(process.env.TZ_OFFSET_MIN);
const TRUST_PROXY = /^(1|true|yes)$/i.test(String(process.env.TRUST_PROXY ?? '').trim());
const SITE_ORIGIN = String(process.env.SITE_ORIGIN ?? '').trim().replace(/\/+$/, '');
const ALLOWED_ORIGINS = (String(process.env.ALLOWED_ORIGIN ?? '') || SITE_ORIGIN)
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const DEV_ORIGINS = [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];
const RATE_MAX = Math.max(1, Number(process.env.INQUIRY_RATE_MAX) || 10);
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 64 * 1024;
const WECOM_TIMEOUT_MS = 10000;

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error(`[serve] ${DIST} is missing or not built. Run "npm run build" first.`);
  process.exit(1);
}
if (WECOM_WEBHOOK && !isAllowedWebhook(WECOM_WEBHOOK)) {
  console.error('[serve] WECOM_WEBHOOK is not a valid https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=... URL. Refusing to send lead data to an untrusted endpoint.');
  process.exit(1);
}

// ---------------------------------------------------------------- helpers

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

const nowStamp = () => new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
const maskWebhook = (url) => String(url).replace(/key=[^&]+/i, 'key=***');

function cacheControl(pathname) {
  if (pathname.startsWith('/_astro/')) return 'public, max-age=31536000, immutable';
  if (pathname.startsWith('/images/')) return 'public, max-age=604800';
  if (pathname.startsWith('/docs/')) return 'public, max-age=86400';
  if (pathname.endsWith('.html') || pathname.endsWith('/')) return 'no-cache';
  return 'public, max-age=3600';
}

// In-memory rate limiter for the inquiry endpoint (per client IP, 10-minute window).
const hits = new Map();

function clientIp(req) {
  // X-Forwarded-For is client-controllable: only trust it behind a configured proxy.
  if (TRUST_PROXY) {
    const forwarded = req.headers['x-forwarded-for'];
    const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    const ip = String(first ?? '').split(',')[0].trim();
    if (ip) return ip;
  }
  return req.socket.remoteAddress || 'unknown';
}

/**
 * Best-effort country hint from CDN / reverse-proxy headers — no extra dependencies.
 * Cloudflare sets CF-IPCountry; Vercel/Netlify set x-vercel-ip-country, etc.
 * Used only for display in the group message (never for security decisions), and only
 * when the visitor left the country field blank. Browser locale is the fallback.
 */
function detectedCountry(req) {
  const header = (name) => {
    const value = req.headers[name];
    return String(Array.isArray(value) ? value[0] : value ?? '').trim();
  };
  for (const name of ['cf-ipcountry', 'x-vercel-ip-country', 'x-vercel-ip-country-region', 'x-country-code', 'x-geoip-country']) {
    const code = header(name);
    if (code && code.toLowerCase() !== 'xx') return code;
  }
  return '';
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, list] of hits) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Turn a request body (JSON / multipart FormData / urlencoded) into a flat string map. */
async function parseFields(req, buffer) {
  const contentType = String(req.headers['content-type'] ?? '');
  const lower = contentType.toLowerCase();

  if (lower.includes('application/json')) {
    const parsed = JSON.parse(buffer.toString('utf8') || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid payload');
    const out = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') out[key] = String(value);
    }
    return out;
  }

  if (lower.includes('multipart/form-data')) {
    const form = await new Response(buffer, { headers: { 'content-type': contentType } }).formData();
    const out = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') out[key] = value;
    }
    return out;
  }

  if (lower.includes('application/x-www-form-urlencoded')) {
    const out = {};
    for (const [key, value] of new URLSearchParams(buffer.toString('utf8')).entries()) out[key] = value;
    return out;
  }

  throw new Error('unsupported content type');
}

// ---------------------------------------------------------------- HTTP handlers

function corsHeaders(req) {
  const origin = req.headers.origin;
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (ALLOWED_ORIGINS.length === 0) {
    // Documented open-relay mode. Prefer SITE_ORIGIN / ALLOWED_ORIGIN in production.
    headers['Access-Control-Allow-Origin'] = '*';
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else if (origin && DEV_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function sendJson(req, res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...corsHeaders(req),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function handleInquiry(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.length && origin && !ALLOWED_ORIGINS.includes(origin) && !DEV_ORIGINS.includes(origin)) {
    sendJson(req, res, 403, { ok: false, error: 'Origin not allowed.' });
    return;
  }

  const ip = clientIp(req);
  if (rateLimited(ip)) {
    console.warn(`[inquiry] ${nowStamp()} rate limited ${ip}`);
    sendJson(req, res, 429, { ok: false, error: 'Too many enquiries from this address. Please email us directly.' });
    return;
  }

  let fields;
  try {
    const buffer = await readBody(req);
    fields = await parseFields(req, buffer);
  } catch (error) {
    const status = error?.status === 413 ? 413 : 400;
    sendJson(req, res, status, { ok: false, error: status === 413 ? 'Payload too large.' : 'Invalid form submission.' });
    return;
  }

  const { bot, errors, data } = normalizeInquiry(fields, { detectedCountry: detectedCountry(req) });
  if (bot) {
    // Honeypot triggered: pretend success, never notify the group.
    sendJson(req, res, 200, { ok: true });
    return;
  }
  if (errors.length) {
    sendJson(req, res, 400, { ok: false, error: errors[0] });
    return;
  }

  // Page attribution: prefer the value posted by the form, otherwise the Referer path.
  if (!data.page && req.headers.referer) {
    try {
      const ref = new URL(req.headers.referer);
      data.page = ALLOWED_ORIGINS.includes(ref.origin) || DEV_ORIGINS.includes(ref.origin) ? ref.pathname || '/contact/' : '/contact/';
    } catch {
      data.page = '/contact/';
    }
  }

  if (!WECOM_WEBHOOK) {
    console.error('[inquiry] WECOM_WEBHOOK is not configured (set it in .env or the environment).');
    sendJson(req, res, 500, { ok: false, error: 'Inquiry delivery is not configured.' });
    return;
  }

  const content = buildInquiryMarkdown(data, { source: INQUIRY_SOURCE, env: process.env, tzOffsetMin: TZ_OFFSET_MIN });

  try {
    const upstream = await fetch(WECOM_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msgtype: 'markdown', markdown: { content } }),
      signal: AbortSignal.timeout(WECOM_TIMEOUT_MS),
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok || (typeof result.errcode === 'number' && result.errcode !== 0)) {
      console.error(
        `[inquiry] ${nowStamp()} WeCom rejected the message: http=${upstream.status} errcode=${result.errcode ?? '-'} errmsg=${result.errmsg ?? '-'} webhook=${maskWebhook(WECOM_WEBHOOK)}`,
      );
      sendJson(req, res, 502, { ok: false, error: 'The notification service did not accept the message.' });
      return;
    }
    console.log(`[inquiry] ${nowStamp()} ${data.name} <${data.email}> type=${data.inquiry_type} product=${data.product || '-'} -> delivered (${INQUIRY_SOURCE})`);
    sendJson(req, res, 200, { ok: true });
  } catch (error) {
    console.error(`[inquiry] ${nowStamp()} failed to reach WeCom: ${error?.name === 'TimeoutError' ? 'timeout' : error?.message ?? error}`);
    sendJson(req, res, 502, { ok: false, error: 'The notification service is unreachable.' });
  }
}

const BASE_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

async function serveStatic(req, res, pathname, search) {
  const method = req.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (relative.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const target = path.resolve(DIST, '.' + relative);
  if (target !== DIST && !target.startsWith(DIST + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let filePath = target;
  let stat = null;
  try {
    stat = await fsp.stat(target);
  } catch {
    stat = null;
  }

  if (stat?.isDirectory()) {
    if (!pathname.endsWith('/')) {
      // Astro pages live in directories: redirect /about -> /about/ (canonical trailing slash).
      res.writeHead(301, { Location: encodeURI(pathname + '/' + search) });
      res.end();
      return;
    }
    filePath = path.join(target, 'index.html');
  }

  let data;
  try {
    data = await fsp.readFile(filePath);
  } catch {
    // Not found: serve the branded 404 page with a real 404 status.
    try {
      const notFound = await fsp.readFile(path.join(DIST, '404.html'));
      res.writeHead(404, {
        'Content-Type': MIME['.html'],
        'Cache-Control': 'no-cache',
        'Content-Length': notFound.length,
        ...BASE_SECURITY_HEADERS,
      });
      res.end(method === 'HEAD' ? undefined : notFound);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    }
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': cacheControl(pathname),
    ...BASE_SECURITY_HEADERS,
  });
  res.end(method === 'HEAD' ? undefined : data);
}

// ---------------------------------------------------------------- server

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const { pathname, search } = url;

  try {
    if (pathname === '/api/inquiry' || pathname === '/api/inquiry/') {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders(req));
        res.end();
        return;
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { Allow: 'POST, OPTIONS', 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed.' }));
        return;
      }
      await handleInquiry(req, res);
      return;
    }

    // Health probe is diagnostics-only: do not expose configuration to the public internet.
    if (pathname === '/healthz') {
      const remote = req.socket.remoteAddress ?? '';
      if (/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(remote)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, wecomConfigured: Boolean(WECOM_WEBHOOK), source: INQUIRY_SOURCE }));
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
      }
      return;
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Not found.' }));
      return;
    }

    await serveStatic(req, res, pathname, search);
  } catch (error) {
    console.error(`[serve] ${nowStamp()} unhandled error for ${pathname}:`, error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    } else {
      res.end();
    }
  }
});

server.on('error', (error) => {
  if (error?.code === 'EADDRINUSE') {
    console.error(`[serve] port ${PORT} is already in use. Stop the other process or pass --port <other>.`);
    process.exit(1);
  }
  console.error('[serve] server error:', error);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`[serve] site: http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}/`);
  console.log(`[serve] inquiry endpoint: POST /api/inquiry -> 来源：${INQUIRY_SOURCE}`);
  if (WECOM_WEBHOOK) {
    console.log(`[serve] WeCom robot: configured (${maskWebhook(WECOM_WEBHOOK)})`);
  } else {
    console.warn('[serve] WeCom robot: NOT configured — set WECOM_WEBHOOK in .env (inquiries will return HTTP 500).');
  }
  if (ALLOWED_ORIGINS.length) console.log(`[serve] allowed origins: ${ALLOWED_ORIGINS.join(', ')} + local dev origins`);
  else console.warn('[serve] SECURITY: no SITE_ORIGIN / ALLOWED_ORIGIN set — /api/inquiry accepts any origin. Set SITE_ORIGIN in .env before exposing this server.');
  if (TRUST_PROXY) console.log('[serve] TRUST_PROXY=1: using X-Forwarded-For for rate limiting');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}

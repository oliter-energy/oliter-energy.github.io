/**
 * Vercel Serverless Function — website enquiry -> WeCom (企业微信) group robot.
 *
 * Route: POST /api/inquiry (and OPTIONS for CORS preflight).
 *
 * Why: browsers cannot POST cross-origin to qyapi.weixin.qq.com, and the robot
 * webhook key must never ship in the public bundle. This function runs on Vercel
 * (Node.js runtime), reads the key from the WECOM_WEBHOOK environment variable,
 * validates the enquiry, and forwards it as a Markdown card.
 *
 * Validation + message formatting are shared with server/serve.mjs and the
 * Cloudflare Worker in integrations/wecom-relay/inquiry-format.mjs.
 *
 * Environment variables (Vercel dashboard > Settings > Environment Variables):
 *   WECOM_WEBHOOK    (required) https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...
 *   ALLOWED_ORIGIN   (required) comma-separated origins allowed to POST, e.g.
 *                    https://www.example.com,https://user.github.io
 *                    Localhost / 127.0.0.1 origins (any port) are always accepted so the
 *                    ESS Site Ops preview (127.0.0.1:<random port>) and local dev can submit.
 *                    Requests with no Origin header (server-side callers such as the
 *                    "send test inquiry" button or curl) are accepted as well: browsers
 *                    always send Origin on cross-origin POST.
 *   INQUIRY_SOURCE   (optional) base source label shown in the group, default 英语独立站1
 *   INQUIRY_SOURCE_<LANG> (optional) per-language labels: INQUIRY_SOURCE_ES, INQUIRY_SOURCE_ZH,
 *                    INQUIRY_SOURCE_DE, INQUIRY_SOURCE_RU, INQUIRY_SOURCE_AR. When unset, the
 *                    hidden `source` field posted by the contact page is used instead.
 *   TZ_OFFSET_MIN    (optional) UTC offset in minutes, default 480
 *   INQUIRY_RATE_MAX (optional) max submissions per IP per 10 minutes, default 10
 *
 * Note: the rate limiter is in-memory and therefore best-effort on serverless
 * platforms (each function instance has its own map). Keep ALLOWED_ORIGIN set.
 */

import {
  DEFAULT_SOURCE,
  buildInquiryMarkdown,
  isAllowedWebhook,
  normalizeInquiry,
} from '../integrations/wecom-relay/inquiry-format.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const WECOM_TIMEOUT_MS = 9000; // Vercel Hobby maxDuration is 10s; leave headroom.

const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGIN ?? '')
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const RATE_MAX = Math.max(1, Number(process.env.INQUIRY_RATE_MAX) || 10);
const RATE_WINDOW_MS = 10 * 60 * 1000;
const rateBuckets = new Map();
const LOCAL_ORIGIN_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i;

/**
 * Browser callers must be on the explicit allowlist (or a local preview/dev origin).
 * Server-side callers send no Origin header at all, and browsers always send Origin on
 * cross-origin POST, so an absent Origin cannot come from a third-party web page.
 */
function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  return LOCAL_ORIGIN_RE.test(origin);
}

function rateKey(req) {
  const forwarded = String(req.headers?.['x-vercel-forwarded-for'] ?? req.headers?.['x-forwarded-for'] ?? '')
    .split(',')[0]
    .trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

function tooManyRequests(req) {
  const key = rateKey(req);
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now - entry.start >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (rateBuckets.size > 1000) {
    for (const [storedKey, value] of rateBuckets) {
      if (now - value.start >= RATE_WINDOW_MS) rateBuckets.delete(storedKey);
    }
  }
  return entry.count > RATE_MAX;
}

function corsHeaders(req) {
  const origin = String(req.headers?.origin ?? '');
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  // Never reflect an arbitrary origin or emit Access-Control-Allow-Origin: *.
  if (origin && isAllowedOrigin(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function sendJson(res, status, payload, extra = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  const headers = {
    ...extra,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw Object.assign(new Error('payload too large'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Turn a request body (JSON / multipart / urlencoded) into a flat string map. */
async function parseFields(req, buffer) {
  const contentType = String(req.headers?.['content-type'] ?? '');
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

  if (lower.includes('multipart/form-data') || lower.includes('application/x-www-form-urlencoded')) {
    const form = await new Response(buffer, { headers: { 'content-type': contentType } }).formData();
    const out = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') out[key] = value;
    }
    return out;
  }

  throw new Error('unsupported content type');
}

/** Best-effort country from Vercel's edge headers (accurate: based on visitor IP). */
function detectedCountry(req) {
  const header = (name) => {
    const value = req.headers?.[name];
    return String(Array.isArray(value) ? value[0] : value ?? '').trim();
  };
  for (const name of ['x-vercel-ip-country', 'cf-ipcountry', 'x-country-code', 'x-geoip-country']) {
    const code = header(name);
    if (code && code.toLowerCase() !== 'xx') return code;
  }
  return '';
}

export default async function handler(req, res) {
  const cors = corsHeaders(req);
  for (const [key, value] of Object.entries(cors)) res.setHeader(key, value);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }
  // A serverless relay without an allowlist is an open proxy for spam. Refuse to run.
  if (ALLOWED_ORIGINS.length === 0) {
    sendJson(res, 503, { ok: false, error: 'Relay origin allowlist is not configured.' });
    return;
  }

  const origin = String(req.headers?.origin ?? '');
  if (!isAllowedOrigin(origin)) {
    sendJson(res, 403, { ok: false, error: 'Origin not allowed.' });
    return;
  }
  if (tooManyRequests(req)) {
    sendJson(res, 429, { ok: false, error: 'Too many requests. Please try again later.' });
    return;
  }

  let fields;
  try {
    const buffer = await readBody(req);
    fields = await parseFields(req, buffer);
  } catch (error) {
    const status = error?.status === 413 ? 413 : 400;
    sendJson(res, status, {
      ok: false,
      error: status === 413 ? 'Payload too large.' : 'Invalid form submission.',
    });
    return;
  }

  const { bot, errors, data } = normalizeInquiry(fields, { detectedCountry: detectedCountry(req) });
  if (bot) {
    sendJson(res, 200, { ok: true }); // pretend success, never notify the group
    return;
  }
  if (errors.length) {
    sendJson(res, 400, { ok: false, error: errors[0] });
    return;
  }

  if (!data.page) {
    const referer = String(req.headers?.referer ?? '');
    if (referer) {
      try {
        data.page = new URL(referer).pathname || '/contact/';
      } catch {
        /* ignore malformed referer */
      }
    }
  }

  const webhook = String(process.env.WECOM_WEBHOOK ?? '').trim();
  if (!webhook) {
    sendJson(res, 500, { ok: false, error: 'Inquiry delivery is not configured.' });
    return;
  }
  // SSRF / exfiltration guard: only a real WeCom robot URL may receive lead data.
  if (!isAllowedWebhook(webhook)) {
    sendJson(res, 500, { ok: false, error: 'Inquiry delivery is misconfigured.' });
    return;
  }

  const source = String(process.env.INQUIRY_SOURCE ?? '').trim() || DEFAULT_SOURCE;
  const tzOffsetMin = process.env.TZ_OFFSET_MIN === undefined ? 480 : Number(process.env.TZ_OFFSET_MIN);
  const content = buildInquiryMarkdown(data, { source, env: process.env, tzOffsetMin });

  try {
    const upstream = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msgtype: 'markdown', markdown: { content } }),
      signal: AbortSignal.timeout(WECOM_TIMEOUT_MS),
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok || (typeof result.errcode === 'number' && result.errcode !== 0)) {
      sendJson(res, 502, { ok: false, error: 'The notification service did not accept the message.' });
      return;
    }
    sendJson(res, 200, { ok: true });
  } catch {
    sendJson(res, 502, { ok: false, error: 'The notification service is unreachable.' });
  }
}

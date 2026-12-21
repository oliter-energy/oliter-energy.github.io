/**
 * Cloudflare Worker relay (backup) — website enquiry -> WeCom (企业微信) group robot.
 *
 * This is the OPTIONAL Cloudflare alternative to `api/inquiry.mjs` (Vercel).
 * The preferred deployment is GitHub Pages + Vercel; this file is kept in sync
 * with the same shared validation/formatting module so no behaviour drifts.
 *
 * Accepts both multipart/form-data (what /contact/ posts) and JSON:
 *   - enquiry form submissions -> { type: "inquiry", ... } or plain form fields
 *   - email link-open events   -> { event: "email_link_open", ... } (OpenTracker)
 *
 * Setup:
 *   1. wrangler deploy --config integrations/wecom-relay/wrangler.toml
 *   2. wrangler secret put WECOM_WEBHOOK --config ...
 *      -> https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...
 *   3. Set ALLOWED_ORIGIN (comma-separated) and INQUIRY_SOURCE=英语独立站1 in vars.
 *   4. Point forms.endpoint at https://<worker-host>/inquiry (or a custom domain).
 *
 * Secrets never ship in the static site. Origin allowlist, per-IP best-effort
 * rate limit, honeypot, 64 KB body cap and Markdown neutralisation are shared
 * with the Node/Vercel relays.
 */

import {
  DEFAULT_SOURCE,
  buildInquiryMarkdown,
  isAllowedWebhook,
  neutralizeMarkup,
  normalizeInquiry,
} from './inquiry-format.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const WECOM_TIMEOUT_MS = 9000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const rateBuckets = new Map();

function rateLimited(ip, max) {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= max) {
    rateBuckets.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 1000) {
    for (const [key, list] of rateBuckets) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) rateBuckets.delete(key);
    }
  }
  return false;
}

const clamp = (value, max) => neutralizeMarkup(value).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max);

const pad = (n) => String(n).padStart(2, '0');
function formatTime(iso, offsetMinutes) {
  const date = iso instanceof Date ? iso : new Date(iso ?? Date.now());
  const base = Number.isNaN(date.getTime()) ? new Date() : date;
  const tz = Number.isFinite(Number(offsetMinutes)) ? Number(offsetMinutes) : 480;
  const local = new Date(base.getTime() + tz * 60000);
  const sign = tz >= 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(tz) / 60);
  const mins = Math.abs(tz) % 60;
  const zone = `UTC${sign}${hours}${mins ? ':' + pad(mins) : ''}`;
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())} (${zone})`;
}

function formatOpenEvent(data, env) {
  const reopen = String(data.event ?? '') === 'email_link_reopen' || Number(data.openCount) > 1;
  const email = clamp(data.email, 160) || '(unknown)';
  const name = clamp(data.name, 80);
  const campaign = clamp(data.campaign, 80);
  const page = clamp(data.page, 200) || '/';
  const title = clamp(data.pageTitle, 160);
  const referrer = clamp(data.referrer, 200);
  const count = Math.max(1, Number(data.openCount) || 1);
  const tz = env.TZ_OFFSET_MIN === undefined ? 480 : Number(env.TZ_OFFSET_MIN);

  const lines = [
    `**邮件链接被打开** ${reopen ? '<font color="warning">再次打开</font>' : '<font color="info">首次打开</font>'}`,
    `> 收件人：${email}`,
  ];
  if (name) lines.push(`> 姓名：${name}`);
  if (campaign) lines.push(`> 活动：${campaign}`);
  lines.push(`> 打开页面：${page}${title ? ` ${title}` : ''}`);
  lines.push(`> 打开次数：${count}`);
  if (referrer) lines.push(`> 来源：${referrer}`);
  lines.push(`> 时间：${formatTime(data.ts, tz)}`);
  return lines.join('\n');
}

async function verifyTurnstile(token, request, env) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token,
    remoteip: request.headers.get('CF-Connecting-IP') ?? '',
  });
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const result = await res.json();
    return result.success === true;
  } catch {
    return false;
  }
}

async function parseFields(text, contentType) {
  if (contentType.includes('application/json')) {
    const parsed = JSON.parse(text || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid payload');
    return parsed;
  }
  if (contentType.includes('multipart/form-data')) {
    const form = await new Response(text, { headers: { 'content-type': contentType } }).formData();
    const out = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') out[key] = value;
    }
    return out;
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const out = {};
    for (const [key, value] of new URLSearchParams(text).entries()) out[key] = value;
    return out;
  }
  throw new Error('unsupported content type');
}

function edgeCountry(request) {
  const code = request.headers.get('cf-ipcountry') || request.headers.get('x-vercel-ip-country') || '';
  return code && code.toLowerCase() !== 'xx' ? code : '';
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGIN ?? '')
      .split(',')
      .map((value) => value.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const origin = request.headers.get('Origin') ?? '';
    const originAllowed = allowed.length === 0 || allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (allowed.length === 0) cors['Access-Control-Allow-Origin'] = '*';
    else if (originAllowed && origin) cors['Access-Control-Allow-Origin'] = origin;
    const reply = (payload, status = 200) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method === 'GET') return reply({ ok: true, service: 'oliter-inquiry-relay' });
    if (request.method !== 'POST') return reply({ ok: false, error: 'method not allowed' }, 405);
    if (!originAllowed) return reply({ ok: false, error: 'origin not allowed' }, 403);
    const rateMax = Math.max(1, Number(env.INQUIRY_RATE_MAX) || 10);
    if (rateLimited(request.headers.get('CF-Connecting-IP') || 'unknown', rateMax)) {
      return reply({ ok: false, error: 'too many requests, please try again later' }, 429);
    }
    if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) {
      return reply({ ok: false, error: 'payload too large' }, 413);
    }

    let fields;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return reply({ ok: false, error: 'payload too large' }, 413);
      fields = await parseFields(text, String(request.headers.get('content-type') ?? '').toLowerCase());
    } catch {
      return reply({ ok: false, error: 'invalid form submission' }, 400);
    }

    const isOpenEvent = fields.event === 'email_link_open' || fields.event === 'email_link_reopen';
    let webhook;
    let content;

    if (isOpenEvent) {
      webhook = env.WECOM_WEBHOOK || env.INQUIRY_WEBHOOK;
      if (!webhook) return reply({ ok: false, error: 'WECOM_WEBHOOK secret is not set' }, 500);
      if (!isAllowedWebhook(webhook)) return reply({ ok: false, error: 'webhook secret is not a valid WeCom robot URL' }, 500);
      content = formatOpenEvent(fields, env);
    } else {
      const { bot, errors, data } = normalizeInquiry(fields, { detectedCountry: edgeCountry(request) });
      if (bot) return reply({ ok: true });
      if (errors.length) return reply({ ok: false, error: errors[0] }, 400);
      if (env.TURNSTILE_SECRET && !(await verifyTurnstile(String(fields.turnstileToken ?? ''), request, env))) {
        return reply({ ok: false, error: 'turnstile verification failed' }, 403);
      }
      webhook = env.INQUIRY_WEBHOOK || env.WECOM_WEBHOOK;
      if (!webhook) return reply({ ok: false, error: 'INQUIRY_WEBHOOK / WECOM_WEBHOOK secret is not set' }, 500);
      if (!isAllowedWebhook(webhook)) return reply({ ok: false, error: 'webhook secret is not a valid WeCom robot URL' }, 500);
      content = buildInquiryMarkdown(data, {
        source: String(env.INQUIRY_SOURCE ?? '').trim() || DEFAULT_SOURCE,
        env,
        tzOffsetMin: env.TZ_OFFSET_MIN === undefined ? 480 : Number(env.TZ_OFFSET_MIN),
      });
    }

    let res;
    let result = {};
    try {
      res = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msgtype: 'markdown', markdown: { content } }),
        signal: AbortSignal.timeout(WECOM_TIMEOUT_MS),
      });
      result = await res.json().catch(() => ({}));
    } catch (error) {
      return reply(
        { ok: false, error: error?.name === 'TimeoutError' ? 'wecom timeout' : 'wecom unreachable' },
        502,
      );
    }
    if (!res.ok || (typeof result.errcode === 'number' && result.errcode !== 0)) {
      return reply({ ok: false, error: `wecom ${res.status} ${result.errmsg ?? ''}`.trim() }, 502);
    }
    return reply({ ok: true, kind: isOpenEvent ? 'email_link_open' : 'inquiry' });
  },
};

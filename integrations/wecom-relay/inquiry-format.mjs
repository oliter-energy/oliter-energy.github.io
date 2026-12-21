/**
 * Shared, dependency-free inquiry helpers for the WeCom (企业微信) group robot relay.
 *
 * Used by BOTH:
 *   - server/serve.mjs                      (self-hosted Node static server + relay, `npm start`)
 *   - integrations/wecom-relay/worker.js   (Cloudflare Worker for static hosting)
 *
 * No Node-only APIs here, so the same file runs in Workers and in Node 18+.
 * The WeCom webhook URL/key is NEVER referenced in this file: it stays server-side.
 *
 * Security note: every value below is USER-CONTROLLED and ends up inside a WeCom
 * Markdown message shown in a work group. Sanitisation must therefore remove
 * Markdown/WeCom markup (`<font ...>`, `<@userid>`, `[label](url)`, `> fake field`,
 * code fences) as well as control characters, otherwise a submitter can inject a
 * phishing link or a fake "公司/邮箱/时间" line into the notification card.
 */

const encoder = new TextEncoder();

export const DEFAULT_SOURCE = '英语独立站1';
export const WECOM_MARKDOWN_LIMIT = 4000; // WeCom hard limit is 4096 bytes; keep a small margin.

const INQUIRY_TYPES = {
  rfq: '报价 / RFQ',
  datasheet: '规格书索取',
  technical: '技术咨询',
  other: '其他',
};

/** Languages the public site may be viewed in (lowercase input -> canonical code + label). */
const PAGE_LANGUAGES = {
  en: ['en', 'English'],
  es: ['es', 'Español'],
  'zh-cn': ['zh-CN', '简体中文'],
  zh: ['zh-CN', '简体中文'],
  de: ['de', 'Deutsch'],
  ru: ['ru', 'Русский'],
  ar: ['ar', 'العربية'],
};

/** Canonical page language code from a form field, or '' when absent/not supported. */
export function normalizePageLanguage(value) {
  const hit = PAGE_LANGUAGES[String(value ?? '').trim().toLowerCase()];
  return hit ? hit[0] : '';
}

/** Human-readable "Español (es)" for non-English leads; '' for English or unknown. */
export function pageLanguageLabel(code) {
  const canonical = normalizePageLanguage(code);
  if (!canonical || canonical === 'en') return '';
  const hit = Object.values(PAGE_LANGUAGES).find(([c]) => c === canonical);
  return hit ? `${hit[1]} (${canonical})` : canonical;
}

/** Per-language env suffix for the group-card source label (INQUIRY_SOURCE_ES, INQUIRY_SOURCE_ZH …). */
const SOURCE_ENV_SUFFIX = {
  es: 'ES',
  'zh-CN': 'ZH',
  de: 'DE',
  ru: 'RU',
  ar: 'AR',
};

/**
 * Source label shown in the group card for the site/language a lead came from.
 * Priority for non-English leads:
 *   1. per-language env override INQUIRY_SOURCE_<LANG> (e.g. INQUIRY_SOURCE_ES)
 *   2. the hidden `source` field posted by the contact form (site.json#forms.sourceLabel[locale])
 *   3. the base INQUIRY_SOURCE env var / DEFAULT_SOURCE
 * English leads always use the base label so the canonical English source never shifts.
 */
export function resolveSourceLabel(options = {}) {
  const env = options.env ?? (typeof process !== 'undefined' ? process.env : {}) ?? {};
  const base = cleanLine(options.baseSource ?? env.INQUIRY_SOURCE, 40) || DEFAULT_SOURCE;
  const code = normalizePageLanguage(options.pageLanguage);
  if (!code || code === 'en') return base;
  const suffix = SOURCE_ENV_SUFFIX[code];
  const envLabel = suffix ? cleanLine(env[`INQUIRY_SOURCE_${suffix}`], 40) : '';
  const posted = cleanLine(options.postedSource, 40);
  return envLabel || posted || base;
}

const byteLength = (text) => encoder.encode(text).length;

/**
 * Neutralise Markdown / WeCom markup in a user-supplied string.
 * - control characters (except \n, kept by callers) and NUL are dropped
 * - `<` `>` and backticks are removed (kills <font>, <@user>, block quotes, code)
 * - `[` `]` are replaced with full-width equivalents (kills [text](url) links)
 * - leading list/heading/quote markers are stripped so a line cannot pose as a field
 */
export function neutralizeMarkup(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[<>`]/g, '')
    .replace(/\[/g, '［')
    .replace(/\]/g, '］')
    .replace(/^[ \t]*[>#*+\-]+[ \t]+/gm, '');
}

/** Single-line field: strip line breaks, collapse whitespace, clamp length. */
export function cleanLine(value, max) {
  return neutralizeMarkup(value)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, max);
}

/** Multi-line field: keep line breaks, sanitise each line, clamp length. */
export function cleanBlock(value, max) {
  return neutralizeMarkup(value)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** Validate a WeCom robot webhook URL and reject anything else (SSRF / exfiltration guard). */
export function isAllowedWebhook(value) {
  try {
    const url = new URL(String(value ?? '').trim());
    if (url.protocol !== 'https:') return false;
    if (url.hostname !== 'qyapi.weixin.qq.com') return false;
    if (!/^\/cgi-bin\/webhook\/send$/i.test(url.pathname)) return false;
    if (!/^[A-Za-z0-9-]{16,}$/.test(url.searchParams.get('key') ?? '')) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate and normalise a submitted inquiry.
 * @param {Record<string, unknown>} input raw fields (FormData / JSON object)
 * @param {{ detectedCountry?: string }} [options] optional edge geo fallback (e.g. Vercel)
 * @returns {{ bot: boolean, errors: string[], data: Record<string, string> }}
 */
export function normalizeInquiry(input, options = {}) {
  const raw = input && typeof input === 'object' ? input : {};
  const get = (key) => (raw[key] === undefined || raw[key] === null ? '' : String(raw[key]));

  // Honeypot: bots fill every field, humans never see it. Caller should pretend success.
  if (cleanLine(get('website'), 20) !== '') {
    return { bot: true, errors: [], data: {} };
  }

  // Country priority: manually typed > CDN/edge IP header > browser-language hint
  // posted by the contact page as `detected_country`.
  const typedCountry = cleanLine(get('country'), 120);
  const autoCountry =
    cleanLine(options?.detectedCountry ?? '', 120) || cleanLine(get('detected_country'), 120);
  const data = {
    name: cleanLine(get('name'), 120),
    company: cleanLine(get('company'), 160),
    email: cleanLine(get('email'), 160),
    phone: cleanLine(get('phone'), 80),
    country: typedCountry || autoCountry,
    country_auto: !typedCountry && Boolean(autoCountry),
    inquiry_type: Object.prototype.hasOwnProperty.call(INQUIRY_TYPES, get('inquiry_type')) ? get('inquiry_type') : 'other',
    product: cleanLine(get('product'), 120),
    product_label: cleanLine(get('product_label') || get('product_name'), 160),
    quantity: cleanLine(get('quantity'), 120),
    referral_source: cleanLine(get('referral_source'), 80),
    page: cleanLine(get('page'), 200),
    page_language: normalizePageLanguage(get('page_language') || get('locale')),
    // Hidden field the contact form fills per locale (site.json#forms.sourceLabel).
    source: cleanLine(get('source'), 40),
    tracking_email: cleanLine(get('tracking_email'), 160),
    tracking_campaign: cleanLine(get('tracking_campaign'), 120),
    message: cleanBlock(get('message'), 4000),
  };

  if (data.page && (data.page[0] !== '/' || data.page.startsWith('//'))) data.page = '/';

  // Only the email is mandatory — every other field is optional so visitors are
  // not discouraged from submitting. The server still sanitises/blocks markup.
  const errors = [];
  if (!EMAIL_RE.test(data.email)) errors.push('Please enter a valid email address.');
  return { bot: false, errors, data };
}

/** Map common ISO-3166 alpha-2 codes to Chinese names; keep free-text as typed. */
const COUNTRY_NAMES = {
  CN: '中国', HK: '中国香港', TW: '中国台湾', MO: '中国澳门',
  US: '美国', CA: '加拿大', MX: '墨西哥', BR: '巴西', AR: '阿根廷', CL: '智利',
  GB: '英国', IE: '爱尔兰', DE: '德国', FR: '法国', IT: '意大利', ES: '西班牙',
  NL: '荷兰', BE: '比利时', PL: '波兰', SE: '瑞典', NO: '挪威', DK: '丹麦',
  FI: '芬兰', CH: '瑞士', AT: '奥地利', PT: '葡萄牙', CZ: '捷克', GR: '希腊',
  TR: '土耳其', RU: '俄罗斯', UA: '乌克兰', RO: '罗马尼亚', HU: '匈牙利',
  AE: '阿联酋', SA: '沙特阿拉伯', QA: '卡塔尔', KW: '科威特', IL: '以色列',
  EG: '埃及', ZA: '南非', NG: '尼日利亚', KE: '肯尼亚', MA: '摩洛哥',
  IN: '印度', PK: '巴基斯坦', BD: '孟加拉国', LK: '斯里兰卡', VN: '越南',
  TH: '泰国', MY: '马来西亚', SG: '新加坡', ID: '印度尼西亚', PH: '菲律宾',
  KR: '韩国', JP: '日本', AU: '澳大利亚', NZ: '新西兰', KZ: '哈萨克斯坦',
  UZ: '乌兹别克斯坦',
};

export function countryLabel(value) {
  const text = String(value ?? '').trim();
  return COUNTRY_NAMES[text.toUpperCase()] ?? text;
}

const pad = (n) => String(n).padStart(2, '0');

export function formatTime(dateInput, offsetMinutes = 480) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput ?? Date.now());
  const base = Number.isNaN(date.getTime()) ? new Date() : date;
  const tz = Number.isFinite(Number(offsetMinutes)) ? Number(offsetMinutes) : 480;
  const local = new Date(base.getTime() + tz * 60000);
  const sign = tz >= 0 ? '+' : '-';
  const hours = Math.floor(Math.abs(tz) / 60);
  const mins = Math.abs(tz) % 60;
  const zone = `UTC${sign}${hours}${mins ? ':' + pad(mins) : ''}`;
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())} (${zone})`;
}

/**
 * Build the WeCom Markdown message for a normalised inquiry.
 * The source label identifies which website the lead came from.
 */
export function buildInquiryMarkdown(data, options = {}) {
  const source =
    cleanLine(
      resolveSourceLabel({
        pageLanguage: data.page_language,
        postedSource: data.source,
        baseSource: options.source,
        env: options.env,
      }),
      40,
    ) || DEFAULT_SOURCE;
  const tz = options.tzOffsetMin === undefined ? 480 : options.tzOffsetMin;
  const now = options.now instanceof Date ? options.now : new Date();

  const product = data.product_label || data.product || '未指定（需协助选型）';

  const build = (message) => {
    const lines = [
      `**新询盘 · ${source}** <font color="warning">待跟进</font>`,
      `> 来源：${source}`,
      `> 姓名：${data.name}`,
    ];
    if (data.company) lines.push(`> 公司：${data.company}`);
    lines.push(`> 邮箱：${data.email}`);
    if (data.phone) lines.push(`> 电话 / WhatsApp：${data.phone}`);
    if (data.country) lines.push(`> 国家 / 目的港：${countryLabel(data.country)}${data.country_auto ? '（自动识别）' : ''}`);
    lines.push(`> 询盘类型：${INQUIRY_TYPES[data.inquiry_type] ?? INQUIRY_TYPES.other}`);
    lines.push(`> 意向产品：${product}${data.product && data.product_label ? `（${data.product}）` : ''}`);
    if (data.quantity) lines.push(`> 数量：${data.quantity}`);
    if (data.referral_source) lines.push(`> 获客渠道：${data.referral_source}`);
    lines.push(`> 提交页面：${data.page || '/contact/'}`);
    const language = pageLanguageLabel(data.page_language);
    if (language) lines.push(`> 页面语言：${language}`);
    if (data.tracking_email || data.tracking_campaign) {
      lines.push(`> 邮件链接归属：${data.tracking_email || '-'}${data.tracking_campaign ? ` / 活动：${data.tracking_campaign}` : ''}`);
    }
    lines.push(`> 提交时间：${formatTime(now, tz)}`);
    lines.push('', '**需求描述**');
    // Prefix every user-supplied line with a quote so it can never pose as a card field.
    for (const line of message.split('\n')) lines.push(`> ${line || ' '}`);
    return lines.join('\n');
  };

  let content = build(data.message);
  if (byteLength(content) <= WECOM_MARKDOWN_LIMIT) return content;

  // The requirement text is the only long field: keep as much of it as WeCom accepts.
  let lo = 0;
  let hi = data.message.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (byteLength(build(data.message.slice(0, mid) + '…')) <= WECOM_MARKDOWN_LIMIT) lo = mid;
    else hi = mid - 1;
  }
  return build(data.message.slice(0, lo) + '…');
}

export function inquiryTypeLabel(type) {
  return INQUIRY_TYPES[type] ?? INQUIRY_TYPES.other;
}

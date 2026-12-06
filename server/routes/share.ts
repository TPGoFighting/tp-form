import { Router, type Request } from 'express';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPublicFormRow } from '../security.ts';
import type { FormSchema } from '../../src/shared/schema.ts';
import { resolveFormShareMeta, type ResolvedShareMeta } from '../../src/shared/shareMeta.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../../dist');
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

export function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolvePublicOrigin(req: Request): string {
  const configured = process.env.PUBLIC_ORIGIN?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = forwardedHost || req.headers.host || 'form.tpgofighting.top';
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = isLocal ? (forwardedProto || req.protocol || 'http') : 'https';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

/** Approximate CJK-aware line wrapping for crisp SVG OG typography. */
export function wrapTextUnits(text: string, maxUnits: number, maxLines: number): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const charUnits = (ch: string) => {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x2e80 || code === 0x2014 || code === 0x2026 || (code >= 0xff00 && code <= 0xffef)) return 1.0;
    if (ch === ' ') return 0.34;
    if (/[A-Z0-9WM]/.test(ch)) return 0.64;
    if (/[ilI1.,:;|!'`()]/.test(ch)) return 0.34;
    return 0.54;
  };

  const chars = Array.from(cleaned);
  const lines: string[] = [];
  let cursor = 0;

  for (let lineIdx = 0; lineIdx < maxLines && cursor < chars.length; lineIdx++) {
    let units = 0;
    let end = cursor;
    let lastSpace = -1;

    while (end < chars.length) {
      const ch = chars[end];
      const next = units + charUnits(ch);
      if (next > maxUnits) break;
      if (ch === ' ') lastSpace = end;
      units = next;
      end++;
    }

    if (end === cursor) end = cursor + 1;

    const isLastAllowed = lineIdx === maxLines - 1;
    if (end < chars.length && !isLastAllowed && lastSpace > cursor && end - lastSpace < 10) {
      end = lastSpace;
    }

    let segment = chars.slice(cursor, end).join('').trim();
    if (isLastAllowed && end < chars.length) {
      const segChars = Array.from(segment);
      while (segChars.length > 1 && segChars.reduce((s, c) => s + charUnits(c), 0) > maxUnits - 1.1) {
        segChars.pop();
      }
      segment = segChars.join('').trimEnd() + '…';
    }
    if (segment) lines.push(segment);
    cursor = end;
    while (cursor < chars.length && chars[cursor] === ' ') cursor++;
  }

  return lines;
}

function readAssetBase64(relPath: string): string | null {
  for (const root of [DIST_DIR, PUBLIC_DIR]) {
    const full = path.join(root, relPath);
    if (fs.existsSync(full)) {
      return fs.readFileSync(full).toString('base64');
    }
  }
  return null;
}

function findShareJpgPath(filename: string): string | null {
  for (const root of [DIST_DIR, PUBLIC_DIR]) {
    const full = path.join(root, 'brand/share', filename);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

export function buildFormalOgSvg(
  schema: FormSchema,
  meta: ResolvedShareMeta,
  coverJpgBase64: string | null,
  squareMarkBase64: string | null
): string {
  const titleLen = Array.from(meta.cardTitle).reduce((s, c) => s + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : 0.56), 0);
  const titleFontSize = titleLen <= 12 ? 56 : titleLen <= 20 ? 48 : 42;
  const titleMaxUnits = titleFontSize === 56 ? 12.2 : titleFontSize === 48 ? 14.2 : 16.2;
  const titleLines = wrapTextUnits(meta.cardTitle, titleMaxUnits, 2);
  const titleLineHeight = Math.round(titleFontSize * 1.28);

  const descLines = wrapTextUnits(meta.description, 26.5, 2);
  const titleStartY = titleLines.length === 1 ? 256 : 226;
  const descStartY = titleStartY + titleLines.length * titleLineHeight + 24;

  const shortHost = meta.canonicalUrl.replace(/^https?:\/\//, '');
  const hostDisplay = shortHost.length > 36 ? shortHost.slice(0, 35) + '…' : shortHost;

  const badgeText = meta.badge;
  const badgeUnits = Array.from(badgeText).reduce((s, c) => s + ((c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : 0.58), 0);
  const badgeWidth = Math.max(88, Math.round(badgeUnits * 18 + 34));

  const metaChips: string[] = [];
  if (meta.questionCount > 0) metaChips.push(`共 ${meta.questionCount} 项`);
  metaChips.push(`约 ${meta.estimatedMinutes} 分钟`);
  if (schema.security?.e2eeEnabled) metaChips.push('端到端加密');
  const metaLine = metaChips.join('  ·  ');

  const e = escapeHtmlAttr;

  const coverLayer = coverJpgBase64
    ? `<image href="data:image/jpeg;base64,${coverJpgBase64}" x="460" y="0" width="740" height="630" preserveAspectRatio="xMidYMid slice" />`
    : '';

  const markLayer = squareMarkBase64
    ? `<clipPath id="tpMarkClip"><rect x="74" y="72" width="44" height="44" rx="12" /></clipPath>
       <rect x="74" y="72" width="44" height="44" rx="12" fill="#FFFFFF" stroke="#BFD3EE" stroke-width="1.5" />
       <image href="data:image/jpeg;base64,${squareMarkBase64}" x="74" y="72" width="44" height="44" clip-path="url(#tpMarkClip)" preserveAspectRatio="xMidYMid slice" />`
    : `<rect x="74" y="72" width="44" height="44" rx="12" fill="#1E293B" />
       <text x="96" y="101" text-anchor="middle" fill="#FFFFFF" font-family="Noto Sans CJK SC, sans-serif" font-weight="700" font-size="18">TP</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bgBase" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F7FAFF" />
      <stop offset="55%" stop-color="#EEF4FC" />
      <stop offset="100%" stop-color="#E3EEFA" />
    </linearGradient>
    <linearGradient id="leftVeil" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#F8FBFF" stop-opacity="1" />
      <stop offset="47%" stop-color="#F6FAFF" stop-opacity="0.98" />
      <stop offset="63%" stop-color="#F2F7FE" stop-opacity="0.72" />
      <stop offset="78%" stop-color="#EEF4FC" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#EEF4FC" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="topBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#1E3A8A" />
      <stop offset="45%" stop-color="#2563EB" />
      <stop offset="100%" stop-color="#60A5FA" />
    </linearGradient>
    <linearGradient id="bottomVeil" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#F5F9FF" stop-opacity="0.88" />
      <stop offset="100%" stop-color="#F5F9FF" stop-opacity="0" />
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bgBase)" />
  ${coverLayer}
  <rect width="1200" height="630" fill="url(#leftVeil)" />
  <rect x="0" y="470" width="1200" height="160" fill="url(#bottomVeil)" />
  <rect x="0" y="0" width="1200" height="7" fill="url(#topBar)" />

  <!-- Subtle architectural frame border -->
  <rect x="18" y="22" width="1164" height="586" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.75" stroke-width="1.5" />
  <rect x="17" y="21" width="1166" height="588" rx="23" fill="none" stroke="#BFD3EE" stroke-opacity="0.55" stroke-width="1" />

  <!-- Brand Mark & Formal Eyebrow -->
  ${markLayer}
  <text x="132" y="99" fill="#0F172A" font-family="Noto Sans CJK SC, sans-serif" font-weight="700" font-size="20" letter-spacing="1.6">TP FORM</text>
  <rect x="252" y="76" width="${badgeWidth}" height="34" rx="17" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1.2" />
  <circle cx="270" cy="93" r="4" fill="#2563EB" />
  <text x="282" y="99" fill="#1D4ED8" font-family="Noto Sans CJK SC, sans-serif" font-weight="700" font-size="16">${e(badgeText)}</text>

  <!-- Main Formal Title -->
  ${titleLines
    .map(
      (line, idx) =>
        `<text x="74" y="${titleStartY + idx * titleLineHeight}" fill="#0F172A" font-family="Noto Sans CJK SC, sans-serif" font-weight="700" font-size="${titleFontSize}">${e(line)}</text>`
    )
    .join('\n  ')}

  <!-- Formal Description -->
  ${descLines
    .map(
      (line, idx) =>
        `<text x="74" y="${descStartY + idx * 38}" fill="#475569" font-family="Noto Sans CJK SC, sans-serif" font-weight="400" font-size="24">${e(line)}</text>`
    )
    .join('\n  ')}

  <!-- Footer Rule & Metadata -->
  <line x1="74" y1="508" x2="650" y2="508" stroke="#CBD8EC" stroke-width="1.2" />
  <text x="74" y="550" fill="#334155" font-family="Noto Sans CJK SC, sans-serif" font-weight="700" font-size="19">${e(metaLine)}</text>

  <rect x="760" y="520" width="366" height="44" rx="22" fill="#FFFFFF" fill-opacity="0.88" stroke="#BFD3EE" stroke-width="1.2" />
  <text x="943" y="548" text-anchor="middle" fill="#1E293B" font-family="Noto Sans Mono CJK SC, monospace" font-weight="400" font-size="15">${e(hostDisplay)}</text>
</svg>`;
}

const OG_CACHE_LIMIT = 64;
const ogPngCache = new Map<string, { png: Buffer; etag: string }>();
const ogInFlight = new Map<string, Promise<Buffer | null>>();

function setOgCache(key: string, value: { png: Buffer; etag: string }) {
  if (ogPngCache.size >= OG_CACHE_LIMIT) {
    const oldest = ogPngCache.keys().next().value;
    if (oldest) ogPngCache.delete(oldest);
  }
  ogPngCache.set(key, value);
}

function renderSvgToPng(svg: string): Promise<Buffer | null> {
  return new Promise((resolve) => {
    const bin = process.env.RSVG_CONVERT_BIN || 'rsvg-convert';
    let child;
    try {
      child = spawn(bin, ['-w', '1200', '-h', '630', '-f', 'png'], {
        stdio: ['pipe', 'pipe', 'ignore'],
      });
    } catch {
      resolve(null);
      return;
    }

    const chunks: Buffer[] = [];
    let settled = false;
    const finish = (buf: Buffer | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(buf);
    };

    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      finish(null);
    }, 6000);

    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', () => finish(null));
    child.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        finish(Buffer.concat(chunks));
      } else {
        finish(null);
      }
    });

    child.stdin.on('error', () => {});
    child.stdin.end(svg, 'utf8');
  });
}

const WIDE_BANNER_CRAWLER_RE =
  /Twitterbot|Slackbot|Discordbot|TelegramBot|facebookexternalhit|Facebot|LinkedInBot|WhatsApp|Lark|Feishu|SkypeUriPreview|Embedly|Iframely|redditbot|Pinterest/i;

export function isWideBannerCrawler(userAgent?: string): boolean {
  return Boolean(userAgent && WIDE_BANNER_CRAWLER_RE.test(userAgent));
}

export function injectShareMetaHtml(
  indexHtml: string,
  meta: ResolvedShareMeta,
  options?: { userAgent?: string }
): string {
  const e = escapeHtmlAttr;
  const preferWideOg = isWideBannerCrawler(options?.userAgent);
  const ogImageTags = preferWideOg
    ? [
        `<meta property="og:image" content="${e(meta.ogImageUrl)}" />`,
        `<meta property="og:image:secure_url" content="${e(meta.ogImageUrl)}" />`,
        `<meta property="og:image:type" content="image/png" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta property="og:image:alt" content="${e(meta.cardTitle)}" />`,
        `<meta property="og:image" content="${e(meta.squareImageUrl)}" />`,
        `<meta property="og:image:type" content="image/jpeg" />`,
        `<meta property="og:image:width" content="360" />`,
        `<meta property="og:image:height" content="360" />`,
      ]
    : [
        // WeChat (Dalvik/XWEB), QQ, WeCom, and mobile share sheets fetch a single og:image for
        // the square chat thumbnail and drop heavy (>32KB) or wide PNGs to an empty placeholder.
        `<meta property="og:image" content="${e(meta.squareImageUrl)}" />`,
        `<meta property="og:image:secure_url" content="${e(meta.squareImageUrl)}" />`,
        `<meta property="og:image:type" content="image/jpeg" />`,
        `<meta property="og:image:width" content="360" />`,
        `<meta property="og:image:height" content="360" />`,
        `<meta property="og:image:alt" content="${e(meta.cardTitle)}" />`,
      ];

  const tags = [
    `<title>${e(meta.pageTitle)}</title>`,
    `<meta name="description" content="${e(meta.description)}" />`,
    `<meta itemprop="name" content="${e(meta.cardTitle)}" />`,
    `<meta itemprop="description" content="${e(meta.description)}" />`,
    `<meta itemprop="image" content="${e(meta.squareImageUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="TP Form" />`,
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta property="og:url" content="${e(meta.canonicalUrl)}" />`,
    `<meta property="og:title" content="${e(meta.cardTitle)}" />`,
    `<meta property="og:description" content="${e(meta.description)}" />`,
    ...ogImageTags,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${e(meta.cardTitle)}" />`,
    `<meta name="twitter:description" content="${e(meta.description)}" />`,
    `<meta name="twitter:image" content="${e(meta.ogImageUrl)}" />`,
    `<link rel="canonical" href="${e(meta.canonicalUrl)}" />`,
    `<link rel="image_src" href="${e(meta.squareImageUrl)}" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${e(meta.squareImageUrl)}" />`,
  ].join('\n    ');

  // Strip any existing default title/OG/twitter/itemprop/description/icon tags to avoid duplicates
  let out = indexHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(
      /<meta\s+(?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+"|itemprop="(?:name|description|image)")[^>]*>\s*/gi,
      ''
    )
    .replace(/<link\s+rel="(?:canonical|image_src|apple-touch-icon)"[^>]*>\s*/gi, '');

  // Place share metadata at the top of <head> right after viewport (before scripts/modulepreload)
  if (/<meta\s+name="viewport"[^>]*>/i.test(out)) {
    out = out.replace(/(<meta\s+name="viewport"[^>]*>)/i, `$1\n    ${tags}`);
  } else if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/(<head[^>]*>)/i, `$1\n    ${tags}`);
  } else {
    out = out.replace('</head>', `    ${tags}\n  </head>`);
  }

  // WeChat/QQ DOM fallback thumbnail: >=300x300, <24KB baseline JPEG, opacity:1 (not skipped by XWEB),
  // clipped inside a zero-size fixed off-screen wrapper with zero layout or scrollWidth impact.
  const fallbackImg = `<div style="position:fixed;left:-9999px;top:0;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true"><img data-tp-share-thumb="1" src="${e(meta.squareImageUrl)}" alt="${e(meta.cardTitle)}" width="360" height="360" decoding="sync" fetchpriority="high" style="display:block;width:360px;height:360px;max-width:none" /></div>`;
  out = out.replace(/<body([^>]*)>/i, `<body$1>\n    ${fallbackImg}`);
  return out;
}

export function resolveHomeShareMeta(origin: string): ResolvedShareMeta {
  const base = origin.replace(/\/+$/, '');
  return {
    pageTitle: 'TP Form — 极简表单与智能收集工作室',
    cardTitle: 'TP Form · 极简智能表单工作室',
    description: '像写文档一样极速创建专业表单，支持 AI 一句话建表、条件逻辑、数据分析与端到端加密。',
    badge: '官方平台',
    coverKey: 'checklist',
    squareImageUrl: `${base}/brand/share/sq-cube.jpg`,
    wideStaticImageUrl: `${base}/brand/share/og-checklist.jpg`,
    ogImageUrl: `${base}/brand/share/og-checklist.jpg`,
    canonicalUrl: `${base}/`,
    questionCount: 0,
    pageCount: 1,
    estimatedMinutes: 1,
    versionTag: 'home',
  };
}

export function loadFormSchemaById(id: string): FormSchema | null {
  const row = findPublicFormRow(id);
  if (!row) return null;
  try {
    return JSON.parse(row.published_schema_json || row.schema_json) as FormSchema;
  } catch {
    return null;
  }
}

// --- WeChat Official Account JS-SDK Token & Ticket Cache ---
interface TimedToken {
  value: string;
  expiresAt: number;
}

let cachedAccessToken: TimedToken | null = null;
let cachedJsApiTicket: TimedToken | null = null;
let ticketInFlight: Promise<string> | null = null;

async function fetchWechatJsApiTicket(appId: string, appSecret: string): Promise<string> {
  const now = Date.now();
  if (cachedJsApiTicket && cachedJsApiTicket.expiresAt > now) {
    return cachedJsApiTicket.value;
  }
  if (ticketInFlight) return ticketInFlight;

  ticketInFlight = (async () => {
    let token = cachedAccessToken && cachedAccessToken.expiresAt > Date.now() ? cachedAccessToken.value : null;
    if (!token) {
      const tokenUrl = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(appSecret)}`;
      const res = await fetch(tokenUrl, { signal: AbortSignal.timeout(8000) });
      const data = (await res.json()) as { access_token?: string; expires_in?: number; errcode?: number; errmsg?: string };
      if (!data.access_token) {
        throw new Error(`WeChat access_token failed (${data.errcode ?? res.status}): ${data.errmsg ?? 'unknown'}`);
      }
      const ttlMs = Math.max(60, (data.expires_in ?? 7200) - 300) * 1000;
      cachedAccessToken = { value: data.access_token, expiresAt: Date.now() + ttlMs };
      token = data.access_token;
    }

    const ticketUrl = `https://api.weixin.qq.com/cgi-bin/ticket/getticket?access_token=${encodeURIComponent(token)}&type=jsapi`;
    const res = await fetch(ticketUrl, { signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as { ticket?: string; expires_in?: number; errcode?: number; errmsg?: string };
    if (!data.ticket) {
      // Clear token in case it was invalidated externally
      cachedAccessToken = null;
      throw new Error(`WeChat jsapi_ticket failed (${data.errcode ?? res.status}): ${data.errmsg ?? 'unknown'}`);
    }
    const ttlMs = Math.max(60, (data.expires_in ?? 7200) - 300) * 1000;
    cachedJsApiTicket = { value: data.ticket, expiresAt: Date.now() + ttlMs };
    return data.ticket;
  })().finally(() => {
    ticketInFlight = null;
  });

  return ticketInFlight;
}

export function signWechatJsApi(ticket: string, nonceStr: string, timestamp: number, rawUrl: string): string {
  const cleanUrl = rawUrl.split('#')[0];
  const plain = `jsapi_ticket=${ticket}&noncestr=${nonceStr}&timestamp=${timestamp}&url=${cleanUrl}`;
  return crypto.createHash('sha1').update(plain, 'utf8').digest('hex');
}

const router = Router();

// WeChat JS-SDK domain verification file (optional via .env)
router.get('/MP_verify_:code.txt', (req, res, next) => {
  const expectedFile = process.env.WECHAT_VERIFY_FILENAME?.trim();
  const content = process.env.WECHAT_VERIFY_CONTENT?.trim();
  const code = String(req.params.code || '');
  if (!expectedFile || !content || !/^[A-Za-z0-9_-]{4,64}$/.test(code)) {
    return next();
  }
  if (`MP_verify_${code}.txt` !== expectedFile) {
    return next();
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(content);
});

// Dynamic formal 1200x630 Open Graph PNG card per form
router.get('/og/f/:id.png', async (req, res) => {
  const formId = String(req.params.id || '');
  const schema = loadFormSchemaById(formId);
  if (!schema) {
    const fallback = findShareJpgPath('og-checklist.jpg');
    if (fallback) return res.type('image/jpeg').sendFile(fallback);
    return res.status(404).end();
  }

  const origin = resolvePublicOrigin(req);
  const meta = resolveFormShareMeta(schema, origin);
  const cacheKey = `${schema.id}:${meta.versionTag}:${origin}`;

  const cached = ogPngCache.get(cacheKey);
  if (cached) {
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.setHeader('ETag', cached.etag);
    if (req.headers['if-none-match'] === cached.etag) {
      return res.status(304).end();
    }
    res.type('image/png').send(cached.png);
    return;
  }

  let job = ogInFlight.get(cacheKey);
  if (!job) {
    const coverBase64 = readAssetBase64(`brand/share/og-${meta.coverKey}.jpg`);
    const markBase64 = readAssetBase64('brand/share/sq-cube.jpg');
    const svg = buildFormalOgSvg(schema, meta, coverBase64, markBase64);
    job = renderSvgToPng(svg).finally(() => ogInFlight.delete(cacheKey));
    ogInFlight.set(cacheKey, job);
  }

  const png = await job;
  if (png) {
    const etag = `"${crypto.createHash('md5').update(png).digest('hex')}"`;
    setOgCache(cacheKey, { png, etag });
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.setHeader('ETag', etag);
    res.type('image/png').send(png);
    return;
  }

  // Graceful fallback to static 1200x630 JPEG cover if rsvg-convert is unavailable
  const fallback = findShareJpgPath(`og-${meta.coverKey}.jpg`) ?? findShareJpgPath('og-cube.jpg');
  if (fallback) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Content-Disposition', `inline; filename="tpform-og-${encodeURIComponent(formId)}.jpg"`);
    res.setHeader('X-OG-Fallback', 'static-jpeg');
    return res.type('image/jpeg').sendFile(fallback);
  }
  res.status(404).end();
});

// WeChat JS-SDK status & signature endpoint
router.get('/api/wechat/jsconfig', async (req, res) => {
  const appId = process.env.WECHAT_APPID?.trim();
  const appSecret = process.env.WECHAT_APPSECRET?.trim();
  if (!appId || !appSecret) {
    return res.json({ configured: false });
  }

  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  if (!rawUrl) {
    return res.json({ configured: true, statusOnly: true });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.split('#')[0]);
  } catch {
    return res.status(400).json({ configured: true, error: 'Invalid url parameter' });
  }

  const expectedHost = new URL(resolvePublicOrigin(req)).host;
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return res.status(400).json({ configured: true, error: 'Unsupported protocol' });
  }
  if (parsed.host !== expectedHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(parsed.host)) {
    return res.status(403).json({ configured: true, error: 'Origin mismatch' });
  }

  try {
    const ticket = await fetchWechatJsApiTicket(appId, appSecret);
    const nonceStr = crypto.randomBytes(12).toString('hex');
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signWechatJsApi(ticket, nonceStr, timestamp, parsed.href);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: true,
      appId,
      timestamp,
      nonceStr,
      signature,
    });
  } catch (err) {
    console.error('[wechat-jsconfig]', err instanceof Error ? err.message : err);
    res.status(502).json({
      configured: true,
      error: '微信 JS-SDK 签名获取失败，请检查公众号 IP 白名单与密钥配置',
    });
  }
});

export default router;

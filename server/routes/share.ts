import { Router } from 'express';
import crypto from 'node:crypto';
import { resolvePublicOrigin } from '../http.ts';
import {
  buildFormalOgSvg,
  escapeHtmlAttr,
  findShareJpgPath,
  renderFormOgPng,
  wrapTextUnits,
} from '../ogRenderer.ts';
import { findPublicFormRow, readPublishedSchema } from '../security.ts';
import type { FormSchema } from '../../src/shared/schema.ts';
import { resolveFormShareMeta, type ResolvedShareMeta } from '../../src/shared/shareMeta.ts';

export { buildFormalOgSvg, escapeHtmlAttr, resolvePublicOrigin, wrapTextUnits };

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
  return readPublishedSchema(findPublicFormRow(id));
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
  const rendered = await renderFormOgPng(schema, meta, origin);
  if (rendered) {
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.setHeader('ETag', rendered.etag);
    if (rendered.cached && req.headers['if-none-match'] === rendered.etag) {
      return res.status(304).end();
    }
    res.type('image/png').send(rendered.png);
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

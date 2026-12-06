import type { FormSchema } from '../shared/schema.ts';
import { resolveFormShareMeta } from '../shared/shareMeta.ts';

interface WechatJsSdk {
  config: (cfg: {
    debug?: boolean;
    appId: string;
    timestamp: number;
    nonceStr: string;
    signature: string;
    jsApiList: string[];
  }) => void;
  ready: (cb: () => void) => void;
  error: (cb: (err: unknown) => void) => void;
  updateAppMessageShareData?: (opts: {
    title: string;
    desc: string;
    link: string;
    imgUrl: string;
    success?: () => void;
  }) => void;
  updateTimelineShareData?: (opts: {
    title: string;
    link: string;
    imgUrl: string;
    success?: () => void;
  }) => void;
  onMenuShareAppMessage?: (opts: {
    title: string;
    desc: string;
    link: string;
    imgUrl: string;
  }) => void;
  onMenuShareTimeline?: (opts: {
    title: string;
    link: string;
    imgUrl: string;
  }) => void;
}

declare global {
  interface Window {
    wx?: WechatJsSdk;
  }
}

let sdkPromise: Promise<WechatJsSdk | null> | null = null;

function loadWechatSdk(): Promise<WechatJsSdk | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.wx) return Promise.resolve(window.wx);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
    script.async = true;
    script.onload = () => resolve(window.wx ?? null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return sdkPromise;
}

function setMeta(selector: string, attr: 'name' | 'property' | 'itemprop', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function isWechatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /MicroMessenger/i.test(navigator.userAgent);
}

export async function applyPublicFormShareMetadata(schema: FormSchema, signal?: AbortSignal): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const origin = window.location.origin;
  const meta = resolveFormShareMeta(schema, origin);

  document.title = meta.pageTitle;
  setMeta('meta[name="description"]', 'name', 'description', meta.description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.cardTitle);
  setMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  // Keep strictly one lightweight 360x360 JPEG (<24KB) og:image in live browser DOM so
  // WeChat/QQ/mobile share sheets never fetch the heavy 1200x630 PNG and fall back to blank.
  const existingOgImages = document.querySelectorAll<HTMLMetaElement>('meta[property="og:image"]');
  existingOgImages.forEach((node, idx) => {
    if (idx > 0) node.remove();
  });
  setMeta('meta[property="og:image"]', 'property', 'og:image', meta.squareImageUrl);
  setMeta('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', meta.squareImageUrl);
  setMeta('meta[property="og:image:type"]', 'property', 'og:image:type', 'image/jpeg');
  setMeta('meta[property="og:image:width"]', 'property', 'og:image:width', '360');
  setMeta('meta[property="og:image:height"]', 'property', 'og:image:height', '360');
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', meta.ogImageUrl);
  setMeta('meta[itemprop="name"]', 'itemprop', 'name', meta.cardTitle);
  setMeta('meta[itemprop="description"]', 'itemprop', 'description', meta.description);
  setMeta('meta[itemprop="image"]', 'itemprop', 'image', meta.squareImageUrl);

  const fallbackThumb = document.querySelector<HTMLImageElement>('img[data-tp-share-thumb]');
  if (fallbackThumb && fallbackThumb.src !== meta.squareImageUrl) {
    fallbackThumb.src = meta.squareImageUrl;
    fallbackThumb.alt = meta.cardTitle;
  }

  if (!isWechatBrowser()) return;

  try {
    const signUrl = window.location.href.split('#')[0];
    const res = await fetch(`/api/wechat/jsconfig?url=${encodeURIComponent(signUrl)}`, { signal });
    if (!res.ok) return;
    const cfg = (await res.json()) as {
      configured?: boolean;
      appId?: string;
      timestamp?: number;
      nonceStr?: string;
      signature?: string;
    };
    if (!cfg.configured || !cfg.appId || !cfg.timestamp || !cfg.nonceStr || !cfg.signature) return;

    const wx = await loadWechatSdk();
    if (!wx || signal?.aborted) return;

    wx.config({
      debug: false,
      appId: cfg.appId,
      timestamp: cfg.timestamp,
      nonceStr: cfg.nonceStr,
      signature: cfg.signature,
      jsApiList: [
        'updateAppMessageShareData',
        'updateTimelineShareData',
        'onMenuShareAppMessage',
        'onMenuShareTimeline',
      ],
    });

    wx.ready(() => {
      const sharePayload = {
        title: meta.cardTitle,
        desc: meta.description,
        link: meta.canonicalUrl,
        imgUrl: meta.squareImageUrl,
      };
      wx.updateAppMessageShareData?.(sharePayload);
      wx.updateTimelineShareData?.({
        title: `${meta.cardTitle} · ${meta.badge}`,
        link: meta.canonicalUrl,
        imgUrl: meta.squareImageUrl,
      });
      wx.onMenuShareAppMessage?.(sharePayload);
      wx.onMenuShareTimeline?.({
        title: `${meta.cardTitle} · ${meta.badge}`,
        link: meta.canonicalUrl,
        imgUrl: meta.squareImageUrl,
      });
    });
  } catch {
    // Graceful silent skip if aborted or network unreachable
  }
}

export async function fetchWechatShareConfigured(): Promise<boolean> {
  try {
    const res = await fetch('/api/wechat/jsconfig');
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

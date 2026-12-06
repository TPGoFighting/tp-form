import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FormSchema } from '../src/shared/schema.ts';
import type { ResolvedShareMeta } from '../src/shared/shareMeta.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PUBLIC_DIR = path.resolve(__dirname, '../public');

export function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

export function findShareJpgPath(filename: string): string | null {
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

export async function renderFormOgPng(
  schema: FormSchema,
  meta: ResolvedShareMeta,
  origin: string
): Promise<{ png: Buffer; etag: string; cached: boolean } | null> {
  const cacheKey = `${schema.id}:${meta.versionTag}:${origin}`;
  const cached = ogPngCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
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
  if (!png) return null;

  const etag = `"${crypto.createHash('md5').update(png).digest('hex')}"`;
  const entry = { png, etag };
  setOgCache(cacheKey, entry);
  return { ...entry, cached: false };
}

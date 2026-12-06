import { describe, expect, it } from 'vitest';
import { BUILTIN_TEMPLATES } from '../templates.ts';
import type { FormSchema } from '../schema.ts';
import { resolveFormShareMeta } from '../shareMeta.ts';
import {
  buildFormalOgSvg,
  injectShareMetaHtml,
  signWechatJsApi,
  wrapTextUnits,
} from '../../../server/routes/share.ts';

function makeForm(overrides: Partial<FormSchema> = {}): FormSchema {
  return {
    ...structuredClone(BUILTIN_TEMPLATES[0].schema),
    id: 'summit-2026',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z',
    ...overrides,
  };
}

describe('shareMeta & WeChat card helpers', () => {
  it('resolves formal defaults mapped from form cover style and title', () => {
    const schema = makeForm({
      title: '2026 TP 开发者峰会报名',
      description: '',
      cover: { style: 'frosted-arcade', logoVisible: true },
    });
    const meta = resolveFormShareMeta(schema, 'https://form.tpgofighting.top/');
    expect(meta.badge).toBe('活动报名');
    expect(meta.coverKey).toBe('arcade');
    expect(meta.squareImageUrl).toBe('https://form.tpgofighting.top/brand/share/sq-arcade.jpg');
    expect(meta.ogImageUrl).toContain('https://form.tpgofighting.top/og/f/summit-2026.png?v=');
    expect(meta.canonicalUrl).toBe('https://form.tpgofighting.top/f/summit-2026');
    expect(meta.description).toContain('诚邀您在线填写');
    expect(meta.questionCount).toBe(6);
  });

  it('respects custom share overrides safely', () => {
    const schema = makeForm({
      share: {
        title: '【官方邀请】秋季峰会登记',
        description: '请于本周五前完成席位确认。',
        badge: '诚邀填写',
        coverPreset: 'mist',
      },
    });
    const meta = resolveFormShareMeta(schema, 'https://form.tpgofighting.top');
    expect(meta.cardTitle).toBe('【官方邀请】秋季峰会登记');
    expect(meta.description).toBe('请于本周五前完成席位确认。');
    expect(meta.badge).toBe('诚邀填写');
    expect(meta.coverKey).toBe('mist');
    expect(meta.squareImageUrl).toBe('https://form.tpgofighting.top/brand/share/sq-mist.jpg');
  });

  it('injects single lightweight square og:image for WeChat/default browsers at top of <head> with non-transparent fallback img', () => {
    const baseHtml = `<!doctype html><html><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Old</title><meta name="description" content="old" /><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>`;
    const schema = makeForm({ title: '测试 "引号" & <script> 报名' });
    const meta = resolveFormShareMeta(schema, 'https://form.tpgofighting.top');
    const rendered = injectShareMetaHtml(baseHtml, meta, {
      userAgent: 'Mozilla/5.0 (Linux; Android 17) MicroMessenger/8.0.80.3220 WeChat/arm64',
    });
    expect(rendered).not.toContain('<title>Old</title>');
    expect(rendered).not.toContain('<script> 报名');
    expect(rendered).toContain('&quot;引号&quot;');
    expect(rendered).toContain('&lt;script&gt;');
    expect(rendered).toContain('itemprop="image" content="https://form.tpgofighting.top/brand/share/sq-arcade.jpg"');
    const ogMatches = rendered.match(/property="og:image" content="[^"]+"/g) ?? [];
    expect(ogMatches).toEqual(['property="og:image" content="https://form.tpgofighting.top/brand/share/sq-arcade.jpg"']);
    expect(rendered).toContain('property="og:image:width" content="360"');
    expect(rendered).toContain('name="twitter:image" content="https://form.tpgofighting.top/og/f/summit-2026.png?v=');
    // Injected metadata appears before module scripts
    expect(rendered.indexOf('property="og:image"')).toBeLessThan(rendered.indexOf('<script type="module"'));
    // Fallback img must not use opacity:0 (skipped by WeChat XWEB)
    expect(rendered).toContain('data-tp-share-thumb="1"');
    expect(rendered).toContain('width="360" height="360"');
    expect(rendered).not.toContain('opacity:0');
  });

  it('serves 1200x630 formal wide og:image first for desktop wide-banner crawlers', () => {
    const baseHtml = `<!doctype html><html><head><meta name="viewport" content="width=device-width" /></head><body><div id="root"></div></body></html>`;
    const meta = resolveFormShareMeta(makeForm(), 'https://form.tpgofighting.top');
    const rendered = injectShareMetaHtml(baseHtml, meta, { userAgent: 'Slackbot-LinkExpanding 1.0' });
    const ogMatches = rendered.match(/property="og:image" content="[^"]+"/g) ?? [];
    expect(ogMatches).toHaveLength(2);
    expect(ogMatches[0]).toContain('/og/f/summit-2026.png?v=');
    expect(ogMatches[1]).toContain('/brand/share/sq-arcade.jpg');
    expect(rendered).toContain('property="og:image:width" content="1200"');
  });

  it('generates valid XML SVG for OG banner and wraps long CJK text cleanly', () => {
    const lines = wrapTextUnits('这是一段非常非常长的正式会议报名表单标题需要自动优雅换行并且截断', 12, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);

    const schema = makeForm({ title: 'A & B <官方>' });
    const meta = resolveFormShareMeta(schema, 'https://form.tpgofighting.top');
    const svg = buildFormalOgSvg(schema, meta, null, null);
    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain('A &amp; B &lt;官方&gt;');
  });

  it('computes exact official WeChat JS-SDK SHA-1 test vector stripping hash fragments', () => {
    // Official WeChat JS-SDK documentation reference test vector
    const sig = signWechatJsApi(
      'sM4AOVdWfPE4DxkXGEs8VMCPGGVi4C3VM0P37wVUCFvkVAy_90u5h9nbSlYy3-Sl-HhTdfl2fzFy1AOcHKP7qg',
      'Wm3WZYTPz0wzccnW',
      1414587457,
      'http://mp.weixin.qq.com?params=value#ignored-hash'
    );
    expect(sig).toBe('0f9de62fce790f9a083d5c99e95740ceb90c27ed');
  });
});

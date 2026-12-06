import { describe, expect, it } from 'vitest';
import {
  assertSafeExternalUrl,
  hashPassword,
  isPrivateOrReservedIp,
  normalizeSlug,
  sanitizePublicFormSchema,
  verifyPassword,
} from '../../../server/security.ts';
import { TokenBucketLimiter } from '../../../server/ratelimit.ts';
import { evaluateLogic, parseArithmeticExpression } from '../logicEngine.ts';
import { resolvePipedText, extractVariableTokens } from '../piping.ts';
import { summarizeChoiceField, summarizeNpsField, summarizeNumericField } from '../submissionAnalytics.ts';
import { BUILTIN_TEMPLATES, THEME_PRESETS } from '../templates.ts';
import '../../core/plugins/index.ts';
import { fieldRegistry } from '../../core/registry.ts';
import type { FormField, FormSchema } from '../schema.ts';

function makeSchema(fields: FormField[]): FormSchema {
  return {
    ...structuredClone(BUILTIN_TEMPLATES[0].schema),
    id: 'sec-test',
    workspaceId: 'ws_secret',
    archivedFields: [{ id: 'old_q', label: '旧问题', type: 'short_text' }],
    pages: [{ id: 'p1', title: 'P1', fields }],
    logicRules: [],
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z',
  };
}

describe('security & multi-tenant helpers', () => {
  it('blocks private, loopback, CGNAT, metadata, and IPv4-mapped IPv6 addresses', () => {
    for (const ip of [
      '127.0.0.1',
      '10.0.0.5',
      '172.16.1.1',
      '172.31.255.254',
      '192.168.1.10',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      'fc00::1',
      'fd12::1',
      'fe80::1',
    ]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
    expect(isPrivateOrReservedIp('1.1.1.1')).toBe(false);
    expect(isPrivateOrReservedIp('2606:4700:4700::1111')).toBe(false);
  });

  it('rejects unsafe SSRF URLs (non-HTTPS, localhost, internal IPs, embedded credentials)', async () => {
    for (const url of [
      'http://example.com/hook',
      'https://localhost:8095/v1/chat/completions',
      'https://127.0.0.1:8188/test',
      'https://169.254.169.254/latest/meta-data/',
      'https://192.168.0.1/admin',
      'https://metadata.google.internal/computeMetadata',
      'https://service.local/hook',
      'https://user:pass@example.com/hook',
      'file:///etc/passwd',
    ]) {
      await expect(assertSafeExternalUrl(url), url).rejects.toThrow();
    }
  });

  it('strips webhook secrets, custom headers, spreadsheets, notifications, and passwords from public DTOs', () => {
    const schema = makeSchema([]);
    schema.integrations.webhooks = [
      { id: 'wh_1', name: 'Prod', url: 'https://example.com/hook', secret: 'top-secret-hmac', enabled: true, headers: { Authorization: 'Bearer xyz' } },
    ];
    schema.integrations.googleSheets = { enabled: true, spreadsheetId: 'sheet_123', sheetName: 'S1', columnMap: { a: 'A' } };
    schema.integrations.notifications = { adminEmails: ['boss@example.com'], botWebhooks: [] };
    schema.settings = { acceptingResponses: true, accessPassword: 'my-secret-password' };

    const pub = sanitizePublicFormSchema(schema);
    expect(pub.integrations.webhooks).toEqual([]);
    expect(pub.integrations.googleSheets.spreadsheetId).toBe('');
    expect(pub.integrations.notifications).toBeUndefined();
    expect(pub.settings?.accessPassword).toBeUndefined();
    expect(pub.workspaceId).toBeUndefined();
    expect(pub.archivedFields).toBeUndefined();
    // Ensure original schema was not mutated
    expect(schema.integrations.webhooks[0].secret).toBe('top-secret-hmac');
  });

  it('hashes and verifies passwords with scrypt safely', () => {
    const hash = hashPassword('Kepler2026!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('Kepler2026!', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
    expect(verifyPassword('Kepler2026!', 'invalid-format')).toBe(false);
  });

  it('normalizes slugs safely and enforces maxEntries in TokenBucketLimiter', () => {
    expect(normalizeSlug('  Kepler 2026!  ')).toBe('kepler-2026');
    expect(normalizeSlug('ab')).toBeNull();
    expect(normalizeSlug('')).toBeNull();

    const limiter = new TokenBucketLimiter(2, 0.1, 3, 60_000);
    expect(limiter.consume('ip1').allowed).toBe(true);
    expect(limiter.consume('ip1').allowed).toBe(true);
    expect(limiter.consume('ip1').allowed).toBe(false);
    limiter.consume('ip2');
    limiter.consume('ip3');
    limiter.consume('ip4');
    expect(limiter.size).toBeLessThanOrEqual(3);
  });
});

describe('v3 safe expression engine, piping, analytics & registry', () => {
  it('evaluates arithmetic, helpers, optionScores, and chained calcFormula without new Function', () => {
    expect(parseArithmeticExpression('round((10 + 5.5) * 2 / 3, 2)')).toBe(10.33);
    expect(parseArithmeticExpression('if(5 >= 3, max(10, 20), 0)')).toBe(20);
    expect(parseArithmeticExpression('10 / 0')).toBeNull();
    expect(parseArithmeticExpression('process.exit(1)')).toBeNull();

    const schema = makeSchema([
      { id: 'tier', type: 'radio', label: '套餐', required: true, width: 'full', options: ['基础', '专业'], meta: { optionScores: { 基础: 100, 专业: 300 } } },
      { id: 'addons', type: 'checkbox', label: '加购', required: false, width: 'full', options: ['手册', '晚宴'], meta: { optionScores: { 手册: 50, 晚宴: 200 } } },
      { id: 'sub', type: 'number', label: '小计', required: false, width: 'half', meta: { calcFormula: '{tier} + {addons}' } },
      { id: 'total', type: 'number', label: '折后总价', required: false, width: 'half', meta: { calcFormula: 'round({sub} * 0.9, 0)' } },
    ]);

    const res = evaluateLogic(schema, { tier: '专业', addons: ['手册', '晚宴'] });
    expect(res.computedValues.sub).toBe(550);
    expect(res.computedValues.total).toBe(495);
  });

  it('excludes structure blocks from piping tokens and resolves stable fieldId after rename', () => {
    const schema = makeSchema([
      { id: 'h1', type: 'heading', label: '第一部分', required: false, width: 'full' },
      { id: 'd1', type: 'divider', label: '分隔线', required: false, width: 'full' },
      { id: 'f_name', type: 'short_text', label: '真实姓名', required: true, width: 'full' },
    ]);
    const tokens = extractVariableTokens(schema);
    expect(tokens.map((t) => t.fieldId)).toEqual(['f_name']);
    expect(resolvePipedText('你好，{{f_name}}！', schema, { f_name: '林晨' })).toBe('你好，林晨！');
  });

  it('computes NPS, numeric summary, and preserves renamed/other choice options', () => {
    const npsField: FormField = { id: 'nps', type: 'nps', label: 'NPS', required: false, width: 'full' };
    const nps = summarizeNpsField(npsField, [{ nps: 10 }, { nps: 9 }, { nps: 8 }, { nps: 4 }]);
    expect(nps.answeredCount).toBe(4);
    expect(nps.promoters).toBe(2);
    expect(nps.passives).toBe(1);
    expect(nps.detractors).toBe(1);
    expect(nps.npsScore).toBe(25);

    const num = summarizeNumericField({ id: 'qty', type: 'number', label: '数量', required: false, width: 'full' }, [{ qty: 2 }, { qty: 8 }]);
    expect(num).toEqual({ count: 2, sum: 10, average: 5, min: 2, max: 8 });

    const choice = summarizeChoiceField(
      { id: 'c', type: 'radio', label: '渠道', required: false, width: 'full', options: ['微信'] },
      [{ c: '微信' }, { c: '其他：朋友推荐' }]
    );
    expect(choice.breakdown.some((item) => item.option === '其他：朋友推荐' && item.count === 1)).toBe(true);
  });

  it('registers all 21 field plugins and ships 10 clean TP Form templates', () => {
    for (const type of ['phone', 'url', 'time', 'nps', 'file', 'signature', 'payment', 'rating'] as const) {
      expect(fieldRegistry.get(type), type).toBeDefined();
    }
    expect(fieldRegistry.getAll().length).toBe(21);
    expect(THEME_PRESETS[0].id).toBe('tp-frosted');
    expect(THEME_PRESETS[1].id).toBe('obsidian-night');
    expect(BUILTIN_TEMPLATES.length).toBe(10);
    expect(BUILTIN_TEMPLATES.some((t) => t.schema.title.includes('FormCraft'))).toBe(false);
  });
});

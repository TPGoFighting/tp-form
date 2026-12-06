import { describe, it, expect } from 'vitest';
import { generateFormFromPrompt, sanitizeGeneratedSchema } from '../../../server/aiGenerator.ts';
import { describeAgyFailure, isAntigravityModelId, parseAgyStreamLine } from '../../../server/antigravityCli.ts';
import { detectLogicCycles } from '../logicEngine.ts';

describe('AI Form Architect (server/aiGenerator)', () => {
  it('generates multi-step hackathon form with inline options, conditional logic, and GDPR consent', async () => {
    const res = await generateFormFromPrompt({
      prompt:
        '帮我做一个AI黑客松报名表，分两页，需要收集姓名、邮箱、参赛方向（Agent、多模态、基础设施），选需要住宿时显示饮食偏好，加GDPR同意书',
      mode: 'new',
    });

    expect(res.engine).toBe('architect');
    expect(res.schema.pages.length).toBe(2);
    const allFields = res.schema.pages.flatMap((p) => p.fields);

    expect(allFields.some((f) => f.type === 'email')).toBe(true);
    expect(allFields.some((f) => f.type === 'consent')).toBe(true);
    const trackField = allFields.find((f) => f.label.includes('参赛方向'));
    expect(trackField?.options).toEqual(['Agent', '多模态', '基础设施']);

    expect(res.schema.logicRules.length).toBeGreaterThanOrEqual(1);
    expect(detectLogicCycles(res.schema).hasCycle).toBe(false);
  });

  it('supports incremental refine mode to add fields, switch card display, and change theme', async () => {
    const initial = await generateFormFromPrompt({
      prompt: '创建一个产品满意度调研表单',
      mode: 'new',
    });

    const refined = await generateFormFromPrompt({
      prompt: '加上手写签名，改成单题卡片模式，并换成暗夜主题',
      mode: 'refine',
      currentSchema: initial.schema,
    });

    const allFields = refined.schema.pages.flatMap((p) => p.fields);
    expect(allFields.some((f) => f.type === 'signature')).toBe(true);
    expect(refined.schema.displayMode).toBe('card');
    expect(refined.schema.theme.presetId).toBe('obsidian-night');
  });

  it('normalizes LLM object options and consent meta.text cleanly', () => {
    const { schema } = sanitizeGeneratedSchema({
      title: 'Test',
      pages: [
        {
          id: 'p1',
          title: 'Step 1',
          fields: [
            {
              id: 'f1',
              type: 'radio',
              label: '方式',
              required: true,
              width: 'full',
              options: [{ label: '手冲', value: 'pour' }, { label: '意式', value: 'esp' }] as unknown as string[],
            },
            {
              id: 'f2',
              type: 'consent',
              label: '隐私',
              required: true,
              width: 'full',
              meta: { text: '同意隐私条款' } as Record<string, unknown>,
            },
          ],
        },
      ],
    });

    expect(schema.pages[0].fields[0].options).toEqual(['手冲', '意式']);
    expect(schema.pages[0].fields[1].meta?.consentText).toBe('同意隐私条款');
    expect(schema.pages[0].fields[1].meta?.policyVersion).toBe('GDPR-2026.1');
  });

  it('parses Antigravity stream-json NDJSON lines cleanly', () => {
    expect(
      parseAgyStreamLine(
        JSON.stringify({ event: 'init', init: { model: 'gemini-4-neon-low' } })
      )
    ).toEqual({ kind: 'init', model: 'gemini-4-neon-low' });

    expect(
      parseAgyStreamLine(
        JSON.stringify({ event: 'step_update', step_update: { step_type: 'thinking' } })
      )
    ).toEqual({ kind: 'thinking' });

    expect(
      parseAgyStreamLine(
        JSON.stringify({
          event: 'step_update',
          step_update: { step_type: 'agent_response', text_delta: '已设计报名表结构' },
        })
      )
    ).toEqual({ kind: 'delta', text: '已设计报名表结构' });

    expect(
      parseAgyStreamLine(
        JSON.stringify({
          event: 'result',
          result: { status: 'SUCCESS', response: 'done' },
        })
      )
    ).toEqual({ kind: 'result', status: 'SUCCESS', response: 'done', error: undefined });

    expect(
      parseAgyStreamLine(
        JSON.stringify({
          event: 'result',
          result: { status: 'FAILED', error: 'quota exceeded' },
        })
      )
    ).toEqual({ kind: 'result', status: 'FAILED', response: undefined, error: 'quota exceeded' });

    expect(parseAgyStreamLine('not-json line')).toEqual({ kind: 'ignored' });
    expect(isAntigravityModelId('gemini-4-neon-low')).toBe(true);
    expect(isAntigravityModelId('architect')).toBe(false);
  });

  it('categorizes Antigravity failures safely without leaking internal endpoints', () => {
    expect(describeAgyFailure(new Error('Antigravity 响应超时 (75s)'))).toBe('响应超时');
    expect(describeAgyFailure(new Error('模型输出未包含有效的 FormSchema'))).toBe('输出格式校验失败');
    expect(describeAgyFailure(new Error('Antigravity 异常退出 (1): http://127.0.0.1:7890 secret'))).toBe('进程退出 (1)');
    expect(describeAgyFailure(new Error('无法启动 Antigravity (/usr/local/bin/agy): ENOENT'))).toBe('CLI 未就绪');
    expect(describeAgyFailure(new Error('Antigravity 队列已满，请稍后重试'))).toBe('队列已满');
  });

  it('preserves Content-Type header when api.updateForm sends If-Unmodified-Since-Version', async () => {
    const { api } = await import('../../core/api.ts');
    const origFetch = globalThis.fetch;
    let capturedHeaders: Record<string, string> | undefined;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      capturedHeaders = init?.headers as Record<string, string>;
      return new Response(JSON.stringify({ id: 'f1' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    try {
      await api.updateForm('f1', { id: 'f1', title: 'T', pages: [] } as never, '2026-12-05T00:00:00.000Z');
      expect(capturedHeaders?.['Content-Type']).toBe('application/json');
      expect(capturedHeaders?.['If-Unmodified-Since-Version']).toBe('2026-12-05T00:00:00.000Z');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

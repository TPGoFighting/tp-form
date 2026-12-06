import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateFormFromPrompt, streamFormFromPrompt } from '../../../server/aiGenerator.ts';
import { FormRenderer } from '../../components/FormRenderer.tsx';
import { fieldRegistry } from '../../core/registry.ts';
import '../../core/plugins/index.ts';
import { applyAiPatchOps } from '../aiPatch.ts';
import { detectLogicCycles } from '../logicEngine.ts';
import { formatFieldValueForPiping, extractVariableTokens, resolvePipedText } from '../piping.ts';
import type { FormField, FormSchema } from '../schema.ts';
import { BUILTIN_TEMPLATES, THEME_PRESETS } from '../templates.ts';

function makeForm(): FormSchema {
  return { ...structuredClone(BUILTIN_TEMPLATES[0].schema), id: 'base', createdAt: 'old', updatedAt: 'old' };
}

describe('answer piping', () => {
  it('matches longest labels, handles punctuation, preserves email and collapses unresolved braces', () => {
    const form = makeForm();
    form.pages[0].fields.push({ id: 'f_full', type: 'short_text', label: '姓名全称', required: false, width: 'full' });
    expect(resolvePipedText(
      '@姓名全称，{{ 姓名 }} / {{f_ticket}} / {{unknown}} / {{f_email}} / foo@姓名.com / @姓名额外 / @姓名!',
      form,
      { f_full: '林晨', f_name: '林', f_ticket: ['VIP', '晚宴'] },
    )).toBe('林晨，林 / VIP, 晚宴 /  /  / foo@姓名.com / @姓名额外 / 林!');
    expect(extractVariableTokens(form)).toContainEqual({ fieldId: 'f_full', label: '姓名全称' });
    expect([0, false, null, ['A', null, 'B']].map(formatFieldValueForPiping)).toEqual(['0', 'false', '', 'A, B']);
    expect(resolvePipedText('Hello {{unknown}}', { ...form, pages: [] }, {})).toBe('Hello ');
    expect(resolvePipedText('{{f_name}}', form, { f_name: '@姓名全称', f_full: '林晨' })).toBe('@姓名全称');
  });
});

describe('AI patches', () => {
  it('normalizes options and consent, preserves identity, and safely ignores missing targets', () => {
    const base = makeForm();
    const before = structuredClone(base);
    const { schema, changedFieldIds, summary } = applyAiPatchOps(base, [
      { op: 'add_fields', pageId: 'missing', fields: [{ type: 'divider' }] },
      { op: 'add_fields', pageId: 'page_1', index: 1, fields: [
        { id: 'f_name', type: 'paragraph', label: '正文' },
        { type: 'radio', options: [{ label: '意式', value: 'espresso' }] as unknown as string[] },
      ] },
      { op: 'update_field', fieldId: 'f_consent', patch: { id: 'bad', meta: { text: '新版条款' } as FormField['meta'] } },
      { op: 'update_field', fieldId: 'f_name', patch: { label: '姓名全称' } },
      { op: 'update_field', fieldId: 'f_name', patch: { required: false } },
      { op: 'add_page', title: '来源', fields: [{ type: 'hidden', meta: { prefillKey: 'utm_source' } }] },
      { op: 'set_theme', presetId: 'obsidian-night', patch: { borderRadius: 'lg' } },
      { op: 'set_settings', settings: { maxSubmissions: 10 } },
      { op: 'set_cover', cover: { style: 'solid', value: '#fff' } },
      { op: 'set_meta', title: '新版' },
      { op: 'remove_field', fieldId: 'f_ticket' },
    ]);
    expect(base).toEqual(before);
    expect(schema.pages[0].fields.slice(1, 3).map((f) => f.type)).toEqual(['paragraph', 'radio']);
    expect(schema.pages[0].fields[2].options).toEqual(['意式']);
    expect(schema.pages[1].fields.find((f) => f.id === 'f_consent')?.meta?.consentText).toBe('新版条款');
    expect(schema.pages[2].fields[0]).toMatchObject({ type: 'hidden', meta: { prefillKey: 'utm_source' } });
    expect(schema.theme).toEqual({ ...THEME_PRESETS[1].config, borderRadius: 'lg' });
    expect(schema.settings).toEqual({ acceptingResponses: true, maxSubmissions: 10 });
    expect(schema.cover?.style).toBe('solid');
    expect(schema.title).toBe('新版');
    expect(schema.updatedAt).not.toBe('old');
    expect(schema.logicRules).toEqual([]);
    expect(changedFieldIds.filter((id) => id === 'f_name')).toHaveLength(1);
    expect(changedFieldIds).toContain('f_ticket');
    expect(summary).toContain('新增 2 个字段');
    const ids = schema.pages.flatMap((p) => p.fields.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rejects a cyclic add_rule while keeping valid rules and applying subsequent edits', () => {
    const base = makeForm();
    const { schema, summary } = applyAiPatchOps(base, [
      { op: 'add_rule', rule: {
        id: '', name: 'Cycle', enabled: true, combinator: 'AND',
        conditions: [{ id: '', fieldId: 'f_topics', operator: 'is_not_empty' }],
        actions: [{ id: '', type: 'jump_page', targetId: 'page_1' }],
      } },
      { op: 'add_rule', rule: {
        id: base.logicRules[0].id, name: 'Forward', enabled: true, combinator: 'AND',
        conditions: [{ id: '', fieldId: 'f_ticket', operator: 'is_not_empty' }],
        actions: [{ id: '', type: 'jump_page', targetId: 'page_2' }],
      } },
      { op: 'set_meta', submitLabel: '继续' },
    ]);
    expect(detectLogicCycles(schema).hasCycle).toBe(false);
    expect(schema.logicRules.map((r) => r.name)).toEqual([base.logicRules[0].name, 'Forward']);
    expect(schema.logicRules[1].id).not.toBe(schema.logicRules[0].id);
    expect(schema.submitLabel).toBe('继续');
    expect(summary).toContain('新增 1 条条件逻辑');
  });
});

describe('structure plugins', () => {
  it.each(['paragraph', 'divider', 'hidden'] as const)('registers and renders %s in both contexts', (type) => {
    const plugin = fieldRegistry.get(type)!;
    expect(plugin.type).toBe(type);
    const field: FormField = { ...plugin.defaultField(), id: type, label: '说明文字', meta: { prefillKey: 'utm_source' } };
    const builder = renderToStaticMarkup(createElement(plugin.BuilderView, { field, isSelected: false, onUpdateField() {} }));
    const render = (theme = THEME_PRESETS[0].config) => renderToStaticMarkup(createElement(plugin.RendererView, {
      field, value: 'newsletter', required: false, theme, onChange() {},
    }));
    expect(plugin.validate(undefined, field, true)).toBeNull();
    if (type === 'paragraph') {
      expect(builder).toContain('<textarea');
      expect(render()).toContain('说明文字');
    } else if (type === 'divider') {
      expect(render()).toContain('#E4E4E7');
      expect(render(THEME_PRESETS[1].config)).toContain('rgba(255,255,255,0.12)');
    } else {
      expect(builder).toContain('utm_source');
      expect(render()).toBe('');
      expect(plugin.serializeForExport('newsletter')).toBe('newsletter');
    }
  });
});

describe('public structure rendering', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('pipes URL-prefilled hidden values into prose and evaluates rules without rendering the hidden field', () => {
    vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { search: '?utm_source=newsletter' } }));
    const base = makeForm();
    const { schema } = applyAiPatchOps(base, [
      { op: 'add_fields', pageId: 'page_1', index: 0, fields: [
        { id: 'source', type: 'hidden', label: 'Tracking Source', meta: { prefillKey: 'utm_source' } },
        { id: 'welcome', type: 'paragraph', label: 'Welcome from {{source}}' },
      ] },
      { op: 'add_rule', rule: {
        id: '', name: 'Welcome', enabled: true, combinator: 'AND',
        conditions: [{ id: '', fieldId: 'source', operator: 'equals', value: 'newsletter' }],
        actions: [{ id: '', type: 'show_field', targetId: 'welcome' }],
      } },
    ]);
    const rendered = renderToStaticMarkup(createElement(FormRenderer, { schema }));
    expect(rendered).toContain('Welcome from newsletter');
    expect(rendered).not.toContain('Tracking Source');
    expect(renderToStaticMarkup(createElement(FormRenderer, { schema, previewMode: true }))).not.toContain('Welcome from');
  });
});

describe('AI incremental generation', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('inserts model patch batches at the cursor in order and includes metadata in both SSE events', async () => {
    const currentSchema = makeForm();
    const output = { ops: [
      { op: 'add_fields', fields: [{ id: 'intro', type: 'paragraph', label: '欢迎' }] },
      { op: 'add_fields', fields: [{ id: 'rule', type: 'divider' }] },
    ] };
    const content = '已插入内容\n```json\n' + JSON.stringify(output) + '\n```';
    const fakeFetch = vi.fn(async () => new Response(
      'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n',
    ));
    vi.stubGlobal('fetch', fakeFetch);
    const events: Record<string, Record<string, unknown>> = {};
    await streamFormFromPrompt({
      prompt: '插入段落和分隔线',
      mode: 'inline',
      currentSchema,
      insertAt: { pageId: 'page_1', index: 1 },
      llmConfig: { apiKey: 'test' },
    }, (event, data) => { events[event] = data; });

    const artifact = events.artifact.schema as FormSchema;
    expect(artifact.pages[0].fields.slice(0, 4).map((field) => field.id)).toEqual(['f_name', 'intro', 'rule', 'f_email']);
    expect(events.artifact.changedFieldIds).toEqual(['intro', 'rule']);
    expect(events.done.changedFieldIds).toEqual(events.artifact.changedFieldIds);
    expect(events.done.patchSummary).toEqual(events.artifact.patchSummary);
    expect(events.done.engine).toBe('llm');
  });

  it('returns local inline changes without replacing the existing form or its settings', async () => {
    const currentSchema = makeForm();
    currentSchema.settings = { acceptingResponses: false, closedMessage: '已关闭' };
    const result = await generateFormFromPrompt({
      prompt: '加上手写签名', mode: 'inline', model: 'architect', currentSchema,
      insertAt: { pageId: 'page_1', index: 0 },
    });
    expect(result.schema.pages[0].fields[0].type).toBe('signature');
    expect(result.changedFieldIds).toEqual([result.schema.pages[0].fields[0].id]);
    expect(result.schema.pages[1]).toEqual(currentSchema.pages[1]);
    expect(result.schema.settings).toEqual(currentSchema.settings);
    expect(result.patchSummary?.length).toBeGreaterThan(0);
  });

  it('marks every field in a new local form as changed', async () => {
    const result = await generateFormFromPrompt({ prompt: '创建报名表', mode: 'new', model: 'architect' });
    expect(result.changedFieldIds).toEqual(result.schema.pages.flatMap((page) => page.fields.map((field) => field.id)));
  });
});

describe('studio autosave', () => {
  afterEach(async () => {
    const { useStudioStore } = await import('../../core/stores/studioStore.ts');
    useStudioStore.getState().resetForm(null);
    vi.restoreAllMocks();
  });

  it('flushes the latest edits before switching and applies an AI artifact as one undo step', async () => {
    const { api } = await import('../../core/api.ts');
    const { useStudioStore } = await import('../../core/stores/studioStore.ts');
    const initial = makeForm();
    const next = { ...makeForm(), id: 'next' };
    let finishFirst!: (value: FormSchema) => void;
    const save = vi.spyOn(api, 'updateForm')
      .mockImplementationOnce(() => new Promise((resolve) => { finishFirst = resolve; }))
      .mockImplementation(async (_id, schema) => schema);
    vi.spyOn(api, 'listForms').mockResolvedValue([]);
    vi.spyOn(api, 'getForm').mockResolvedValue(next);
    const studio = useStudioStore.getState();
    studio.resetForm(initial);

    const result = applyAiPatchOps(initial, [{ op: 'add_fields', fields: [{ type: 'hidden', label: '来源' }] }]);
    studio.applyAiArtifact(result.schema, result.changedFieldIds);
    expect(useStudioStore.getState().highlightedFieldIds).toEqual(result.changedFieldIds);
    studio.undo();
    expect(useStudioStore.getState().form).toBe(initial);
    studio.redo();
    void studio.flushAutoSave();
    studio.mutateForm((form) => ({ ...form, title: 'Newest' }));
    const switching = studio.loadForm(next.id);
    finishFirst(initial);
    await switching;

    expect(save.mock.calls.map(([id, schema]) => [id, schema.title])).toEqual([
      [initial.id, initial.title], [initial.id, 'Newest'],
    ]);
    expect(useStudioStore.getState().form).toBe(next);
    expect(useStudioStore.getState().highlightedFieldIds).toEqual([]);
  });

  it('keeps an edit made during publish and saves it with the published version', async () => {
    const { api } = await import('../../core/api.ts');
    const { useStudioStore } = await import('../../core/stores/studioStore.ts');
    const studio = useStudioStore.getState();
    const initial = makeForm();
    studio.resetForm(initial);
    vi.spyOn(api, 'listForms').mockResolvedValue([]);
    const save = vi.spyOn(api, 'updateForm').mockImplementation(async (_id, schema) => schema);
    let finishPublish!: (value: FormSchema) => void;
    const server = vi.spyOn(api, 'publishForm').mockImplementation(() => new Promise((resolve) => { finishPublish = resolve; }));
    const publishing = studio.publishCurrentForm();
    const samePublish = studio.publishCurrentForm();
    await Promise.resolve();
    studio.mutateForm((form) => ({ ...form, title: 'Edited during publish' }));
    finishPublish({ ...initial, version: 2, status: 'published' });
    await Promise.all([publishing, samePublish]);
    await studio.flushAutoSave();

    expect(server).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][1]).toMatchObject({ title: 'Edited during publish', version: 2, status: 'published' });
    expect(useStudioStore.getState().saveStatus).toBe('saved');
  });
});

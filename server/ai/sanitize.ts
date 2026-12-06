import crypto from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  applyAiPatchOps,
  normalizeAiCover,
  normalizeAiField,
  normalizeAiSettings,
  uniqueAiId,
  VALID_FIELD_TYPES,
  type AiPatchOp,
} from '../../src/shared/aiPatch.ts';
import { detectLogicCycles } from '../../src/shared/logicEngine.ts';
import { THEME_PRESETS } from '../../src/shared/templates.ts';
import type { FormPage, FormSchema, LogicRule, ThemeConfig } from '../../src/shared/schema.ts';
import type { GenerateFormInput, GenerateFormResult, StreamEmitter } from './providers.ts';

const e2eeSetup = '可在「集成与安全」启用端到端加密并备份私钥。';

export const requestsE2ee = (prompt: string) => /端到端|零知识|加密|e2ee/i.test(prompt);

export function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 6)}`;
}

export function hasE2eePublicKey(key?: JsonWebKey): boolean {
  return key?.kty === 'RSA' && Boolean(key.n && key.e) && !key.d;
}

export function enforceE2eeKey(schema: FormSchema): boolean {
  if (!schema.security.e2eeEnabled || hasE2eePublicKey(schema.security.publicKeyJwk)) return false;
  schema.security = { ...schema.security, e2eeEnabled: false };
  return true;
}

export function reportE2eeSetup(reply: string, schema: FormSchema, highlights: string[], requested: boolean) {
  if (requested && !schema.security.e2eeEnabled) {
    if (!highlights.includes(e2eeSetup)) highlights.push(e2eeSetup);
    return reply ? `${reply}\n\n${e2eeSetup}` : e2eeSetup;
  }
  return reply;
}

export function isRefineRequest(input: GenerateFormInput): boolean {
  return input.mode === 'refine' || input.mode === 'inline' ||
    (input.mode !== 'new' && Boolean(input.currentSchema) &&
      /^(?:给|把|帮我把|再|继续|加上?|新增|添加|补充|修改|改成|换成|删除|去掉|移除|拆分成?)/i.test(input.prompt.trim()));
}

export function sanitizeGeneratedSchema(
  candidate: Partial<FormSchema>,
  fallback?: FormSchema
): { schema: FormSchema; highlights: string[] } {
  const now = new Date().toISOString();
  const seenFieldIds = new Set<string>();
  const seenPageIds = new Set<string>();

  const pages: FormPage[] = (Array.isArray(candidate.pages) && candidate.pages.length > 0
    ? candidate.pages
    : fallback?.pages ?? [{ id: uid('page'), title: '步骤 1', fields: [] }]
  ).map((p, idx) => {
    const pageId = uniqueAiId('page', seenPageIds, p?.id);
    const fields = (Array.isArray(p?.fields) ? p.fields : []).map((field) =>
      normalizeAiField(field, uniqueAiId('f', seenFieldIds, field?.id)),
    );

    return {
      id: pageId,
      title: typeof p?.title === 'string' && p.title.trim() ? p.title.trim() : `步骤 ${idx + 1}`,
      description: typeof p?.description === 'string' ? p.description : undefined,
      fields,
    };
  });

  const validRules: LogicRule[] = (Array.isArray(candidate.logicRules) ? candidate.logicRules : []).filter((r) => {
    if (!r || !Array.isArray(r.conditions) || !Array.isArray(r.actions) || r.conditions.length === 0) return false;
    const condOk = r.conditions.every((c) => c && seenFieldIds.has(c.fieldId) && (c.value === undefined || typeof c.value === 'string'));
    const actOk = r.actions.every(
      (a) =>
        a && (a.type === 'jump_submit' ||
        (a.type === 'jump_page' ? seenPageIds.has(a.targetId) : seenFieldIds.has(a.targetId)))
    );
    return condOk && actOk;
  });

  const matchedPreset = candidate.theme?.presetId
    ? THEME_PRESETS.find((t) => t.id === candidate.theme?.presetId)?.config
    : undefined;
  const theme: ThemeConfig = {
    ...(matchedPreset ?? THEME_PRESETS[0].config),
    ...(candidate.theme ?? {}),
  };

  const cover = normalizeAiCover(candidate.cover) ?? fallback?.cover;
  const settings = normalizeAiSettings(candidate.settings);
  const schema: FormSchema = {
    id: candidate.id || fallback?.id || uid('form'),
    title: typeof candidate.title === 'string' && candidate.title.trim() ? candidate.title.trim() : 'AI 生成表单',
    description: typeof candidate.description === 'string' ? candidate.description : '',
    version: typeof candidate.version === 'number' ? candidate.version : 1,
    status: candidate.status === 'published' ? 'published' : 'draft',
    displayMode: candidate.displayMode === 'card' ? 'card' : 'classic',
    submitLabel: typeof candidate.submitLabel === 'string' && candidate.submitLabel ? candidate.submitLabel : '提交表单',
    thankYouTitle:
      typeof candidate.thankYouTitle === 'string' && candidate.thankYouTitle ? candidate.thankYouTitle : '提交成功',
    thankYouMessage:
      typeof candidate.thankYouMessage === 'string' && candidate.thankYouMessage
        ? candidate.thankYouMessage
        : '感谢您的填写。',
    pages,
    logicRules: validRules,
    theme,
    ...(cover && { cover }),
    ...(settings ? { settings: { acceptingResponses: true, ...fallback?.settings, ...settings } }
      : fallback?.settings && { settings: fallback.settings }),
    integrations: candidate.integrations ?? fallback?.integrations ?? {
      webhooks: [],
      googleSheets: { enabled: false, spreadsheetId: '', sheetName: 'Submissions', columnMap: {} },
      stripe: { enabled: false, publishableKey: 'pk_test_formcraft_demo_51N', mode: 'test', currency: 'CNY' },
    },
    security: candidate.security ?? fallback?.security ?? {
      e2eeEnabled: false,
      retentionDays: 365,
      honeypotEnabled: true,
      gdprConsentRequired: false,
    },
    createdAt: fallback?.createdAt ?? candidate.createdAt ?? now,
    updatedAt: now,
  };

  const cycleCheck = detectLogicCycles(schema);
  if (cycleCheck.hasCycle) {
    schema.logicRules = schema.logicRules.filter((r) => !r.actions.some((a) => a.type === 'jump_page'));
  }

  const disabled = enforceE2eeKey(schema);
  const highlights = describeSchema(schema);
  if (disabled) highlights.push(e2eeSetup);
  return { schema, highlights };
}

export function fieldIdsOf(schema: FormSchema): string[] {
  return schema.pages.flatMap((page) => page.fields.map((field) => field.id));
}

export function describeSchema(schema: FormSchema): string[] {
  const totalFields = schema.pages.reduce((sum, p) => sum + p.fields.length, 0);
  const highlights = [`${schema.pages.length} 个步骤页`, `${totalFields} 个字段`];
  if (schema.logicRules.length > 0) highlights.push(`${schema.logicRules.length} 条条件逻辑`);
  if (schema.displayMode === 'card') highlights.push('单题卡片');
  if (schema.security.e2eeEnabled) highlights.push('E2EE 加密');

  return highlights;
}

export function buildSystemPrompt(): string {
  return `你是 TP Form AI 表单架构师。请先输出 2-4 行精炼的中文 Markdown 说明，再紧接一个 \`\`\`json 代码块，无额外说明。
- mode === "new"：输出完整 FormSchema。mode === "refine" 或 "inline" 且提供 currentSchema：优先输出 { "ops": [...] }；也可以输出完整 FormSchema，并保留未修改的内容和原有 ID。
- inline：将新字段放在 insertAt.pageId 的 insertAt.index 处（从 0 开始），常用 { "op": "add_fields", "fields": [...] }，服务器会补充游标位置。
- 支持的 ops：add_fields {pageId?, index?, fields}；update_field {fieldId, patch}；remove_field {fieldId}；add_page {title, fields?}；add_rule {rule}；remove_rule {ruleId}；set_theme {presetId?, patch?}；set_cover {cover}；set_settings {settings}；set_meta {title?, description?, displayMode?, submitLabel?, thankYouTitle?, thankYouMessage?}。每个操作对象都需要 op 属性。
- FormSchema：title, description, displayMode ("classic" | "card"), submitLabel, thankYouTitle, thankYouMessage
- theme.presetId 可选: "tp-monochrome" | "obsidian-night" | "warm-manuscript" | "architect-gray" | "linear-contour"
- cover 可选 {style: "none"|"solid"|"gradient"|"tp-hero", value?, logoVisible?}；settings 可选 {acceptingResponses, closedMessage?, closeAt?, maxSubmissions?, redirectUrl?, showProgressBar?}
- pages: [{ id, title, fields: [{ id, type, label, placeholder, required, width ("full"|"half"), options?: string[], meta? }] }]
- radio/checkbox/select 使用纯字符串 options；consent 使用 meta.consentText；paragraph 使用 label 存正文；hidden 可设置 meta.prefillKey。
- 允许的 type: ${[...VALID_FIELD_TYPES].join(', ')}
- logicRules: [{ id, name, enabled: true, combinator: "AND"|"OR", conditions: [{ id, fieldId, operator, value }], actions: [{ id, type, targetId, value? }] }]
- operator 可选: equals, not_equals, contains, greater_than, less_than, is_empty, is_not_empty
- action.type 可选: show_field, hide_field, require_field, jump_page, jump_submit, set_value。
- 不要生成加密密钥。需要端到端加密时，提示用户在「集成与安全」启用并备份私钥。`;
}

function schemaForModel(schema?: FormSchema | null) {
  if (!schema) return null;
  const { integrations: _integrations, security: _security, ...visibleSchema } = schema;
  const settings = visibleSchema.settings && { ...visibleSchema.settings };
  if (settings) delete settings.accessPassword;
  return { ...visibleSchema, settings };
}

export function buildLlmMessages(input: GenerateFormInput) {
  return [
    { role: 'system', content: buildSystemPrompt() },
    ...(input.history ?? []).slice(-12).map((h) => ({ role: h.role, content: h.content.slice(0, 2000) })),
    {
      role: 'user',
      content: JSON.stringify({
        mode: input.mode ?? 'auto',
        prompt: input.prompt,
        currentSchema: schemaForModel(input.currentSchema),
        insertAt: input.insertAt ?? null,
      }),
    },
  ];
}

export function buildAntigravityPrompt(input: GenerateFormInput): string {
  const historyLines = (input.history ?? [])
    .slice(-12)
    .map((h) => `${h.role === 'user' ? '用户' : '助手'}：${h.content.slice(0, 2000)}`)
    .join('\n\n');

  const payload = JSON.stringify({
    mode: input.mode ?? 'auto',
    prompt: input.prompt,
    currentSchema: schemaForModel(input.currentSchema),
    insertAt: input.insertAt ?? null,
  });

  return `${buildSystemPrompt()}

重要执行约束：严禁调用任何工具、不要读写文件或执行命令；仅直接输出中文 Markdown 说明与 \`\`\`json 代码块。

${historyLines ? `【最近对话上下文】\n${historyLines}\n\n` : ''}【当前建表请求 (JSON)】
${payload}`;
}

export function createProseStreamer(emit: StreamEmitter) {
  let rawAccumulated = '';
  let emittedLen = 0;
  let fenceStarted = false;

  return {
    push(delta: string) {
      rawAccumulated += delta;
      if (fenceStarted) return;

      const fenceIdx = rawAccumulated.indexOf('```');
      if (fenceIdx !== -1) {
        fenceStarted = true;
        const remainingProse = rawAccumulated.slice(emittedLen, fenceIdx);
        if (remainingProse) emit('token', { text: remainingProse });
        emittedLen = fenceIdx;
        return;
      }

      // Hold back last 3 chars in case ``` splits across chunks
      const safeEnd = Math.max(emittedLen, rawAccumulated.length - 3);
      if (safeEnd > emittedLen) {
        emit('token', { text: rawAccumulated.slice(emittedLen, safeEnd) });
        emittedLen = safeEnd;
      }
    },
    getText: () => rawAccumulated,
    getEmittedLen: () => emittedLen,
  };
}

export function compareAiFields(base: FormSchema, schema: FormSchema) {
  const indexFields = (form: FormSchema) => new Map(form.pages.flatMap((page) =>
    page.fields.map((field) => [field.id, { pageId: page.id, ...field }] as const),
  ));
  const before = indexFields(base);
  const after = indexFields(schema);
  const ids: string[] = [];
  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const [id, field] of after) {
    const previous = before.get(id);
    if (!previous) {
      ids.push(id);
      added++;
    } else if (!isDeepStrictEqual(JSON.parse(JSON.stringify(previous)), JSON.parse(JSON.stringify(field)))) {
      ids.push(id);
      updated++;
    }
  }
  for (const id of before.keys()) {
    if (!after.has(id)) {
      ids.push(id);
      removed++;
    }
  }
  return { ids, added, updated, removed };
}

export function summarizeSchemaChanges(base: FormSchema, schema: FormSchema) {
  const { ids, added, updated, removed } = compareAiFields(base, schema);
  const patchSummary: string[] = [];
  if (added) patchSummary.push(`新增 ${added} 个字段`);
  if (updated) patchSummary.push(`更新 ${updated} 个字段`);
  if (removed) patchSummary.push(`移除 ${removed} 个字段`);
  if (!isDeepStrictEqual(base.logicRules, schema.logicRules)) patchSummary.push('更新条件逻辑');
  if (!isDeepStrictEqual(base.theme, schema.theme)) patchSummary.push('更新外观主题');
  if (!isDeepStrictEqual(base.cover, schema.cover)) patchSummary.push('更新表单封面');
  if (!isDeepStrictEqual(base.settings, schema.settings)) patchSummary.push('更新表单设置');
  const pageInfo = (form: FormSchema) => form.pages.map(({ id, title, description }) => ({ id, title, description }));
  if (!isDeepStrictEqual(pageInfo(base), pageInfo(schema))) patchSummary.push('更新页面结构');
  const metaKeys = ['title', 'description', 'displayMode', 'submitLabel', 'thankYouTitle', 'thankYouMessage'] as const;
  if (metaKeys.some((key) => base[key] !== schema[key])) patchSummary.push('更新表单信息');
  return { changedFieldIds: ids, patchSummary };
}

export function extractMarkdownAndSchemaOrPatch(fullText: string, input: GenerateFormInput): Pick<
  GenerateFormResult, 'reply' | 'schema' | 'highlights' | 'changedFieldIds' | 'patchSummary'
> {
  const fence = fullText.match(/```json\s*([\s\S]*?)```/i);
  const firstBrace = fullText.indexOf('{');
  const lastBrace = fullText.lastIndexOf('}');
  const rawJson = fence?.[1] ?? (firstBrace >= 0 && lastBrace > firstBrace ? fullText.slice(firstBrace, lastBrace + 1) : '');
  if (!rawJson) throw new Error('模型输出未包含有效的 FormSchema 或增量操作');
  const parsed = JSON.parse(rawJson) as (Partial<FormSchema> & {
    reply?: string;
    schema?: Partial<FormSchema>;
    ops?: AiPatchOp[];
  }) | null;
  if (!parsed || typeof parsed !== 'object') throw new Error('模型输出未包含有效的 FormSchema 或增量操作');

  const reply = (!fence && typeof parsed.reply === 'string' ? parsed.reply : fullText.slice(0, fence?.index ?? firstBrace)).trim();
  const current = input.mode !== 'new' ? input.currentSchema : undefined;
  if (current && Array.isArray(parsed.ops)) {
    const cursor = input.mode === 'inline' ? input.insertAt : undefined;
    let ops = parsed.ops;
    if (cursor) {
      const pageSize = current.pages.find((page) => page.id === cursor.pageId)?.fields.length ?? 0;
      let cursorIndex = Number.isFinite(cursor.index) ? Math.max(0, Math.min(Math.trunc(cursor.index), pageSize)) : pageSize;
      ops = ops.map((op) => {
        if (op?.op !== 'add_fields') return op;
        const pageId = op.pageId ?? cursor.pageId;
        const index = op.index ?? cursorIndex;
        if (op.index === undefined && pageId === cursor.pageId && Array.isArray(op.fields)) {
          cursorIndex += op.fields.filter((field) => field && typeof field === 'object' && !Array.isArray(field)).length;
        }
        return { ...op, pageId, index };
      });
    }
    const { schema, changedFieldIds, summary } = applyAiPatchOps(current, ops);
    const disabled = enforceE2eeKey(schema);
    const highlights = describeSchema(schema);
    return {
      reply: reportE2eeSetup(reply, schema, highlights, disabled || requestsE2ee(input.prompt)),
      schema,
      changedFieldIds,
      patchSummary: summary,
      highlights,
    };
  }

  const candidate = parsed.schema ?? parsed;
  if (!Array.isArray(candidate.pages)) throw new Error('模型输出未包含有效的 FormSchema');
  const trustedKey = current?.security.publicKeyJwk;
  const requestedE2ee = candidate.security?.e2eeEnabled === true || requestsE2ee(input.prompt);
  const security = candidate.security && {
    ...candidate.security,
    publicKeyJwk: trustedKey,
    keyFingerprint: current?.security.keyFingerprint,
  };
  const { schema, highlights } = sanitizeGeneratedSchema({ ...candidate, security }, current ?? undefined);
  if (current && isRefineRequest(input)) {
    schema.id = current.id;
    schema.version = current.version;
    schema.status = current.status;
    schema.integrations = current.integrations;
    schema.security = {
      ...current.security,
      e2eeEnabled: hasE2eePublicKey(trustedKey) && (current.security.e2eeEnabled || schema.security.e2eeEnabled),
    };
    const refinedHighlights = describeSchema(schema);
    return {
      reply: reportE2eeSetup(reply, schema, refinedHighlights, requestedE2ee || current.security.e2eeEnabled),
      schema,
      highlights: refinedHighlights,
      ...summarizeSchemaChanges(current, schema),
    };
  }
  return {
    reply: reportE2eeSetup(reply, schema, highlights, requestedE2ee),
    schema,
    highlights,
    changedFieldIds: fieldIdsOf(schema),
  };
}

export async function consumeOpenAISseStream(
  res: Response,
  onDelta: (delta: string) => void
): Promise<string> {
  if (!res.body) throw new Error('No response body');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') return fullText;
      try {
        const json = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (json.error?.message) throw new Error('模型服务返回错误');
        const chunk = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.message?.content ?? '';
        if (chunk) {
          fullText += chunk;
          onDelta(chunk);
        }
      } catch (err) {
        if (err instanceof Error && err.message && !err.message.includes('JSON')) {
          throw err;
        }
      }
    }
  }
  return fullText;
}

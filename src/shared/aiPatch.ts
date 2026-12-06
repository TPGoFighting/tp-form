import { detectLogicCycles } from './logicEngine.ts';
import type { FieldType, FormCover, FormField, FormSchema, FormSettings, LogicRule, ThemeConfig } from './schema.ts';
import { THEME_PRESETS } from './templates.ts';

export type AiPatchOp =
  | { op: 'add_fields'; pageId?: string; index?: number; fields: Partial<FormField>[] }
  | { op: 'update_field'; fieldId: string; patch: Partial<FormField> }
  | { op: 'remove_field'; fieldId: string }
  | { op: 'add_page'; title: string; fields?: Partial<FormField>[] }
  | { op: 'add_rule'; rule: LogicRule }
  | { op: 'remove_rule'; ruleId: string }
  | { op: 'set_theme'; presetId?: string; patch?: Partial<ThemeConfig> }
  | { op: 'set_cover'; cover: FormCover }
  | { op: 'set_settings'; settings: Partial<FormSettings> }
  | ({ op: 'set_meta' } & Partial<Pick<FormSchema,
    'title' | 'description' | 'displayMode' | 'submitLabel' | 'thankYouTitle' | 'thankYouMessage'
  >>);

export const VALID_FIELD_TYPES = new Set<FieldType>([
  'short_text', 'long_text', 'email', 'phone', 'url', 'number', 'radio', 'checkbox', 'select',
  'rating', 'nps', 'date', 'time', 'file', 'signature', 'consent', 'payment', 'heading',
  'paragraph', 'divider', 'hidden',
]);

const conditionOperators = new Set([
  'equals', 'not_equals', 'contains', 'greater_than', 'less_than', 'is_empty', 'is_not_empty',
]);
const fieldActions = new Set(['show_field', 'hide_field', 'require_field', 'set_value']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeAiField(field: Partial<FormField> | null | undefined, id: string): FormField {
  const type = field?.type && VALID_FIELD_TYPES.has(field.type) ? field.type : 'short_text';
  const options = Array.isArray(field?.options)
    ? field.options.map((opt: unknown) => {
      const value = isRecord(opt) ? opt.label ?? opt.text ?? opt.name ?? opt.title ?? opt.value : opt;
      return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
        ? String(value).trim()
        : '';
    }).filter(Boolean)
    : undefined;

  const meta = isRecord(field?.meta) ? { ...field.meta } : undefined;
  if (meta && typeof meta.prefillKey !== 'string') delete meta.prefillKey;
  if (meta && typeof meta.description !== 'string') delete meta.description;
  if (type === 'consent' && meta) {
    if (!meta.consentText && typeof meta.text === 'string') meta.consentText = meta.text;
    if (!meta.policyVersion) meta.policyVersion = 'GDPR-2026.1';
    delete meta.text;
  }

  return {
    id,
    type,
    label: typeof field?.label === 'string' && field.label.trim() ? field.label.trim() : '未命名字段',
    placeholder: typeof field?.placeholder === 'string' ? field.placeholder : undefined,
    required: Boolean(field?.required),
    width: field?.width === 'half' ? 'half' : 'full',
    options,
    validation: isRecord(field?.validation) ? { ...field.validation } : undefined,
    meta,
  };
}

export function uniqueAiId(prefix: string, ids: Set<string>, preferred?: unknown): string {
  let id = typeof preferred === 'string' ? preferred.trim() : '';
  while (!id || ids.has(id)) id = `${prefix}_${Math.random().toString(36).slice(2)}`;
  ids.add(id);
  return id;
}

export function applyAiPatchOps(base: FormSchema, ops: AiPatchOp[]): {
  schema: FormSchema;
  changedFieldIds: string[];
  summary: string[];
} {
  const schema = structuredClone(base);
  const summary: string[] = [];
  const changed = new Set<string>();
  const fieldIds = new Set(schema.pages.flatMap((page) => page.fields.map((field) => field.id)));
  const pageIds = new Set(schema.pages.map((page) => page.id));
  const ruleIds = new Set(schema.logicRules.map((rule) => rule.id));

  const normalizeAddedFields = (fields: unknown) => Array.isArray(fields)
    ? fields.filter(isRecord).map((field) => {
      const id = uniqueAiId('f', fieldIds, field.id);
      changed.add(id);
      return normalizeAiField(field, id);
    })
    : [];

  for (const op of ops) {
    if (!op || typeof op !== 'object') continue;
    switch (op.op) {
      case 'add_fields': {
        const page = op.pageId === undefined ? schema.pages[0] : schema.pages.find((p) => p.id === op.pageId);
        if (!page) break;
        const fields = normalizeAddedFields(op.fields);
        if (!fields.length) break;
        const index = typeof op.index === 'number' && Number.isFinite(op.index)
          ? Math.max(0, Math.min(Math.trunc(op.index), page.fields.length))
          : page.fields.length;
        page.fields.splice(index, 0, ...fields);
        summary.push(`新增 ${fields.length} 个字段`);
        break;
      }
      case 'update_field': {
        const page = schema.pages.find((p) => p.fields.some((field) => field.id === op.fieldId));
        if (!page || !isRecord(op.patch)) break;
        const index = page.fields.findIndex((field) => field.id === op.fieldId);
        const existing = page.fields[index];
        const patch = op.patch;
        if (patch.type !== undefined && !VALID_FIELD_TYPES.has(patch.type)) break;
        const meta = isRecord(patch.meta) ? { ...existing.meta, ...patch.meta } : existing.meta;
        if ((patch.type ?? existing.type) === 'consent' && isRecord(meta) && isRecord(patch.meta)
          && typeof patch.meta.text === 'string' && patch.meta.consentText === undefined) {
          meta.consentText = patch.meta.text;
        }
        const validation = isRecord(patch.validation) ? { ...existing.validation, ...patch.validation } : existing.validation;
        const field = normalizeAiField({ ...existing, ...patch, meta, validation }, existing.id);
        if (JSON.stringify(existing) === JSON.stringify(field)) break;
        page.fields[index] = field;
        changed.add(field.id);
        summary.push(`更新「${field.label}」`);
        break;
      }
      case 'remove_field': {
        const page = schema.pages.find((p) => p.fields.some((field) => field.id === op.fieldId));
        if (!page) break;
        const [field] = page.fields.splice(page.fields.findIndex((item) => item.id === op.fieldId), 1);
        schema.logicRules = schema.logicRules.flatMap((rule) => {
          if (rule.conditions.some((condition) => condition.fieldId === field.id)) return [];
          const actions = rule.actions.filter((action) => !fieldActions.has(action.type) || action.targetId !== field.id);
          return actions.length ? [{ ...rule, actions }] : [];
        });
        changed.add(field.id);
        summary.push(`移除「${field.label}」`);
        break;
      }
      case 'add_page': {
        if (typeof op.title !== 'string' || !op.title.trim()) break;
        const title = op.title.trim();
        schema.pages.push({ id: uniqueAiId('page', pageIds), title, fields: normalizeAddedFields(op.fields) });
        summary.push(`新增页面「${title}」`);
        break;
      }
      case 'add_rule': {
        const rule = op.rule;
        if (!isRecord(rule) || !Array.isArray(rule.conditions) || !rule.conditions.length
          || !Array.isArray(rule.actions) || !rule.actions.length) break;
        const activeFieldIds = new Set(schema.pages.flatMap((page) => page.fields.map((f) => f.id)));
        if (!rule.conditions.every((c) => c && activeFieldIds.has(c.fieldId) && conditionOperators.has(c.operator)
          && (c.value === undefined || typeof c.value === 'string'))) break;
        if (!rule.actions.every((a) => a && (a.value === undefined || typeof a.value === 'string')
          && (a.type === 'jump_submit' || (a.type === 'jump_page' ? pageIds.has(a.targetId)
            : fieldActions.has(a.type) && activeFieldIds.has(a.targetId))))) break;

        const conditionIds = new Set<string>();
        const actionIds = new Set<string>();
        schema.logicRules.push({
          id: uniqueAiId('rule', ruleIds, rule.id),
          name: typeof rule.name === 'string' && rule.name.trim() ? rule.name : '条件逻辑',
          enabled: rule.enabled !== false,
          combinator: rule.combinator === 'OR' ? 'OR' : 'AND',
          conditions: rule.conditions.map((c) => ({ ...c, id: uniqueAiId('c', conditionIds, c.id) })),
          actions: rule.actions.map((a) => ({ ...a, id: uniqueAiId('a', actionIds, a.id) })),
        });
        if (detectLogicCycles(schema).hasCycle) schema.logicRules.pop();
        else summary.push('新增 1 条条件逻辑');
        break;
      }
      case 'remove_rule': {
        const index = schema.logicRules.findIndex((rule) => rule.id === op.ruleId);
        if (index < 0) break;
        schema.logicRules.splice(index, 1);
        summary.push('移除 1 条条件逻辑');
        break;
      }
      case 'set_theme': {
        const preset = THEME_PRESETS.find((entry) => entry.id === op.presetId);
        const theme = { ...(preset?.config ?? schema.theme) };
        const patch = op.patch;
        if (isRecord(patch)) {
          for (const key of ['accentColor', 'backgroundColor', 'surfaceColor', 'textColor'] as const) {
            if (typeof patch[key] === 'string') theme[key] = patch[key];
          }
          if (patch.buttonStyle === 'solid' || patch.buttonStyle === 'outline') theme.buttonStyle = patch.buttonStyle;
          if (patch.fontFamily === 'sans' || patch.fontFamily === 'serif' || patch.fontFamily === 'mono') {
            theme.fontFamily = patch.fontFamily;
          }
          if (patch.borderRadius && ['none', 'sm', 'md', 'lg', 'full'].includes(patch.borderRadius)) {
            theme.borderRadius = patch.borderRadius;
          }
          if (!preset && typeof patch.presetId === 'string') theme.presetId = patch.presetId;
        }
        if (JSON.stringify(theme) === JSON.stringify(schema.theme)) break;
        schema.theme = theme;
        summary.push('更新外观主题');
        break;
      }
      case 'set_cover': {
        const cover = normalizeAiCover(op.cover);
        if (!cover || JSON.stringify(cover) === JSON.stringify(schema.cover)) break;
        schema.cover = cover;
        summary.push('更新表单封面');
        break;
      }
      case 'set_settings': {
        const settings = normalizeAiSettings(op.settings);
        if (!settings || !Object.keys(settings).length) break;
        const next = { acceptingResponses: true, ...schema.settings, ...settings };
        if (JSON.stringify(next) === JSON.stringify(schema.settings)) break;
        schema.settings = next;
        summary.push('更新表单设置');
        break;
      }
      case 'set_meta': {
        const keys = ['title', 'description', 'submitLabel', 'thankYouTitle', 'thankYouMessage'] as const;
        let updated = false;
        for (const key of keys) {
          const value = op[key];
          if (typeof value !== 'string' || schema[key] === value) continue;
          schema[key] = value;
          updated = true;
        }
        if ((op.displayMode === 'card' || op.displayMode === 'classic') && schema.displayMode !== op.displayMode) {
          schema.displayMode = op.displayMode;
          updated = true;
        }
        if (updated) summary.push('更新表单信息');
        break;
      }
    }
  }

  schema.updatedAt = new Date().toISOString();
  return { schema, changedFieldIds: [...changed], summary };
}

const COVER_STYLES = new Set<FormCover['style']>([
  'none', 'solid', 'gradient', 'tp-hero',
  'frosted-arcade', 'frosted-dawn', 'frosted-desk', 'frosted-atrium',
  'frosted-gallery', 'frosted-mist', 'frosted-moon', 'frosted-library',
]);

export function normalizeAiCover(value: unknown): FormCover | undefined {
  if (!isRecord(value)) return;
  const { style } = value;
  if (typeof style !== 'string' || !COVER_STYLES.has(style as FormCover['style'])) return;
  return {
    style: style as FormCover['style'],
    ...(typeof value.value === 'string' ? { value: value.value } : {}),
    ...(typeof value.logoVisible === 'boolean' ? { logoVisible: value.logoVisible } : {}),
  };
}

export function normalizeAiSettings(value: unknown): Partial<FormSettings> | undefined {
  if (!isRecord(value)) return;
  const settings: Partial<FormSettings> = {};
  for (const key of ['acceptingResponses', 'showProgressBar'] as const) {
    if (typeof value[key] === 'boolean') settings[key] = value[key];
  }
  for (const key of ['closedMessage', 'closeAt', 'redirectUrl'] as const) {
    if (typeof value[key] === 'string') settings[key] = value[key];
  }
  if (typeof value.maxSubmissions === 'number' && Number.isInteger(value.maxSubmissions) && value.maxSubmissions >= 0) {
    settings.maxSubmissions = value.maxSubmissions;
  }
  return settings;
}

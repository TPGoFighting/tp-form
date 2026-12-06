import type { FieldType, FormSchema } from './schema.ts';

const STRUCTURE_BLOCK_TYPES = new Set<FieldType>(['heading', 'paragraph', 'divider']);

export function extractUrlPrefills(schema: FormSchema, search: string): Record<string, unknown> {
  const query = new URLSearchParams(search);
  const entries: Array<[string, unknown]> = [];

  for (const { fields } of schema.pages) {
    for (const { id, type, meta } of fields) {
      if (STRUCTURE_BLOCK_TYPES.has(type)) continue;
      const alias = meta?.prefillKey;
      const key = alias && query.has(alias) ? alias : id;
      const value = query.get(key);
      if (value === null) continue;

      if (type === 'number') {
        const number = Number(value);
        if (value.trim() && Number.isFinite(number)) entries.push([id, number]);
      } else if (type === 'checkbox') {
        const selections = query.getAll(key).flatMap((part) => part.split(',').map((option) => option.trim()).filter(Boolean));
        entries.push([id, [...new Set(selections)]]);
      } else {
        entries.push([id, value]);
      }
    }
  }

  return Object.fromEntries(entries);
}

export function formatFieldValueForPiping(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(formatFieldValueForPiping).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    if ('name' in value && typeof value.name === 'string') return value.name;
    if ('accepted' in value && typeof value.accepted === 'boolean') return String(value.accepted);
    try {
      return JSON.stringify(value) ?? '';
    } catch {
      return '';
    }
  }
  return String(value);
}

export function extractVariableTokens(schema: FormSchema): Array<{ fieldId: string; label: string }> {
  return schema.pages.flatMap((page) =>
    page.fields
      .filter((field) => !STRUCTURE_BLOCK_TYPES.has(field.type))
      .map(({ id, label }) => ({ fieldId: id, label })),
  );
}

export function resolvePipedText(template: string, schema: FormSchema, values: Record<string, unknown>): string {
  const ids = new Set<string>();
  const labels = new Map<string, string>();
  const prefillKeys = new Map<string, string>();

  for (const page of schema.pages) {
    for (const field of page.fields) {
      if (STRUCTURE_BLOCK_TYPES.has(field.type)) continue;
      ids.add(field.id);
      const trimmedLabel = field.label.trim();
      if (trimmedLabel && !labels.has(trimmedLabel)) labels.set(trimmedLabel, field.id);
      const trimmedPrefill = field.meta?.prefillKey?.trim();
      if (trimmedPrefill && !prefillKeys.has(trimmedPrefill)) prefillKeys.set(trimmedPrefill, field.id);
    }
  }

  const alternatives = [...labels.keys()]
    .sort((a, b) => b.length - a.length)
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const braces = '\\{\\{([^{}]*?)\\}\\}';
  const pattern = new RegExp(
    alternatives ? `${braces}|(^|\\s)@(${alternatives})(?![\\p{L}\\p{M}\\p{N}_-])` : braces,
    'gu',
  );

  return template.replace(pattern, (_match, reference: string | undefined, whitespace = '', label?: string) => {
    const name = (reference ?? label ?? '').trim();
    const id =
      reference !== undefined
        ? ids.has(name)
          ? name
          : labels.get(name) ?? prefillKeys.get(name)
        : labels.get(name);
    const value = id && Object.hasOwn(values, id) ? formatFieldValueForPiping(values[id]) : '';
    return reference === undefined ? whitespace + value : value;
  });
}

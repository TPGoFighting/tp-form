import type { FormField, SubmissionRecord } from './schema.ts';

type Rows = Array<Record<string, unknown> | null>;

function percentage(count: number, answeredCount: number): number {
  return answeredCount ? (count / answeredCount) * 100 : 0;
}

export function summarizeChoiceField(field: FormField, rows: Rows) {
  const counts = new Map((field.options ?? []).map((option) => [option, 0]));
  let answeredCount = 0;

  for (const row of rows) {
    const value = row?.[field.id];
    const candidates = field.type === 'checkbox' ? (Array.isArray(value) ? value : []) : [value];
    const choices = new Set(
      candidates.filter((choice): choice is string => typeof choice === 'string' && choice.trim() !== ''),
    );
    if (!choices.size) continue;
    answeredCount++;
    for (const option of choices) counts.set(option, (counts.get(option) ?? 0) + 1);
  }

  const breakdown = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([option, count]) => ({ option, count, percentage: percentage(count, answeredCount) }));
  return { breakdown, answeredCount };
}

export function summarizeRatingField(field: FormField, rows: Rows) {
  const isNps = field.type === 'nps';
  const min = isNps ? 0 : 1;
  const max = isNps ? 10 : (field.meta?.maxRating ?? 5);
  const counts = new Map<number, number>();
  let answeredCount = 0;
  let total = 0;

  for (const row of rows) {
    const value = row?.[field.id];
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    const star = Number(value);
    if (!Number.isInteger(star) || star < min || star > max) continue;
    counts.set(star, (counts.get(star) ?? 0) + 1);
    answeredCount++;
    total += star;
  }

  const distribution = Array.from({ length: max - min + 1 }, (_, i) => {
    const star = max - i;
    const count = counts.get(star) ?? 0;
    return { star, count, percentage: percentage(count, answeredCount) };
  });
  return { average: answeredCount ? total / answeredCount : 0, answeredCount, distribution };
}

export function summarizeNpsField(field: FormField, rows: Rows) {
  const base = summarizeRatingField({ ...field, type: 'nps' }, rows);
  let promoters = 0;
  let passives = 0;
  let detractors = 0;

  for (const { star, count } of base.distribution) {
    if (star >= 9) promoters += count;
    else if (star >= 7) passives += count;
    else detractors += count;
  }

  const npsScore = base.answeredCount
    ? Math.round(((promoters - detractors) / base.answeredCount) * 100)
    : 0;

  return {
    ...base,
    npsScore,
    promoters,
    passives,
    detractors,
  };
}

export function summarizeNumericField(field: FormField, rows: Rows) {
  let count = 0;
  let sum = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const row of rows) {
    const value = row?.[field.id];
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    const num = Number(value);
    if (!Number.isFinite(num)) continue;
    count++;
    sum += num;
    if (num < min) min = num;
    if (num > max) max = num;
  }

  return {
    count,
    sum: count ? Math.round(sum * 100) / 100 : 0,
    average: count ? Math.round((sum / count) * 100) / 100 : 0,
    min: count ? min : 0,
    max: count ? max : 0,
  };
}

export function matchesSubmissionSearch(sub: SubmissionRecord, rowData: Record<string, unknown> | null, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;

  function matches(value: unknown): boolean {
    if (value == null) return false;
    if (typeof value === 'object') return Object.values(value).some(matches);
    return String(value).toLowerCase().includes(needle);
  }

  return matches(sub.id) || matches(sub.respondentEmail) || matches(rowData);
}

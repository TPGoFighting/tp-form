import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormRenderer } from '../../components/FormRenderer.tsx';
import '../../core/plugins/index.ts';
import { extractUrlPrefills } from '../piping.ts';
import type { FormField, FormSchema, SubmissionRecord } from '../schema.ts';
import { matchesSubmissionSearch, summarizeChoiceField, summarizeRatingField } from '../submissionAnalytics.ts';
import { BUILTIN_TEMPLATES, THEME_PRESETS } from '../templates.ts';

function field(id: string, type: FormField['type'], extra: Partial<FormField> = {}): FormField {
  return { id, label: id, type, width: 'full', required: false, ...extra };
}

function form(...fields: FormField[]): FormSchema {
  return {
    ...structuredClone(BUILTIN_TEMPLATES[0].schema),
    id: 'stage3',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    pages: [{ id: 'step1', title: 'First step', fields }],
    logicRules: [],
  };
}

describe('extractUrlPrefills', () => {
  it('matches aliases first and falls back to IDs across pages', () => {
    const schema = form(
      field('name', 'short_text', { meta: { prefillKey: 'who' } }),
      field('source', 'hidden', { meta: { prefillKey: 'utm_source' } }),
    );
    schema.pages.push({ id: 'step2', title: 'Second step', fields: [
      field('date', 'date', { meta: { prefillKey: 'when' } }),
      field('radio', 'radio'),
      field('select', 'select'),
      field('rating', 'rating'),
      field('email', 'email'),
      field('notes', 'long_text'),
    ] });

    expect(extractUrlPrefills(
      schema, '?name=Ignored&who=%E6%9E%97+Chen&date=2026-12-05&radio=A&select=B&rating=5&utm_source=newsletter&notes=&unknown=skip',
    )).toEqual({
      name: '林 Chen', date: '2026-12-05', radio: 'A', select: 'B', rating: '5', source: 'newsletter', notes: '',
    });
  });

  it('parses finite numbers and combines repeated and comma-delimited selections', () => {
    const schema = form(
      field('zero', 'number'), field('amount', 'number'), field('invalid', 'number'),
      field('overflow', 'number'), field('blank', 'number'),
      field('choices', 'checkbox', { meta: { prefillKey: 'pick' } }), field('empty', 'checkbox'),
    );
    expect(extractUrlPrefills(
      schema, 'zero=0&amount=-12.75&invalid=NaN&overflow=1e999&blank=&pick=A,%20B&pick=C,,&pick=A&empty=',
    )).toEqual({ zero: 0, amount: -12.75, choices: ['A', 'B', 'C'], empty: [] });
    expect(extractUrlPrefills(schema, '')).toEqual({});
  });
});

describe('prefill and closed collection rendering', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps saved edits and cleared fields while applying fresh hidden and untouched URL values', () => {
    const schema = form(field('name', 'short_text'), field('city', 'short_text'), field('source', 'hidden'), field('notes', 'long_text'));
    schema.description = '{{name}} / {{city}} / {{source}} / {{notes}}';
    vi.stubGlobal('window', Object.assign(new EventTarget(), {
      location: { search: '?name=URL+name&city=London&source=newsletter&notes=URL+notes' },
    }));
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ name: 'Saved name', source: 'old', notes: '' }) });
    const html = renderToStaticMarkup(createElement(FormRenderer, { schema }));
    expect(html).toContain('Saved name / London / newsletter / ');
    expect(html).toContain('value="London"');
    expect(html).not.toContain('URL notes');
    expect(renderToStaticMarkup(createElement(FormRenderer, { schema, previewMode: true }))).not.toContain('London');
  });

  it('renders closed forms without controls publicly, lets previewMode test-fill with banner, and keeps invalid deadlines open', () => {
    const schema = form(field('name', 'short_text'));
    schema.settings = { acceptingResponses: false, closedMessage: '已满额' };
    const closedPublic = renderToStaticMarkup(createElement(FormRenderer, { schema }));
    expect(closedPublic).toContain('已满额');
    expect(closedPublic).not.toContain('<form');
    const preview = renderToStaticMarkup(createElement(FormRenderer, { schema, previewMode: true }));
    expect(preview).toContain('预览模式');
    expect(preview).toContain('<form');
    schema.settings = { acceptingResponses: true, closeAt: '2000-01-01' };
    expect(renderToStaticMarkup(createElement(FormRenderer, { schema }))).toContain('该表单已暂停或截止收集回复');
    schema.settings.closeAt = 'invalid';
    expect(renderToStaticMarkup(createElement(FormRenderer, { schema }))).toContain('<form');
  });

  it.each(['radio', 'checkbox'] as const)('shows %s shortcuts only for the first 26 options in card mode', (type) => {
    const schema = form(field('choice', type, { options: Array.from({ length: 27 }, (_, i) => `Option ${i + 1}`) }));
    schema.theme = THEME_PRESETS[1].config;
    schema.displayMode = 'card';
    const html = renderToStaticMarkup(createElement(FormRenderer, { schema, previewMode: true }));
    expect(html.match(/<kbd/g)).toHaveLength(26);
    expect(html).toContain('>A</kbd>');
    expect(html).toContain('>Z</kbd>');
    schema.displayMode = 'classic';
    expect(renderToStaticMarkup(createElement(FormRenderer, { schema, previewMode: true }))).not.toContain('<kbd');
  });
});

describe('summarizeChoiceField', () => {
  it.each(['radio', 'select'] as const)('ranks %s results, keeps unused and historical options, and skips missing rows', (type) => {
    expect(summarizeChoiceField(field('choice', type, { options: ['A', 'B', 'C', 'A'] }), [
      { choice: 'B' }, { choice: 'B' }, { choice: 'A' }, { choice: 'Previous' },
      null, {}, { choice: '' }, { choice: false }, { choice: ['B'] },
    ])).toEqual({
      answeredCount: 4,
      breakdown: [
        { option: 'B', count: 2, percentage: 50 },
        { option: 'A', count: 1, percentage: 25 },
        { option: 'Previous', count: 1, percentage: 25 },
        { option: 'C', count: 0, percentage: 0 },
      ],
    });
  });

  it('counts each checkbox option once per response with an answered-row denominator', () => {
    expect(summarizeChoiceField(field('choices', 'checkbox', { options: ['A', 'B', 'C'] }), [
      { choices: ['A', 'A', 'B'] }, { choices: ['B', 'C', null] }, { choices: [] }, { choices: [''] }, { choices: 'C' }, null,
    ])).toEqual({
      answeredCount: 2,
      breakdown: [
        { option: 'B', count: 2, percentage: 100 },
        { option: 'A', count: 1, percentage: 50 },
        { option: 'C', count: 1, percentage: 50 },
      ],
    });
    expect(summarizeChoiceField(field('choice', 'radio', { options: ['A'] }), [null, {}])).toEqual({
      answeredCount: 0, breakdown: [{ option: 'A', count: 0, percentage: 0 }],
    });
  });
});

describe('summarizeRatingField', () => {
  it('accepts numeric prefills, rejects out-of-scale values, and reports each star in descending order', () => {
    expect(summarizeRatingField(field('rating', 'rating'), [
      { rating: 5 }, { rating: '5' }, { rating: 2 }, { rating: 1 }, { rating: 0 },
      { rating: 5.5 }, { rating: 6 }, { rating: true }, { rating: 'invalid' }, { rating: [] }, {}, null,
    ])).toEqual({
      average: 3.25, answeredCount: 4,
      distribution: [
        { star: 5, count: 2, percentage: 50 },
        { star: 4, count: 0, percentage: 0 },
        { star: 3, count: 0, percentage: 0 },
        { star: 2, count: 1, percentage: 25 },
        { star: 1, count: 1, percentage: 25 },
      ],
    });
  });

  it('uses the configured scale and returns zeros when no scores are available', () => {
    expect(summarizeRatingField(field('rating', 'rating', { meta: { maxRating: 3 } }), [{ rating: 5 }, null])).toEqual({
      average: 0, answeredCount: 0,
      distribution: [3, 2, 1].map((star) => ({ star, count: 0, percentage: 0 })),
    });
  });
});

describe('matchesSubmissionSearch', () => {
  const sub: SubmissionRecord = {
    id: 'sub_Ab12', formId: 'stage3', formVersion: 1, isEncrypted: true,
    data: { ciphertext: 'secret-encrypted-data' }, meta: {}, paymentStatus: 'none',
    createdAt: '2026-12-05', respondentEmail: 'Lin@example.com',
  };

  it('matches blank queries, IDs, and email even while a response is locked', () => {
    expect(matchesSubmissionSearch(sub, null, '  ')).toBe(true);
    expect(matchesSubmissionSearch(sub, null, ' AB12 ')).toBe(true);
    expect(matchesSubmissionSearch(sub, null, 'LIN@EXAMPLE')).toBe(true);
    expect(matchesSubmissionSearch(sub, null, 'secret-encrypted-data')).toBe(false);
    expect(matchesSubmissionSearch({ ...sub, respondentEmail: null }, null, 'lin@')).toBe(false);
  });

  it('matches case-insensitive plaintext values including arrays, nested data, zero, and false', () => {
    const row = { notes: 'Morning Show', choices: ['红色', '蓝色'], upload: { filename: 'Report.pdf' }, score: 0, consent: false };
    for (const query of ['mOrning', '蓝', 'REPORT.PDF', '0', 'false']) {
      expect(matchesSubmissionSearch(sub, row, query)).toBe(true);
    }
    expect(matchesSubmissionSearch(sub, row, 'filename')).toBe(false);
    expect(matchesSubmissionSearch(sub, row, 'other')).toBe(false);
  });
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { VALID_FIELD_TYPES } from '../aiPatch.ts';
import { decryptSubmissionPayload } from '../crypto.ts';
import type { EncryptedEnvelope, FormSchema } from '../schema.ts';
import { BUILTIN_TEMPLATES } from '../templates.ts';
import { loadServerEnv } from '../../../server/env.ts';
import {
  collectionAccessError,
  computeCompletionRate,
  matchesSecret,
  readPublishedSchema,
} from '../../../server/security.ts';

function makeForm(settings?: FormSchema['settings']): FormSchema {
  return {
    ...structuredClone(BUILTIN_TEMPLATES[0].schema),
    id: 'p0p1-test',
    status: 'published',
    settings,
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  };
}

describe('P0/P1 backend & shared fixes', () => {
  const mutatedKeys: Array<{ key: string; prev: string | undefined }> = [];
  const tmpDirs: string[] = [];

  function trackEnv(key: string, value?: string) {
    mutatedKeys.push({ key, prev: process.env[key] });
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  afterEach(() => {
    while (mutatedKeys.length > 0) {
      const entry = mutatedKeys.pop()!;
      if (entry.prev === undefined) delete process.env[entry.key];
      else process.env[entry.key] = entry.prev;
    }
    while (tmpDirs.length > 0) {
      fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
    }
  });

  it('includes phone, url, time, and nps in VALID_FIELD_TYPES without importing server/aiGenerator', () => {
    for (const fieldType of ['phone', 'url', 'time', 'nps'] as const) {
      expect(VALID_FIELD_TYPES.has(fieldType), fieldType).toBe(true);
    }
  });

  it('loads .env.local before .env while preserving pre-existing process.env values', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-env-test-'));
    tmpDirs.push(tmpDir);

    trackEnv('TP_TEST_PREEXISTING', 'from-process');
    trackEnv('TP_TEST_OVERRIDDEN', undefined);
    trackEnv('TP_TEST_BASE_ONLY', undefined);
    trackEnv('TP_TEST_LOCAL_ONLY', undefined);

    fs.writeFileSync(
      path.join(tmpDir, '.env'),
      [
        'TP_TEST_PREEXISTING=from-env',
        'TP_TEST_OVERRIDDEN=from-env',
        'TP_TEST_BASE_ONLY="base-value"',
      ].join('\n'),
      'utf8'
    );
    fs.writeFileSync(
      path.join(tmpDir, '.env.local'),
      [
        'TP_TEST_PREEXISTING=from-local',
        'TP_TEST_OVERRIDDEN=from-local',
        "TP_TEST_LOCAL_ONLY='local-value'",
      ].join('\n'),
      'utf8'
    );

    loadServerEnv(tmpDir);

    expect(process.env.TP_TEST_PREEXISTING).toBe('from-process');
    expect(process.env.TP_TEST_OVERRIDDEN).toBe('from-local');
    expect(process.env.TP_TEST_BASE_ONLY).toBe('base-value');
    expect(process.env.TP_TEST_LOCAL_ONLY).toBe('local-value');
  });

  it('computes completion rate using max(views, starts, completions) and clamps naturally', () => {
    expect(computeCompletionRate(0, 0, 0)).toBe(0);
    expect(computeCompletionRate(100, 60, 25)).toBe(25);
    expect(computeCompletionRate(10, 20, 5)).toBe(25);
    expect(computeCompletionRate(0, 0, 4)).toBe(100);
    expect(computeCompletionRate(3, 2, 5)).toBe(100);
    expect(computeCompletionRate(3, 3, 1)).toBe(33);
  });

  it('compares secrets accurately via constant-time SHA-256 digest equality', () => {
    expect(matchesSecret('correct-horse', 'correct-horse')).toBe(true);
    expect(matchesSecret('correct-horse', 'wrong-horse')).toBe(false);
    expect(matchesSecret('short', 'much-longer-secret')).toBe(false);
    expect(matchesSecret('', '')).toBe(true);
    expect(matchesSecret('abc', '')).toBe(false);
  });

  it('enforces strict published schema parsing without falling back to drafts', () => {
    const published = makeForm();
    expect(readPublishedSchema(undefined)).toBeNull();
    expect(readPublishedSchema({ status: 'draft', published_schema_json: JSON.stringify(published) })).toBeNull();
    expect(readPublishedSchema({ status: 'published', published_schema_json: null })).toBeNull();
    expect(readPublishedSchema({ status: 'published', published_schema_json: '{bad json' })).toBeNull();
    expect(readPublishedSchema({ status: 'published', published_schema_json: JSON.stringify(published) })?.id).toBe(
      'p0p1-test'
    );
  });

  it('validates closed, schedule, quota, and password gates in collectionAccessError', () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();

    expect(
      collectionAccessError(makeForm({ acceptingResponses: false, closedMessage: '已停止收集' }), {
        submissionCount: 0,
      })
    ).toEqual({ status: 403, error: '已停止收集' });

    expect(
      collectionAccessError(makeForm({ acceptingResponses: true, openAt: future }), {
        submissionCount: 0,
      })
    ).toEqual({ status: 403, error: '该表单尚未开放' });

    expect(
      collectionAccessError(makeForm({ acceptingResponses: true, closeAt: past }), {
        submissionCount: 0,
      })
    ).toEqual({ status: 403, error: '该表单已过截止时间，停止收集' });

    expect(
      collectionAccessError(makeForm({ acceptingResponses: true, maxSubmissions: 5 }), {
        submissionCount: 5,
      })
    ).toEqual({ status: 403, error: '该表单提交名额已满' });

    expect(
      collectionAccessError(makeForm({ acceptingResponses: true, accessPassword: 'secret' }), {
        submissionCount: 0,
        providedPassword: 'wrong',
      })
    ).toMatchObject({ status: 403, error: '访问密码错误', code: 'PASSWORD_REQUIRED' });

    expect(
      collectionAccessError(makeForm({ acceptingResponses: true, accessPassword: 'secret' }), {
        submissionCount: 0,
      })
    ).toMatchObject({ status: 403, error: '访问密码错误', code: 'PASSWORD_REQUIRED' });

    expect(
      collectionAccessError(
        makeForm({
          acceptingResponses: true,
          openAt: past,
          closeAt: future,
          maxSubmissions: 5,
          accessPassword: 'secret',
        }),
        { submissionCount: 4, providedPassword: 'secret' }
      )
    ).toBeNull();
  });

  it('rejects unsupported envelope.alg in decryptSubmissionPayload', async () => {
    const badEnvelope = {
      alg: 'AES-128-CBC',
      encryptedKey: 'AA==',
      iv: 'AA==',
      ciphertext: 'AA==',
    } as unknown as EncryptedEnvelope;

    await expect(decryptSubmissionPayload(badEnvelope, { kty: 'RSA' })).rejects.toThrow(
      /Unsupported encryption algorithm/
    );
  });
});

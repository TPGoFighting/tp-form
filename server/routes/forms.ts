import { Router } from 'express';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { db, UPLOADS_DIR } from '../db.ts';
import {
  findPublicFormRow,
  getOwnedFormRow,
  normalizeSlug,
  requireAuth,
  sanitizePublicFormSchema,
  sha256Hex,
} from '../security.ts';
import { BUILTIN_TEMPLATES } from '../../src/shared/templates.ts';
import type { FormSchema, FormSummary, FormVersionSnapshot, PublicFormPayload } from '../../src/shared/schema.ts';

type FormRow = NonNullable<ReturnType<typeof getOwnedFormRow>>;
type DraftMetadata = Pick<FormRow,
  'id' | 'workspace_id' | 'slug' | 'folder' | 'status' | 'version' | 'published_version' |
  'published_at' | 'has_unpublished' | 'created_at' | 'updated_at'
>;

const router = Router();
const notFound = { error: '表单不存在' };
const slugTaken = { error: '该自定义短链已被占用' };
const invalidSlug = { error: '请输入至少 3 个字符的自定义短链' };
const layoutFields = new Set(['heading', 'paragraph', 'divider']);

function optionCountsFor(formId: string, schema: FormSchema): PublicFormPayload['optionCounts'] {
  const quotaFields = schema.pages.flatMap(({ fields }) => fields).filter(({ meta, type }) =>
    Object.keys(meta?.optionQuotas ?? {}).length > 0 && ['radio', 'select', 'checkbox'].includes(type)
  );
  const counts = Object.fromEntries(quotaFields.map(({ id, options, meta }) => {
    const choices = new Set([...(options ?? []), ...Object.keys(meta?.optionQuotas ?? {})]);
    return [id, Object.fromEntries(Array.from(choices, (choice) => [choice, 0]))];
  }));
  if (quotaFields.length === 0) return counts;

  const rows = db.prepare(
    'SELECT data_json FROM submissions WHERE form_id = ? AND is_encrypted = 0 AND json_valid(data_json)'
  ).iterate(formId);
  for (const row of rows) {
    const data = JSON.parse(row.data_json as string) as Record<string, unknown> | null;
    for (const { id, type } of quotaFields) {
      const value = data?.[id];
      const selections = type === 'checkbox' ? (Array.isArray(value) ? new Set(value) : []) : [value];
      for (const selection of selections) {
        if (typeof selection === 'string' && Object.hasOwn(counts[id], selection)) {
          counts[id][selection]++;
        }
      }
    }
  }
  return counts;
}

router.get('/public/forms/:idOrSlug', (req, res) => {
  const row = findPublicFormRow(req.params.idOrSlug);
  if (!row || row.status !== 'published' || !row.published_schema_json) {
    return res.status(404).json({ error: '表单不存在或尚未发布' });
  }

  const live = JSON.parse(row.published_schema_json) as FormSchema;
  const { openAt, maxSubmissions, accessPassword } = live.settings ?? {};
  const notYetOpen = Boolean(openAt && Date.parse(openAt) > Date.now());
  let remainingSlots: number | null = null;
  if (typeof maxSubmissions === 'number' && maxSubmissions > 0) {
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM submissions WHERE form_id = ?')
      .get(row.id) as { count: number };
    remainingSlots = Math.max(0, maxSubmissions - count);
  }

  const suppliedPassword = req.get('X-Form-Password') ?? req.query.password;
  const requiresPassword = typeof accessPassword === 'string' && accessPassword.length > 0
    && (typeof suppliedPassword !== 'string' || !timingSafeEqual(
      Buffer.from(sha256Hex(suppliedPassword), 'hex'),
      Buffer.from(sha256Hex(accessPassword), 'hex')
    ));
  const schema = sanitizePublicFormSchema(live);
  res.setHeader('Cache-Control', 'no-store');
  const payload: PublicFormPayload = {
    schema: requiresPassword ? {
      id: schema.id,
      title: schema.title,
      description: schema.description,
      version: schema.version,
      status: schema.status,
      displayMode: schema.displayMode,
      theme: schema.theme,
      cover: schema.cover,
      submitLabel: '',
      thankYouTitle: '',
      thankYouMessage: '',
      pages: [],
      logicRules: [],
      integrations: schema.integrations,
      security: { e2eeEnabled: false, retentionDays: 0, honeypotEnabled: false, gdprConsentRequired: false },
      createdAt: schema.createdAt,
      updatedAt: schema.updatedAt,
    } : schema,
    isFull: remainingSlots === 0,
    remainingSlots,
    notYetOpen,
    requiresPassword,
    optionCounts: requiresPassword ? {} : optionCountsFor(row.id, live),
  };
  res.json(payload);
});

function hydrateDraft(schema: Omit<FormSchema, 'id' | 'createdAt' | 'updatedAt'>, row: DraftMetadata): FormSchema {
  let settings = schema.settings;
  if (settings || row.slug || row.folder) {
    settings = { acceptingResponses: true, ...settings };
    if (row.slug) settings.slug = row.slug;
    else delete settings.slug;
    if (row.folder || settings.folder !== undefined) settings.folder = row.folder;
  }
  return {
    ...schema,
    settings,
    id: row.id,
    status: row.status,
    version: row.version,
    publishedVersion: row.published_version,
    publishedAt: row.published_at,
    hasUnpublishedChanges: Boolean(row.has_unpublished),
    slug: row.slug,
    workspaceId: row.workspace_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readDraft(row: FormRow): FormSchema {
  return hydrateDraft(JSON.parse(row.schema_json) as FormSchema, row);
}

function slugIsTaken(slug: string | null, formId: string): boolean {
  return Boolean(slug && db.prepare('SELECT 1 FROM forms WHERE (slug = ? OR LOWER(id) = ?) AND id <> ?')
    .get(slug, slug, formId));
}

function makeFormId(): string {
  let id: string;
  const exists = db.prepare('SELECT 1 FROM forms WHERE id = ? OR slug = ?');
  do {
    id = 'form_' + randomUUID().slice(0, 8);
  } while (exists.get(id, id));
  return id;
}

function nextUpdatedAt(previous: string): string {
  return new Date(Math.max(Date.now(), (Date.parse(previous) || 0) + 1)).toISOString();
}

function inTransaction<T>(operation: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function preserveArchivedFields(previous: FormSchema, draft: FormSchema): void {
  const archived = new Map([...(previous.archivedFields ?? []), ...(draft.archivedFields ?? [])]
    .map((field) => [field.id, field]));
  const activeIds = new Set(draft.pages.flatMap(({ fields }) => fields.map(({ id }) => id)));
  for (const { id, label, type } of previous.pages.flatMap(({ fields }) => fields)) {
    if (!activeIds.has(id) && !layoutFields.has(type)) archived.set(id, { id, label, type });
  }
  if (archived.size > 0) draft.archivedFields = Array.from(archived.values());
}

function comparisonDraft(schema: FormSchema) {
  const { settings, share: _share, updatedAt: _updatedAt, hasUnpublishedChanges: _hasUnpublishedChanges, ...rest } = schema;
  const { acceptingResponses: _acceptingResponses, ...otherSettings } = settings ?? {};
  return { ...rest, settings: otherSettings };
}

function saveDraft(row: FormRow, draft: FormSchema, folder: string, live?: FormSchema): void {
  db.prepare(
    'UPDATE forms SET schema_json = ?, title = ?, folder = ?, slug = ?, updated_at = ?, has_unpublished = ? WHERE id = ? AND workspace_id = ?'
  ).run(JSON.stringify(draft), draft.title, folder, draft.slug ?? null, draft.updatedAt,
    Number(draft.hasUnpublishedChanges), row.id, row.workspace_id);
  if (live) {
    db.prepare('UPDATE forms SET published_schema_json = ? WHERE id = ? AND workspace_id = ?')
      .run(JSON.stringify(live), row.id, row.workspace_id);
  }
}

function createDraft(body: Partial<FormSchema>, workspaceId: string, slug: string | null): FormSchema {
  const now = new Date().toISOString();
  const base = structuredClone(BUILTIN_TEMPLATES[0].schema);
  const folder = typeof body.settings?.folder === 'string' ? body.settings.folder.trim() : '';
  const draft = hydrateDraft({
    ...base,
    description: '',
    pages: [{ id: 'page_1', title: '步骤 1', fields: [] }],
    logicRules: [],
    submitLabel: '提交表单',
    thankYouTitle: '提交成功',
    thankYouMessage: '感谢您的填写。',
    ...body,
    title: body.title || '未命名表单',
  }, {
    id: makeFormId(),
    workspace_id: workspaceId,
    slug,
    folder,
    status: 'draft',
    version: 1,
    published_version: 0,
    published_at: null,
    has_unpublished: 0,
    created_at: now,
    updated_at: now,
  });
  db.prepare(
    'INSERT INTO forms (id, workspace_id, title, status, version, schema_json, slug, folder, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(draft.id, workspaceId, draft.title, draft.status, draft.version, JSON.stringify(draft), slug, folder, now, now);
  return draft;
}

router.get('/forms', requireAuth, (req, res) => {
  const workspaceId = req.auth!.workspaceId;
  const folder = typeof req.query.folder === 'string' ? req.query.folder : null;
  const rows = db.prepare(
    `WITH selected AS (
       SELECT * FROM forms WHERE workspace_id = ? AND (deleted_at IS NOT NULL) = ? AND (? IS NULL OR folder = ?)
     ), traffic AS (
       SELECT a.form_id,
         COUNT(DISTINCT CASE WHEN a.event_type = 'view' THEN a.session_id END) AS views,
         COUNT(DISTINCT CASE WHEN a.event_type = 'start' THEN a.session_id END) AS starts,
         COUNT(CASE WHEN a.event_type = 'submit' THEN 1 END) AS submits
       FROM analytics_events a JOIN selected f ON f.id = a.form_id
       WHERE a.event_type IN ('view', 'start', 'submit')
       GROUP BY a.form_id
     )
     SELECT f.*, (SELECT COUNT(*) FROM submissions s WHERE s.form_id = f.id) AS submission_count,
       COALESCE(t.views, 0) AS views, COALESCE(t.starts, 0) AS starts, COALESCE(t.submits, 0) AS submits
     FROM selected f LEFT JOIN traffic t ON t.form_id = f.id
     ORDER BY f.updated_at DESC`
  ).all(workspaceId, Number(req.query.includeDeleted === '1'), folder, folder) as Array<FormRow & {
    submission_count: number; views: number; starts: number; submits: number;
  }>;

  res.json(rows.map((row): FormSummary => {
    const source = JSON.parse(row.published_schema_json || row.schema_json) as FormSchema;
    const completions = Math.max(row.submits, row.submission_count);
    const total = Math.max(row.views, row.starts, completions);
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      version: row.version,
      publishedVersion: row.published_version,
      hasUnpublishedChanges: Boolean(row.has_unpublished),
      folder: row.folder,
      slug: row.slug,
      deletedAt: row.deleted_at,
      submissionCount: row.submission_count,
      acceptingResponses: source.settings?.acceptingResponses !== false,
      completionRate: total > 0 ? Math.round((completions / total) * 100) : 0,
      updatedAt: row.updated_at,
    };
  }));
});

router.post('/forms', requireAuth, (req, res) => {
  const body = (req.body ?? {}) as Partial<FormSchema>;
  const rawSlug = body.settings?.slug ?? body.slug;
  const slug = normalizeSlug(rawSlug);
  if (rawSlug && !slug) return res.status(400).json(invalidSlug);

  const draft = inTransaction(() => {
    if (slugIsTaken(slug, '')) return null;
    return createDraft(body, req.auth!.workspaceId, slug);
  });
  if (!draft) return res.status(409).json(slugTaken);
  res.status(201).json(draft);
});

router.get<{ id: string }>('/forms/:id', requireAuth, (req, res) => {
  const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
  if (!row) return res.status(404).json(notFound);
  res.json(readDraft(row));
});

router.put<{ id: string }>('/forms/:id', requireAuth, (req, res) => {
  const result = inTransaction(() => {
    const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
    if (!row) return { status: 404, body: notFound };

    const { _expectedUpdatedAt, ...schema } = (req.body ?? {}) as FormSchema & { _expectedUpdatedAt?: unknown };
    const expected = req.get('If-Unmodified-Since-Version') ?? _expectedUpdatedAt;
    if (expected !== undefined && expected !== row.updated_at) {
      return { status: 409, body: {
        error: '表单已在其他标签页或设备被更新，请刷新后合并',
        code: 'VERSION_CONFLICT',
        currentUpdatedAt: row.updated_at,
      } };
    }
    if (typeof schema.title !== 'string' || !Array.isArray(schema.pages)
      || schema.pages.some((page) => !Array.isArray(page?.fields))) {
      return { status: 400, body: { error: '无效的表单内容' } };
    }

    const rawSlug = schema.settings?.slug;
    const slug = normalizeSlug(rawSlug);
    if (rawSlug && !slug) return { status: 400, body: invalidSlug };
    if (slugIsTaken(slug, row.id)) return { status: 409, body: slugTaken };

    const folder = typeof schema.settings?.folder === 'string' ? schema.settings.folder.trim() : '';
    const previous = readDraft(row);
    const provisional = hydrateDraft(schema, {
      ...row,
      slug,
      folder,
      has_unpublished: row.has_unpublished,
      updated_at: nextUpdatedAt(row.updated_at),
    });
    const onlyLiveMetaChanged = row.status === 'published' && Boolean(row.published_schema_json)
      && isDeepStrictEqual(comparisonDraft(previous), comparisonDraft(provisional));
    const draft: FormSchema = {
      ...provisional,
      hasUnpublishedChanges: row.status === 'published' ? (onlyLiveMetaChanged ? Boolean(row.has_unpublished) : true) : false,
    };
    preserveArchivedFields(previous, draft);

    let live: FormSchema | undefined;
    const acceptingResponses = draft.settings?.acceptingResponses !== false;
    const acceptingChanged = acceptingResponses !== (previous.settings?.acceptingResponses !== false);
    const shareChanged = !isDeepStrictEqual(previous.share ?? null, draft.share ?? null);
    if (row.status === 'published' && row.published_schema_json && (acceptingChanged || shareChanged)) {
      live = JSON.parse(row.published_schema_json) as FormSchema;
      if (acceptingChanged) {
        live.settings = { ...live.settings, acceptingResponses };
      }
      if (shareChanged) {
        if (draft.share) live.share = draft.share;
        else delete live.share;
      }
      live.updatedAt = draft.updatedAt;
    }

    saveDraft(row, draft, folder, live);
    return { status: 200, body: draft };
  });
  res.status(result.status).json(result.body);
});

router.post<{ id: string }>('/forms/:id/publish', requireAuth, (req, res) => {
  const published = inTransaction(() => {
    const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
    if (!row) return null;

    const now = nextUpdatedAt(row.updated_at);
    const version = row.published_version > 0 ? row.published_version + 1 : Math.max(1, row.version);
    const schema = hydrateDraft(readDraft(row), {
      ...row,
      status: 'published',
      version,
      published_version: version,
      published_at: now,
      has_unpublished: 0,
      updated_at: now,
    });
    const json = JSON.stringify(schema);
    db.prepare(
      `UPDATE forms SET status = 'published', version = ?, schema_json = ?, published_schema_json = ?,
        published_version = ?, published_at = ?, has_unpublished = 0, updated_at = ? WHERE id = ? AND workspace_id = ?`
    ).run(version, json, json, version, now, now, row.id, row.workspace_id);
    db.prepare(
      'INSERT INTO form_versions (id, form_id, version, title, schema_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('ver_' + row.id + '_v' + version, row.id, version, schema.title, json, req.auth!.userId, now);
    return schema;
  });
  if (!published) return res.status(404).json(notFound);
  res.json(published);
});

router.get<{ id: string }>('/forms/:id/versions', requireAuth, (req, res) => {
  const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
  if (!row) return res.status(404).json(notFound);
  const versions = db.prepare(
    `SELECT id, form_id AS formId, version, title, created_by AS createdBy, created_at AS createdAt
     FROM form_versions WHERE form_id = ? ORDER BY version DESC LIMIT 30`
  ).all(row.id) as unknown as FormVersionSnapshot[];
  res.json(versions);
});

router.post<{ id: string; version: string }>('/forms/:id/versions/:version/rollback', requireAuth, (req, res) => {
  const version = Number(req.params.version);
  const result = inTransaction(() => {
    const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
    if (!row) return { status: 404, body: notFound };
    const snapshot = Number.isSafeInteger(version) && version > 0
      ? db.prepare('SELECT schema_json FROM form_versions WHERE form_id = ? AND version = ?')
        .get(row.id, version) as { schema_json: string } | undefined
      : undefined;
    if (!snapshot) return { status: 404, body: { error: '该表单版本不存在' } };

    const schema = JSON.parse(snapshot.schema_json) as FormSchema;
    const slug = normalizeSlug(schema.settings?.slug ?? schema.slug);
    if (slugIsTaken(slug, row.id)) return { status: 409, body: slugTaken };
    const folder = schema.settings?.folder ?? '';
    const draft = hydrateDraft(schema, {
      ...row,
      slug,
      folder,
      has_unpublished: Number(row.status === 'published'),
      updated_at: nextUpdatedAt(row.updated_at),
    });
    preserveArchivedFields(readDraft(row), draft);
    saveDraft(row, draft, folder);
    return { status: 200, body: draft };
  });
  res.status(result.status).json(result.body);
});

router.post<{ id: string }>('/forms/:id/duplicate', requireAuth, (req, res) => {
  const draft = inTransaction(() => {
    const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId);
    if (!row) return null;
    return createDraft({ ...readDraft(row), title: row.title + ' (副本)' }, row.workspace_id, null);
  });
  if (!draft) return res.status(404).json(notFound);
  res.status(201).json(draft);
});

router.delete<{ id: string }>('/forms/:id', requireAuth, (req, res) => {
  const { changes } = db.prepare(
    'UPDATE forms SET deleted_at = ?, slug = NULL WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL'
  ).run(new Date().toISOString(), req.params.id, req.auth!.workspaceId);
  if (!changes) return res.status(404).json(notFound);
  res.json({ ok: true });
});

router.post<{ id: string }>('/forms/:id/restore', requireAuth, (req, res) => {
  const { changes } = db.prepare('UPDATE forms SET deleted_at = NULL WHERE id = ? AND workspace_id = ?')
    .run(req.params.id, req.auth!.workspaceId);
  if (!changes) return res.status(404).json(notFound);
  res.json({ ok: true });
});

router.delete<{ id: string }>('/forms/:id/purge', requireAuth, (req, res) => {
  const stagedFiles: Array<{ original: string; staged: string }> = [];
  let purged: boolean;
  try {
    purged = inTransaction(() => {
      const row = getOwnedFormRow(req.params.id, req.auth!.workspaceId, true);
      if (!row) return false;

      const uploads = db.prepare('SELECT disk_name FROM uploads WHERE form_id = ?')
        .all(row.id) as Array<{ disk_name: string }>;
      for (const { disk_name } of uploads) {
        const filename = path.basename(disk_name);
        if (!filename || filename === '.' || filename === '..') continue;
        const original = path.join(UPLOADS_DIR, filename);
        // Keep the bytes recoverable if any of the database deletes fails.
        const staged = original + '.purge-' + randomUUID();
        try {
          fs.renameSync(original, staged);
          stagedFiles.push({ original, staged });
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
      for (const table of ['submissions', 'delivery_logs', 'outbox_events', 'analytics_events', 'feedback', 'form_versions', 'uploads']) {
        db.prepare('DELETE FROM ' + table + ' WHERE form_id = ?').run(row.id);
      }
      db.prepare('DELETE FROM forms WHERE id = ? AND workspace_id = ?').run(row.id, row.workspace_id);
      return true;
    });
  } catch (error) {
    for (const { original, staged } of stagedFiles) fs.renameSync(staged, original);
    throw error;
  }

  if (!purged) return res.status(404).json(notFound);
  for (const { staged } of stagedFiles) fs.rmSync(staged, { force: true });
  res.json({ ok: true });
});

export default router;

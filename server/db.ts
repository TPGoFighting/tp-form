import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_TEMPLATES } from '../src/shared/templates.ts';
import type { FormSchema } from '../src/shared/schema.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '../data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const LEGACY_WORKSPACE_ID = 'ws_legacy';

for (const dir of [DATA_DIR, UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const DB_PATH = path.join(DATA_DIR, 'formcraft.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner',
    workspace_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

  CREATE TABLE IF NOT EXISTS forms (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL DEFAULT 'ws_legacy',
    slug TEXT,
    folder TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    version INTEGER NOT NULL DEFAULT 1,
    schema_json TEXT NOT NULL,
    published_schema_json TEXT,
    published_version INTEGER NOT NULL DEFAULT 0,
    published_at TEXT,
    has_unpublished INTEGER NOT NULL DEFAULT 0,
    deleted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS form_versions (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    title TEXT NOT NULL,
    schema_json TEXT NOT NULL,
    created_by TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_form_versions_form ON form_versions(form_id, version DESC);

  CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL DEFAULT 'ws_legacy',
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    schema_json TEXT NOT NULL,
    is_custom INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    form_version INTEGER NOT NULL,
    is_encrypted INTEGER NOT NULL DEFAULT 0,
    data_json TEXT NOT NULL,
    meta_json TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'none',
    respondent_email TEXT,
    status TEXT NOT NULL DEFAULT 'new',
    notes TEXT NOT NULL DEFAULT '',
    device_hash TEXT,
    receipt_code TEXT,
    edit_token_hash TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_submissions_form ON submissions(form_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_submissions_email ON submissions(form_id, respondent_email);

  CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL DEFAULT 'ws_legacy',
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    disk_name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_uploads_form ON uploads(form_id);

  CREATE TABLE IF NOT EXISTS outbox_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    form_id TEXT NOT NULL,
    submission_id TEXT NOT NULL,
    connector TEXT NOT NULL DEFAULT 'webhook',
    target_id TEXT NOT NULL DEFAULT '',
    target_url TEXT NOT NULL DEFAULT '',
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    next_retry_at INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox_events(status, next_retry_at);
  CREATE INDEX IF NOT EXISTS idx_outbox_form ON outbox_events(form_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS delivery_logs (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    submission_id TEXT NOT NULL,
    connector TEXT NOT NULL,
    target TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    success INTEGER NOT NULL,
    response_body TEXT NOT NULL,
    signature TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_delivery_form ON delivery_logs(form_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    form_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    page_id TEXT,
    field_id TEXT,
    duration_ms INTEGER,
    utm_source TEXT,
    utm_medium TEXT,
    utm_campaign TEXT,
    referrer TEXT,
    device_type TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_analytics_form ON analytics_events(form_id, event_type);

  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id TEXT NOT NULL DEFAULT 'ws_legacy',
    form_id TEXT,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL DEFAULT '',
    context_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function runMigrations(): void {
  // Forms
  ensureColumn('forms', 'workspace_id', `TEXT NOT NULL DEFAULT '${LEGACY_WORKSPACE_ID}'`);
  ensureColumn('forms', 'slug', 'TEXT');
  ensureColumn('forms', 'folder', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('forms', 'published_schema_json', 'TEXT');
  ensureColumn('forms', 'published_version', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('forms', 'published_at', 'TEXT');
  ensureColumn('forms', 'has_unpublished', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('forms', 'deleted_at', 'TEXT');

  // Templates
  ensureColumn('templates', 'workspace_id', `TEXT NOT NULL DEFAULT '${LEGACY_WORKSPACE_ID}'`);

  // Submissions
  ensureColumn('submissions', 'status', "TEXT NOT NULL DEFAULT 'new'");
  ensureColumn('submissions', 'notes', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('submissions', 'device_hash', 'TEXT');
  ensureColumn('submissions', 'receipt_code', 'TEXT');
  ensureColumn('submissions', 'edit_token_hash', 'TEXT');

  // Outbox
  ensureColumn('outbox_events', 'connector', "TEXT NOT NULL DEFAULT 'webhook'");
  ensureColumn('outbox_events', 'target_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('outbox_events', 'target_url', "TEXT NOT NULL DEFAULT ''");
  ensureColumn('outbox_events', 'last_error', 'TEXT');

  // Analytics
  ensureColumn('analytics_events', 'utm_source', 'TEXT');
  ensureColumn('analytics_events', 'utm_medium', 'TEXT');
  ensureColumn('analytics_events', 'utm_campaign', 'TEXT');
  ensureColumn('analytics_events', 'referrer', 'TEXT');
  ensureColumn('analytics_events', 'device_type', 'TEXT');

  // Feedback
  ensureColumn('feedback', 'workspace_id', `TEXT NOT NULL DEFAULT '${LEGACY_WORKSPACE_ID}'`);

  // Indexes created after columns exist
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_forms_workspace ON forms(workspace_id, deleted_at, updated_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_forms_slug ON forms(slug) WHERE slug IS NOT NULL AND slug != '';
    CREATE INDEX IF NOT EXISTS idx_submissions_device ON submissions(form_id, device_hash);
    CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(form_id, status);
    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(form_id, created_at DESC);
  `);

  // Ensure legacy workspace row exists
  db.prepare('INSERT OR IGNORE INTO workspaces (id, name, created_at) VALUES (?, ?, ?)').run(
    LEGACY_WORKSPACE_ID,
    '默认工作区',
    new Date().toISOString()
  );

  // Backfill published snapshots for existing published forms so live /f/:id links never break
  const unbackfilled = db
    .prepare(
      `SELECT id, title, version, schema_json, updated_at FROM forms
       WHERE status = 'published' AND (published_schema_json IS NULL OR published_schema_json = '')`
    )
    .all() as Array<{ id: string; title: string; version: number; schema_json: string; updated_at: string }>;

  if (unbackfilled.length > 0) {
    const updateForm = db.prepare(
      `UPDATE forms SET published_schema_json = ?, published_version = ?, published_at = ?, has_unpublished = 0 WHERE id = ?`
    );
    const insertVer = db.prepare(
      `INSERT OR IGNORE INTO form_versions (id, form_id, version, title, schema_json, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?)`
    );
    for (const row of unbackfilled) {
      updateForm.run(row.schema_json, row.version, row.updated_at, row.id);
      insertVer.run(`ver_${row.id}_v${row.version}`, row.id, row.version, row.title, row.schema_json, row.updated_at);
    }
  }
}

runMigrations();

export function seedInitialDataIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM forms').get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();
  const baseTpl = BUILTIN_TEMPLATES[0];
  const demoForm: FormSchema = {
    ...structuredClone(baseTpl.schema),
    id: 'summit-2026',
    status: 'published',
    publishedVersion: 1,
    publishedAt: now,
    hasUnpublishedChanges: false,
    workspaceId: LEGACY_WORKSPACE_ID,
    createdAt: now,
    updatedAt: now,
  };
  const schemaJson = JSON.stringify(demoForm);

  db.prepare(
    `INSERT INTO forms (
       id, workspace_id, title, status, version, schema_json,
       published_schema_json, published_version, published_at, has_unpublished,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    demoForm.id,
    LEGACY_WORKSPACE_ID,
    demoForm.title,
    demoForm.status,
    demoForm.version,
    schemaJson,
    schemaJson,
    demoForm.version,
    now,
    now,
    now
  );

  db.prepare(
    `INSERT OR IGNORE INTO form_versions (id, form_id, version, title, schema_json, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`
  ).run(`ver_${demoForm.id}_v1`, demoForm.id, 1, demoForm.title, schemaJson, now);

  const sampleSubs = [
    {
      id: 'sub_demo_01',
      receipt: 'TP-2601-A8F2',
      email: 'lin.chen@studio.dev',
      status: 'approved',
      data: {
        f_name: '林晨',
        f_email: 'lin.chen@studio.dev',
        f_ticket: 'VIP 工作坊通行证',
        f_diet: '常规中餐',
        f_topics: ['AI 工程化', '设计系统架构'],
        f_consent: { accepted: true, policyVersion: 'v2.1', timestamp: now },
      },
      durationMs: 42000,
    },
    {
      id: 'sub_demo_02',
      receipt: 'TP-2602-C4D9',
      email: 'zhou.min@craft.io',
      status: 'new',
      data: {
        f_name: '周敏',
        f_email: 'zhou.min@craft.io',
        f_ticket: '标准票（免费）',
        f_topics: ['本地优先软件'],
        f_consent: { accepted: true, policyVersion: 'v2.1', timestamp: now },
      },
      durationMs: 31500,
    },
  ];

  const insertSub = db.prepare(
    `INSERT INTO submissions (id, form_id, form_version, is_encrypted, data_json, meta_json, payment_status, respondent_email, status, receipt_code, created_at)
     VALUES (?, ?, ?, 0, ?, ?, 'none', ?, ?, ?, ?)`
  );
  for (const s of sampleSubs) {
    insertSub.run(
      s.id,
      demoForm.id,
      1,
      JSON.stringify(s.data),
      JSON.stringify({
        consentTimestamp: now,
        policyVersion: 'v2.1',
        durationMs: s.durationMs,
        retentionUntil: null,
        utmSource: 'wechat',
        deviceType: 'mobile',
      }),
      s.email,
      s.status,
      s.receipt,
      now
    );
  }

  const insertEvt = db.prepare(
    `INSERT INTO analytics_events (form_id, session_id, event_type, page_id, field_id, duration_ms, utm_source, device_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const demoSessions = [
    { sid: 'sess_1', steps: ['page_1', 'page_2'], completed: true, dur: 42000, src: 'wechat', dev: 'mobile' },
    { sid: 'sess_2', steps: ['page_1', 'page_2'], completed: true, dur: 31500, src: 'direct', dev: 'desktop' },
    { sid: 'sess_3', steps: ['page_1'], completed: false, dur: 14000, src: 'wechat', dev: 'mobile' },
  ];
  for (const ds of demoSessions) {
    insertEvt.run(demoForm.id, ds.sid, 'view', null, null, null, ds.src, ds.dev, now);
    insertEvt.run(demoForm.id, ds.sid, 'start', 'page_1', null, null, ds.src, ds.dev, now);
    for (const pid of ds.steps) {
      insertEvt.run(demoForm.id, ds.sid, 'step_view', pid, null, null, ds.src, ds.dev, now);
    }
    insertEvt.run(demoForm.id, ds.sid, 'field_blur', 'page_1', 'f_email', 6400, ds.src, ds.dev, now);
    if (!ds.completed) {
      insertEvt.run(demoForm.id, ds.sid, 'validation_error', 'page_1', 'f_email', null, ds.src, ds.dev, now);
    } else {
      insertEvt.run(demoForm.id, ds.sid, 'submit', null, null, ds.dur, ds.src, ds.dev, now);
    }
  }
}

// Fresh workspaces start empty by default (no automatic demo form seeding).

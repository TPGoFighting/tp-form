import crypto from 'node:crypto';
import { db } from './db.ts';
import { assertSafeExternalUrl, getOwnedFormRow, safeFetchExternal } from './security.ts';
import type {
  BotWebhookConfig, DeliveryLog, FormSchema, OutboxEventRecord, SubmissionRecord, SubmissionStatus, WebhookConfig,
} from '../src/shared/schema.ts';

export interface SubmissionRow {
  id: string;
  form_id: string;
  form_version: number;
  is_encrypted: number;
  data_json: string;
  meta_json: string;
  payment_status: SubmissionRecord['paymentStatus'];
  respondent_email: string | null;
  status: SubmissionStatus;
  notes: string;
  receipt_code: string | null;
  edit_token_hash: string | null;
  created_at: string;
}

export function toSubmissionRecord(row: SubmissionRow): SubmissionRecord {
  return {
    id: row.id,
    formId: row.form_id,
    formVersion: row.form_version,
    isEncrypted: row.is_encrypted === 1,
    data: JSON.parse(row.data_json),
    meta: JSON.parse(row.meta_json),
    paymentStatus: row.payment_status,
    respondentEmail: row.respondent_email,
    status: row.status,
    notes: row.notes,
    receiptCode: row.receipt_code ?? undefined,
    createdAt: row.created_at,
  };
}

interface OutboxRow {
  id: string;
  event_type: string;
  form_id: string;
  submission_id: string;
  connector: 'webhook' | 'bot' | 'email';
  target_id: string;
  target_url: string;
  payload_json: string;
  status: OutboxEventRecord['status'];
  attempts: number;
  last_error: string | null;
  next_retry_at: number;
  created_at: string;
}

type DeliveryResult = Pick<DeliveryLog, 'statusCode' | 'success' | 'responseBody' | 'signature'>;
const retryDelaysMs = [5_000, 30_000, 120_000, 600_000, 1_800_000];
const mailerUrl = 'https://api.resend.com/emails';

function eventId(): string {
  return 'evt_' + crypto.randomUUID();
}

export function buildWebhookPayload(formId: string, record: SubmissionRecord, deliveryId = eventId()) {
  return {
    event: 'submission.created',
    deliveryId,
    formId,
    submissionId: record.id,
    receiptCode: record.receiptCode,
    encrypted: record.isEncrypted,
    data: record.data,
    submission: record,
  };
}

export function signWebhookPayload(payloadString: string, secret: string): string {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
}

async function readResponsePreview(response: Response) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let preview = '';
  try {
    while (preview.length < 500) {
      const { done, value } = await reader.read();
      if (done) return (preview + decoder.decode()).slice(0, 500);
      preview += decoder.decode(value.subarray(0, 2000), { stream: true });
    }
    return preview.slice(0, 500);
  } finally {
    void reader.cancel().catch(() => {});
  }
}

async function sendWebhookRequest(url: string, body: unknown, headers?: HeadersInit): Promise<DeliveryResult> {
  try {
    const requestHeaders = new Headers(headers);
    requestHeaders.set('Content-Type', 'application/json');
    const response = await safeFetchExternal(url, {
      method: 'POST', headers: requestHeaders, body: typeof body === 'string' ? body : JSON.stringify(body), timeoutMs: 5000,
    });
    const preview = await readResponsePreview(response);
    return { statusCode: response.status, success: response.ok, responseBody: preview || response.statusText };
  } catch (error) {
    return { statusCode: 0, success: false, responseBody: error instanceof Error ? error.message : '网络请求失败' };
  }
}

export async function dispatchWebhook(
  webhook: WebhookConfig,
  eventType: string,
  payload: unknown,
  deliveryId = eventId()
): Promise<DeliveryResult> {
  const headers = new Headers(webhook.headers);
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const secret = webhook.secret ?? '';
  const signature = secret.trim() ? signWebhookPayload(`${timestamp}.${body}`, secret) : null;
  headers.set('X-FormCraft-Event', eventType);
  headers.set('X-TPForm-Delivery-Id', deliveryId);
  headers.set('X-TPForm-Timestamp', timestamp);
  headers.delete('X-TPForm-Signature');
  headers.delete('X-FormCraft-Signature');
  if (signature) {
    headers.set('X-TPForm-Signature', signature);
    headers.set('X-FormCraft-Signature', signature);
  }
  return { ...await sendWebhookRequest(webhook.url, body, headers), signature };
}

function recordDeliveryLog(
  formId: string, submissionId: string, connector: DeliveryLog['connector'], target: string, result: DeliveryResult,
) {
  db.prepare(`
    INSERT INTO delivery_logs (id, form_id, submission_id, connector, target, status_code, success, response_body, signature, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE EXISTS (SELECT 1 FROM submissions WHERE form_id = ? AND id = ?)
  `).run('dl_' + crypto.randomUUID(), formId, submissionId, connector, target, result.statusCode,
    result.success ? 1 : 0, result.responseBody, result.signature ?? null, new Date().toISOString(), formId, submissionId);
}

export function enqueueSubmissionOutbox(schema: FormSchema, record: SubmissionRecord): void {
  const payload = JSON.stringify(record);
  const enqueue = (connector: OutboxRow['connector'], targetId: string, targetUrl: string) => {
    db.prepare(`
      INSERT INTO outbox_events (id, event_type, form_id, submission_id, connector, target_id, target_url, payload_json, created_at)
      VALUES (?, 'submission.created', ?, ?, ?, ?, ?, ?, ?)
    `).run(eventId(), record.formId, record.id, connector, targetId, targetUrl, payload, record.createdAt);
  };

  for (const hook of schema.integrations?.webhooks ?? []) {
    if (hook.enabled && hook.url?.trim()) enqueue('webhook', hook.id, hook.url);
  }
  const notifications = schema.integrations?.notifications;
  for (const bot of notifications?.botWebhooks ?? []) {
    if (bot.enabled && bot.url?.trim()) enqueue('bot', bot.id, bot.url);
  }
  if (process.env.RESEND_API_KEY?.trim() && (notifications?.adminEmails?.length || notifications?.autoReplyEmail)) {
    enqueue('email', 'resend', mailerUrl);
  }
  const sheets = schema.integrations?.googleSheets;
  if (sheets?.enabled) {
    recordDeliveryLog(record.formId, record.id, 'google_sheets', `${sheets.spreadsheetId}/${sheets.sheetName}`, {
      statusCode: 501,
      success: false,
      responseBody: 'Google Sheets OAuth 同步尚未配置服务端凭证（当前为演示占位）',
    });
  }
}

async function sendBotNotification(bot: BotWebhookConfig, schema: FormSchema, record: SubmissionRecord, id: string) {
  const title = '收到新的表单回复';
  const content = `${schema.title}\n回执编号：${record.receiptCode ?? record.id}`;
  const payload = bot.provider === 'wecom'
    ? { msgtype: 'markdown', markdown: { content: `**${title}**\n${content}` } }
    : bot.provider === 'feishu'
      ? { msg_type: 'text', content: { text: `${title}\n${content}` } }
      : { msgtype: 'markdown', markdown: { title, text: `### ${title}\n${content}` } };
  const result = await sendWebhookRequest(bot.url, payload, {
    'X-TPForm-Delivery-Id': id, 'X-TPForm-Timestamp': String(Math.floor(Date.now() / 1000)),
  });
  if (result.success) {
    try {
      const { errcode, code } = JSON.parse(result.responseBody);
      const providerCode = errcode ?? code;
      if (providerCode !== undefined && Number(providerCode) !== 0) return { ...result, success: false };
    } catch {
      // Some endpoints respond with a non-JSON acknowledgement.
    }
  }
  return result;
}

async function sendEmailNotifications(schema: FormSchema, record: SubmissionRecord, id: string): Promise<DeliveryResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  const settings = schema.integrations?.notifications;
  if (!key || !settings) return { statusCode: 503, success: false, responseBody: '邮件发送服务未配置' };

  const receipt = record.receiptCode ?? record.id;
  const from = process.env.RESEND_FROM?.trim() || 'TP Form <noreply@tpgofighting.top>';
  const send = (kind: 'admin' | 'receipt', to: string[], subject: string, text: string) =>
    sendWebhookRequest(mailerUrl, { from, to, subject, text }, {
      Authorization: `Bearer ${key}`,
      'Idempotency-Key': `${id}/${kind}`,
      'X-TPForm-Delivery-Id': id,
      'X-TPForm-Timestamp': String(Math.floor(Date.now() / 1000)),
    });

  const emails = settings.adminEmails?.filter((email) => typeof email === 'string' && email.trim()) ?? [];
  let result: DeliveryResult = { statusCode: 204, success: true, responseBody: '没有可发送的邮件收件人' };
  if (emails.length) {
    result = await send('admin', emails, `新回复 · ${schema.title}`, `${schema.title} 收到新的回复。\n回执编号：${receipt}`);
    if (!result.success) return result;
  }
  if (settings.autoReplyEmail && record.respondentEmail) {
    result = await send('receipt', [record.respondentEmail], settings.autoReplySubject?.trim() || `提交回执 · ${schema.title}`,
      `${settings.autoReplyBody?.trim() || '感谢您的提交。'}\n\n回执编号：${receipt}`);
  }
  return result;
}

function loadDeliverySchema(formId: string) {
  const row = db.prepare(`
    SELECT schema_json, published_schema_json FROM forms WHERE id = ? AND deleted_at IS NULL
  `).get(formId) as { schema_json: string; published_schema_json: string | null } | undefined;
  return row && JSON.parse(row.published_schema_json || row.schema_json) as FormSchema;
}

function missingTarget(): DeliveryResult {
  return { statusCode: 410, success: false, responseBody: '投递目标已禁用、删除或更改' };
}

async function deliverEvent(event: OutboxRow, schema: FormSchema, record: SubmissionRecord) {
  if (event.connector === 'email') return sendEmailNotifications(schema, record, event.id);
  if (event.connector === 'bot') {
    const bot = schema.integrations?.notifications?.botWebhooks?.find((target) =>
      target.enabled && target.id === event.target_id && target.url === event.target_url);
    return bot ? sendBotNotification(bot, schema, record, event.id) : missingTarget();
  }
  const hook = schema.integrations?.webhooks?.find((target) =>
    target.enabled && target.id === event.target_id && target.url === event.target_url);
  return hook ? dispatchWebhook(hook, 'submission.created', buildWebhookPayload(event.form_id, record, event.id), event.id) : missingTarget();
}

// Older queued jobs represented all connectors. Preserve successes already recorded for those jobs.
function expandLegacyEvent(event: OutboxRow, schema: FormSchema, record: SubmissionRecord) {
  const expanded = structuredClone(schema);
  const sent = db.prepare("SELECT target FROM delivery_logs WHERE form_id = ? AND submission_id = ? AND connector = 'webhook' AND success = 1")
    .all(event.form_id, event.submission_id) as Array<{ target: string }>;
  const successful = new Set(sent.map((row) => row.target));
  expanded.integrations.webhooks = (expanded.integrations.webhooks ?? []).filter((hook) => !successful.has(hook.url));
  db.exec('BEGIN IMMEDIATE');
  try {
    enqueueSubmissionOutbox(expanded, record);
    db.prepare("UPDATE outbox_events SET status = 'done', next_retry_at = 0 WHERE id = ?").run(event.id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

let isProcessing = false;

export async function processOutboxBatch(): Promise<void> {
  if (isProcessing) return;
  isProcessing = true;
  try {
    const now = Date.now();
    const pending = db.prepare(`
      SELECT * FROM outbox_events WHERE status IN ('pending', 'processing') AND next_retry_at <= ?
      ORDER BY created_at, id LIMIT 10
    `).all(now) as unknown as OutboxRow[];
    for (const event of pending) {
      const lease = Date.now() + 120_000;
      const claimed = db.prepare(`
        UPDATE outbox_events SET status = 'processing', next_retry_at = ?
        WHERE id = ? AND status = ? AND next_retry_at = ? AND next_retry_at <= ?
      `).run(lease, event.id, event.status, event.next_retry_at, Date.now());
      if (!claimed.changes) continue;

      const attempts = event.attempts + 1;
      let result: DeliveryResult;
      try {
        const schema = loadDeliverySchema(event.form_id);
        const submission = db.prepare('SELECT 1 FROM submissions WHERE form_id = ? AND id = ?')
          .get(event.form_id, event.submission_id);
        if (!schema || !submission) {
          db.prepare('DELETE FROM outbox_events WHERE id = ? AND next_retry_at = ?').run(event.id, lease);
          continue;
        }
        const record = JSON.parse(event.payload_json) as SubmissionRecord;
        if (event.event_type === 'form.submitted' && !event.target_id) {
          expandLegacyEvent(event, schema, record);
          continue;
        }
        result = await deliverEvent(event, schema, record);
      } catch (error) {
        result = { statusCode: 0, success: false, responseBody: error instanceof Error ? error.message : '投递失败' };
      }

      const backoff = retryDelaysMs[attempts - 1];
      const status = result.success ? 'done' : backoff === undefined ? 'dlq' : 'pending';
      const lastError = result.success ? null : (result.responseBody || `HTTP ${result.statusCode}`).slice(0, 500);
      db.exec('BEGIN IMMEDIATE');
      try {
        const updated = db.prepare(`
          UPDATE outbox_events SET status = ?, attempts = ?, next_retry_at = ?, last_error = ?
          WHERE id = ? AND status = 'processing' AND next_retry_at = ?
        `).run(status, attempts, status === 'pending' ? Date.now() + backoff : 0, lastError, event.id, lease);
        if (updated.changes) recordDeliveryLog(event.form_id, event.submission_id, event.connector, event.target_url, result);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
  } catch (error) {
    console.error('Outbox processing failed', error);
  } finally {
    isProcessing = false;
  }
}

export function retryOutboxEvent(id: string, workspaceId: string): boolean {
  const result = db.prepare(`
    UPDATE outbox_events SET status = 'pending', attempts = 0, next_retry_at = 0, last_error = NULL
    WHERE id = ? AND status = 'dlq' AND form_id IN (
      SELECT id FROM forms WHERE workspace_id = ? AND deleted_at IS NULL
    )
  `).run(id, workspaceId);
  return Boolean(result.changes);
}

export function listOutboxEvents(formId: string): OutboxEventRecord[] {
  const events = db.prepare(`
    SELECT id, form_id, submission_id, connector, target_url, status, attempts, last_error, next_retry_at, created_at
    FROM outbox_events WHERE form_id = ? ORDER BY created_at DESC, id DESC LIMIT 100
  `).all(formId) as unknown as OutboxRow[];
  return events.map((event) => ({
    id: event.id,
    formId: event.form_id,
    submissionId: event.submission_id,
    connector: event.connector,
    target: event.target_url,
    status: event.status,
    attempts: event.attempts,
    lastError: event.last_error,
    nextRetryAt: event.next_retry_at,
    createdAt: event.created_at,
  }));
}

export async function replayDelivery(logId: string, workspaceId: string): Promise<DeliveryResult | null> {
  const log = db.prepare('SELECT form_id, submission_id, connector, target FROM delivery_logs WHERE id = ?').get(logId) as
    { form_id: string; submission_id: string; connector: string; target: string } | undefined;
  if (!log || !['webhook', 'bot', 'email'].includes(log.connector)) return null;
  const form = getOwnedFormRow(log.form_id, workspaceId);
  if (!form) return null;
  const row = db.prepare('SELECT * FROM submissions WHERE form_id = ? AND id = ?').get(log.form_id, log.submission_id) as
    SubmissionRow | undefined;
  if (!row) return null;

  const schema: FormSchema = JSON.parse(form.published_schema_json || form.schema_json);
  const record = toSubmissionRecord(row);
  const id = eventId();
  let result: DeliveryResult;
  if (log.connector === 'email') {
    result = await sendEmailNotifications(schema, record, id);
  } else if (log.connector === 'bot') {
    const bot = schema.integrations?.notifications?.botWebhooks?.find((target) => target.enabled && target.url === log.target);
    if (!bot) return null;
    await assertSafeExternalUrl(bot.url);
    result = await sendBotNotification(bot, schema, record, id);
  } else {
    await assertSafeExternalUrl(log.target);
    const hook = schema.integrations?.webhooks?.find((candidate) => candidate.url === log.target) ??
      { id: 'replay', name: 'Replay', url: log.target, secret: '', enabled: true, headers: {} };
    result = await dispatchWebhook(hook, 'submission.created', buildWebhookPayload(log.form_id, record, id), id);
  }
  recordDeliveryLog(log.form_id, log.submission_id, log.connector as OutboxRow['connector'], log.target, result);
  return result;
}

export function pruneExpiredSubmissions(): void {
  const now = new Date().toISOString();
  const expired = "SELECT id FROM submissions WHERE json_extract(meta_json, '$.retentionUntil') <= ?";
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`DELETE FROM outbox_events WHERE submission_id IN (${expired})`).run(now);
    db.prepare(`DELETE FROM delivery_logs WHERE submission_id IN (${expired})`).run(now);
    db.prepare(`DELETE FROM submissions WHERE id IN (${expired})`).run(now);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    console.error('Retention cleanup failed', error);
  }
}

export function startOutboxWorker(): NodeJS.Timeout {
  setTimeout(pruneExpiredSubmissions, 10_000).unref();
  setInterval(pruneExpiredSubmissions, 6 * 60 * 60_000).unref();
  return setInterval(() => {
    void processOutboxBatch();
  }, 2000).unref();
}

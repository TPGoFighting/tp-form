import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import type { SQLInputValue } from 'node:sqlite';
import { db } from '../db.ts';
import { enqueueSubmissionOutbox, processOutboxBatch, toSubmissionRecord, type SubmissionRow } from '../outbox.ts';
import { getClientIp, TokenBucketLimiter } from '../ratelimit.ts';
import { findPublicFormRow, generateReceiptCode, getOwnedFormRow, requireAuth, sha256Hex } from '../security.ts';
import { evaluateLogic, getNextPageIndex } from '../../src/shared/logicEngine.ts';
import type {
  EncryptedEnvelope, FormField, FormSchema, PaginatedSubmissionsResponse, SubmissionRecord, SubmissionStatus,
} from '../../src/shared/schema.ts';

const router = Router();
const limiter = new TokenBucketLimiter(8, 0.25);
const statuses = new Set<SubmissionStatus>(['new', 'pending', 'approved', 'rejected']);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const formNotPublished = '表单不存在或尚未发布';
const duplicateMessage = '您已提交过该表单，每人限填一次';

function getSubmission(formId: string, id: string) {
  return db.prepare('SELECT * FROM submissions WHERE form_id = ? AND id = ?').get(formId, id) as
    SubmissionRow | undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function isValidEncryptedEnvelope(data: unknown): data is EncryptedEnvelope {
  return isPlainObject(data) && data.alg === 'RSA-OAEP+AES-256-GCM' &&
    [data.encryptedKey, data.iv, data.ciphertext].every((value) => typeof value === 'string' && value.length > 0);
}

function stringValue(value: unknown, max: number): string | undefined {
  return typeof value === 'string' ? value.trim().slice(0, max) || undefined : undefined;
}

function collectionError(schema: FormSchema) {
  const settings = schema.settings;
  const now = Date.now();
  if (settings?.acceptingResponses === false) return settings.closedMessage || '该表单已暂停收集回复';
  if (settings?.openAt && Date.parse(settings.openAt) > now) return '该表单尚未开放';
  if (settings?.closeAt && Date.parse(settings.closeAt) < now) return '该表单已过截止时间，停止收集';
}

function matchesSecret(candidate: unknown, expected: string) {
  return typeof candidate === 'string' && crypto.timingSafeEqual(
    Buffer.from(sha256Hex(candidate), 'hex'), Buffer.from(sha256Hex(expected), 'hex'),
  );
}

function safePatternMatches(pattern: string, value: string): boolean {
  if (typeof pattern !== 'string' || pattern.length > 200 || value.length > 4096) return false;
  // Limit backtracking before compiling administrator-provided patterns.
  const syntax = pattern.replace(/\\(?:[^1-9k]|$)|\[(?:\\.|[^\\\]])*\]/g, '_').replace(/\(\?(?::|[=!]|<[=!])/g, '(');
  const variableRepeats = syntax.match(/[*+?]|\{\d+,\d*\}/g)?.length ?? 0;
  if (/\\(?:[1-9]|k<)|\)(?:[+*]|\{)/.test(syntax) || variableRepeats > 2 ||
    (variableRepeats > 1 && value.length > 256 && (!syntax.startsWith('^') || syntax.includes('|')))) return false;
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return false;
  }
}

function fieldError(field: FormField, value: unknown, required: boolean): string | undefined {
  const empty = value == null || (typeof value === 'string' && !value.trim());
  const invalid = (message: string) => field.validation?.message || `「${field.label}」${message}`;
  if (empty) return required ? invalid('为必填项') : undefined;
  const validation = field.validation;
  const allowed = (option: string) => field.meta?.allowOther === true || field.options?.includes(option) === true;

  switch (field.type) {
    case 'email':
      if (typeof value === 'string' && emailPattern.test(value)) return;
      return invalid('请输入有效邮箱');
    case 'phone':
      if (typeof value === 'string' && /^[\d+\- ]{7,20}$/.test(value) && /\d/.test(value) &&
        (!/^1\d{10}$/.test(value) || /^1[3-9]\d{9}$/.test(value))) return;
      return invalid('请输入有效电话号码');
    case 'url':
      if (typeof value === 'string' && /^https?:\/\//i.test(value) && URL.canParse(value)) return;
      return invalid('请输入有效的 HTTP 或 HTTPS 链接');
    case 'number':
      if (typeof value === 'number' && Number.isFinite(value) &&
        (validation?.min === undefined || value >= validation.min) &&
        (validation?.max === undefined || value <= validation.max)) return;
      return invalid('请输入符合范围的数字');
    case 'short_text':
    case 'long_text':
      if (typeof value === 'string' &&
        (validation?.minLength === undefined || value.length >= validation.minLength) &&
        (validation?.maxLength === undefined || value.length <= validation.maxLength) &&
        (!validation?.pattern || safePatternMatches(validation.pattern, value))) return;
      return invalid('文本长度或格式不符合要求');
    case 'radio':
    case 'select':
      if (typeof value === 'string' && allowed(value)) return;
      return invalid('请选择有效选项');
    case 'checkbox':
      if (Array.isArray(value) && value.every((option) => typeof option === 'string' && !!option.trim() && allowed(option)) &&
        (!required || value.length > 0) &&
        new Set(value).size === value.length &&
        (validation?.minSelected === undefined || value.length >= validation.minSelected) &&
        (validation?.maxSelected === undefined || value.length <= validation.maxSelected)) return;
      return invalid('请选择符合要求的选项');
    case 'rating':
      if (typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= (field.meta?.maxRating ?? 5)) return;
      return invalid('评分超出范围');
    case 'nps':
      if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10) return;
      return invalid('评分须为 0 到 10 的整数');
    case 'consent':
      if (isPlainObject(value) && (value.accepted === true || (!required && value.accepted === false))) return;
      return invalid('请确认同意');
    case 'file':
      if (isPlainObject(value) && stringValue(value.name, 255)) return;
      if (field.meta?.multiple && Array.isArray(value) &&
        (!required || value.length > 0) &&
        value.every((file) => isPlainObject(file) && stringValue(file.name, 255))) return;
      return invalid('请上传有效文件');
    case 'signature':
      if (typeof value === 'string' && /^data:image\/[^;,]+(?:;[^,]*)?,.+/s.test(value)) return;
      return invalid('请提供有效签名');
    case 'payment':
      if (typeof value === 'string' || (isPlainObject(value) && stringValue(value.intentId, 256))) return;
      return invalid('请完成支付步骤');
    default:
      if (typeof value === 'string') return;
      return invalid('请输入有效内容');
  }
}

function demoToken(value: unknown) {
  const token = isPlainObject(value) ? value.intentId : value;
  return typeof token === 'string' && /^pi_demo_[a-z0-9_-]+$/i.test(token);
}

function validatePlaintext(schema: FormSchema, value: unknown, res: Response) {
  if (!isPlainObject(value)) {
    res.status(400).json({ error: '提交数据必须为对象' });
    return;
  }
  const fields = schema.pages.flatMap((page) => page.fields);
  const data: Record<string, unknown> = Object.assign(Object.create(null), value);
  for (const field of fields) if (field.meta?.calcFormula) delete data[field.id];
  let logic: ReturnType<typeof evaluateLogic>;
  try {
    logic = evaluateLogic(schema, data);
  } catch {
    res.status(400).json({ error: '提交数据无法通过条件逻辑校验' });
    return;
  }
  Object.assign(data, logic.computedValues);

  const visited = new Set<number>();
  let pageIndex: number | '__SUBMIT__' = 0;
  while (pageIndex !== '__SUBMIT__' && schema.pages[pageIndex] && !visited.has(pageIndex)) {
    visited.add(pageIndex);
    pageIndex = getNextPageIndex(schema, pageIndex, logic);
  }
  const visible = schema.pages.flatMap((page, index) => visited.has(index) ? page.fields : [])
    .filter((field) => !logic.hiddenFieldIds.has(field.id) && !['heading', 'paragraph', 'divider', 'hidden'].includes(field.type));
  const fieldErrors: Record<string, string> = Object.create(null);
  for (const field of visible) {
    const required = field.required || logic.requiredFieldIds.has(field.id) ||
      (field.type === 'consent' && schema.security?.gdprConsentRequired === true);
    const error = fieldError(field, data[field.id], required);
    if (error) fieldErrors[field.id] = error;
  }
  const consentField = visible.find((field) => {
    const answer = data[field.id];
    return field.type === 'consent' && isPlainObject(answer) && answer.accepted === true;
  });
  if (schema.security?.gdprConsentRequired && !consentField && !visible.some((field) => field.type === 'consent')) {
    fieldErrors.consent = '请确认同意隐私政策';
  }
  const [firstError] = Object.values(fieldErrors);
  if (firstError) {
    res.status(400).json({ error: firstError, fieldErrors });
    return;
  }
  // Keep prefills and internal values, but discard stale answers from inactive branches.
  const visibleIds = new Set(visible.map((field) => field.id));
  for (const field of fields) {
    if (!visibleIds.has(field.id) && field.type !== 'hidden' && !field.meta?.calcFormula) delete data[field.id];
  }
  return { data, fields: visible, consentField };
}

function quotaError(
  formId: string,
  submission: NonNullable<ReturnType<typeof validatePlaintext>>,
  excludeId = '',
): string | undefined {
  for (const field of submission.fields) {
    if (!field.meta?.optionQuotas || !['radio', 'select', 'checkbox'].includes(field.type)) continue;
    const value = submission.data[field.id];
    for (const opt of Array.isArray(value) ? value : [value]) {
      if (typeof opt !== 'string' || !Object.hasOwn(field.meta.optionQuotas, opt)) continue;
      const limit = field.meta.optionQuotas[opt];
      if (!Number.isFinite(limit) || limit < 0) continue;
      const { count } = db.prepare(`
        SELECT COUNT(*) AS count FROM submissions AS s
        WHERE s.form_id = ? AND s.id != ? AND s.is_encrypted = 0
          AND EXISTS (
            SELECT 1 FROM json_each(s.data_json) AS answer
            JOIN json_each(s.data_json, answer.fullkey) AS choice
            WHERE answer.key = ? AND answer.type IN ('text', 'array')
              AND choice.type = 'text' AND choice.value = ?
          )
      `).get(formId, excludeId, field.id, opt) as { count: number };
      if (count >= limit) return `选项「${opt}」名额已满`;
    }
  }
}

function immediateTransaction<T>(work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

router.post('/forms/:id/submissions', (req, res) => {
  const form = findPublicFormRow(String(req.params.id));
  const ip = getClientIp(req);
  const rate = limiter.consume(`${form?.id ?? String(req.params.id)}:${ip}`);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: '提交过于频繁，请稍后再试', retryAfterSec: rate.retryAfterSec });
  }
  if (!form || form.status !== 'published' || !form.published_schema_json) {
    return res.status(404).json({ error: formNotPublished });
  }

  const schema: FormSchema = JSON.parse(form.published_schema_json);
  const settings = schema.settings;
  const closed = collectionError(schema);
  if (closed) return res.status(403).json({ error: closed });
  const body = isPlainObject(req.body) ? req.body : {};
  const password = req.headers['x-form-password'] ?? body.password;
  if (settings?.accessPassword && !matchesSecret(password, settings.accessPassword)) {
    return res.status(403).json({ error: '访问密码错误', code: 'PASSWORD_REQUIRED' });
  }
  if (schema.security?.honeypotEnabled && [body._hp, body.honeypot].some((value) => value != null && value !== '')) {
    return res.status(400).end();
  }

  const isEncrypted = Boolean(body.isEncrypted);
  const encryptedData = isEncrypted && isValidEncryptedEnvelope(body.data) ? body.data : undefined;
  if (schema.security?.e2eeEnabled && !encryptedData) {
    return res.status(400).json({ error: '该表单已启用端到端加密，拒绝明文提交' });
  }
  if (isEncrypted && !schema.security?.e2eeEnabled) {
    return res.status(400).json({ error: '该表单未启用端到端加密' });
  }
  const plaintext = encryptedData ? undefined : validatePlaintext(schema, body.data, res);
  const data = encryptedData ?? plaintext?.data;
  if (!data) return;

  const now = new Date();
  const consentField = plaintext?.consentField;
  const consentAnswer = consentField && plaintext?.data[consentField.id];
  const consent = isPlainObject(consentAnswer) ? consentAnswer : undefined;
  const consentTimestamp = stringValue(consent?.timestamp ?? body.consentTimestamp, 64);
  const retentionDays = schema.security?.retentionDays ?? 0;
  const ipHash = sha256Hex(ip);
  const legacyIpHash = ipHash.slice(0, 16);
  const deviceHash = typeof body.deviceId === 'string' && body.deviceId.trim() ? sha256Hex(body.deviceId.trim()) : null;
  const userAgent = req.get('user-agent')?.slice(0, 512);
  const ua = userAgent ?? '';
  const inferredDevice = /ipad|tablet|android(?!.*mobile)/i.test(ua) ? 'tablet' : /mobile|iphone|android/i.test(ua) ? 'mobile' : 'desktop';
  const deviceType = body.deviceType === 'mobile' || body.deviceType === 'tablet' || body.deviceType === 'desktop'
    ? body.deviceType : inferredDevice;
  const emailAnswer = plaintext?.fields.filter((field) => field.type === 'email')
    .map((field) => plaintext.data[field.id]).find((value) => typeof value === 'string' && emailPattern.test(value));
  const email = stringValue(body.respondentEmail, 320);
  const respondentEmail = (typeof emailAnswer === 'string' ? emailAnswer : email && emailPattern.test(email) ? email : null)?.toLowerCase() ?? null;
  const editToken = crypto.randomBytes(16).toString('base64url');
  const record: SubmissionRecord = {
    id: 'sub_' + crypto.randomUUID(),
    formId: form.id,
    formVersion: form.published_version || schema.version,
    isEncrypted,
    data,
    meta: {
      consentTimestamp: consentField
        ? (consentTimestamp && Number.isFinite(Date.parse(consentTimestamp)) ? consentTimestamp : now.toISOString())
        : isEncrypted ? consentTimestamp : undefined,
      policyVersion: consentField ? consentField.meta?.policyVersion ?? stringValue(consent?.policyVersion ?? body.policyVersion, 128)
        : isEncrypted ? stringValue(body.policyVersion, 128) : undefined,
      ipHash,
      userAgent,
      durationMs: typeof body.durationMs === 'number' && Number.isFinite(body.durationMs) && body.durationMs >= 0
        ? Math.min(Math.round(body.durationMs), 86_400_000) : undefined,
      retentionUntil: retentionDays > 0 ? new Date(now.getTime() + retentionDays * 86_400_000).toISOString() : null,
      utmSource: stringValue(body.utmSource, 120),
      utmMedium: stringValue(body.utmMedium, 120),
      utmCampaign: stringValue(body.utmCampaign, 200),
      referrer: stringValue(body.referrer, 2048),
      deviceType,
    },
    paymentStatus: plaintext?.fields.some((field) => field.type === 'payment' && demoToken(plaintext.data[field.id]))
      ? 'demo' : 'none',
    respondentEmail,
    status: 'new',
    notes: '',
    receiptCode: generateReceiptCode(),
    createdAt: now.toISOString(),
  };

  const rejection = immediateTransaction(() => {
    if (settings?.maxSubmissions && settings.maxSubmissions > 0) {
      const { count } = db.prepare('SELECT COUNT(*) AS count FROM submissions WHERE form_id = ?').get(form.id) as { count: number };
      if (count >= settings.maxSubmissions) return { status: 403, error: '该表单提交名额已满' };
    }
    const ipMatch = "json_extract(meta_json, '$.ipHash') IN (?, ?)";
    const duplicate = settings?.limitOnePerUser === 'email' && respondentEmail
      ? db.prepare('SELECT 1 FROM submissions WHERE form_id = ? AND LOWER(respondent_email) = ? LIMIT 1').get(form.id, respondentEmail)
      : settings?.limitOnePerUser === 'device' && deviceHash
        ? db.prepare(`SELECT 1 FROM submissions WHERE form_id = ? AND (device_hash = ? OR (device_hash IS NULL AND ${ipMatch})) LIMIT 1`)
          .get(form.id, deviceHash, ipHash, legacyIpHash)
        : settings?.limitOnePerUser === 'ip' || settings?.limitOnePerUser === 'device'
          ? db.prepare(`SELECT 1 FROM submissions WHERE form_id = ? AND ${ipMatch} LIMIT 1`).get(form.id, ipHash, legacyIpHash)
          : undefined;
    if (duplicate) return { status: 409, error: duplicateMessage };
    const quota = plaintext && quotaError(form.id, plaintext);
    if (quota) return { status: 409, error: quota };

    db.prepare(`
      INSERT INTO submissions (id, form_id, form_version, is_encrypted, data_json, meta_json, payment_status,
        respondent_email, device_hash, receipt_code, edit_token_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(record.id, record.formId, record.formVersion, isEncrypted ? 1 : 0, JSON.stringify(data), JSON.stringify(record.meta),
      record.paymentStatus, respondentEmail, deviceHash, record.receiptCode!, sha256Hex(editToken), record.createdAt);
    enqueueSubmissionOutbox(schema, record);
  });
  if (rejection) return res.status(rejection.status).json({ error: rejection.error });
  void processOutboxBatch();
  res.setHeader('Cache-Control', 'no-store');
  return res.status(201).json({ ...record, editToken });
});

function getReceiptSubmission(req: Request<{ id: string; subId: string }>, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const form = findPublicFormRow(String(req.params.id));
  const row = form && getSubmission(form.id, String(req.params.subId));
  const token = req.query.token;
  const expected = row?.edit_token_hash && Buffer.from(row.edit_token_hash, 'hex');
  if (!form || !row || typeof token !== 'string' || !expected || expected.length !== 32 ||
    !crypto.timingSafeEqual(Buffer.from(sha256Hex(token), 'hex'), expected)) {
    res.status(404).json({ error: '提交记录不存在或链接无效' });
    return;
  }
  return { form, row };
}

function publicReceipt(row: SubmissionRow) {
  const { notes: _notes, ...record } = toSubmissionRecord(row);
  return record;
}

router.get('/public/forms/:id/submissions/:subId', (req, res) => {
  const entry = getReceiptSubmission(req, res);
  if (entry) res.json(publicReceipt(entry.row));
});

router.put('/public/forms/:id/submissions/:subId', (req, res) => {
  const entry = getReceiptSubmission(req, res);
  if (!entry) return;
  const { form, row } = entry;
  if (form.status !== 'published' || !form.published_schema_json) return res.status(404).json({ error: formNotPublished });
  const schema: FormSchema = JSON.parse(form.published_schema_json);
  const closed = collectionError(schema);
  if (closed) return res.status(403).json({ error: closed });
  if (row.is_encrypted || schema.security?.e2eeEnabled) return res.status(403).json({ error: '加密提交仅支持查看' });
  const submission = validatePlaintext(schema, req.body?.data, res);
  if (!submission) return;
  const rejection = immediateTransaction(() => {
    const quota = quotaError(form.id, submission, row.id);
    if (quota) return quota;
    row.data_json = JSON.stringify(submission.data);
    db.prepare('UPDATE submissions SET data_json = ? WHERE form_id = ? AND id = ?').run(row.data_json, form.id, row.id);
  });
  if (rejection) return res.status(409).json({ error: rejection });
  return res.json(publicReceipt(row));
});

function ownedForm(req: Request, res: Response) {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) res.status(404).json({ error: '表单不存在' });
  return form;
}

function positiveInt(value: unknown, fallback: number, max: number) {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

router.get('/forms/:id/submissions', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  if (req.query.paged !== '1') {
    const rows = db.prepare('SELECT * FROM submissions WHERE form_id = ? ORDER BY created_at DESC, id DESC LIMIT 1000')
      .all(form.id) as unknown as SubmissionRow[];
    return res.json(rows.map(toSubmissionRecord));
  }

  const page = positiveInt(req.query.page, 1, Math.floor(Number.MAX_SAFE_INTEGER / 200));
  const pageSize = positiveInt(req.query.pageSize, 25, 200);
  const conditions = ['form_id = ?'];
  const args: SQLInputValue[] = [form.id];
  if (statuses.has(req.query.status as SubmissionStatus)) {
    conditions.push('status = ?');
    args.push(req.query.status as string);
  }
  const query = stringValue(req.query.q, 500);
  if (query) {
    const pattern = '%' + query.replace(/[\\%_]/g, '\\$&') + '%';
    conditions.push("(respondent_email LIKE ? ESCAPE '\\' OR receipt_code LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\' OR data_json LIKE ? ESCAPE '\\')");
    args.push(pattern, pattern, pattern, pattern);
  }
  for (const key of ['from', 'to'] as const) {
    const raw = req.query[key];
    if (typeof raw !== 'string') continue;
    const date = Date.parse(raw);
    if (!Number.isFinite(date)) return res.status(400).json({ error: '日期筛选格式无效' });
    const endOfDay = key === 'to' && /^\d{4}-\d{2}-\d{2}$/.test(raw);
    conditions.push(key === 'from' ? 'created_at >= ?' : endOfDay ? 'created_at < ?' : 'created_at <= ?');
    args.push(new Date(date + (endOfDay ? 86_400_000 : 0)).toISOString());
  }
  const where = conditions.join(' AND ');
  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM submissions WHERE ${where}`).get(...args) as { total: number };
  const rows = db.prepare(`SELECT * FROM submissions WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...args, pageSize, (page - 1) * pageSize) as unknown as SubmissionRow[];
  const schema: FormSchema = JSON.parse(form.schema_json);
  const response: PaginatedSubmissionsResponse = {
    items: rows.map(toSubmissionRecord), total, page, pageSize, archivedFields: schema.archivedFields ?? [],
  };
  return res.json(response);
});

router.patch('/forms/:id/submissions/:subId', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  const row = getSubmission(form.id, String(req.params.subId));
  if (!row) return res.status(404).json({ error: '提交记录不存在' });
  const { status, notes, data } = req.body ?? {};
  if (status !== undefined && !statuses.has(status)) return res.status(400).json({ error: '无效的提交状态' });
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 2000)) {
    return res.status(400).json({ error: '备注不能超过 2000 字' });
  }
  if (data !== undefined && (row.is_encrypted ? !isValidEncryptedEnvelope(data) : !isPlainObject(data))) {
    return res.status(400).json({ error: '无效的提交数据' });
  }
  row.status = status ?? row.status;
  row.notes = notes ?? row.notes;
  if (data !== undefined) row.data_json = JSON.stringify(data);
  db.prepare('UPDATE submissions SET status = ?, notes = ?, data_json = ? WHERE form_id = ? AND id = ?')
    .run(row.status, row.notes, row.data_json, form.id, row.id);
  return res.json(toSubmissionRecord(row));
});

function deleteSubmissions(formId: string, ids: string[]): number {
  const remove = db.prepare('DELETE FROM submissions WHERE form_id = ? AND id = ?');
  const removeLogs = db.prepare('DELETE FROM delivery_logs WHERE form_id = ? AND submission_id = ?');
  const removeEvents = db.prepare('DELETE FROM outbox_events WHERE form_id = ? AND submission_id = ?');
  let deleted = 0;
  for (const id of ids) {
    const result = remove.run(formId, id);
    if (!result.changes) continue;
    deleted += 1;
    removeLogs.run(formId, id);
    removeEvents.run(formId, id);
  }
  return deleted;
}

router.delete('/forms/:id/submissions/:subId', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  immediateTransaction(() => deleteSubmissions(form.id, [String(req.params.subId)]));
  return res.json({ ok: true });
});

router.post('/forms/:id/submissions/bulk-delete', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length > 500 || ids.some((id) => typeof id !== 'string' || !id.trim())) {
    return res.status(400).json({ error: '请提供最多 500 个提交记录 ID' });
  }
  const deletedCount = immediateTransaction(() => deleteSubmissions(form.id, ids));
  return res.json({ ok: true, deletedCount });
});

const dsarMatch = 'form_id = ? AND (LOWER(respondent_email) = LOWER(?) OR id = ? OR UPPER(receipt_code) = UPPER(?))';

router.get('/forms/:id/dsar', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  const query = stringValue(req.query.query, 500);
  if (!query) return res.status(400).json({ error: '请输入邮箱、提交 ID 或回执编号' });
  const rows = db.prepare(`SELECT * FROM submissions WHERE ${dsarMatch}`).all(form.id, query, query, query) as unknown as SubmissionRow[];
  return res.json({ exportedAt: new Date().toISOString(), query, count: rows.length, records: rows.map(publicReceipt) });
});

router.delete('/forms/:id/dsar', requireAuth, (req, res) => {
  const form = ownedForm(req, res);
  if (!form) return;
  const query = stringValue(req.query.query, 500);
  if (!query) return res.status(400).json({ error: '请输入邮箱、提交 ID 或回执编号' });
  const deletedCount = immediateTransaction(() => {
    const rows = db.prepare(`SELECT id FROM submissions WHERE ${dsarMatch}`).all(form.id, query, query, query) as Array<{ id: string }>;
    return deleteSubmissions(form.id, rows.map((row) => row.id));
  });
  return res.json({ ok: true, deletedCount });
});

export default router;

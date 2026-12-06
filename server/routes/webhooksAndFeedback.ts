import { Router } from 'express';
import { db } from '../db.ts';
import { dispatchWebhook, listOutboxEvents, replayDelivery, retryOutboxEvent } from '../outbox.ts';
import { getClientIp, TokenBucketLimiter } from '../ratelimit.ts';
import { assertSafeExternalUrl, findPublicFormRow, getOwnedFormRow, optionalAuth, requireAuth } from '../security.ts';
import type { DeliveryLog, FeedbackRecord } from '../../src/shared/schema.ts';

const router = Router();
const feedbackLimiter = new TokenBucketLimiter(6, 0.1);

router.post('/forms/:id/webhooks/test', requireAuth, async (req, res) => {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  const { url, secret, headers } = req.body ?? {};
  if (typeof url !== 'string' || !url.trim()) return res.status(400).json({ error: '请输入 Webhook URL' });
  if (headers !== undefined && (!headers || typeof headers !== 'object' || Array.isArray(headers) ||
    Object.values(headers).some((value) => typeof value !== 'string'))) {
    return res.status(400).json({ error: '无效的 Webhook 请求头' });
  }
  const start = Date.now();
  try {
    await assertSafeExternalUrl(url);
    const result = await dispatchWebhook(
      { id: 'test', name: 'Test Ping', url, secret: typeof secret === 'string' ? secret : '', enabled: true, headers: headers ?? {} },
      'form.webhook_test',
      { event: 'form.webhook_test', timestamp: new Date().toISOString(), data: { formId: form.id, message: 'FormCraft live webhook ping' } },
    );
    return res.json({ ...result, latencyMs: Date.now() - start });
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : '无效的 Webhook URL' });
  }
});

router.get('/forms/:id/deliveries', requireAuth, (req, res) => {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  const rows = db.prepare('SELECT * FROM delivery_logs WHERE form_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(form.id) as Array<{
    id: string; form_id: string; submission_id: string; connector: DeliveryLog['connector']; target: string;
    status_code: number; success: number; response_body: string; signature: string | null; created_at: string;
  }>;
  const logs: DeliveryLog[] = rows.map((row) => ({
    id: row.id,
    formId: row.form_id,
    submissionId: row.submission_id,
    connector: row.connector,
    target: row.target,
    statusCode: row.status_code,
    success: row.success === 1,
    responseBody: row.response_body,
    signature: row.signature,
    createdAt: row.created_at,
  }));
  return res.json(logs);
});

router.post('/deliveries/:logId/replay', requireAuth, async (req, res) => {
  try {
    const result = await replayDelivery(String(req.params.logId), req.auth!.workspaceId);
    if (!result) return res.status(404).json({ error: '投递记录不存在或无法重放' });
    return res.json(result);
  } catch (error) {
    return res.status(400).json({ error: error instanceof Error ? error.message : '投递重放失败' });
  }
});

router.get('/forms/:id/outbox', requireAuth, (req, res) => {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  return res.json(listOutboxEvents(form.id));
});

router.post('/outbox/:eventId/retry', requireAuth, (req, res) => {
  if (!retryOutboxEvent(String(req.params.eventId), req.auth!.workspaceId)) {
    return res.status(404).json({ error: '未找到可重试的投递任务' });
  }
  return res.json({ ok: true });
});

router.post('/feedback', optionalAuth, (req, res) => {
  const rate = feedbackLimiter.consume(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: '反馈提交过于频繁，请稍后再试', retryAfterSec: rate.retryAfterSec });
  }
  const { formId, rating, comment, context } = req.body ?? {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: '评分须为 1 到 5 的整数' });
  }
  const form = typeof formId === 'string' && formId.length <= 160 ? findPublicFormRow(formId) : undefined;
  const workspaceId = req.auth?.workspaceId ?? form?.workspace_id ?? 'ws_legacy';
  const contextJson = context && typeof context === 'object' && !Array.isArray(context) ? JSON.stringify(context) : '{}';
  db.prepare(`
    INSERT INTO feedback (workspace_id, form_id, rating, comment, context_json, created_at) VALUES (?, ?, ?, ?, ?, ?)
  `).run(workspaceId, form?.id ?? null, rating,
    typeof comment === 'string' ? comment.trim().slice(0, 4000) : '', contextJson.length <= 16_000 ? contextJson : '{}',
    new Date().toISOString());
  return res.status(201).json({ ok: true });
});

router.get('/feedback', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM feedback WHERE workspace_id = ? ORDER BY created_at DESC, id DESC LIMIT 100')
    .all(req.auth!.workspaceId) as Array<{
    id: number; form_id: string | null; rating: number; comment: string; context_json: string; created_at: string;
  }>;
  const feedback: FeedbackRecord[] = rows.map((row) => ({
    id: row.id,
    formId: row.form_id,
    rating: row.rating,
    comment: row.comment,
    context: JSON.parse(row.context_json),
    createdAt: row.created_at,
  }));
  return res.json(feedback);
});

export default router;

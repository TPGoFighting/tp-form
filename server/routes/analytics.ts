import { Router } from 'express';
import { db } from '../db.ts';
import { getClientIp, TokenBucketLimiter } from '../ratelimit.ts';
import { findPublicFormRow, getOwnedFormRow, requireAuth } from '../security.ts';
import type { AnalyticsSummary, FormSchema } from '../../src/shared/schema.ts';

const router = Router();
const limiter = new TokenBucketLimiter(60, 2);
const eventTypes = new Set(['view', 'start', 'step_view', 'card_view', 'field_blur', 'validation_error', 'submit']);
const dayMs = 86_400_000;

function textParam(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) || null : null;
}

router.post('/analytics', (req, res) => {
  const rate = limiter.consume(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: '请求过于频繁，请稍后再试', retryAfterSec: rate.retryAfterSec });
  }
  const events = Array.isArray(req.body) ? req.body : [req.body];
  if (events.length > 30) return res.status(400).json({ error: '每批最多接收 30 条事件' });
  const validated = events.map((event) => ({
    formId: textParam(event?.formId, 160),
    type: textParam(event?.eventType ?? event?.event_type, 32),
    session: textParam(event?.sessionId, 160) ?? 'anon',
    page: textParam(event?.pageId, 160),
    field: textParam(event?.fieldId, 160),
    duration: typeof event?.durationMs === 'number' && Number.isFinite(event.durationMs) &&
      event.durationMs >= 0 && event.durationMs <= dayMs ? Math.round(event.durationMs) : null,
    source: textParam(event?.utmSource, 120),
    medium: textParam(event?.utmMedium, 120),
    campaign: textParam(event?.utmCampaign, 200),
    referrer: textParam(event?.referrer, 2048),
    device: (['mobile', 'tablet', 'desktop'] as const).find((device) => event?.deviceType === device) ?? null,
  }));
  if (validated.some((event) => !event.formId || !event.type || !eventTypes.has(event.type))) {
    return res.status(400).json({ error: '无效的分析事件' });
  }

  const knownForms = new Map<string, string | null>();
  const insert = db.prepare(`
    INSERT INTO analytics_events (form_id, session_id, event_type, page_id, field_id, duration_ms,
      utm_source, utm_medium, utm_campaign, referrer, device_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const now = new Date().toISOString();
  db.exec('BEGIN');
  try {
    for (const event of validated) {
      const key = event.formId!;
      if (!knownForms.has(key)) {
        const form = findPublicFormRow(key);
        knownForms.set(key, form?.status === 'published' && form.published_schema_json ? form.id : null);
      }
      const formId = knownForms.get(key);
      if (!formId) continue;
      insert.run(formId, event.session, event.type, event.page, event.field, event.duration,
        event.source, event.medium, event.campaign, event.referrer, event.device, now);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return res.status(202).json({ ok: true });
});

function pagesAffectedByJumps(schema: FormSchema) {
  const pagePositions = new Map(schema.pages.map((page, index) => [page.id, index]));
  const fieldPositions = new Map(schema.pages.flatMap((page, index) => page.fields.map((field) => [field.id, index] as const)));
  const affected = new Set<string>();
  for (const rule of schema.logicRules ?? []) {
    const source = fieldPositions.get(rule.conditions[0]?.fieldId);
    if (!rule.enabled || source === undefined) continue;
    for (const action of rule.actions) {
      const target = action.type === 'jump_submit' ? schema.pages.length
        : action.type === 'jump_page' ? pagePositions.get(action.targetId) : undefined;
      if (target === undefined) continue;
      if (action.type === 'jump_page') affected.add(action.targetId);
      for (let index = source + 1; index < target; index++) affected.add(schema.pages[index].id);
    }
  }
  return affected;
}

function dropOff(previous: number, current: number) {
  return previous > 0 ? Math.max(0, Math.round((1 - current / previous) * 100)) : 0;
}

router.get('/forms/:id/analytics', requireAuth, (req, res) => {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  const schema: FormSchema = JSON.parse(form.published_schema_json ?? form.schema_json);
  const range = req.query.range;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 14;
  const today = new Date().setUTCHours(0, 0, 0, 0);
  const trendStart = today - (days - 1) * dayMs;
  const trendCutoff = new Date(trendStart).toISOString();
  const cutoff = new Date(Date.now() - days * dayMs).toISOString();
  const bounded = range === '7d' || range === '30d';
  const where = bounded ? 'form_id = ? AND created_at >= ?' : 'form_id = ?';
  const args = bounded ? [form.id, cutoff] : [form.id];

  const traffic = db.prepare(`
    SELECT COUNT(DISTINCT CASE WHEN event_type = 'view' THEN session_id END) AS views,
           COUNT(DISTINCT CASE WHEN event_type = 'start' THEN session_id END) AS starts,
           AVG(CASE WHEN event_type = 'submit' AND duration_ms > 0 THEN duration_ms END) AS duration
    FROM analytics_events WHERE ${where} AND event_type IN ('view', 'start', 'submit')
  `).get(...args) as { views: number; starts: number; duration: number | null };
  const submitted = db.prepare(`
    SELECT COUNT(*) AS count,
      AVG(CASE WHEN json_type(meta_json, '$.durationMs') IN ('integer', 'real') AND json_extract(meta_json, '$.durationMs') > 0
           THEN json_extract(meta_json, '$.durationMs') END) AS duration
    FROM submissions WHERE ${where}
  `).get(...args) as { count: number; duration: number | null };
  const { starts } = traffic;
  const completions = submitted.count;
  const views = traffic.views || completions;
  const completionRate = views ? Math.min(100, Math.round(completions / views * 100)) : 0;
  const avgDurationMs = Math.round(submitted.duration ?? (completions ? traffic.duration : null) ?? 0);

  const funnelEvents = db.prepare(`
    SELECT event_type, CASE WHEN event_type = 'step_view' THEN page_id ELSE field_id END AS target,
      COUNT(DISTINCT session_id) AS views
    FROM analytics_events WHERE ${where} AND event_type IN ('step_view', 'card_view')
    GROUP BY event_type, target
  `).all(...args) as Array<{ event_type: string; target: string | null; views: number }>;
  const stepViews = new Map(funnelEvents.filter((row) => row.event_type === 'step_view').map((row) => [row.target, row.views]));
  const cardViews = new Map(funnelEvents.filter((row) => row.event_type === 'card_view').map((row) => [row.target, row.views]));
  const affected = pagesAffectedByJumps(schema);
  const hasStepTelemetry = stepViews.size > 0;
  const stepFunnel = schema.pages.map((page, index) => {
    const count = stepViews.get(page.id) ?? 0;
    const previousPage = schema.pages[index - 1];
    const previous = previousPage ? stepViews.get(previousPage.id) ?? 0 : traffic.views;
    const skippedByLogic = affected.has(page.id);
    const suppressDropOff = !hasStepTelemetry || skippedByLogic || Boolean(previousPage && affected.has(previousPage.id));
    return {
      pageId: page.id, pageTitle: page.title, views: count,
      dropOffRate: suppressDropOff ? 0 : dropOff(previous, count),
      ...(skippedByLogic && { skippedByLogic }),
    };
  });
  const fields = schema.pages.flatMap((page) => page.fields)
    .filter((field) => !['heading', 'paragraph', 'divider', 'hidden'].includes(field.type));
  const cardFunnel = schema.displayMode === 'card' ? fields.map((field, index) => {
    const count = cardViews.get(field.id) ?? 0;
    const previous = index > 0 ? cardViews.get(fields[index - 1].id) ?? 0 : traffic.views;
    return { fieldId: field.id, label: field.label, views: count, dropOffRate: dropOff(previous, count) };
  }) : undefined;

  const fieldEvents = db.prepare(`
    SELECT field_id, AVG(CASE WHEN event_type = 'field_blur' THEN duration_ms END) AS duration,
      COUNT(CASE WHEN event_type = 'validation_error' THEN 1 END) AS errors,
      COUNT(DISTINCT CASE WHEN event_type = 'validation_error' THEN session_id END) AS error_sessions,
      COUNT(DISTINCT session_id) AS sessions
    FROM analytics_events WHERE ${where} AND field_id IS NOT NULL
      AND event_type IN ('field_blur', 'validation_error', 'card_view')
    GROUP BY field_id
  `).all(...args) as Array<{ field_id: string; duration: number | null; errors: number; error_sessions: number; sessions: number }>;
  const byField = new Map(fieldEvents.map((row) => [row.field_id, row]));
  const insights: AnalyticsSummary['insights'] = [];
  const fieldStats = fields.map((field) => {
    const stats = byField.get(field.id);
    if (stats && (stats.errors >= 3 || (stats.error_sessions >= 2 && stats.error_sessions / stats.sessions >= 0.2))) {
      insights.push({ severity: 'warn', message: `字段「${field.label}」累计触发 ${stats.errors} 次校验失败，建议优化填写提示。` });
    }
    return { fieldId: field.id, label: field.label, avgDurationMs: Math.round(stats?.duration ?? 0), errorCount: stats?.errors ?? 0 };
  });
  for (const step of stepFunnel) {
    if (!step.skippedByLogic && step.dropOffRate >= 30) {
      insights.push({ severity: 'warn', message: `步骤「${step.pageTitle}」流失率达 ${step.dropOffRate}%，建议精简本页字段数量。` });
    }
  }
  if (!insights.length) insights.push({ severity: 'info', message: '当前未检测到明显的步骤流失或重复校验错误。' });

  const trendRows = db.prepare(`
    SELECT day, SUM(views) AS views, SUM(completions) AS completions FROM (
      SELECT substr(created_at, 1, 10) AS day, COUNT(DISTINCT session_id) AS views, 0 AS completions
      FROM analytics_events WHERE form_id = ? AND created_at >= ? AND event_type = 'view' GROUP BY day
      UNION ALL
      SELECT substr(created_at, 1, 10) AS day, 0 AS views, COUNT(*) AS completions
      FROM submissions WHERE form_id = ? AND created_at >= ? GROUP BY day
    ) GROUP BY day
  `).all(form.id, trendCutoff, form.id, trendCutoff) as Array<{ day: string; views: number; completions: number }>;
  const byDay = new Map(trendRows.map((row) => [row.day, row]));
  const dailyTrend = Array.from({ length: days }, (_, index) => {
    const date = new Date(trendStart + index * dayMs).toISOString().slice(0, 10);
    const row = byDay.get(date);
    return { date, views: row?.views ?? 0, completions: row?.completions ?? 0 };
  });

  const sources = db.prepare(`
    SELECT source, SUM(views) AS views, SUM(completions) AS completions FROM (
      SELECT COALESCE(NULLIF(utm_source, ''), 'direct') AS source, COUNT(DISTINCT session_id) AS views, 0 AS completions
      FROM analytics_events WHERE ${where} AND event_type = 'view' GROUP BY source
      UNION ALL
      SELECT COALESCE(NULLIF(json_extract(meta_json, '$.utmSource'), ''), 'direct') AS source, 0 AS views, COUNT(*) AS completions
      FROM submissions WHERE ${where} GROUP BY source
    ) GROUP BY source ORDER BY views DESC, completions DESC, source
  `).all(...args, ...args) as AnalyticsSummary['sources'];
  const devices = db.prepare(`
    SELECT device_type AS device, COUNT(DISTINCT session_id) AS count FROM analytics_events
    WHERE ${where} AND event_type = 'view' AND device_type IN ('mobile', 'tablet', 'desktop')
    GROUP BY device_type ORDER BY count DESC, device_type
  `).all(...args) as AnalyticsSummary['devices'];

  const numericFields = fields.filter((field) => ['number', 'rating', 'nps'].includes(field.type));
  type NumericRow = NonNullable<AnalyticsSummary['numericStats']>[number];
  const numbers = numericFields.length ? db.prepare(`
    SELECT answer.key AS fieldId, COUNT(*) AS count, SUM(1.0 * answer.atom) AS sum,
      AVG(answer.atom) AS avg, MIN(answer.atom) AS min, MAX(answer.atom) AS max
    FROM (SELECT data_json FROM submissions WHERE ${where} AND is_encrypted = 0) AS s, json_each(s.data_json) AS answer
    WHERE answer.type IN ('integer', 'real') AND answer.key IN (SELECT value FROM json_each(?))
    GROUP BY answer.key
  `).all(...args, JSON.stringify(numericFields.map((field) => field.id))) as Array<Omit<NumericRow, 'label'>> : [];
  const numericStats = numbers.map((row) => ({ ...row, label: numericFields.find((field) => field.id === row.fieldId)!.label }));

  const paymentFields = fields.filter((field) => field.type === 'payment');
  const revenue = paymentFields.length ? db.prepare(`
    SELECT SUM(CASE WHEN json_type(answer.value, '$.amount') IN ('integer', 'real')
           AND json_extract(answer.value, '$.amount') >= 0
           AND lower(substr(COALESCE(json_extract(answer.value, '$.intentId'), ''), 1, 8)) != 'pi_demo_'
           THEN json_extract(answer.value, '$.amount') ELSE 0 END) AS total
    FROM (SELECT data_json FROM submissions WHERE ${where} AND is_encrypted = 0 AND payment_status = 'paid') AS s,
      json_each(s.data_json) AS answer
    WHERE answer.type = 'object' AND answer.key IN (SELECT value FROM json_each(?))
  `).get(...args, JSON.stringify(paymentFields.map((field) => field.id))) as { total: number | null } : null;

  const summary: AnalyticsSummary = {
    views, starts, completions, completionRate, avgDurationMs, stepFunnel, cardFunnel, fieldStats,
    dailyTrend, sources, devices, numericStats, revenueTotal: revenue?.total ?? 0, insights,
  };
  return res.json(summary);
});

export default router;

import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  generateFormFromPrompt,
  getAiProviderStatus,
  streamFormFromPrompt,
  type GenerateFormInput,
} from '../aiGenerator.ts';
import {
  AntigravityBusyError,
  getDefaultAgyModel,
  isAntigravityAvailable,
  runAntigravityStream,
} from '../antigravityCli.ts';
import { db } from '../db.ts';
import { TokenBucketLimiter } from '../ratelimit.ts';
import { getOwnedFormRow, requireAuth } from '../security.ts';
import type { AiSubmissionInsights, FormSchema } from '../../src/shared/schema.ts';

const router = Router();
const limiter = new TokenBucketLimiter(6, 0.1);

function limitAi(req: Request, res: Response, next: NextFunction) {
  const rate = limiter.consume(req.auth!.userId);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({ error: 'AI 请求过于频繁，请稍后再试', retryAfterSec: rate.retryAfterSec });
    return;
  }
  next();
}

function readGenerationInput(req: Request, res: Response): GenerateFormInput | undefined {
  const body = req.body as GenerateFormInput | undefined;
  if (typeof body?.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 4000) {
    res.status(400).json({ error: '请输入 1 到 4000 字的表单需求' });
    return;
  }
  const history = Array.isArray(body.history) ? body.history.slice(-12)
    .filter((item) => (item?.role === 'user' || item?.role === 'assistant') && typeof item.content === 'string')
    .map(({ role, content }) => ({ role, content: content.trim().slice(0, 2000) })) : [];
  const config = body.llmConfig;
  const llmConfig = config && {
    baseUrl: typeof config.baseUrl === 'string' ? config.baseUrl.trim() : undefined,
    apiKey: typeof config.apiKey === 'string' ? config.apiKey.trim() : undefined,
    model: typeof config.model === 'string' ? config.model.trim() : undefined,
  };
  return { ...body, prompt: body.prompt.trim(), history, llmConfig, model: typeof body.model === 'string' ? body.model : undefined };
}

function abortOnDisconnect(req: Request, res: Response) {
  const controller = new AbortController();
  req.on('close', () => {
    if (!req.complete) controller.abort();
  });
  res.on('close', () => {
    if (!res.writableFinished) controller.abort();
  });
  return controller.signal;
}

router.get('/ai/status', requireAuth, (_req, res) => {
  res.json(getAiProviderStatus());
});

router.post('/ai/generate-form', requireAuth, limitAi, async (req, res) => {
  const input = readGenerationInput(req, res);
  if (!input) return;
  const signal = abortOnDisconnect(req, res);
  try {
    const result = await generateFormFromPrompt(input, signal);
    if (!signal.aborted) res.json(result);
  } catch (error) {
    if (signal.aborted) return;
    if (error instanceof AntigravityBusyError) {
      res.status(503).json({ error: error.message });
    } else {
      console.error('[ai-generate-error]', error instanceof Error ? error.message : String(error));
      res.status(500).json({ error: '表单生成失败，请稍后重试' });
    }
  }
});

router.post('/ai/stream-form', requireAuth, limitAi, async (req, res) => {
  const input = readGenerationInput(req, res);
  if (!input) return;
  const signal = abortOnDisconnect(req, res);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const heartbeat = setInterval(() => {
    if (!res.writableEnded && !signal.aborted) res.write(': keepalive\n\n');
  }, 8000);
  signal.addEventListener('abort', () => clearInterval(heartbeat), { once: true });

  const emit = (event: string, data: Record<string, unknown>) => {
    if (res.writableEnded || signal.aborted) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  try {
    await streamFormFromPrompt(input, emit, signal);
  } catch (err) {
    console.error('[ai-stream-error]', err instanceof Error ? err.message : String(err));
    emit('error', { message: '流式生成失败，请稍后重试' });
  } finally {
    clearInterval(heartbeat);
    if (!res.writableEnded && !signal.aborted) res.end();
  }
});

const topics = [
  { topic: '操作体验', keywords: /操作|流程|页面|界面|导航|使用|体验|\busability\b/i },
  { topic: '速度与稳定性', keywords: /速度|加载|卡顿|闪退|崩溃|缓慢|稳定|性能|\b(?:slow|fast|crash|lag)\b/i },
  { topic: '功能与需求', keywords: /功能|希望|建议|需求|支持|缺少|改进|\b(?:feature|request)\b/i },
  { topic: '价格与性价比', keywords: /价格|费用|收费|套餐|性价比|便宜|太贵|\b(?:price|pricing|cost)\b/i },
  { topic: '服务与沟通', keywords: /客服|服务|反馈|沟通|回复|态度|\b(?:support|service)\b/i },
  { topic: '内容与说明', keywords: /内容|文档|说明|教程|信息|指引|\b(?:content|docs|instructions)\b/i },
  { topic: '交付与安排', keywords: /交付|物流|发货|预约|排期|到达|\b(?:delivery|schedule)\b/i },
];
const negative = /不(?:太|够|是很)?(?:好|满意|方便|清楚|稳定)|失望|卡顿|太慢|太贵|很差|糟糕|难用|麻烦|闪退|崩溃|\b(?:bad|slow|broken|poor|frustrating)\b/i;
const positive = /很(?:好|快|满意|方便)|满意|喜欢|方便|流畅|清楚|直观|易用|好用|不错|\b(?:great|good|helpful|love|easy)\b/i;

function analyzeSubmissions(schema: FormSchema, samples: Record<string, unknown>[]): AiSubmissionInsights {
  const highlights: string[] = [];
  const anomalies: string[] = [];
  const textFields = new Set<string>();
  const count = samples.length;
  const round = (value: number) => Number(value.toFixed(2));

  for (const field of schema.pages.flatMap((page) => page.fields)) {
    const answers = samples.map((sample) => sample[field.id]);
    if (field.type === 'number' || field.type === 'rating' || field.type === 'nps') {
      const values = answers.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
      if (!values.length) continue;
      if (field.type === 'nps') {
        const valid = values.filter((value) => Number.isInteger(value) && value >= 0 && value <= 10);
        if (valid.length) {
          const promoters = valid.filter((value) => value >= 9).length;
          const detractors = valid.filter((value) => value <= 6).length;
          highlights.push(`「${field.label}」NPS 为 ${Math.round(100 * (promoters - detractors) / valid.length)}（${valid.length} 个有效评分）。`);
        }
        if (valid.length < values.length) anomalies.push(`「${field.label}」有 ${values.length - valid.length} 个评分超出 NPS 规则。`);
        continue;
      }
      const sorted = [...values].sort((a, b) => a - b);
      const average = values.reduce((mean, value) => mean + value / values.length, 0);
      highlights.push(`「${field.label}」平均 ${round(average)}，范围 ${sorted[0]}–${sorted.at(-1)}（${values.length} 条）。`);
      const min = field.type === 'rating' ? 1 : field.validation?.min;
      const max = field.type === 'rating' ? field.meta?.maxRating ?? 5 : field.validation?.max;
      const outOfRange = values.filter((value) => (min !== undefined && value < min) || (max !== undefined && value > max)).length;
      if (outOfRange) anomalies.push(`「${field.label}」有 ${outOfRange} 条数值超出设定范围。`);
      if (sorted.length >= 8 && field.type === 'number') {
        const q1 = sorted[Math.floor((sorted.length - 1) * 0.25)];
        const q3 = sorted[Math.ceil((sorted.length - 1) * 0.75)];
        const iqr = q3 - q1;
        const outliers = values.filter((value) => value < q1 - 1.5 * iqr || value > q3 + 1.5 * iqr).length;
        if (outliers) anomalies.push(`「${field.label}」有 ${outliers} 条数值偏离主要分布。`);
      }
    } else if (field.type === 'radio' || field.type === 'select' || field.type === 'checkbox') {
      const counts = new Map<string, number>();
      const options = new Set(field.options ?? []);
      for (const answer of answers) {
        for (const option of new Set(Array.isArray(answer) ? answer : [answer])) {
          if (typeof option === 'string' && options.has(option)) counts.set(option, (counts.get(option) ?? 0) + 1);
        }
      }
      const mostSelected = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))[0];
      if (mostSelected) highlights.push(`「${field.label}」最常选「${mostSelected[0]}」（${mostSelected[1]} 条）。`);
    } else if (field.type === 'long_text' ||
      (field.type === 'short_text' && /反馈|建议|描述|意见|备注|原因|feedback|comment/i.test(field.label))) {
      textFields.add(field.id);
    }
  }

  const texts = samples.map((sample) => [...textFields].map((id) => sample[id])
    .filter((value): value is string => typeof value === 'string' && !!value.trim())
    .map((value) => value.slice(0, 2000))).filter((answers) => answers.length > 0);
  const themes: AiSubmissionInsights['themes'] = [];
  const unmatched = new Set(texts);
  for (const { topic, keywords } of topics) {
    let count = 0;
    let sentimentScore = 0;
    for (const answers of texts) {
      const matches = answers.flatMap((answer) => answer.split(/[。！？!?；;，,\n]/)).filter((sentence) => keywords.test(sentence));
      if (!matches.length) continue;
      unmatched.delete(answers);
      const hasNegative = matches.some((match) => negative.test(match));
      const hasPositive = matches.some((match) => !negative.test(match) && positive.test(match));
      sentimentScore += Number(hasPositive) - Number(hasNegative);
      count++;
    }
    if (count) themes.push({ topic, count, sentiment: sentimentScore > 0 ? 'positive' : sentimentScore < 0 ? 'negative' : 'neutral' });
  }
  if (unmatched.size) themes.push({ topic: '其他开放反馈', count: unmatched.size, sentiment: 'neutral' });
  themes.sort((a, b) => b.count - a.count);

  return {
    summary: count ? `已分析最近 ${count} 条未加密回复，其中 ${texts.length} 条含开放反馈。` : '当前没有可分析的未加密回复。',
    highlights: highlights.slice(0, 8),
    themes: themes.slice(0, 6),
    anomalies: anomalies.slice(0, 6),
    analyzedCount: count,
    generatedAt: new Date().toISOString(),
    engine: 'deterministic',
  };
}

function scrubPiiSnippet(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[邮箱]')
    .replace(/(?<!\d)(?:\+?\d[\d\s-]{6,15}\d)(?!\d)/g, '[号码]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

function collectOpenTextExcerpts(schema: FormSchema, samples: Record<string, unknown>[]): Array<{ field: string; text: string }> {
  const fields = schema.pages
    .flatMap((page) => page.fields)
    .filter(
      (field) =>
        field.type === 'long_text' ||
        (field.type === 'short_text' &&
          !/姓名|名字|手机|电话|邮箱|微信|qq|学号|工号|地址|身份证|name|phone|email|wechat|address/i.test(field.label))
    );
  const excerpts: Array<{ field: string; text: string }> = [];
  for (const sample of samples) {
    for (const field of fields) {
      const value = sample[field.id];
      if (typeof value !== 'string') continue;
      const cleaned = scrubPiiSnippet(value);
      if (cleaned.length >= 2) {
        excerpts.push({ field: field.label.slice(0, 32), text: cleaned });
        if (excerpts.length >= 40) return excerpts;
      }
    }
  }
  return excerpts;
}

function parseInsightsJson(raw: string, baseline: AiSubmissionInsights, model: string): AiSubmissionInsights {
  const fence = raw.match(/```json\s*([\s\S]*?)```/i);
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  const jsonStr = fence?.[1] ?? (first >= 0 && last > first ? raw.slice(first, last + 1) : '');
  if (!jsonStr) throw new Error('Antigravity 洞察输出缺少 JSON');
  const parsed = JSON.parse(jsonStr) as Partial<AiSubmissionInsights>;
  if (!parsed || typeof parsed !== 'object') throw new Error('Antigravity 洞察 JSON 无效');

  const cleanStrings = (list: unknown, max: number) =>
    Array.isArray(list)
      ? list.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((s) => s.trim().slice(0, 180)).slice(0, max)
      : [];

  const validSentiment = new Set(['positive', 'neutral', 'negative']);
  const themes = Array.isArray(parsed.themes)
    ? parsed.themes
        .filter((t): t is { topic: string; count: number; sentiment: 'positive' | 'neutral' | 'negative' } =>
          Boolean(t && typeof t === 'object' && typeof t.topic === 'string' && t.topic.trim().length > 0)
        )
        .map((t) => ({
          topic: t.topic.trim().slice(0, 32),
          count: typeof t.count === 'number' && Number.isFinite(t.count) ? Math.max(1, Math.round(t.count)) : 1,
          sentiment: (validSentiment.has(t.sentiment) ? t.sentiment : 'neutral') as 'positive' | 'neutral' | 'negative',
        }))
        .slice(0, 6)
    : [];

  const summary = typeof parsed.summary === 'string' && parsed.summary.trim()
    ? parsed.summary.trim().slice(0, 500)
    : baseline.summary;
  const highlights = cleanStrings(parsed.highlights, 8);
  const anomalies = cleanStrings(parsed.anomalies, 6);

  return {
    summary,
    highlights: highlights.length ? highlights : baseline.highlights,
    themes: themes.length ? themes : baseline.themes,
    anomalies: anomalies.length ? anomalies : baseline.anomalies,
    analyzedCount: baseline.analyzedCount,
    generatedAt: new Date().toISOString(),
    engine: 'antigravity',
    model,
  };
}

router.post('/forms/:id/ai-insights', requireAuth, limitAi, async (req, res) => {
  const form = getOwnedFormRow(String(req.params.id), req.auth!.workspaceId);
  if (!form) return res.status(404).json({ error: '表单不存在' });
  const schema: FormSchema = JSON.parse(form.published_schema_json ?? form.schema_json);
  const rows = db.prepare(`
    SELECT data_json FROM submissions WHERE form_id = ? AND is_encrypted = 0 ORDER BY created_at DESC, id DESC LIMIT 100
  `).all(form.id) as Array<{ data_json: string }>;
  const samples = rows.flatMap((row) => {
    try {
      const data = JSON.parse(row.data_json);
      return data && typeof data === 'object' && !Array.isArray(data) ? [data as Record<string, unknown>] : [];
    } catch {
      return [];
    }
  });
  const baseline = analyzeSubmissions(schema, samples);
  if (!samples.length || !isAntigravityAvailable()) {
    return res.json(baseline);
  }

  const signal = abortOnDisconnect(req, res);
  const model = getDefaultAgyModel();
  const excerpts = collectOpenTextExcerpts(schema, samples);
  const prompt = `你是 TP Form 数据洞察分析师。请基于下方已脱敏的表单统计摘要与开放回答样本，输出中文洞察结论。
重要执行约束：严禁调用任何工具、不要读写文件或执行命令；仅输出一个严格 JSON 对象（不要额外 Markdown 说明）：
{
  "summary": "2-3 句核心结论与可执行建议",
  "highlights": ["最多 6 条关键发现，保留准确数字"],
  "themes": [{ "topic": "主题名", "count": 1, "sentiment": "positive|neutral|negative" }],
  "anomalies": ["如有异常或需跟进项则列出，否则空数组"]
}

【输入数据】
${JSON.stringify({
  title: schema.title,
  analyzedCount: samples.length,
  statsHighlights: baseline.highlights,
  statsAnomalies: baseline.anomalies,
  baselineThemes: baseline.themes,
  openTextExcerpts: excerpts,
})}`;

  try {
    const agy = await runAntigravityStream({
      prompt,
      model,
      timeoutSeconds: 40,
      signal,
    });
    if (signal.aborted) return;
    return res.json(parseInsightsJson(agy.text, baseline, agy.model));
  } catch (err) {
    if (signal.aborted) return;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ai-insights-fallback] form=${form.id} model=${model} err=${msg.slice(0, 200)}`);
    return res.json({ ...baseline, engine: 'deterministic-fallback' });
  }
});

export default router;

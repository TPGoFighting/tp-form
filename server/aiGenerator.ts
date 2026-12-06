import crypto from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import {
  ANTIGRAVITY_MODELS,
  AntigravityBusyError,
  describeAgyFailure,
  getDefaultAgyModel,
  getQueueDepth,
  isAntigravityAvailable,
  isAntigravityModelId,
  runAntigravityStream,
} from './antigravityCli.ts';
import { applyAiPatchOps, normalizeAiCover, normalizeAiField, normalizeAiSettings, uniqueAiId, VALID_FIELD_TYPES } from '../src/shared/aiPatch.ts';
import type { AiPatchOp } from '../src/shared/aiPatch.ts';
import { detectLogicCycles } from '../src/shared/logicEngine.ts';
import { THEME_PRESETS } from '../src/shared/templates.ts';
import type {
  FieldType,
  FormField,
  FormPage,
  FormSchema,
  LogicRule,
  ThemeConfig,
} from '../src/shared/schema.ts';

export interface AiChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmConfig {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface GenerateFormInput {
  prompt: string;
  mode?: 'new' | 'refine' | 'inline' | 'auto';
  insertAt?: { pageId: string; index: number };
  currentSchema?: FormSchema | null;
  history?: AiChatHistoryItem[];
  llmConfig?: LlmConfig;
  model?: string;
}

export interface GenerateFormResult {
  reply: string;
  schema: FormSchema;
  engine: 'antigravity' | 'llm' | 'tokenpool' | 'architect' | 'architect-fallback';
  model?: string;
  highlights: string[];
  changedFieldIds?: string[];
  patchSummary?: string[];
}

export interface AiModelOption {
  id: string;
  label: string;
  provider: 'antigravity' | 'tokenpool' | 'fallback' | 'local';
}

export interface AiProviderStatus {
  antigravityConfigured: boolean;
  tokenpoolConfigured: boolean;
  fallbackLlmConfigured: boolean;
  queueDepth: number;
  defaultModel: string;
  models: AiModelOption[];
}

export type StreamEventName = 'step' | 'token' | 'artifact' | 'done' | 'error';

export type StreamEmitter = (event: StreamEventName, data: Record<string, unknown>) => void;

interface LlmTarget {
  label: string;
  provider: 'tokenpool' | 'fallback' | 'custom';
  baseUrl: string;
  apiKey: string;
  model: string;
  guardBaseUrl?: boolean;
}

export function getAiProviderStatus(): AiProviderStatus {
  const antigravityConfigured = isAntigravityAvailable();
  const tokenpoolConfigured = Boolean(process.env.TOKENPOOL_API_KEY || process.env.TOKENPOOL_SECONDARY_KEY);
  const fallbackLlmConfigured = Boolean(process.env.LLM_FALLBACK_API_KEY && process.env.LLM_FALLBACK_BASE_URL);
  const fallbackModel = process.env.LLM_FALLBACK_MODEL || 'qwen-plus';
  const primaryTpModel = process.env.TOKENPOOL_MODEL || 'claude-sonnet-4-6';

  const models: AiModelOption[] = [];

  if (antigravityConfigured) {
    models.push({ id: 'auto', label: 'AI 助手 · 智能自动', provider: 'antigravity' });
    for (const m of ANTIGRAVITY_MODELS) {
      models.push({ id: m.id, label: m.label, provider: 'antigravity' });
    }
  } else {
    models.push({
      id: 'auto',
      label: 'AI 助手 · 智能自动',
      provider: tokenpoolConfigured ? 'tokenpool' : 'local',
    });
    if (process.env.TOKENPOOL_API_KEY) {
      models.push(
        { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 (TokenPool)', provider: 'tokenpool' },
        { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (TokenPool)', provider: 'tokenpool' },
        { id: 'claude-opus-4-6', label: 'Claude Opus 4.6 (TokenPool)', provider: 'tokenpool' }
      );
    }
    if (process.env.TOKENPOOL_SECONDARY_KEY) {
      models.push(
        { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (TokenPool)', provider: 'tokenpool' },
        { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (TokenPool)', provider: 'tokenpool' }
      );
    }
  }

  if (fallbackLlmConfigured) {
    models.push({ id: fallbackModel, label: `${fallbackModel} (实网 LLM)`, provider: 'fallback' });
  }
  models.push({ id: 'architect', label: 'TP 本地表单建筑师 (零延迟)', provider: 'local' });

  return {
    antigravityConfigured,
    tokenpoolConfigured,
    fallbackLlmConfigured,
    queueDepth: getQueueDepth(),
    defaultModel: antigravityConfigured
      ? getDefaultAgyModel()
      : tokenpoolConfigured
        ? primaryTpModel
        : fallbackLlmConfigured
          ? fallbackModel
          : 'architect',
    models,
  };
}

function resolveLlmTargets(input: GenerateFormInput): LlmTarget[] {
  const targets: LlmTarget[] = [];
  const requestedModel = input.model && input.model !== 'auto' ? input.model : undefined;

  if (requestedModel === 'architect') {
    return targets;
  }

  if (input.llmConfig?.apiKey?.trim() && (!requestedModel || requestedModel === 'custom')) {
    targets.push({
      label: '自定义模型 API',
      provider: 'custom',
      baseUrl: (input.llmConfig.baseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      guardBaseUrl: Boolean(input.llmConfig.baseUrl?.trim()),
      apiKey: input.llmConfig.apiKey.trim(),
      model: input.llmConfig.model?.trim() || 'gpt-4o-mini',
    });
    return targets;
  }

  if (requestedModel === 'custom') {
    return targets;
  }

  const nonAgyRequestedModel = requestedModel && !isAntigravityModelId(requestedModel) ? requestedModel : undefined;

  const fallbackModel = process.env.LLM_FALLBACK_MODEL || 'qwen-plus';
  const fallbackKey = process.env.LLM_FALLBACK_API_KEY?.trim();
  const fallbackBase = process.env.LLM_FALLBACK_BASE_URL?.trim().replace(/\/+$/, '');

  if (requestedModel === fallbackModel && fallbackKey && fallbackBase) {
    targets.push({
      label: `Fallback (${fallbackModel})`,
      provider: 'fallback',
      baseUrl: fallbackBase,
      apiKey: fallbackKey,
      model: fallbackModel,
    });
    return targets;
  }

  if (process.env.TOKENPOOL_API_KEY?.trim()) {
    targets.push({
      label: 'TokenPool',
      provider: 'tokenpool',
      baseUrl: (process.env.TOKENPOOL_BASE_URL || 'http://127.0.0.1:8095/v1').replace(/\/+$/, ''),
      apiKey: process.env.TOKENPOOL_API_KEY.trim(),
      model: nonAgyRequestedModel || process.env.TOKENPOOL_MODEL || 'claude-sonnet-4-6',
    });
  }

  if (process.env.TOKENPOOL_SECONDARY_KEY?.trim()) {
    targets.push({
      label: 'TokenPool Antigravity',
      provider: 'tokenpool',
      baseUrl: (process.env.TOKENPOOL_SECONDARY_URL || 'http://127.0.0.1:8188/v1').replace(/\/+$/, ''),
      apiKey: process.env.TOKENPOOL_SECONDARY_KEY.trim(),
      model:
        nonAgyRequestedModel && nonAgyRequestedModel.startsWith('gemini')
          ? nonAgyRequestedModel
          : process.env.TOKENPOOL_SECONDARY_MODEL || 'gemini-3.8-flash',
    });
  }

  if (fallbackKey && fallbackBase) {
    targets.push({
      label: `实时 LLM 容灾 (${fallbackModel})`,
      provider: 'fallback',
      baseUrl: fallbackBase,
      apiKey: fallbackKey,
      model: fallbackModel,
    });
  }

  if (process.env.AI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()) {
    const key = (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '').trim();
    targets.push({
      label: 'OpenAI API',
      provider: 'fallback',
      baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
      apiKey: key,
      model: requestedModel || process.env.AI_MODEL || 'gpt-4o-mini',
    });
  }

  return targets;
}

// Shared normalization and patch operations both use this allowlist.
for (const type of ['phone', 'url', 'time', 'nps'] as const) VALID_FIELD_TYPES.add(type);

const e2eeSetup = '可在「集成与安全」启用端到端加密并备份私钥。';
const requestsE2ee = (prompt: string) => /端到端|零知识|加密|e2ee/i.test(prompt);

function hasE2eePublicKey(key?: JsonWebKey): boolean {
  return key?.kty === 'RSA' && Boolean(key.n && key.e) && !key.d;
}

function enforceE2eeKey(schema: FormSchema): boolean {
  if (!schema.security.e2eeEnabled || hasE2eePublicKey(schema.security.publicKeyJwk)) return false;
  schema.security = { ...schema.security, e2eeEnabled: false };
  return true;
}

function reportE2eeSetup(reply: string, schema: FormSchema, highlights: string[], requested: boolean) {
  if (requested && !schema.security.e2eeEnabled) {
    if (!highlights.includes(e2eeSetup)) highlights.push(e2eeSetup);
    return reply ? `${reply}\n\n${e2eeSetup}` : e2eeSetup;
  }
  return reply;
}

async function requestLlm(target: LlmTarget, init: RequestInit) {
  if (target.guardBaseUrl) {
    const { assertSafeExternalUrl, safeFetchExternal } = await import('./security.ts');
    const url = await assertSafeExternalUrl(target.baseUrl);
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/chat/completions`;
    return safeFetchExternal(url.href, init);
  }
  return fetch(`${target.baseUrl}/chat/completions`, { ...init, redirect: 'error' });
}

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 6)}`;
}

function makeField(
  type: FieldType,
  label: string,
  opts: Partial<Omit<FormField, 'id' | 'type' | 'label'>> = {}
): FormField {
  return {
    id: uid('f'),
    type,
    label,
    required: opts.required ?? false,
    width: opts.width ?? 'full',
    ...(opts.placeholder !== undefined ? { placeholder: opts.placeholder } : {}),
    ...(opts.options !== undefined ? { options: opts.options } : {}),
    ...(opts.validation !== undefined ? { validation: opts.validation } : {}),
    ...(opts.meta !== undefined ? { meta: opts.meta } : {}),
  };
}

function detectThemeFromPrompt(prompt: string, fallback: ThemeConfig): ThemeConfig {
  if (/暗夜|深色|黑夜|夜间|dark/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'obsidian-night')?.config ?? fallback);
  }
  if (/暖石|手稿|衬线|warm|editorial|serif/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'warm-manuscript')?.config ?? fallback);
  }
  if (/灰阶|建筑|等宽|mono|architect/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'architect-gray')?.config ?? fallback);
  }
  if (/线性|轮廓|极简白/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'linear-contour')?.config ?? fallback);
  }
  if (/黑白|极简/i.test(prompt)) {
    return structuredClone(THEME_PRESETS[0].config);
  }
  return structuredClone(fallback);
}

function extractInlineOptions(segment: string): string[] | undefined {
  const m = segment.match(/[（(]([^（）()]+)[）)]/);
  if (!m) return undefined;
  const parts = m[1]
    .split(/[、,，|/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts : undefined;
}

function parsePriceAndCurrency(prompt: string): { price: number; currency: 'CNY' | 'USD' | 'EUR' } {
  const usdMatch = prompt.match(/\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:美元|USD)/i);
  if (usdMatch) {
    return { price: Number(usdMatch[1] || usdMatch[2]), currency: 'USD' };
  }
  const eurMatch = prompt.match(/€\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:欧元|EUR)/i);
  if (eurMatch) {
    return { price: Number(eurMatch[1] || eurMatch[2]), currency: 'EUR' };
  }
  const cnyMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(?:元|块|CNY|RMB)/i);
  if (cnyMatch) {
    return { price: Number(cnyMatch[1]), currency: 'CNY' };
  }
  return { price: 199, currency: 'CNY' };
}

function extractTitle(prompt: string): string {
  const cleaned = prompt
    .replace(/^(?:请)?(?:帮我|给我|帮忙)?(?:创建|生成|制作|新建|做|设计)(?:一个|一份|款)?/i, '')
    .split(/[，,。.;；\n]/)[0]
    .replace(/(?:分[两二三23]页|多步骤|卡片模式|单题卡片|加上?|需要收集.*|包含.*|并且.*)$/i, '')
    .trim();

  if (cleaned.length >= 2 && cleaned.length <= 32) {
    return cleaned;
  }
  if (/黑客松|hackathon/i.test(prompt)) return 'AI 黑客松参赛报名表';
  if (/峰会|活动|沙龙|大会|meetup/i.test(prompt)) return '活动参会报名表';
  if (/招聘|求职|简历|面试|岗位/i.test(prompt)) return '人才招聘与职位申请表';
  if (/调研|问卷|满意度|nps|体验|反馈/i.test(prompt)) return '产品体验与满意度调研';
  if (/预购|下单|订单|购买|收款|周边|商品/i.test(prompt)) return '商品预订与在线收款单';
  if (/预约|挂号|咨询|排期/i.test(prompt)) return '在线预约与服务登记';
  if (/课程|培训|训练营|工作坊/i.test(prompt)) return '课程报名登记表';
  if (/医疗|健康|隐私|保密|登记/i.test(prompt)) return '隐私信息加密登记表';
  return '智能定制表单';
}

function buildFieldsFromPrompt(prompt: string, useDefaults = true): {
  fields: FormField[];
  extraRules: LogicRule[];
} {
  const fields: FormField[] = [];
  const extraRules: LogicRule[] = [];
  const usedLabels = new Set<string>();

  const pushUnique = (f: FormField) => {
    if (usedLabels.has(f.label)) return;
    usedLabels.add(f.label);
    fields.push(f);
  };

  if (/段落|paragraph/i.test(prompt)) {
    const prose = prompt.match(/(?:段落|paragraph)\s*[：:「“]\s*([^」”\n]+)/i)?.[1];
    pushUnique(makeField('paragraph', prose?.trim() || '在此输入段落正文'));
  }
  if (/分隔线|divider/i.test(prompt)) pushUnique(makeField('divider', '分隔线'));
  if (/隐藏字段|hidden field/i.test(prompt)) {
    const key = prompt.match(/(?:隐藏字段|hidden field)\s*[:：「“]?\s*([a-z_][a-z0-9_-]*)/i)?.[1];
    pushUnique(makeField('hidden', key || '隐藏字段', key ? { meta: { prefillKey: key } } : {}));
  }

  if (/姓名|名字|称呼|联系人|name/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
  }
  if (/邮箱|邮件|email|e-mail/i.test(prompt)) {
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'name@company.com', required: true, width: 'half' }));
  }
  if (/手机|电话|联系方式|phone|mobile|tel/i.test(prompt)) {
    pushUnique(makeField('phone', '联系电话', { placeholder: '请输入手机号', required: true, width: 'half' }));
  }
  if (/微信|wechat/i.test(prompt)) {
    pushUnique(makeField('short_text', '微信号', { placeholder: '用于活动群对接', required: false, width: 'half' }));
  }
  if (/公司|企业|团队|组织|学校|机构|company|team/i.test(prompt)) {
    pushUnique(makeField('short_text', '团队 / 公司', { placeholder: '所属团队或公司名称', required: false, width: 'half' }));
  }
  if (/github|作品集|链接|主页|url|portfolio/i.test(prompt)) {
    pushUnique(makeField('url', 'GitHub / 主页链接', { placeholder: 'https://...', required: false, width: 'full' }));
  }

  const topicMatch = prompt.match(
    /(?:参赛方向|赛道|议题|方向|岗位|职位|部门|类型|票种|套餐|课程|偏好|方式)[：: ]*（[^）]+）|(?:参赛方向|赛道|议题|方向|岗位|职位|部门|类型|票种|套餐|课程|偏好|方式)[：: ]*\([^)]+\)/
  );
  if (topicMatch) {
    const labelRaw = topicMatch[0].split(/[（(：:]/)[0].trim();
    const opts = extractInlineOptions(topicMatch[0]);
    if (opts) {
      pushUnique(makeField('radio', labelRaw || '选择方向', { required: true, width: 'full', options: opts }));
    }
  } else {
    const genericOptMatch = prompt.match(/(单选|多选|下拉|选择)[^，,。.\n]*[（(][^）)]+[）)]/);
    if (genericOptMatch) {
      const opts = extractInlineOptions(genericOptMatch[0]);
      if (opts) {
        const type: FieldType = /多选/.test(genericOptMatch[0])
          ? 'checkbox'
          : /下拉/.test(genericOptMatch[0])
            ? 'select'
            : 'radio';
        pushUnique(makeField(type, '请选择类别', { required: true, width: 'full', options: opts }));
      }
    }
  }

  if (/黑客松|hackathon/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'hacker@team.dev', required: true, width: 'half' }));
    if (!fields.some((f) => f.type === 'radio' || f.type === 'checkbox')) {
      pushUnique(
        makeField('radio', '参赛方向', {
          required: true,
          width: 'full',
          options: ['Agent 智能体', '多模态应用', '基础设施与开发工具'],
        })
      );
    }
    pushUnique(makeField('short_text', '团队名称', { placeholder: '个人参赛可填 Solo', required: false, width: 'half' }));
  } else if (/招聘|求职|面试|职位/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入真实姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'candidate@mail.com', required: true, width: 'half' }));
    pushUnique(
      makeField('select', '应聘岗位', {
        required: true,
        width: 'full',
        options: ['前端工程师', '全栈工程师', '产品设计师', 'AI 应用工程师'],
      })
    );
  } else if (/调研|问卷|nps|满意度|评价/i.test(prompt)) {
    pushUnique(makeField('rating', '整体满意度评分', { required: true, width: 'full', meta: { maxRating: 5 } }));
    const painField = makeField('long_text', '低分改进建议', {
      placeholder: '请告诉我们还可以优化哪些体验细节',
      required: false,
      width: 'full',
    });
    pushUnique(painField);
    const ratingField = fields.find((f) => f.type === 'rating');
    if (ratingField) {
      extraRules.push({
        id: uid('rule'),
        name: '低分自动追问建议',
        enabled: true,
        combinator: 'AND',
        conditions: [{ id: uid('c'), fieldId: ratingField.id, operator: 'less_than', value: '4' }],
        actions: [
          { id: uid('a'), type: 'show_field', targetId: painField.id },
          { id: uid('a'), type: 'require_field', targetId: painField.id },
        ],
      });
    }
  } else if (/预购|下单|订单|购买|周边/i.test(prompt)) {
    pushUnique(makeField('short_text', '收件人姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '通知邮箱', { placeholder: 'buyer@example.com', required: true, width: 'half' }));
    const qty = makeField('number', '购买数量', {
      placeholder: '1',
      required: true,
      width: 'half',
      validation: { min: 1, max: 50 },
    });
    const { price, currency } = parsePriceAndCurrency(prompt);
    const total = makeField('number', '应付总额', {
      placeholder: '自动计算',
      required: false,
      width: 'half',
      meta: { calcFormula: `{${qty.id}} * ${price}` },
    });
    pushUnique(qty);
    pushUnique(total);
    pushUnique(makeField('long_text', '收货地址', { placeholder: '省市区街道与门牌号', required: true, width: 'full' }));
    pushUnique(
      makeField('payment', '在线结算', {
        required: true,
        width: 'full',
        meta: { productName: extractTitle(prompt), price, currency },
      })
    );
  } else if (/预约|咨询|排期/i.test(prompt)) {
    pushUnique(makeField('short_text', '您的称呼', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '联系邮箱', { placeholder: 'name@example.com', required: true, width: 'half' }));
    pushUnique(makeField('date', '期望预约日期', { required: true, width: 'half' }));
  }

  if (/住宿|酒店/.test(prompt) || /饮食|餐饮/.test(prompt)) {
    const accomField = makeField('radio', '是否需要安排住宿', {
      required: true,
      width: 'full',
      options: ['需要住宿', '无需住宿'],
    });
    const dietField = makeField('select', '饮食偏好', {
      required: false,
      width: 'full',
      options: ['常规餐食', '素食', '清真', '无麸质'],
    });
    pushUnique(accomField);
    pushUnique(dietField);
    extraRules.push({
      id: uid('rule'),
      name: '需要住宿时展开饮食偏好',
      enabled: true,
      combinator: 'AND',
      conditions: [{ id: uid('c'), fieldId: accomField.id, operator: 'equals', value: '需要住宿' }],
      actions: [{ id: uid('a'), type: 'show_field', targetId: dietField.id }],
    });
  }

  if (/评分|打分|星级|rating/i.test(prompt)) {
    pushUnique(makeField('rating', '体验评分', { required: true, width: 'full', meta: { maxRating: 5 } }));
  }
  if (/日期|deadline|\bdate\b/i.test(prompt)) {
    pushUnique(makeField('date', '期望日期', { required: false, width: 'half' }));
  }
  if (/时间|时刻|\btime\b/i.test(prompt)) {
    pushUnique(makeField('time', '期望时间', { width: 'half' }));
  }
  if (/净推荐值|\bnps\b/i.test(prompt)) {
    pushUnique(makeField('nps', '推荐意愿', { required: true }));
  }
  if (/数量|人数|预算|金额|数字|年龄|number/i.test(prompt)) {
    const label = /预算/.test(prompt) ? '预算金额' : /人数/.test(prompt) ? '参与人数' : '数量';
    pushUnique(makeField('number', label, { placeholder: '0', required: false, width: 'half' }));
  }
  if (/文件|简历|附件|上传|作品|pdf|file/i.test(prompt)) {
    const label = /简历/.test(prompt) ? '上传简历 (PDF)' : '上传附件材料';
    pushUnique(makeField('file', label, { required: /必须|必填/.test(prompt), width: 'full', meta: { maxFileSizeMB: 10 } }));
  }
  if (/签名|签字|手写|signature/i.test(prompt)) {
    pushUnique(makeField('signature', '电子手写签名', { required: true, width: 'full' }));
  }
  if (/支付|收款|付款|付费|stripe|payment/i.test(prompt) && !fields.some((f) => f.type === 'payment')) {
    const { price, currency } = parsePriceAndCurrency(prompt);
    pushUnique(
      makeField('payment', '在线支付结算', {
        required: true,
        width: 'full',
        meta: { productName: extractTitle(prompt), price, currency },
      })
    );
  }
  if (/备注|说明|简介|描述|需求|意见|建议|留言|介绍/i.test(prompt) && !fields.some((f) => f.type === 'long_text')) {
    pushUnique(makeField('long_text', '补充说明', { placeholder: '请填写更多背景或需求细节', required: false, width: 'full' }));
  }
  if (/gdpr|隐私|合规|同意书|授权|条款/i.test(prompt)) {
    pushUnique(
      makeField('consent', '隐私数据处理同意书', {
        required: true,
        width: 'full',
        meta: {
          consentText: '我已阅读并同意依据隐私条款处理本表单提交数据（支持随时申请导出或删除）。',
          policyVersion: 'GDPR-2026.1',
        },
      })
    );
  }

  if (fields.length === 0 && useDefaults) {
    pushUnique(makeField('short_text', '您的姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'name@example.com', required: true, width: 'half' }));
    pushUnique(makeField('long_text', '详细内容', { placeholder: '请填写详细信息', required: true, width: 'full' }));
  }

  const condMatch = prompt.match(
    /(?:当|如果|选择)[「"' ]*([^「」"'，,。\s]+)[」"' ]*(?:时)?(?:显示|展开)[「"' ]*([^「」"'，,。\s]+)[」"' ]*/
  );
  if (condMatch) {
    const matchValue = condMatch[1];
    const targetName = condMatch[2];
    const sourceChoice = fields.find((f) => f.options?.some((o) => o.includes(matchValue)));
    const targetField = fields.find((f) => f.label.includes(targetName) && f.id !== sourceChoice?.id);
    if (sourceChoice && targetField) {
      const exactOption = sourceChoice.options?.find((o) => o.includes(matchValue)) ?? matchValue;
      extraRules.push({
        id: uid('rule'),
        name: `选择 ${exactOption} 时显示 ${targetField.label}`,
        enabled: true,
        combinator: 'AND',
        conditions: [{ id: uid('c'), fieldId: sourceChoice.id, operator: 'equals', value: exactOption }],
        actions: [{ id: uid('a'), type: 'show_field', targetId: targetField.id }],
      });
    }
  }

  const tailTypes = new Set<FieldType>(['consent', 'signature', 'payment']);
  const head = fields.filter((f) => !tailTypes.has(f.type));
  const tail = fields.filter((f) => tailTypes.has(f.type));
  return { fields: [...head, ...tail], extraRules };
}

function splitIntoPages(fields: FormField[], pageCount: number): FormPage[] {
  if (pageCount <= 1 || fields.length <= 2) {
    return [{ id: uid('page'), title: '基础信息', fields }];
  }
  const actualCount = Math.min(pageCount, fields.length);
  const pages: FormPage[] = [];
  const stepTitles = ['基础资料', '核心需求', '确认与授权', '附加信息'];
  const chunkSize = Math.ceil(fields.length / actualCount);

  for (let i = 0; i < actualCount; i++) {
    const slice = fields.slice(i * chunkSize, (i + 1) * chunkSize);
    if (slice.length > 0) {
      pages.push({
        id: uid('page'),
        title: stepTitles[i] ?? `步骤 ${i + 1}`,
        fields: slice,
      });
    }
  }
  return pages;
}

function refineExistingSchema(
  prompt: string,
  base: FormSchema,
  inline: boolean,
  insertAt?: GenerateFormInput['insertAt'],
): { schema: FormSchema; reply: string; changedFieldIds: string[]; patchSummary: string[] } {
  const ops: AiPatchOp[] = [];
  if (!inline) {
    if (/单题卡片|卡片模式|card/i.test(prompt)) ops.push({ op: 'set_meta', displayMode: 'card' });
    else if (/经典分页|分页模式|classic/i.test(prompt)) ops.push({ op: 'set_meta', displayMode: 'classic' });

    const theme = detectThemeFromPrompt(prompt, base.theme);
    if (theme.presetId !== base.theme.presetId) ops.push({ op: 'set_theme', presetId: theme.presetId });

    const target = prompt.match(/(?:删除|去掉|移除)[「"' ]*([^「」"'，,。\n]+)[」"' ]*/)?.[1].trim();
    if (target) {
      for (const field of base.pages.flatMap((page) => page.fields)) {
        if (field.label.includes(target)) ops.push({ op: 'remove_field', fieldId: field.id });
      }
    }
  }

  if (inline || /加|新增|添加|补充|增加|需要|收集|加上/i.test(prompt)) {
    const removedIds = new Set(ops.flatMap((op) => op.op === 'remove_field' ? [op.fieldId] : []));
    const existing = new Map(base.pages.flatMap((page) =>
      page.fields.filter((f) => !removedIds.has(f.id)).map((f) => [f.label, f.id] as const),
    ));
    const { fields: candidates, extraRules } = buildFieldsFromPrompt(prompt, false);
    const fields = candidates.filter((f) => !existing.has(f.label));

    if (candidates.length === 0) {
      const customMatch = prompt.match(
        /(?:插入|加|新增|添加|补充)(?:一个|一项|个)?[「"' ]*([^「」"'，,。\n]{2,14}?)(?:字段|输入|项)?[」"' ]*$/,
      );
      const label = customMatch?.[1].trim();
      if (label && !existing.has(label) && !/卡片|主题|加密|分页/.test(label)) {
        fields.push(makeField('short_text', label, { placeholder: `请输入${label}` }));
      }
    }

    if (fields.length) {
      ops.push({ op: 'add_fields', pageId: insertAt?.pageId ?? base.pages.at(-1)?.id, index: insertAt?.index, fields });
      const ids = new Map(candidates.map((field) => [field.id, existing.get(field.label) ?? field.id]));
      for (const rule of extraRules) {
        ops.push({ op: 'add_rule', rule: {
          ...rule,
          conditions: rule.conditions.map((condition) => ({ ...condition, fieldId: ids.get(condition.fieldId) ?? condition.fieldId })),
          actions: rule.actions.map((action) => ({ ...action, targetId: ids.get(action.targetId) ?? action.targetId })),
        } });
      }
    }
  }

  const { schema, summary } = applyAiPatchOps(base, ops);
  enforceE2eeKey(schema);
  if (!inline && requestsE2ee(prompt) && hasE2eePublicKey(schema.security.publicKeyJwk) && !schema.security.e2eeEnabled) {
    schema.security.e2eeEnabled = true;
    summary.push('启用端到端加密');
  }

  if (!inline) {
    const pageCount = /分[三3]页|三步/.test(prompt) ? 3 : /分[两二2]页|两步/.test(prompt) ? 2 : 0;
    if (pageCount > schema.pages.length) {
      const pages = splitIntoPages(schema.pages.flatMap((page) => page.fields), pageCount);
      if (pages.length > schema.pages.length) {
        // Existing steps keep their identifiers so jump rules and analytics remain usable.
        schema.pages = pages.map((page, i) => schema.pages[i] ? { ...schema.pages[i], fields: page.fields } : page);
        schema.logicRules = schema.logicRules.filter((rule) => {
          const withoutRule = schema.logicRules.filter((r) => r.id !== rule.id && !r.actions.some((a) => a.type === 'jump_page'));
          return !detectLogicCycles({ ...schema, logicRules: [...withoutRule, rule] }).hasCycle;
        });
        summary.push(`拆分为 ${pages.length} 个步骤页`);
      }
    }
  }

  return {
    schema,
    changedFieldIds: compareAiFields(base, schema).ids,
    patchSummary: summary,
    reply: summary.length
      ? `已完成对当前表单的优化：\n\n- ${summary.join('\n- ')}`
      : '当前表单结构无需调整。你可以直接描述想要新增的字段、条件分支或切换主题风格。',
  };
}

function isRefineRequest(input: GenerateFormInput): boolean {
  return input.mode === 'refine' || input.mode === 'inline' ||
    (input.mode !== 'new' && Boolean(input.currentSchema) &&
      /^(?:给|把|帮我把|再|继续|加上?|新增|添加|补充|修改|改成|换成|删除|去掉|移除|拆分成?)/i.test(input.prompt.trim()));
}

function generateLocally(input: GenerateFormInput): GenerateFormResult {
  const prompt = input.prompt.trim();
  if (isRefineRequest(input) && input.currentSchema) {
    const result = refineExistingSchema(prompt, input.currentSchema, input.mode === 'inline', input.mode === 'inline' ? input.insertAt : undefined);
    const highlights = describeSchema(result.schema);
    return {
      ...result,
      reply: reportE2eeSetup(result.reply, result.schema, highlights,
        requestsE2ee(prompt) || input.currentSchema.security.e2eeEnabled),
      engine: 'architect',
      model: 'tp-architect',
      highlights,
    };
  }

  const title = extractTitle(prompt);
  const { fields, extraRules } = buildFieldsFromPrompt(prompt);
  const desiredPages = /分[三3]页|三步/.test(prompt)
    ? 3
    : /分[两二2]页|两步|多步|分页/.test(prompt) || fields.length >= 6
      ? 2
      : 1;
  const pages = splitIntoPages(fields, desiredPages);

  const baseTheme = detectThemeFromPrompt(prompt, THEME_PRESETS[0].config);
  const displayMode = /单题卡片|卡片模式|card/i.test(prompt) ? 'card' : 'classic';
  const hasPayment = fields.some((f) => f.type === 'payment');
  const now = new Date().toISOString();

  const rawSchema: FormSchema = {
    id: input.currentSchema?.id ?? uid('form'),
    title,
    description: '由 TP AI 表单建筑师构建，可直接在画布微调或继续对话扩展。',
    version: 1,
    status: 'draft',
    displayMode,
    submitLabel: hasPayment ? '确认支付并提交' : '提交表单',
    thankYouTitle: '提交成功',
    thankYouMessage: '我们已收到您的填写信息。',
    pages,
    logicRules: extraRules,
    theme: baseTheme,
    integrations: {
      webhooks: [],
      googleSheets: { enabled: false, spreadsheetId: '', sheetName: 'Submissions', columnMap: {} },
      stripe: { enabled: hasPayment, publishableKey: 'pk_test_formcraft_demo_51N', mode: 'test', currency: 'CNY' },
    },
    security: {
      e2eeEnabled: false,
      retentionDays: 365,
      honeypotEnabled: true,
      gdprConsentRequired: fields.some((f) => f.type === 'consent'),
    },
    createdAt: now,
    updatedAt: now,
  };

  const sanitized = sanitizeGeneratedSchema(rawSchema, input.currentSchema ?? undefined);
  const totalFields = sanitized.schema.pages.reduce((acc, p) => acc + p.fields.length, 0);

  return {
    reply: reportE2eeSetup(`已为你构建 **「${sanitized.schema.title}」**：\n\n- **结构规划**：共 ${sanitized.schema.pages.length} 个步骤页，涵盖 ${totalFields} 个字段\n- **逻辑规则**：${
      sanitized.schema.logicRules.length > 0 ? `已编排 ${sanitized.schema.logicRules.length} 条条件分支并通过 DAG 无环校验` : '按标准线性流转'
    }\n- **同步状态**：已自动写入画布，可直接试填或继续让我调整。`, sanitized.schema, sanitized.highlights, requestsE2ee(prompt)),
    schema: sanitized.schema,
    engine: 'architect',
    model: 'tp-architect',
    highlights: sanitized.highlights,
    changedFieldIds: fieldIdsOf(sanitized.schema),
  };
}

export function sanitizeGeneratedSchema(
  candidate: Partial<FormSchema>,
  fallback?: FormSchema
): { schema: FormSchema; highlights: string[] } {
  const now = new Date().toISOString();
  const seenFieldIds = new Set<string>();
  const seenPageIds = new Set<string>();

  const pages: FormPage[] = (Array.isArray(candidate.pages) && candidate.pages.length > 0
    ? candidate.pages
    : fallback?.pages ?? [{ id: uid('page'), title: '步骤 1', fields: [] }]
  ).map((p, idx) => {
    const pageId = uniqueAiId('page', seenPageIds, p?.id);
    const fields = (Array.isArray(p?.fields) ? p.fields : []).map((field) =>
      normalizeAiField(field, uniqueAiId('f', seenFieldIds, field?.id)),
    );

    return {
      id: pageId,
      title: typeof p?.title === 'string' && p.title.trim() ? p.title.trim() : `步骤 ${idx + 1}`,
      description: typeof p?.description === 'string' ? p.description : undefined,
      fields,
    };
  });

  const validRules: LogicRule[] = (Array.isArray(candidate.logicRules) ? candidate.logicRules : []).filter((r) => {
    if (!r || !Array.isArray(r.conditions) || !Array.isArray(r.actions) || r.conditions.length === 0) return false;
    const condOk = r.conditions.every((c) => c && seenFieldIds.has(c.fieldId) && (c.value === undefined || typeof c.value === 'string'));
    const actOk = r.actions.every(
      (a) =>
        a && (a.type === 'jump_submit' ||
        (a.type === 'jump_page' ? seenPageIds.has(a.targetId) : seenFieldIds.has(a.targetId)))
    );
    return condOk && actOk;
  });

  const matchedPreset = candidate.theme?.presetId
    ? THEME_PRESETS.find((t) => t.id === candidate.theme?.presetId)?.config
    : undefined;
  const theme: ThemeConfig = {
    ...(matchedPreset ?? THEME_PRESETS[0].config),
    ...(candidate.theme ?? {}),
  };

  const cover = normalizeAiCover(candidate.cover) ?? fallback?.cover;
  const settings = normalizeAiSettings(candidate.settings);
  const schema: FormSchema = {
    id: candidate.id || fallback?.id || uid('form'),
    title: typeof candidate.title === 'string' && candidate.title.trim() ? candidate.title.trim() : 'AI 生成表单',
    description: typeof candidate.description === 'string' ? candidate.description : '',
    version: typeof candidate.version === 'number' ? candidate.version : 1,
    status: candidate.status === 'published' ? 'published' : 'draft',
    displayMode: candidate.displayMode === 'card' ? 'card' : 'classic',
    submitLabel: typeof candidate.submitLabel === 'string' && candidate.submitLabel ? candidate.submitLabel : '提交表单',
    thankYouTitle:
      typeof candidate.thankYouTitle === 'string' && candidate.thankYouTitle ? candidate.thankYouTitle : '提交成功',
    thankYouMessage:
      typeof candidate.thankYouMessage === 'string' && candidate.thankYouMessage
        ? candidate.thankYouMessage
        : '感谢您的填写。',
    pages,
    logicRules: validRules,
    theme,
    ...(cover && { cover }),
    ...(settings ? { settings: { acceptingResponses: true, ...fallback?.settings, ...settings } }
      : fallback?.settings && { settings: fallback.settings }),
    integrations: candidate.integrations ?? fallback?.integrations ?? {
      webhooks: [],
      googleSheets: { enabled: false, spreadsheetId: '', sheetName: 'Submissions', columnMap: {} },
      stripe: { enabled: false, publishableKey: 'pk_test_formcraft_demo_51N', mode: 'test', currency: 'CNY' },
    },
    security: candidate.security ?? fallback?.security ?? {
      e2eeEnabled: false,
      retentionDays: 365,
      honeypotEnabled: true,
      gdprConsentRequired: false,
    },
    createdAt: fallback?.createdAt ?? candidate.createdAt ?? now,
    updatedAt: now,
  };

  const cycleCheck = detectLogicCycles(schema);
  if (cycleCheck.hasCycle) {
    schema.logicRules = schema.logicRules.filter((r) => !r.actions.some((a) => a.type === 'jump_page'));
  }

  const disabled = enforceE2eeKey(schema);
  const highlights = describeSchema(schema);
  if (disabled) highlights.push(e2eeSetup);
  return { schema, highlights };
}

function fieldIdsOf(schema: FormSchema): string[] {
  return schema.pages.flatMap((page) => page.fields.map((field) => field.id));
}

function describeSchema(schema: FormSchema): string[] {
  const totalFields = schema.pages.reduce((sum, p) => sum + p.fields.length, 0);
  const highlights = [`${schema.pages.length} 个步骤页`, `${totalFields} 个字段`];
  if (schema.logicRules.length > 0) highlights.push(`${schema.logicRules.length} 条条件逻辑`);
  if (schema.displayMode === 'card') highlights.push('单题卡片');
  if (schema.security.e2eeEnabled) highlights.push('E2EE 加密');

  return highlights;
}

function buildSystemPrompt(): string {
  return `你是 TP Form AI 表单架构师。请先输出 2-4 行精炼的中文 Markdown 说明，再紧接一个 \`\`\`json 代码块，无额外说明。
- mode === "new"：输出完整 FormSchema。mode === "refine" 或 "inline" 且提供 currentSchema：优先输出 { "ops": [...] }；也可以输出完整 FormSchema，并保留未修改的内容和原有 ID。
- inline：将新字段放在 insertAt.pageId 的 insertAt.index 处（从 0 开始），常用 { "op": "add_fields", "fields": [...] }，服务器会补充游标位置。
- 支持的 ops：add_fields {pageId?, index?, fields}；update_field {fieldId, patch}；remove_field {fieldId}；add_page {title, fields?}；add_rule {rule}；remove_rule {ruleId}；set_theme {presetId?, patch?}；set_cover {cover}；set_settings {settings}；set_meta {title?, description?, displayMode?, submitLabel?, thankYouTitle?, thankYouMessage?}。每个操作对象都需要 op 属性。
- FormSchema：title, description, displayMode ("classic" | "card"), submitLabel, thankYouTitle, thankYouMessage
- theme.presetId 可选: "tp-monochrome" | "obsidian-night" | "warm-manuscript" | "architect-gray" | "linear-contour"
- cover 可选 {style: "none"|"solid"|"gradient"|"tp-hero", value?, logoVisible?}；settings 可选 {acceptingResponses, closedMessage?, closeAt?, maxSubmissions?, redirectUrl?, showProgressBar?}
- pages: [{ id, title, fields: [{ id, type, label, placeholder, required, width ("full"|"half"), options?: string[], meta? }] }]
- radio/checkbox/select 使用纯字符串 options；consent 使用 meta.consentText；paragraph 使用 label 存正文；hidden 可设置 meta.prefillKey。
- 允许的 type: ${[...VALID_FIELD_TYPES].join(', ')}
- logicRules: [{ id, name, enabled: true, combinator: "AND"|"OR", conditions: [{ id, fieldId, operator, value }], actions: [{ id, type, targetId, value? }] }]
- operator 可选: equals, not_equals, contains, greater_than, less_than, is_empty, is_not_empty
- action.type 可选: show_field, hide_field, require_field, jump_page, jump_submit, set_value。
- 不要生成加密密钥。需要端到端加密时，提示用户在「集成与安全」启用并备份私钥。`;
}

function schemaForModel(schema?: FormSchema | null) {
  if (!schema) return null;
  const { integrations: _integrations, security: _security, ...visibleSchema } = schema;
  const settings = visibleSchema.settings && { ...visibleSchema.settings };
  if (settings) delete settings.accessPassword;
  return { ...visibleSchema, settings };
}

function buildLlmMessages(input: GenerateFormInput) {
  return [
    { role: 'system', content: buildSystemPrompt() },
    ...(input.history ?? []).slice(-12).map((h) => ({ role: h.role, content: h.content.slice(0, 2000) })),
    {
      role: 'user',
      content: JSON.stringify({
        mode: input.mode ?? 'auto',
        prompt: input.prompt,
        currentSchema: schemaForModel(input.currentSchema),
        insertAt: input.insertAt ?? null,
      }),
    },
  ];
}

function buildAntigravityPrompt(input: GenerateFormInput): string {
  const historyLines = (input.history ?? [])
    .slice(-12)
    .map((h) => `${h.role === 'user' ? '用户' : '助手'}：${h.content.slice(0, 2000)}`)
    .join('\n\n');

  const payload = JSON.stringify({
    mode: input.mode ?? 'auto',
    prompt: input.prompt,
    currentSchema: schemaForModel(input.currentSchema),
    insertAt: input.insertAt ?? null,
  });

  return `${buildSystemPrompt()}

重要执行约束：严禁调用任何工具、不要读写文件或执行命令；仅直接输出中文 Markdown 说明与 \`\`\`json 代码块。

${historyLines ? `【最近对话上下文】\n${historyLines}\n\n` : ''}【当前建表请求 (JSON)】
${payload}`;
}

function shouldUseAntigravity(input: GenerateFormInput): boolean {
  if (!isAntigravityAvailable()) return false;
  if (input.model === 'architect' || input.model === 'custom') return false;
  if (isAntigravityModelId(input.model)) return true;
  if (input.llmConfig?.apiKey?.trim()) return false;
  return !input.model || input.model === 'auto';
}

function createProseStreamer(emit: StreamEmitter) {
  let rawAccumulated = '';
  let emittedLen = 0;
  let fenceStarted = false;

  return {
    push(delta: string) {
      rawAccumulated += delta;
      if (fenceStarted) return;

      const fenceIdx = rawAccumulated.indexOf('```');
      if (fenceIdx !== -1) {
        fenceStarted = true;
        const remainingProse = rawAccumulated.slice(emittedLen, fenceIdx);
        if (remainingProse) emit('token', { text: remainingProse });
        emittedLen = fenceIdx;
        return;
      }

      // Hold back last 3 chars in case ``` splits across chunks
      const safeEnd = Math.max(emittedLen, rawAccumulated.length - 3);
      if (safeEnd > emittedLen) {
        emit('token', { text: rawAccumulated.slice(emittedLen, safeEnd) });
        emittedLen = safeEnd;
      }
    },
    getText: () => rawAccumulated,
    getEmittedLen: () => emittedLen,
  };
}

function compareAiFields(base: FormSchema, schema: FormSchema) {
  const indexFields = (form: FormSchema) => new Map(form.pages.flatMap((page) =>
    page.fields.map((field) => [field.id, { pageId: page.id, ...field }] as const),
  ));
  const before = indexFields(base);
  const after = indexFields(schema);
  const ids: string[] = [];
  let added = 0;
  let updated = 0;
  let removed = 0;
  for (const [id, field] of after) {
    const previous = before.get(id);
    if (!previous) {
      ids.push(id);
      added++;
    } else if (!isDeepStrictEqual(JSON.parse(JSON.stringify(previous)), JSON.parse(JSON.stringify(field)))) {
      ids.push(id);
      updated++;
    }
  }
  for (const id of before.keys()) {
    if (!after.has(id)) {
      ids.push(id);
      removed++;
    }
  }
  return { ids, added, updated, removed };
}

function summarizeSchemaChanges(base: FormSchema, schema: FormSchema) {
  const { ids, added, updated, removed } = compareAiFields(base, schema);
  const patchSummary: string[] = [];
  if (added) patchSummary.push(`新增 ${added} 个字段`);
  if (updated) patchSummary.push(`更新 ${updated} 个字段`);
  if (removed) patchSummary.push(`移除 ${removed} 个字段`);
  if (!isDeepStrictEqual(base.logicRules, schema.logicRules)) patchSummary.push('更新条件逻辑');
  if (!isDeepStrictEqual(base.theme, schema.theme)) patchSummary.push('更新外观主题');
  if (!isDeepStrictEqual(base.cover, schema.cover)) patchSummary.push('更新表单封面');
  if (!isDeepStrictEqual(base.settings, schema.settings)) patchSummary.push('更新表单设置');
  const pageInfo = (form: FormSchema) => form.pages.map(({ id, title, description }) => ({ id, title, description }));
  if (!isDeepStrictEqual(pageInfo(base), pageInfo(schema))) patchSummary.push('更新页面结构');
  const metaKeys = ['title', 'description', 'displayMode', 'submitLabel', 'thankYouTitle', 'thankYouMessage'] as const;
  if (metaKeys.some((key) => base[key] !== schema[key])) patchSummary.push('更新表单信息');
  return { changedFieldIds: ids, patchSummary };
}

function extractMarkdownAndSchemaOrPatch(fullText: string, input: GenerateFormInput): Pick<
  GenerateFormResult, 'reply' | 'schema' | 'highlights' | 'changedFieldIds' | 'patchSummary'
> {
  const fence = fullText.match(/```json\s*([\s\S]*?)```/i);
  const firstBrace = fullText.indexOf('{');
  const lastBrace = fullText.lastIndexOf('}');
  const rawJson = fence?.[1] ?? (firstBrace >= 0 && lastBrace > firstBrace ? fullText.slice(firstBrace, lastBrace + 1) : '');
  if (!rawJson) throw new Error('模型输出未包含有效的 FormSchema 或增量操作');
  const parsed = JSON.parse(rawJson) as (Partial<FormSchema> & {
    reply?: string;
    schema?: Partial<FormSchema>;
    ops?: AiPatchOp[];
  }) | null;
  if (!parsed || typeof parsed !== 'object') throw new Error('模型输出未包含有效的 FormSchema 或增量操作');

  const reply = (!fence && typeof parsed.reply === 'string' ? parsed.reply : fullText.slice(0, fence?.index ?? firstBrace)).trim();
  const current = input.mode !== 'new' ? input.currentSchema : undefined;
  if (current && Array.isArray(parsed.ops)) {
    const cursor = input.mode === 'inline' ? input.insertAt : undefined;
    let ops = parsed.ops;
    if (cursor) {
      const pageSize = current.pages.find((page) => page.id === cursor.pageId)?.fields.length ?? 0;
      let cursorIndex = Number.isFinite(cursor.index) ? Math.max(0, Math.min(Math.trunc(cursor.index), pageSize)) : pageSize;
      ops = ops.map((op) => {
        if (op?.op !== 'add_fields') return op;
        const pageId = op.pageId ?? cursor.pageId;
        const index = op.index ?? cursorIndex;
        if (op.index === undefined && pageId === cursor.pageId && Array.isArray(op.fields)) {
          cursorIndex += op.fields.filter((field) => field && typeof field === 'object' && !Array.isArray(field)).length;
        }
        return { ...op, pageId, index };
      });
    }
    const { schema, changedFieldIds, summary } = applyAiPatchOps(current, ops);
    const disabled = enforceE2eeKey(schema);
    const highlights = describeSchema(schema);
    return { reply: reportE2eeSetup(reply, schema, highlights, disabled || requestsE2ee(input.prompt)),
      schema, changedFieldIds, patchSummary: summary, highlights };

  }

  const candidate = parsed.schema ?? parsed;
  if (!Array.isArray(candidate.pages)) throw new Error('模型输出未包含有效的 FormSchema');
  const trustedKey = current?.security.publicKeyJwk;
  const requestedE2ee = candidate.security?.e2eeEnabled === true || requestsE2ee(input.prompt);
  const security = candidate.security && {
    ...candidate.security,
    publicKeyJwk: trustedKey,
    keyFingerprint: current?.security.keyFingerprint,
  };
  const { schema, highlights } = sanitizeGeneratedSchema({ ...candidate, security }, current ?? undefined);
  if (current && isRefineRequest(input)) {
    schema.id = current.id;
    schema.version = current.version;
    schema.status = current.status;
    schema.integrations = current.integrations;
    schema.security = {
      ...current.security,
      e2eeEnabled: hasE2eePublicKey(trustedKey) && (current.security.e2eeEnabled || schema.security.e2eeEnabled),
    };
    const refinedHighlights = describeSchema(schema);
    return { reply: reportE2eeSetup(reply, schema, refinedHighlights, requestedE2ee || current.security.e2eeEnabled),
      schema, highlights: refinedHighlights, ...summarizeSchemaChanges(current, schema) };
  }
  return { reply: reportE2eeSetup(reply, schema, highlights, requestedE2ee),
    schema, highlights, changedFieldIds: fieldIdsOf(schema) };
}

async function consumeOpenAISseStream(
  res: Response,
  onDelta: (delta: string) => void
): Promise<string> {
  if (!res.body) throw new Error('No response body');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') return fullText;
      try {
        const json = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (json.error?.message) throw new Error('模型服务返回错误');
        const chunk = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.message?.content ?? '';
        if (chunk) {
          fullText += chunk;
          onDelta(chunk);
        }
      } catch (err) {
        if (err instanceof Error && err.message && !err.message.includes('JSON')) {
          throw err;
        }
      }
    }
  }
  return fullText;
}

export async function streamFormFromPrompt(
  input: GenerateFormInput,
  emit: StreamEmitter,
  externalSignal?: AbortSignal
): Promise<void> {
  const stepStart = Date.now();
  emit('step', { id: 'intent', label: '解析表单需求与字段结构', status: 'running' });

  const targets = resolveLlmTargets(input);
  let attemptedRemote = targets.length > 0;
  emit('step', {
    id: 'intent',
    label: '解析表单需求与字段结构',
    status: 'done',
    durationMs: Date.now() - stepStart,
  });

  if (shouldUseAntigravity(input)) {
    attemptedRemote = true;
    const agyModel = input.model && input.model !== 'auto' ? input.model : getDefaultAgyModel();
    const agyStart = Date.now();
    emit('step', {
      id: 'agy',
      label: '连接 AI 助手',
      status: 'running',
      detail: agyModel,
    });

    const proseStreamer = createProseStreamer(emit);

    try {
      const agyResult = await runAntigravityStream({
        prompt: buildAntigravityPrompt(input),
        model: agyModel,
        timeoutSeconds: Number(process.env.AGY_TIMEOUT_SECONDS || 75),
        signal: externalSignal,
        onQueuePosition: (position) => emit('step', {
          id: 'agy', label: '等待 AI 助手', status: 'running', detail: `队列第 ${position} 位`, queuePosition: position,
        }),
        onInit: (connectedModel) => {
          emit('step', {
            id: 'agy',
            label: '连接 AI 助手',
            status: 'running',
            detail: connectedModel,
          });
        },
        onDelta: (delta) => {
          proseStreamer.push(delta);
        },
      });

      emit('step', {
        id: 'agy',
        label: '连接 AI 助手',
        status: 'done',
        detail: agyResult.model,
        durationMs: Date.now() - agyStart,
      });

      const valStart = Date.now();
      emit('step', { id: 'validate', label: '校验 Schema 与 DAG 无环图', status: 'running' });

      const rawText = proseStreamer.getText() || agyResult.text;
      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(rawText, input);
      const finalReply =
        reply ||
        `已由服务器 Antigravity 为你构建 **「${sanitized.schema.title}」**（${sanitized.highlights.join(' · ')}），并同步写入画布。`;

      if (!proseStreamer.getEmittedLen() && finalReply) {
        emit('token', { text: finalReply });
      }

      emit('step', {
        id: 'validate',
        label: '校验 Schema 与 DAG 无环图',
        status: 'done',
        durationMs: Date.now() - valStart,
      });

      emit('artifact', {
        ...sanitized,
        engine: 'antigravity',
        model: agyResult.model,
      });

      emit('done', {
        reply: finalReply,
        engine: 'antigravity',
        model: agyResult.model,
        highlights: sanitized.highlights,
        changedFieldIds: sanitized.changedFieldIds,
        patchSummary: sanitized.patchSummary,
      });
      return;
    } catch (err) {
      if (externalSignal?.aborted) return;
      if (err instanceof AntigravityBusyError) {
        emit('error', { message: err.message });
        return;
      }
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-antigravity-fallback] model=${agyModel} mode=${input.mode ?? 'auto'} err=${errMsg.slice(0, 240)}`);
      emit('step', {
        id: 'agy',
        label: 'Antigravity 切换容灾',
        status: 'fallback',
        detail: describeAgyFailure(err),
        durationMs: Date.now() - agyStart,
      });
    }
  }

  const messages = buildLlmMessages(input);

  for (const target of targets) {
    if (externalSignal?.aborted) return;

    const llmStart = Date.now();
    emit('step', {
      id: 'llm',
      label: `连接 ${target.label}`,
      status: 'running',
      detail: `模型 ${target.model}`,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 32_000);
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await requestLlm(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${target.apiKey}`,
        },
        body: JSON.stringify({
          model: target.model,
          temperature: 0.25,
          stream: true,
          messages,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        void res.body?.cancel().catch(() => {});
        throw new Error('模型服务暂不可用');
      }

      // Stream prose before ```json fence directly to UI
      const proseStreamer = createProseStreamer(emit);

      await consumeOpenAISseStream(res, (delta) => {
        proseStreamer.push(delta);
      });

      emit('step', {
        id: 'llm',
        label: `连接 ${target.label}`,
        status: 'done',
        detail: `${target.model}`,
        durationMs: Date.now() - llmStart,
      });

      const valStart = Date.now();
      emit('step', { id: 'validate', label: '校验 Schema 与 DAG 无环图', status: 'running' });

      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(proseStreamer.getText(), input);
      const finalReply =
        reply ||
        `已为你构建 **「${sanitized.schema.title}」**（${sanitized.highlights.join(' · ')}），并同步写入画布。`;

      if (!proseStreamer.getEmittedLen() && finalReply) {
        emit('token', { text: finalReply });
      }

      emit('step', {
        id: 'validate',
        label: '校验 Schema 与 DAG 无环图',
        status: 'done',
        durationMs: Date.now() - valStart,
      });

      const engine = target.provider === 'tokenpool' ? 'tokenpool' : 'llm';
      emit('artifact', {
        ...sanitized,
        engine,
        model: target.model,
      });

      emit('done', {
        reply: finalReply,
        engine,
        model: target.model,
        highlights: sanitized.highlights,
        changedFieldIds: sanitized.changedFieldIds,
        patchSummary: sanitized.patchSummary,
      });
      return;
    } catch (err) {
      if (externalSignal?.aborted) return;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-llm-fallback] provider=${target.provider} model=${target.model} err=${errMsg.slice(0, 180)}`);
      emit('step', {
        id: 'llm',
        label: `${target.label} 切换容灾`,
        status: 'fallback',
        detail: '模型服务暂不可用',
        durationMs: Date.now() - llmStart,
      });
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }

  // Fallback to deterministic local Form Architect
  if (externalSignal?.aborted) return;
  const archStart = Date.now();
  emit('step', { id: 'architect', label: '启用 TP 本地表单建筑师', status: 'running' });
  const local = generateLocally(input);

  // Smooth chunked token stream for local architect summary
  const chunks = local.reply.match(/.{1,6}/gs) ?? [local.reply];
  for (const ch of chunks) {
    if (externalSignal?.aborted) return;
    emit('token', { text: ch });
    await new Promise((r) => setTimeout(r, 12));
  }

  emit('step', {
    id: 'architect',
    label: '启用 TP 本地表单建筑师',
    status: 'done',
    durationMs: Date.now() - archStart,
  });

  const engine = attemptedRemote ? 'architect-fallback' : 'architect';
  emit('artifact', {
    schema: local.schema,
    highlights: local.highlights,
    changedFieldIds: local.changedFieldIds,
    patchSummary: local.patchSummary,
    engine,
    model: 'tp-architect',
  });
  emit('done', {
    reply: local.reply,
    engine,
    model: 'tp-architect',
    highlights: local.highlights,
    changedFieldIds: local.changedFieldIds,
    patchSummary: local.patchSummary,
  });
}

export async function generateFormFromPrompt(input: GenerateFormInput, externalSignal?: AbortSignal): Promise<GenerateFormResult> {
  externalSignal?.throwIfAborted();
  let attemptedRemote = false;
  if (shouldUseAntigravity(input)) {
    attemptedRemote = true;
    const agyModel = input.model && input.model !== 'auto' ? input.model : getDefaultAgyModel();
    try {
      const agyResult = await runAntigravityStream({
        prompt: buildAntigravityPrompt(input),
        model: agyModel,
        timeoutSeconds: Number(process.env.AGY_TIMEOUT_SECONDS || 75),
        signal: externalSignal,
      });
      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(agyResult.text, input);
      return {
        reply: reply || `已由服务器 Antigravity 为你生成「${sanitized.schema.title}」。`,
        ...sanitized,
        engine: 'antigravity',
        model: agyResult.model,
      };
    } catch (error) {
      externalSignal?.throwIfAborted();
      if (error instanceof AntigravityBusyError) throw error;
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error(`[ai-antigravity-fallback] sync model=${agyModel} err=${errMsg.slice(0, 240)}`);
      // fall through to configured HTTP LLM targets or local architect
    }
  }

  const targets = resolveLlmTargets(input);
  if (targets.length === 0) {
    const local = generateLocally(input);
    return attemptedRemote
      ? { ...local, engine: 'architect-fallback', reply: `${local.reply}\n\n（服务器 Antigravity 暂不可用，已由 TP 本地表单建筑师即时生成）` }
      : local;
  }

  const messages = buildLlmMessages(input);

  for (const target of targets) {
    externalSignal?.throwIfAborted();
    const timeout = AbortSignal.timeout(25_000);
    const signal = externalSignal ? AbortSignal.any([externalSignal, timeout]) : timeout;
    try {
      const res = await requestLlm(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${target.apiKey}`,
        },
        body: JSON.stringify({
          model: target.model,
          temperature: 0.25,
          messages,
        }),
        signal,
      });

      if (!res.ok) {
        void res.body?.cancel().catch(() => {});
        throw new Error('模型服务暂不可用');
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty LLM response');

      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(content, input);
      return {
        reply: reply || `已为你生成「${sanitized.schema.title}」。`,
        ...sanitized,
        engine: target.provider === 'tokenpool' ? 'tokenpool' : 'llm',
        model: target.model,
      };
    } catch {
      externalSignal?.throwIfAborted();
      // try next target
    }
  }

  const fallback = generateLocally(input);
  return {
    ...fallback,
    engine: 'architect-fallback',
    reply: `${fallback.reply}\n\n（外部模型暂不可用，已由 TP 本地表单建筑师即时生成）`,
  };
}

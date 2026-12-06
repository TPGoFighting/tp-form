import {
  ANTIGRAVITY_MODELS,
  getDefaultAgyModel,
  getQueueDepth,
  isAntigravityAvailable,
  isAntigravityModelId,
} from '../antigravityCli.ts';
import type { FormSchema } from '../../src/shared/schema.ts';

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

export interface LlmTarget {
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

export function resolveLlmTargets(input: GenerateFormInput): LlmTarget[] {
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
      label: 'TokenPool 备用通道',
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

export function shouldUseAntigravity(input: GenerateFormInput): boolean {
  if (!isAntigravityAvailable()) return false;
  if (input.model === 'architect' || input.model === 'custom') return false;
  if (isAntigravityModelId(input.model)) return true;
  if (input.llmConfig?.apiKey?.trim()) return false;
  return !input.model || input.model === 'auto';
}

export async function requestLlm(target: LlmTarget, init: RequestInit) {
  if (target.guardBaseUrl) {
    const { assertSafeExternalUrl, safeFetchExternal } = await import('../security.ts');
    const url = await assertSafeExternalUrl(target.baseUrl);
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/chat/completions`;
    return safeFetchExternal(url.href, init);
  }
  return fetch(`${target.baseUrl}/chat/completions`, { ...init, redirect: 'error' });
}

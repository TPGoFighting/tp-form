export { brandAiCopy } from '../shared/brandCopy.ts';

export const AI_MODEL_STORAGE_KEY = 'tp_ai_selected_model';
export const AI_LLM_ENDPOINT_KEY = 'tp_ai_llm_endpoint';
export const AI_LLM_SESSION_KEY = 'tp_ai_llm_session_key';
export const LEGACY_LLM_STORAGE_KEY = 'tp_ai_llm_config';

export interface LlmLocalConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * Pure read-only loader for custom LLM config.
 * Reads the split storage keys first and falls back to legacy `tp_ai_llm_config` without mutating storage.
 */
export function loadStoredLlmConfig(): LlmLocalConfig {
  const config: LlmLocalConfig = { baseUrl: '', apiKey: '', model: '' };
  let legacyLocalApiKey = '';

  try {
    const rawEndpoint = localStorage.getItem(AI_LLM_ENDPOINT_KEY);
    if (rawEndpoint !== null) {
      const stored = JSON.parse(rawEndpoint) as Partial<Pick<LlmLocalConfig, 'baseUrl' | 'model'>> | null;
      if (typeof stored?.baseUrl === 'string') config.baseUrl = stored.baseUrl;
      if (typeof stored?.model === 'string') config.model = stored.model;
    } else {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_LLM_STORAGE_KEY) ?? 'null') as Partial<LlmLocalConfig> | null;
      if (typeof legacy?.baseUrl === 'string') config.baseUrl = legacy.baseUrl;
      if (typeof legacy?.model === 'string') config.model = legacy.model;
      if (typeof legacy?.apiKey === 'string') legacyLocalApiKey = legacy.apiKey;
    }
  } catch {
    // Storage can be disabled or contain malformed legacy data.
  }

  try {
    const sessionKey = sessionStorage.getItem(AI_LLM_SESSION_KEY);
    if (sessionKey !== null) {
      config.apiKey = sessionKey;
    } else {
      const legacySessionKey = sessionStorage.getItem(LEGACY_LLM_STORAGE_KEY);
      config.apiKey = legacySessionKey !== null ? legacySessionKey : legacyLocalApiKey;
    }
  } catch {
    config.apiKey = legacyLocalApiKey;
  }

  return config;
}

/**
 * Persist endpoint settings in `localStorage` and API key in `sessionStorage`,
 * cleaning up any legacy `tp_ai_llm_config` key (including historical `apiKey` stored in `localStorage`).
 */
export function saveStoredLlmConfig(config: LlmLocalConfig): void {
  try {
    localStorage.setItem(AI_LLM_ENDPOINT_KEY, JSON.stringify({ baseUrl: config.baseUrl, model: config.model }));
    localStorage.removeItem(LEGACY_LLM_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
  try {
    sessionStorage.setItem(AI_LLM_SESSION_KEY, config.apiKey);
    sessionStorage.removeItem(LEGACY_LLM_STORAGE_KEY);
  } catch {
    // ignore storage failures
  }
}

export function formatAiEngineLabel(engine?: string, model?: string): string | null {
  if (!engine) return null;
  if (engine === 'antigravity') {
    const shortModel = model ? model.replace(/-low$/i, '') : '';
    return shortModel ? `AI 助手 · ${shortModel}` : 'AI 助手';
  }
  if (engine === 'llm' || engine === 'tokenpool') {
    return model ? `LLM · ${model}` : '实网 LLM';
  }
  if (engine === 'architect-fallback') return '容灾 · 本地建筑师';
  if (engine === 'architect') return '本地建筑师';
  if (engine === 'deterministic-fallback') return '本地统计 · 容灾';
  if (engine === 'deterministic') return '本地统计';
  return null;
}

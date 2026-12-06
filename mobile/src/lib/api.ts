import { fetch as expoFetch } from 'expo/fetch';
import { File as NativeFile } from 'expo-file-system';
import { Platform } from 'react-native';
import { hydrateDevMode, resolveApiBase, useDevModeStore } from '../stores/devModeStore';
import { tokenStorage } from './storage';
import type {
  AiSubmissionInsights,
  AnalyticsSummary,
  AuthUser,
  DeliveryLog,
  FeedbackRecord,
  FormSchema,
  FormSummary,
  FormTemplate,
  FormVersionSnapshot,
  OutboxEventRecord,
  PaginatedSubmissionsResponse,
  PublicFormPayload,
  SubmissionRecord,
  SubmissionStatus,
  UploadedFileRef,
} from '../shared/schema.ts';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface AiFormRequest {
  prompt: string;
  mode?: 'new' | 'refine' | 'inline' | 'auto';
  insertAt?: { pageId: string; index: number };
  currentSchema?: FormSchema | null;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  llmConfig?: { baseUrl?: string; apiKey?: string; model?: string };
  model?: string;
}

export interface AiFormMetadata {
  highlights: string[];
  changedFieldIds?: string[];
  patchSummary?: string[];
}


export function brandAiCopy(text: string): string {
  return text
    .replace(/https?:\/\/(?:localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?![A-Za-z0-9-]|\.[A-Za-z0-9-])(?::\d+)?(?:[/?#][^\s<>"'，。；）)]*)?/gi, '服务器节点')
    .replace(/Antigravity|TokenPool/gi, 'AI 助手')
    .replace(/FormCraft/gi, 'TP Form');
}

export interface ApiContext {
  endpoint: string;
  token: string | null;
}

type UnauthorizedListener = (context: ApiContext) => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onApiUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener);
  return () => { unauthorizedListeners.delete(listener); };
}

export async function getApiContext(): Promise<ApiContext> {
  await hydrateDevMode();
  const endpoint = resolveApiBase();
  return { endpoint, token: await tokenStorage.get(endpoint) };
}

type RequestOptions = { skipUnauthorizedEvent?: boolean; context?: ApiContext };

async function checkResponse(response: Response, context: ApiContext, options?: RequestOptions) {
  if (response.ok) return;
  const error = (await response.json().catch(() => null)) as {
    error?: string;
    code?: string;
    details?: unknown;
    currentUpdatedAt?: string;
  } | null;
  if (response.status === 401 && !options?.skipUnauthorizedEvent) {
    unauthorizedListeners.forEach((listener) => listener(context));
  }
  const message = typeof error?.error === 'string' && error.error ? error.error : `HTTP ${response.status}`;
  throw new ApiError(brandAiCopy(message), response.status, error?.code, error?.details ?? error);
}

function requestHeaders(context: ApiContext, extra?: HeadersInit, contentType = 'application/json') {
  const headers = new Headers(extra);
  if (!headers.has('Content-Type')) headers.set('Content-Type', contentType);
  if (context.token) headers.set('Authorization', `Bearer ${context.token}`);
  return headers;
}

async function request<T>(path: string, init?: RequestInit, options?: RequestOptions): Promise<T> {
  const context = options?.context ?? await getApiContext();
  const { headers: extraHeaders, ...restInit } = init ?? {};
  const response = await fetch(`${context.endpoint}${path}`, {
    ...restInit,
    credentials: 'omit',
    headers: requestHeaders(context, extraHeaders),
  });
  await checkResponse(response, context, options);
  return response.json() as Promise<T>;
}

export type UploadInput = File | { uri: string; name: string; mimeType?: string | null; type?: string };

async function upload(path: string, file: UploadInput, skipUnauthorizedEvent = false): Promise<UploadedFileRef> {
  const context = await getApiContext();
  const uriFile = 'uri' in file;
  const native = Platform.OS !== 'web';
  const body = uriFile ? (native ? new NativeFile(file.uri) : await fetch(file.uri).then((res) => res.blob())) : file;
  const pickerType = uriFile ? file.mimeType || file.type : file.type;
  const type = pickerType?.includes('/') ? pickerType : body.type || 'application/octet-stream';
  // These routes use express.raw and require the original bytes and MIME type.
  const init = {
    method: 'POST',
    credentials: 'omit' as const,
    headers: requestHeaders(context, { 'X-File-Name': encodeURIComponent(file.name) }, type),
  };
  const response = native
    ? await expoFetch(`${context.endpoint}${path}`, { ...init, body: new Uint8Array(await body.arrayBuffer()) })
    : await fetch(`${context.endpoint}${path}`, { ...init, body });
  await checkResponse(response, context, { skipUnauthorizedEvent });
  return response.json() as Promise<UploadedFileRef>;
}

export function apiAssetUrl(path: string, endpoint = resolveApiBase()) {
  return new URL(path, `${endpoint}/`).href;
}

export interface AiStep {
  id: string;
  label: string;
  status: 'running' | 'done' | 'fallback';
  detail?: string;
  durationMs?: number;
}

export type AiFormArtifact = AiFormMetadata & { schema: FormSchema; engine: string; model?: string };
export type AiFormDone = AiFormMetadata & { reply: string; engine: string; model?: string };
export type AiFormResult = AiFormArtifact & AiFormDone;

export interface AiStreamHandlers {
  onStep?: (step: AiStep) => void;
  onToken?: (text: string) => void;
  onArtifact?: (artifact: AiFormArtifact) => void;
  onDone?: (done: AiFormDone) => void;
  onError?: (message: string) => void;
}

function safeAiRequest(payload: AiFormRequest): AiFormRequest {
  if (useDevModeStore.getState().devMode) return payload;
  const { llmConfig: _llmConfig, ...formRequest } = payload;
  return formRequest;
}

function cleanMetadata<T extends AiFormMetadata>(data: T): T {
  return {
    ...data,
    highlights: data.highlights?.map(brandAiCopy) ?? [],
    patchSummary: data.patchSummary?.map(brandAiCopy),
  };
}

function cleanArtifact<T extends AiFormArtifact>(data: T): T {
  const schema = data.schema;
  return {
    ...cleanMetadata(data),
    schema: {
      ...schema,
      title: brandAiCopy(schema.title),
      description: brandAiCopy(schema.description),
      submitLabel: brandAiCopy(schema.submitLabel),
      thankYouTitle: brandAiCopy(schema.thankYouTitle),
      thankYouMessage: brandAiCopy(schema.thankYouMessage),
      share: schema.share && {
        ...schema.share,
        title: schema.share.title && brandAiCopy(schema.share.title),
        badge: schema.share.badge && brandAiCopy(schema.share.badge),
        description: schema.share.description && brandAiCopy(schema.share.description),
      },
      logicRules: schema.logicRules.map((rule) => ({ ...rule, name: brandAiCopy(rule.name) })),
      pages: schema.pages.map((page) => ({
        ...page,
        title: brandAiCopy(page.title),
        description: page.description && brandAiCopy(page.description),
        fields: page.fields.map((field) => ({
          ...field,
          label: brandAiCopy(field.label),
          placeholder: field.placeholder && brandAiCopy(field.placeholder),
          validation: field.validation && {
            ...field.validation,
            message: field.validation.message && brandAiCopy(field.validation.message),
          },
          meta: field.meta && {
            ...field.meta,
            description: field.meta.description && brandAiCopy(field.meta.description),
            subtitle: field.meta.subtitle && brandAiCopy(field.meta.subtitle),
            productName: field.meta.productName && brandAiCopy(field.meta.productName),
            consentText: field.meta.consentText && brandAiCopy(field.meta.consentText),
          },
        })),
      })),
    },
  };
}

export async function generateAiForm(payload: AiFormRequest, signal?: AbortSignal, context?: ApiContext) {
  const session = context ?? await getApiContext();
  const result = await request<AiFormResult>('/api/ai/generate-form', {
    method: 'POST', body: JSON.stringify(safeAiRequest(payload)), signal,
  }, { context: session });
  return { ...cleanArtifact(result), reply: brandAiCopy(result.reply) };
}

export async function streamAiForm(payload: AiFormRequest, handlers: AiStreamHandlers, signal?: AbortSignal, session?: ApiContext) {
  const context = session ?? await getApiContext();
  const fallback = async () => {
    if (signal?.aborted) return;
    const result = await generateAiForm(payload, signal, context);
    if (signal?.aborted) return;
    handlers.onArtifact?.(result);
    handlers.onDone?.(result);
  };

  const init = {
    method: 'POST',
    credentials: 'omit' as const,
    headers: requestHeaders(context, { Accept: 'text/event-stream' }),
    body: JSON.stringify(safeAiRequest(payload)),
    signal,
  };
  const streamingFetch = Platform.OS === 'web' ? fetch : expoFetch;
  if (typeof ReadableStream === 'undefined' || typeof TextDecoder === 'undefined') return fallback();
  const response = await streamingFetch(`${context.endpoint}/api/ai/stream-form`, init);
  await checkResponse(response, context);
  if (typeof response.body?.getReader !== 'function') return fallback();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completed = false;
  let pendingText = '';

  function emitText(text: string, flush = false) {
    pendingText += text;
    // Hold a trailing word or URL until its next chunk arrives so branding can span SSE events.
    const incomplete = /(?:https?:\/\/[^\s<>"'，。；）)]*|https?:\/?|[A-Za-z]+)$/i.exec(pendingText);
    const end = flush ? pendingText.length : incomplete?.index ?? pendingText.length;
    if (end) handlers.onToken?.(brandAiCopy(pendingText.slice(0, end)));
    pendingText = pendingText.slice(end);
  }

  const processBlock = (block: string) => {
    let event = '';
    const lines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) lines.push(line.slice(5).trimStart());
    }
    if (!lines.length) return;
    let data: unknown;
    try {
      data = JSON.parse(lines.join('\n'));
    } catch {
      return;
    }
    switch (event) {
      case 'step': {
        const step = data as AiStep;
        handlers.onStep?.({ ...step, label: brandAiCopy(step.label), detail: step.detail && brandAiCopy(step.detail) });
        break;
      }
      case 'token':
        emitText(String((data as { text?: unknown }).text ?? ''));
        break;
      case 'artifact':
        handlers.onArtifact?.(cleanArtifact(data as AiFormArtifact));
        break;
      case 'done': {
        completed = true;
        emitText('', true);
        const done = data as AiFormDone;
        handlers.onDone?.({ ...cleanMetadata(done), reply: brandAiCopy(done.reply) });
        break;
      }
      case 'error':
        completed = true;
        emitText('', true);
        handlers.onError?.(brandAiCopy(String((data as { message?: unknown }).message ?? '生成失败')));
        break;
    }
  };

  try {
    while (!signal?.aborted) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';
      for (const block of blocks) processBlock(block);
      if (done) {
        if (buffer.trim()) processBlock(buffer);
        break;
      }
    }
    if (!signal?.aborted && !completed) throw new Error('连接意外中断，请重试');
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export const api = {
  // --- Auth & Multi-tenant Workspace ---
  authStatus: () =>
    request<{ hasAnyUser: boolean; legacyFormCount: number }>('/api/auth/status', undefined, {
      skipUnauthorizedEvent: true,
    }),
  authMe: (context?: ApiContext) =>
    request<{ user: AuthUser | null }>('/api/auth/me', undefined, { skipUnauthorizedEvent: true, context }),
  authRegister: (payload: { email: string; password: string; name: string; workspaceName?: string }, context?: ApiContext) =>
    request<{ user: AuthUser; claimedLegacyForms: number; token: string }>(
      '/api/auth/register',
      { method: 'POST', headers: { 'X-Auth-Mode': 'bearer' }, body: JSON.stringify(payload) },
      { skipUnauthorizedEvent: true, context }
    ),
  authLogin: (payload: { email: string; password: string }, context?: ApiContext) =>
    request<{ user: AuthUser; token: string }>(
      '/api/auth/login',
      { method: 'POST', headers: { 'X-Auth-Mode': 'bearer' }, body: JSON.stringify(payload) },
      { skipUnauthorizedEvent: true, context }
    ),
  authLogout: (context?: ApiContext) => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, { skipUnauthorizedEvent: true, context }),

  // --- Forms (Admin / Workspace Scoped) ---
  listForms: (opts?: { includeDeleted?: boolean; folder?: string }, context?: ApiContext) => {
    const params = new URLSearchParams();
    if (opts?.includeDeleted) params.set('includeDeleted', '1');
    if (opts?.folder) params.set('folder', opts.folder);
    const qs = params.toString();
    return request<FormSummary[]>(`/api/forms${qs ? `?${qs}` : ''}`, undefined, { context });
  },
  getForm: (id: string, context?: ApiContext) => request<FormSchema>(`/api/forms/${encodeURIComponent(id)}`, undefined, { context }),
  getPublicForm: (idOrSlug: string, password?: string) =>
    request<PublicFormPayload>(
      `/api/public/forms/${encodeURIComponent(idOrSlug)}`,
      password ? { headers: { 'X-Form-Password': password } } : undefined,
      { skipUnauthorizedEvent: true }
    ),
  createForm: (payload: Partial<FormSchema>, context?: ApiContext) =>
    request<FormSchema>('/api/forms', { method: 'POST', body: JSON.stringify(payload) }, { context }),
  updateForm: (id: string, schema: FormSchema, expectedUpdatedAt?: string, context?: ApiContext) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: expectedUpdatedAt ? { 'If-Unmodified-Since-Version': expectedUpdatedAt } : undefined,
      body: JSON.stringify(schema),
    }, { context }),
  publishForm: (id: string, context?: ApiContext) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/publish`, { method: 'POST' }, { context }),
  listVersions: (id: string) =>
    request<FormVersionSnapshot[]>(`/api/forms/${encodeURIComponent(id)}/versions`),
  rollbackVersion: (id: string, version: number) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/versions/${version}/rollback`, {
      method: 'POST',
    }),
  duplicateForm: (id: string, context?: ApiContext) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }, { context }),
  deleteForm: (id: string, context?: ApiContext) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}`, { method: 'DELETE' }, { context }),
  restoreForm: (id: string, context?: ApiContext) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}/restore`, { method: 'POST' }, { context }),
  purgeForm: (id: string, context?: ApiContext) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}/purge`, { method: 'DELETE' }, { context }),

  uploadFile: (formId: string, file: UploadInput) =>
    upload(`/api/public/forms/${encodeURIComponent(formId)}/uploads`, file, true),
  uploadWorkspaceAsset: (formId: string, file: UploadInput) =>
    upload(`/api/forms/${encodeURIComponent(formId)}/assets`, file),

  getSubmissionUpload: async (id: string, preview = false) => {
    const context = await getApiContext();
    const url = apiAssetUrl(`/api/uploads/${encodeURIComponent(id)}${preview ? '?preview=1' : ''}`, context.endpoint);
    const fileFetch = Platform.OS === 'web' ? fetch : expoFetch;
    const response = await fileFetch(url, { credentials: 'omit', headers: requestHeaders(context) });
    await checkResponse(response, context);
    return response.blob();
  },

  // --- Templates ---
  listTemplates: (context?: ApiContext) => request<FormTemplate[]>('/api/templates', undefined, { context }),
  saveTemplate: (payload: { name: string; category: string; description: string; schema: unknown }) =>
    request<FormTemplate>('/api/templates', { method: 'POST', body: JSON.stringify(payload) }),
  deleteTemplate: (id: string) =>
    request<{ ok: boolean }>(`/api/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // --- Submissions ---
  submitForm: (id: string, payload: Record<string, unknown>, password?: string) =>
    request<SubmissionRecord>(
      `/api/forms/${encodeURIComponent(id)}/submissions`,
      {
        method: 'POST',
        headers: password ? { 'X-Form-Password': password } : undefined,
        body: JSON.stringify(payload),
      },
      { skipUnauthorizedEvent: true }
    ),
  getSubmissionByReceipt: (formId: string, subId: string, editToken: string) =>
    request<SubmissionRecord>(
      `/api/public/forms/${encodeURIComponent(formId)}/submissions/${encodeURIComponent(subId)}?token=${encodeURIComponent(editToken)}`,
      undefined,
      { skipUnauthorizedEvent: true }
    ),
  updateSubmissionByReceipt: (formId: string, subId: string, editToken: string, data: Record<string, unknown>) =>
    request<SubmissionRecord>(
      `/api/public/forms/${encodeURIComponent(formId)}/submissions/${encodeURIComponent(subId)}?token=${encodeURIComponent(editToken)}`,
      { method: 'PUT', body: JSON.stringify({ data }) },
      { skipUnauthorizedEvent: true }
    ),
  listSubmissions: async (id: string): Promise<SubmissionRecord[]> => {
    const res = await request<SubmissionRecord[] | PaginatedSubmissionsResponse>(
      `/api/forms/${encodeURIComponent(id)}/submissions`
    );
    return Array.isArray(res) ? res : res.items;
  },
  listSubmissionsPaged: (
    id: string,
    query?: { page?: number; pageSize?: number; q?: string; status?: string; from?: string; to?: string }
  ) => {
    const params = new URLSearchParams({ paged: '1' });
    if (query?.page) params.set('page', String(query.page));
    if (query?.pageSize) params.set('pageSize', String(query.pageSize));
    if (query?.q) params.set('q', query.q);
    if (query?.status && query.status !== 'all') params.set('status', query.status);
    if (query?.from) params.set('from', query.from);
    if (query?.to) params.set('to', query.to);
    return request<PaginatedSubmissionsResponse>(
      `/api/forms/${encodeURIComponent(id)}/submissions?${params.toString()}`
    );
  },
  updateSubmission: (formId: string, subId: string, patch: { status?: SubmissionStatus; notes?: string; data?: Record<string, unknown> }) =>
    request<SubmissionRecord>(
      `/api/forms/${encodeURIComponent(formId)}/submissions/${encodeURIComponent(subId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    ),
  deleteSubmission: (formId: string, subId: string) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(formId)}/submissions/${encodeURIComponent(subId)}`, {
      method: 'DELETE',
    }),
  bulkDeleteSubmissions: (formId: string, ids: string[]) =>
    request<{ ok: boolean; deletedCount: number }>(
      `/api/forms/${encodeURIComponent(formId)}/submissions/bulk-delete`,
      { method: 'POST', body: JSON.stringify({ ids }) }
    ),

  dsarExport: (formId: string, query: string) =>
    request<{ exportedAt: string; count: number; records: unknown[] }>(
      `/api/forms/${encodeURIComponent(formId)}/dsar?query=${encodeURIComponent(query)}`
    ),
  dsarForget: (formId: string, query: string) =>
    request<{ ok: boolean; deletedCount: number }>(
      `/api/forms/${encodeURIComponent(formId)}/dsar?query=${encodeURIComponent(query)}`,
      { method: 'DELETE' }
    ),

  // --- Webhooks, Bots & Outbox DLQ ---
  testWebhook: (formId: string, payload: { url: string; secret?: string; headers?: Record<string, string> }) =>
    request<{ statusCode: number; success: boolean; responseBody: string; signature: string; latencyMs: number }>(
      `/api/forms/${encodeURIComponent(formId)}/webhooks/test`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  listDeliveries: (formId: string) => request<DeliveryLog[]>(`/api/forms/${encodeURIComponent(formId)}/deliveries`),
  replayDelivery: (logId: string) =>
    request<{ statusCode: number; success: boolean; responseBody: string }>(
      `/api/deliveries/${encodeURIComponent(logId)}/replay`,
      { method: 'POST' }
    ),
  listOutbox: (formId: string) => request<OutboxEventRecord[]>(`/api/forms/${encodeURIComponent(formId)}/outbox`),
  retryOutbox: (eventId: string) =>
    request<{ ok: boolean }>(`/api/outbox/${encodeURIComponent(eventId)}/retry`, { method: 'POST' }),

  // --- Analytics ---
  trackAnalytics: (events: unknown[]) =>
    request<{ ok: boolean }>(
      '/api/analytics',
      { method: 'POST', body: JSON.stringify(events) },
      { skipUnauthorizedEvent: true }
    ),
  getAnalytics: (formId: string, range: '7d' | '30d' | 'all' = 'all') =>
    request<AnalyticsSummary>(`/api/forms/${encodeURIComponent(formId)}/analytics?range=${range}`),

  // --- Feedback ---
  sendFeedback: (payload: { formId?: string; rating: number; comment?: string; context?: unknown }) =>
    request<{ ok: boolean }>(
      '/api/feedback',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipUnauthorizedEvent: true }
    ),
  listFeedback: () => request<FeedbackRecord[]>('/api/feedback'),

  // --- AI ---
  getAiStatus: (context?: ApiContext) =>
    request<{
      antigravityConfigured?: boolean;
      tokenpoolConfigured: boolean;
      fallbackLlmConfigured: boolean;
      defaultModel: string;
      queueDepth?: number;
      models: Array<{ id: string; label: string; provider: 'antigravity' | 'tokenpool' | 'fallback' | 'local' }>;
    }>('/api/ai/status', undefined, { context }).then((result) => ({
      ...result, models: result.models.map((model) => ({ ...model, label: brandAiCopy(model.label) })),
    })),

  summarizeSubmissions: (formId: string) =>
    request<AiSubmissionInsights>(`/api/forms/${encodeURIComponent(formId)}/ai-insights`, { method: 'POST' })
      .then((result) => ({
        ...result,
        summary: brandAiCopy(result.summary),
        highlights: result.highlights.map(brandAiCopy),
        anomalies: result.anomalies.map(brandAiCopy),
        themes: result.themes.map((theme) => ({ ...theme, topic: brandAiCopy(theme.topic) })),
      })),
  generateFormWithAI: generateAiForm,
  streamFormWithAI: streamAiForm,
};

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

interface AiFormRequest {
  prompt: string;
  mode?: 'new' | 'refine' | 'inline' | 'auto';
  insertAt?: { pageId: string; index: number };
  currentSchema?: FormSchema | null;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  llmConfig?: { baseUrl?: string; apiKey?: string; model?: string };
  model?: string;
}

interface AiFormMetadata {
  highlights: string[];
  changedFieldIds?: string[];
  patchSummary?: string[];
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();
export function onApiUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

async function request<T>(url: string, init?: RequestInit, opts?: { skipUnauthorizedEvent?: boolean }): Promise<T> {
  const { headers: extraHeaders, ...restInit } = init ?? {};
  const res = await fetch(url, {
    credentials: 'include',
    ...restInit,
    headers: { 'Content-Type': 'application/json', ...(extraHeaders ?? {}) },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({ error: res.statusText }))) as {
      error?: string;
      code?: string;
      details?: unknown;
      currentUpdatedAt?: string;
    };
    if (res.status === 401 && !opts?.skipUnauthorizedEvent) {
      unauthorizedListeners.forEach((fn) => fn());
    }
    throw new ApiError(err.error || `HTTP ${res.status}`, res.status, err.code, err.details ?? err);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // --- Auth & Multi-tenant Workspace ---
  authStatus: () =>
    request<{ hasAnyUser: boolean; legacyFormCount: number }>('/api/auth/status', undefined, {
      skipUnauthorizedEvent: true,
    }),
  authMe: () =>
    request<{ user: AuthUser | null }>('/api/auth/me', undefined, {
      skipUnauthorizedEvent: true,
    }),
  authRegister: (payload: { email: string; password: string; name: string; workspaceName?: string }) =>
    request<{ user: AuthUser; claimedLegacyForms: number }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipUnauthorizedEvent: true }
    ),
  authLogin: (payload: { email: string; password: string }) =>
    request<{ user: AuthUser }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      { skipUnauthorizedEvent: true }
    ),
  authLogout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, { skipUnauthorizedEvent: true }),

  // --- Forms (Admin / Workspace Scoped) ---
  listForms: (opts?: { includeDeleted?: boolean; folder?: string }) => {
    const params = new URLSearchParams();
    if (opts?.includeDeleted) params.set('includeDeleted', '1');
    if (opts?.folder) params.set('folder', opts.folder);
    const qs = params.toString();
    return request<FormSummary[]>(`/api/forms${qs ? `?${qs}` : ''}`);
  },
  getForm: (id: string) => request<FormSchema>(`/api/forms/${encodeURIComponent(id)}`),
  getPublicForm: (idOrSlug: string, password?: string) =>
    request<PublicFormPayload>(
      `/api/public/forms/${encodeURIComponent(idOrSlug)}`,
      password ? { headers: { 'X-Form-Password': password } } : undefined,
      { skipUnauthorizedEvent: true }
    ),
  createForm: (payload: Partial<FormSchema>) =>
    request<FormSchema>('/api/forms', { method: 'POST', body: JSON.stringify(payload) }),
  updateForm: (id: string, schema: FormSchema, expectedUpdatedAt?: string) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: expectedUpdatedAt ? { 'If-Unmodified-Since-Version': expectedUpdatedAt } : undefined,
      body: JSON.stringify(schema),
    }),
  publishForm: (id: string) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  listVersions: (id: string) =>
    request<FormVersionSnapshot[]>(`/api/forms/${encodeURIComponent(id)}/versions`),
  rollbackVersion: (id: string, version: number) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/versions/${version}/rollback`, {
      method: 'POST',
    }),
  duplicateForm: (id: string) =>
    request<FormSchema>(`/api/forms/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
  deleteForm: (id: string) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  restoreForm: (id: string) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  purgeForm: (id: string) =>
    request<{ ok: boolean }>(`/api/forms/${encodeURIComponent(id)}/purge`, { method: 'DELETE' }),

  // --- Real File Uploads ---
  uploadFile: async (formId: string, file: File): Promise<UploadedFileRef> => {
    const res = await fetch(`/api/public/forms/${encodeURIComponent(formId)}/uploads`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: file,
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
      throw new ApiError(err.error || `上传失败 (${res.status})`, res.status);
    }
    return res.json() as Promise<UploadedFileRef>;
  },

  uploadWorkspaceAsset: async (formId: string, file: File): Promise<UploadedFileRef> => {
    const res = await fetch(`/api/forms/${encodeURIComponent(formId)}/assets`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name),
      },
      body: file,
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
      throw new ApiError(err.error || `上传失败 (${res.status})`, res.status);
    }
    return res.json() as Promise<UploadedFileRef>;
  },

  // --- Templates ---
  listTemplates: () => request<FormTemplate[]>('/api/templates'),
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
  getAiStatus: () =>
    request<{
      antigravityConfigured?: boolean;
      tokenpoolConfigured: boolean;
      fallbackLlmConfigured: boolean;
      defaultModel: string;
      queueDepth?: number;
      models: Array<{ id: string; label: string; provider: 'antigravity' | 'tokenpool' | 'fallback' | 'local' }>;
    }>('/api/ai/status'),

  summarizeSubmissions: (formId: string) =>
    request<AiSubmissionInsights>(`/api/forms/${encodeURIComponent(formId)}/ai-insights`, { method: 'POST' }),

  generateFormWithAI: (payload: AiFormRequest) =>
    request<
      AiFormMetadata & {
        reply: string;
        schema: FormSchema;
        engine: string;
        model?: string;
      }
    >('/api/ai/generate-form', { method: 'POST', body: JSON.stringify(payload) }),

  streamFormWithAI: async (
    payload: AiFormRequest,
    handlers: {
      onStep?: (step: {
        id: string;
        label: string;
        status: 'running' | 'done' | 'fallback';
        detail?: string;
        durationMs?: number;
      }) => void;
      onToken?: (text: string) => void;
      onArtifact?: (
        data: AiFormMetadata & {
          schema: FormSchema;
          engine: string;
          model: string;
        }
      ) => void;
      onDone?: (data: AiFormMetadata & { reply: string; engine: string; model: string }) => void;
      onError?: (message: string) => void;
    },
    signal?: AbortSignal
  ): Promise<void> => {
    const res = await fetch('/api/ai/stream-form', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok || !res.body) {
      const err = (await res.json().catch(() => ({ error: res.statusText }))) as { error?: string };
      if (res.status === 401) unauthorizedListeners.forEach((fn) => fn());
      throw new ApiError(err.error || `HTTP ${res.status}`, res.status);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedDone = false;
    let receivedError = false;

    const processBlocks = (blocks: string[]) => {
      for (const block of blocks) {
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
        }
        if (dataLines.length === 0) continue;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
        } catch {
          continue;
        }

        if (eventName === 'step') handlers.onStep?.(parsed as never);
        else if (eventName === 'token') handlers.onToken?.(String(parsed.text ?? ''));
        else if (eventName === 'artifact') handlers.onArtifact?.(parsed as never);
        else if (eventName === 'done') {
          receivedDone = true;
          handlers.onDone?.(parsed as never);
        } else if (eventName === 'error') {
          receivedError = true;
          handlers.onError?.(String(parsed.message ?? 'Error'));
        }
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) processBlocks(buffer.split('\n\n'));
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        processBlocks(blocks);
      }

      if (!signal?.aborted && !receivedDone && !receivedError) {
        throw new Error('连接意外中断（服务端重启或网络波动），请点击重新生成');
      }
    } finally {
      reader.releaseLock();
    }
  },
};

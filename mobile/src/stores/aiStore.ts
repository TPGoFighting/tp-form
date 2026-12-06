import { create } from 'zustand';
import { api, brandAiCopy, streamAiForm, type AiFormArtifact, type AiFormRequest, type AiStep } from '../lib/api';
import { readLocal, scopedKey, writeLocal } from '../lib/storage';
import type { FormSchema } from '../shared/schema';
import { getWorkspaceSession, isCurrentSession, useAuthStore, type WorkspaceSession } from './authStore';
import { useDevModeStore } from './devModeStore';
import { useEditorStore } from './editorStore';
import { useWorkspaceStore } from './workspaceStore';

export const WORKSPACE_AI_THREAD = 'workspace';

type AiModel = Awaited<ReturnType<typeof api.getAiStatus>>['models'][number];
type ChatMessage = { role: 'user' | 'assistant'; content: string };
type CustomLlm = NonNullable<AiFormRequest['llmConfig']>;
type StreamingState = 'idle' | 'thinking' | 'streaming';
type ApplyResult = { status: 'applied'; formId: string } | { status: 'conflict' | 'unavailable' };

export interface AiArtifact {
  result: AiFormArtifact;
  baseSchema: FormSchema | null;
  diff: { addedFields: number; changedPages: number; addedRules: number };
  status: 'ready' | 'applied' | 'reverted';
  appliedSchema?: FormSchema;
  replacedSchema?: FormSchema;
}

export interface AiThread {
  messages: ChatMessage[];
  artifact: AiArtifact | null;
}

export const emptyAiThread: AiThread = { messages: [], artifact: null };

interface AiState {
  threads: Record<string, AiThread>;
  models: AiModel[];
  online: boolean;
  selectedModel: string;
  autoApply: boolean;
  customLlm: CustomLlm | null;
  streamingState: StreamingState;
  activeThreadId: string | null;
  steps: AiStep[];
  streamText: string;
  error: string | null;
  applying: boolean;
  loadThread: (threadId: string) => Promise<void>;
  fetchModels: () => Promise<void>;
  setSelectedModel: (id: string) => void;
  setAutoApply: (enabled: boolean) => void;
  setCustomLlm: (value: CustomLlm | null) => void;
  sendPrompt: (input: { threadId: string; prompt: string; mode?: 'new' | 'refine'; currentSchema?: FormSchema | null }) => Promise<void>;
  abort: () => void;
  applyArtifact: (threadId: string, force?: boolean) => Promise<ApplyResult>;
  discardArtifact: (threadId: string) => void;
  revertArtifact: (threadId: string) => Promise<boolean>;
}

const threadKey = (scope: WorkspaceSession, id: string) => scopedKey('ai-thread', scope.endpoint, scope.workspaceId, id);
const threadWrites = new Map<string, Promise<void>>();
let controller: AbortController | null = null;

function comparable(schema: FormSchema | null) {
  if (!schema) return null;
  const {
    updatedAt: _updated, createdAt: _created, publishedAt: _published, publishedVersion: _publishedVersion,
    version: _version, hasUnpublishedChanges: _unpublished, status: _status, archivedFields: _archivedFields,
    slug: _slug, workspaceId: _workspace, ...content
  } = schema;
  return JSON.stringify(content);
}

export function hasArtifactConflict(schema: FormSchema, artifact: AiArtifact) {
  return artifact.status === 'ready' && comparable(schema) !== comparable(artifact.baseSchema);
}

function summarizeDiff(base: FormSchema | null, next: FormSchema) {
  const existingPages = new Map(base?.pages.map((page) => [page.id, page]));
  const existingFields = new Set(base?.pages.flatMap((page) => page.fields.map((field) => field.id)));
  const existingRules = new Set(base?.logicRules.map((rule) => rule.id));
  return {
    addedFields: next.pages.flatMap((page) => page.fields).filter((field) => !existingFields.has(field.id)).length,
    changedPages: next.pages.filter((page) => JSON.stringify(page) !== JSON.stringify(existingPages.get(page.id))).length
      + (base?.pages.filter((page) => !next.pages.some((after) => after.id === page.id)).length ?? 0),
    addedRules: next.logicRules.filter((rule) => !existingRules.has(rule.id)).length,
  };
}

export const useAiStore = create<AiState>((set, get) => {
  function updateThread(scope: WorkspaceSession, id: string, update: (old: AiThread) => AiThread) {
    if (!isCurrentSession(scope)) return;
    const next = update(get().threads[id] ?? emptyAiThread);
    set((state) => ({ threads: { ...state.threads, [id]: next } }));
    const key = threadKey(scope, id);
    const task = (threadWrites.get(key) ?? Promise.resolve()).catch(() => undefined).then(() => writeLocal(key, next));
    threadWrites.set(key, task);
    void task.catch(() => undefined).finally(() => {
      if (threadWrites.get(key) === task) threadWrites.delete(key);
    });
  }

  return {
    threads: {},
    models: [],
    online: false,
    selectedModel: '',
    autoApply: false,
    customLlm: null,
    streamingState: 'idle',
    activeThreadId: null,
    steps: [],
    streamText: '',
    error: null,
    applying: false,
    loadThread: async (id) => {
      const scope = getWorkspaceSession();
      if (!scope || get().threads[id]) return;
      const key = threadKey(scope, id);
      await threadWrites.get(key)?.catch(() => undefined);
      const cached = await readLocal<AiThread>(key);
      if (isCurrentSession(scope) && !get().threads[id]) {
        set((state) => ({ threads: { ...state.threads, [id]: cached ?? emptyAiThread } }));
      }
    },
    fetchModels: async () => {
      const scope = getWorkspaceSession();
      if (!scope) return;
      try {
        const status = await api.getAiStatus(scope);
        if (!isCurrentSession(scope)) return;
        const { selectedModel } = get();
        set({
          models: status.models,
          online: Boolean(status.antigravityConfigured || status.tokenpoolConfigured || status.fallbackLlmConfigured),
          selectedModel: status.models.some((model) => model.id === selectedModel) ? selectedModel : '',
        });
      } catch {
        if (isCurrentSession(scope)) set({ online: false });
      }
    },
    setSelectedModel: (selectedModel) => set({ selectedModel }),
    setAutoApply: (autoApply) => set({ autoApply }),
    setCustomLlm: (customLlm) => {
      if (useDevModeStore.getState().devMode) set({ customLlm });
    },
    sendPrompt: async ({ threadId, prompt, mode, currentSchema }) => {
      const scope = getWorkspaceSession();
      const cleanPrompt = prompt.trim();
      if (!scope || !cleanPrompt || controller || get().applying) return;
      await get().loadThread(threadId);
      if (!isCurrentSession(scope) || controller || get().applying) return;
      const thread = get().threads[threadId] ?? emptyAiThread;
      if (thread.artifact?.status === 'ready') return;
      const editor = useEditorStore.getState().schema;
      const base = currentSchema === undefined ? (editor?.id === threadId ? editor : null) : currentSchema;
      const request = new AbortController();
      controller = request;
      const isActive = () => controller === request && !request.signal.aborted && isCurrentSession(scope);

      updateThread(scope, threadId, (previous) => ({
        ...previous, messages: [...previous.messages, { role: 'user', content: brandAiCopy(cleanPrompt) }],
      }));
      set({ activeThreadId: threadId, streamingState: 'thinking', steps: [], streamText: '', error: null });
      const { selectedModel, customLlm } = get();
      let artifact: AiArtifact | null = null;
      let streamText = '';
      let failed = false;
      try {
        await streamAiForm({
          prompt: cleanPrompt,
          mode: mode ?? (base ? 'refine' : 'new'),
          currentSchema: (mode ?? (base ? 'refine' : 'new')) === 'refine' ? base : null,
          history: thread.messages.slice(-12),
          model: selectedModel || undefined,
          llmConfig: useDevModeStore.getState().devMode ? customLlm ?? undefined : undefined,
        }, {
          onStep: (step) => {
            if (!isActive()) return;
            set(({ steps }) => ({
              steps: steps.some((item) => item.id === step.id)
                ? steps.map((item) => item.id === step.id ? step : item)
                : [...steps, step],
            }));
          },
          onToken: (text) => {
            if (!isActive()) return;
            streamText += text;
            set({ streamText: brandAiCopy(streamText), streamingState: 'streaming' });
          },
          onArtifact: (result) => {
            if (isActive()) artifact = { result, baseSchema: base, diff: summarizeDiff(mode === 'new' ? null : base, result.schema), status: 'ready' };
          },
          onDone: ({ reply }) => {
            if (!isActive()) return;
            updateThread(scope, threadId, (previous) => ({
              messages: [...previous.messages, { role: 'assistant', content: reply }],
              artifact: artifact ?? previous.artifact,
            }));
            set({ streamText: '' });
          },
          onError: (error) => {
            failed = true;
            if (isActive()) set({ error });
          },
        }, request.signal, scope);
        if (isActive() && !failed && artifact && get().autoApply) await get().applyArtifact(threadId);
      } catch (error) {
        if (isActive()) set({ error: brandAiCopy(error instanceof Error ? error.message : '生成失败') });
      } finally {
        if (controller === request) {
          controller = null;
          set({ streamingState: 'idle', streamText: '' });
        }
      }
    },
    abort: () => {
      controller?.abort();
      controller = null;
      set({ streamingState: 'idle', streamText: '' });
    },
    applyArtifact: async (id, force = false) => {
      const scope = getWorkspaceSession();
      const artifact = get().threads[id]?.artifact;
      if (!scope || artifact?.status !== 'ready' || get().applying) return { status: 'unavailable' };
      const editor = useEditorStore.getState();
      const current = editor.schema?.id === id ? editor.schema : null;
      if (id !== WORKSPACE_AI_THREAD && !current) return { status: 'unavailable' };
      if (current && !force && hasArtifactConflict(current, artifact)) return { status: 'conflict' };
      set({ applying: true, error: null });
      try {
        const next = artifact.result.schema;
        let applied: FormSchema;
        if (current) {
          editor.mutateSchema((draft) => ({
            ...next, ...{
              id: draft.id, workspaceId: draft.workspaceId, createdAt: draft.createdAt, updatedAt: draft.updatedAt,
              status: draft.status, version: draft.version, publishedVersion: draft.publishedVersion,
              publishedAt: draft.publishedAt, hasUnpublishedChanges: draft.hasUnpublishedChanges,
              slug: draft.slug, archivedFields: draft.archivedFields,
            },
          }));
          applied = useEditorStore.getState().schema ?? current;
        } else {
          applied = await useWorkspaceStore.getState().createForm(next);
        }
        if (!isCurrentSession(scope)) return { status: 'unavailable' };
        updateThread(scope, id, (thread) => ({
          ...thread, artifact: { ...artifact, status: 'applied', appliedSchema: applied, replacedSchema: current ?? undefined },
        }));
        return { status: 'applied', formId: applied.id };
      } catch (error) {
        if (isCurrentSession(scope)) set({ error: brandAiCopy(error instanceof Error ? error.message : '应用失败') });
        return { status: 'unavailable' };
      } finally {
        if (isCurrentSession(scope)) set({ applying: false });
      }
    },
    discardArtifact: (id) => {
      const scope = getWorkspaceSession();
      if (scope && !get().applying) updateThread(scope, id, (thread) => ({ ...thread, artifact: null }));
    },
    revertArtifact: async (id) => {
      const scope = getWorkspaceSession();
      const artifact = get().threads[id]?.artifact;
      if (!scope || artifact?.status !== 'applied' || !artifact.appliedSchema || get().applying) return false;
      set({ applying: true, error: null });
      try {
        const editor = useEditorStore.getState();
        if (artifact.replacedSchema) {
          const prior = artifact.replacedSchema;
          if (comparable(editor.schema) !== comparable(artifact.appliedSchema)) {
            set({ error: '表单有后续改动，无法撤回' });
            return false;
          }
          editor.mutateSchema((draft) => ({
            ...prior, version: draft.version, updatedAt: draft.updatedAt, status: draft.status,
            publishedVersion: draft.publishedVersion, publishedAt: draft.publishedAt,
            hasUnpublishedChanges: draft.hasUnpublishedChanges, archivedFields: draft.archivedFields, slug: draft.slug,
          }));
        } else {
          const latest = await api.getForm(artifact.appliedSchema.id, scope);
          if (!isCurrentSession(scope)) return false;
          if (latest.updatedAt !== artifact.appliedSchema.updatedAt) {
            set({ error: '表单有后续改动，无法撤回' });
            return false;
          }
          await useWorkspaceStore.getState().deleteForm(latest.id);
        }
        if (!isCurrentSession(scope)) return false;
        updateThread(scope, id, (thread) => ({ ...thread, artifact: { ...artifact, status: 'reverted' } }));
        return true;
      } catch (error) {
        if (isCurrentSession(scope)) set({ error: brandAiCopy(error instanceof Error ? error.message : '撤回失败') });
        return false;
      } finally {
        if (isCurrentSession(scope)) set({ applying: false });
      }
    },
  };
});

useAuthStore.subscribe((state, previous) => {
  if (state.token !== previous.token || state.endpoint !== previous.endpoint) {
    useAiStore.getState().abort();
    useAiStore.setState({
      threads: {}, models: [], online: false, selectedModel: '', autoApply: false, customLlm: null,
      activeThreadId: null, steps: [], error: null, applying: false,
    });
  }
});

useDevModeStore.subscribe(({ devMode }) => {
  if (!devMode && useAiStore.getState().customLlm) useAiStore.setState({ customLlm: null });
});

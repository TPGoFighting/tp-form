import { create } from 'zustand';
import { api } from '../lib/api';
import { readLocal, removeLocal, scopedKey, writeLocal } from '../lib/storage';
import type { FormSchema, FormSummary, FormTemplate } from '../shared/schema';
import { getWorkspaceSession, isCurrentSession, useAuthStore, type WorkspaceSession } from './authStore';

interface WorkspaceSnapshot {
  forms: FormSummary[];
  trashForms: FormSummary[];
  templates: FormTemplate[];
  cachedAt: string;
}

type FormMetaPatch = Partial<Pick<FormSchema, 'title' | 'description' | 'cover' | 'share' | 'settings'>>;

interface WorkspaceState {
  forms: FormSummary[];
  trashForms: FormSummary[];
  templates: FormTemplate[];
  loading: boolean;
  offline: boolean;
  error: string | null;
  offlineCache: WorkspaceSnapshot | null;
  fetchForms: () => Promise<void>;
  createForm: (payload?: Partial<FormSchema>) => Promise<FormSchema>;
  duplicateForm: (id: string) => Promise<FormSchema>;
  deleteForm: (id: string) => Promise<void>;
  restoreForm: (id: string) => Promise<void>;
  permanentDelete: (id: string) => Promise<void>;
  updateFormMeta: (id: string, patch: FormMetaPatch) => Promise<FormSchema>;
  clearOfflineCache: () => Promise<void>;
}

const empty = { forms: [], trashForms: [], templates: [], loading: false, offline: false, error: null, offlineCache: null };
const cacheKey = ({ endpoint, workspaceId }: WorkspaceSession) => scopedKey('workspace', endpoint, workspaceId);
let requestId = 0;
let cacheWrites = Promise.resolve();

function queueCacheWrite(write: () => Promise<void>) {
  const result = cacheWrites.then(write);
  cacheWrites = result.catch(() => undefined);
  return result;
}

function requireSession() {
  const scope = getWorkspaceSession();
  if (!scope) throw new Error('请先登录');
  return scope;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  async function refresh(scope: WorkspaceSession) {
    if (!isCurrentSession(scope)) return;
    const currentRequestId = ++requestId;
    const isCurrent = () => currentRequestId === requestId && isCurrentSession(scope);
    set({ loading: true, error: null });
    const cache = readLocal<WorkspaceSnapshot>(cacheKey(scope)).then((snapshot) => {
      if (snapshot && isCurrent() && !get().offlineCache) {
        set({ forms: snapshot.forms, trashForms: snapshot.trashForms, templates: snapshot.templates, offlineCache: snapshot });
      }
    });

    const [activeResult, trashResult, templatesResult] = await Promise.allSettled([
      api.listForms(undefined, scope),
      api.listForms({ includeDeleted: true }, scope),
      api.listTemplates(scope),
    ]);
    await cache;
    if (!isCurrent()) return;
    const current = get();
    const activeRows = activeResult.status === 'fulfilled' ? activeResult.value.filter((form) => !form.deletedAt) : null;
    const trashRows = trashResult.status === 'fulfilled' ? trashResult.value.filter((form) => Boolean(form.deletedAt)) : null;
    const error = activeResult.status === 'rejected' ? activeResult.reason
      : trashResult.status === 'rejected' ? trashResult.reason
      : templatesResult.status === 'rejected' ? templatesResult.reason : null;
    const snapshot = {
      forms: activeRows ?? current.forms,
      trashForms: trashRows ?? current.trashForms,
      templates: templatesResult.status === 'fulfilled' ? templatesResult.value : current.templates,
      cachedAt: new Date().toISOString(),
    };
    const canCache = activeRows !== null || trashRows !== null || templatesResult.status === 'fulfilled';
    set({
      forms: snapshot.forms, trashForms: snapshot.trashForms, templates: snapshot.templates,
      offlineCache: canCache ? snapshot : current.offlineCache,
      offline: activeRows === null, loading: false,
      error: error ? (error instanceof Error ? error.message : '无法读取工作区') : null,
    });
    if (canCache) {
      void queueCacheWrite(() => isCurrent() ? writeLocal(cacheKey(scope), snapshot) : Promise.resolve()).catch(() => undefined);
    }
  }

  async function change<T>(task: (scope: WorkspaceSession) => Promise<T>) {
    const scope = requireSession();
    const result = await task(scope);
    await refresh(scope);
    return result;
  }

  return {
    ...empty,
    fetchForms: async () => { await refresh(requireSession()); },
    createForm: (payload = {}) => change((scope) => api.createForm(payload, scope)),
    duplicateForm: (id) => change((scope) => api.duplicateForm(id, scope)),
    deleteForm: async (id) => { await change((scope) => api.deleteForm(id, scope)); },
    restoreForm: async (id) => { await change((scope) => api.restoreForm(id, scope)); },
    permanentDelete: async (id) => { await change((scope) => api.purgeForm(id, scope)); },
    updateFormMeta: (id, patch) => change(async (scope) => {
      const schema = await api.getForm(id, scope);
      const settings = patch.settings ? { ...schema.settings, ...patch.settings } : schema.settings;
      return api.updateForm(id, { ...schema, ...patch, settings }, schema.updatedAt, scope);
    }),
    clearOfflineCache: async () => {
      const scope = requireSession();
      ++requestId;
      if (isCurrentSession(scope)) set({ offlineCache: null, loading: false });
      await queueCacheWrite(() => removeLocal(cacheKey(scope)));
    },
  };
});

useAuthStore.subscribe((state, previous) => {
  if (state.token !== previous.token || state.endpoint !== previous.endpoint) {
    ++requestId;
    useWorkspaceStore.setState(empty);
  }
});

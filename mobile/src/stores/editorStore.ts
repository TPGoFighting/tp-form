import { create } from 'zustand';
import { api, ApiError } from '../lib/api';
import { readLocal, scopedKey, writeLocal } from '../lib/storage';
import type { FormSchema } from '../shared/schema';
import { getWorkspaceSession, isCurrentSession, type WorkspaceSession } from './authStore';

export interface EditorConflict {
  message: string;
  currentUpdatedAt?: string;
}

interface OfflineDraft {
  schema: FormSchema;
  baseUpdatedAt: string;
  dirty: boolean;
}

interface EditorState {
  schema: FormSchema | null;
  version: number;
  revision: number;
  dirty: boolean;
  loading: boolean;
  saving: boolean;
  publishing: boolean;
  saveError: string | null;
  draftError: string | null;
  conflict: EditorConflict | null;
  undoStack: FormSchema[];
  redoStack: FormSchema[];
  selectedFieldId: string | null;
  activePageId: string | null;
  loadForm: (id: string) => Promise<FormSchema | null>;
  mutateSchema: (edit: (draft: FormSchema) => FormSchema | void) => void;
  selectField: (id: string | null) => void;
  setActivePage: (id: string) => void;
  undo: () => void;
  redo: () => void;
  saveNow: () => Promise<boolean>;
  resolveConflictReload: () => Promise<boolean>;
  resolveConflictOverwrite: () => Promise<boolean>;
  publishForm: () => Promise<FormSchema | null>;
  reset: () => void;
}

const empty = {
  schema: null, version: 0, dirty: false, loading: false, saving: false, publishing: false, saveError: null,
  draftError: null, conflict: null, undoStack: [], redoStack: [], selectedFieldId: null, activePageId: null,
};
const stackLimit = 50;
const draftKey = (scope: WorkspaceSession, id: string) => scopedKey('form-draft', scope.endpoint, scope.workspaceId, id);
const draftWrites = new Map<string, Promise<void>>();
const cloneSchema = (schema: FormSchema) => JSON.parse(JSON.stringify(schema)) as FormSchema;

export const SERVER_SCHEMA_FIELDS = [
  'id', 'workspaceId', 'version', 'status', 'createdAt', 'updatedAt',
  'publishedVersion', 'publishedAt', 'hasUnpublishedChanges', 'slug', 'archivedFields',
] as const satisfies ReadonlyArray<keyof FormSchema>;

export function alignServerFields(schema: FormSchema, server: FormSchema): FormSchema {
  return {
    ...schema, id: server.id, workspaceId: server.workspaceId, version: server.version, status: server.status,
    createdAt: server.createdAt, updatedAt: server.updatedAt, publishedVersion: server.publishedVersion,
    publishedAt: server.publishedAt, hasUnpublishedChanges: server.hasUnpublishedChanges, slug: server.slug,
    archivedFields: server.archivedFields,
  };
}

let generation = 0;
let loadRequest = 0;
let baseUpdatedAt = '';
let timer: ReturnType<typeof setTimeout> | undefined;
let saveTask: Promise<boolean> | null = null;

export const useEditorStore = create<EditorState>((set, get) => {
  function current(scope: WorkspaceSession, owner: number) {
    return generation === owner && isCurrentSession(scope);
  }

  function persistDraft(scope: WorkspaceSession, draft: OfflineDraft, owner: number) {
    const key = draftKey(scope, draft.schema.id);
    const task = (draftWrites.get(key) ?? Promise.resolve()).catch(() => undefined).then(() => writeLocal(key, draft));
    draftWrites.set(key, task);
    void task.then(
      () => { if (current(scope, owner) && draftWrites.get(key) === task) set({ draftError: null }); },
      () => { if (current(scope, owner) && draftWrites.get(key) === task) set({ draftError: '无法在此设备保存草稿' }); },
    ).finally(() => { if (draftWrites.get(key) === task) draftWrites.delete(key); });
  }

  function hydrateEditor(schema: FormSchema, dirty: boolean, conflict: EditorConflict | null) {
    set((state) => ({
      ...empty, schema, version: schema.version, revision: state.revision + 1, dirty, conflict, activePageId: schema.pages[0]?.id ?? null,
    }));
  }

  function scheduleSave() {
    clearTimeout(timer);
    if (!get().conflict && !get().publishing) {
      timer = setTimeout(() => { void get().saveNow(); }, 850);
    }
  }

  function change(schema: FormSchema, undoStack: FormSchema[], redoStack: FormSchema[]) {
    const scope = getWorkspaceSession();
    if (!scope) return;
    const { activePageId, selectedFieldId, revision } = get();
    const page = schema.pages.find((entry) => entry.id === activePageId) ?? schema.pages[0];
    set({
      schema, dirty: true, undoStack, redoStack, revision: revision + 1, activePageId: page?.id ?? null,
      selectedFieldId: page?.fields.some((field) => field.id === selectedFieldId) ? selectedFieldId : null,
    });
    persistDraft(scope, { schema, baseUpdatedAt, dirty: true }, generation);
    scheduleSave();
  }

  function flush(expected?: string) {
    if (saveTask) return saveTask;
    const scope = getWorkspaceSession();
    const owner = generation;
    const before = get();
    if (!scope || !before.schema || before.publishing) return Promise.resolve(false);
    if (before.conflict && expected === undefined) return Promise.resolve(false);
    if (!before.dirty) return Promise.resolve(true);
    const schema = before.schema;
    const task = (async () => {
      set({ saving: true, saveError: null });
      try {
        const remote = await api.updateForm(schema.id, schema, expected ?? baseUpdatedAt, scope);
        if (!current(scope, owner)) return false;
        baseUpdatedAt = remote.updatedAt;
        const latest = get();
        const dirty = latest.revision !== before.revision;
        const next = dirty && latest.schema ? alignServerFields(latest.schema, remote) : remote;
        set({ schema: next, dirty, version: remote.version, conflict: null });
        persistDraft(scope, { schema: next, baseUpdatedAt, dirty }, owner);
        if (dirty) scheduleSave();
        return !dirty;
      } catch (error) {
        if (!current(scope, owner)) return false;
        recordSaveError(error);
        return false;
      } finally {
        if (current(scope, owner)) set({ saving: false });
      }
    })();
    saveTask = task;
    void task.finally(() => { if (saveTask === task) saveTask = null; });
    return task;
  }

  function recordSaveError(error: unknown) {
    const message = error instanceof Error ? error.message : '保存失败';
    if (error instanceof ApiError && error.status === 409 && error.code === 'VERSION_CONFLICT') {
      const details = error.details as { currentUpdatedAt?: string } | undefined;
      set({ conflict: { message, currentUpdatedAt: details?.currentUpdatedAt }, saveError: message });
    } else {
      set({ saveError: message });
    }
  }

  return {
    ...empty,
    revision: 0,
    loadForm: async (id) => {
      const scope = getWorkspaceSession();
      if (!scope) return null;
      const request = ++loadRequest;
      const existing = get().schema;
      if (existing?.id === id && get().dirty) return existing;
      if (saveTask) await saveTask;
      if (request !== loadRequest || !isCurrentSession(scope)) return null;
      const owner = ++generation;
      clearTimeout(timer);
      saveTask = null;
      set({ ...empty, loading: true });
      const key = draftKey(scope, id);
      await draftWrites.get(key)?.catch(() => undefined);
      const draft = await readLocal<OfflineDraft>(key);
      try {
        const remote = await api.getForm(id, scope);
        if (!current(scope, owner)) return null;
        if (draft?.dirty) {
          baseUpdatedAt = draft.baseUpdatedAt;
          const conflict = remote.updatedAt !== draft.baseUpdatedAt
            ? { message: '表单已在其他设备被更新', currentUpdatedAt: remote.updatedAt }
            : null;
          hydrateEditor(draft.schema, true, conflict);
          scheduleSave();
          return draft.schema;
        }
        baseUpdatedAt = remote.updatedAt;
        hydrateEditor(remote, false, null);
        persistDraft(scope, { schema: remote, baseUpdatedAt, dirty: false }, owner);
        return remote;
      } catch (error) {
        if (!current(scope, owner)) return null;
        if (draft && !(error instanceof ApiError && [403, 404].includes(error.status))) {
          baseUpdatedAt = draft.baseUpdatedAt;
          hydrateEditor(draft.schema, draft.dirty, null);
        }
        set({ loading: false, saveError: error instanceof Error ? error.message : '无法读取草稿' });
        return get().schema;
      }
    },
    mutateSchema: (edit) => {
      const { schema, undoStack } = get();
      if (!schema) return;
      const draft = cloneSchema(schema);
      const next = edit(draft) ?? draft;
      if (JSON.stringify(next) !== JSON.stringify(schema)) {
        change(next, [...undoStack, schema].slice(-stackLimit), []);
      }
    },
    selectField: (selectedFieldId) => set({ selectedFieldId }),
    setActivePage: (activePageId) => set({ activePageId, selectedFieldId: null }),
    undo: () => {
      const { schema, undoStack, redoStack } = get();
      const previous = undoStack.at(-1);
      if (schema && previous) change(alignServerFields(previous, schema), undoStack.slice(0, -1), [...redoStack, schema]);
    },
    redo: () => {
      const { schema, undoStack, redoStack } = get();
      const next = redoStack.at(-1);
      if (schema && next) change(alignServerFields(next, schema), [...undoStack, schema], redoStack.slice(0, -1));
    },
    saveNow: () => {
      clearTimeout(timer);
      return flush();
    },
    resolveConflictReload: async () => {
      const scope = getWorkspaceSession();
      const schema = get().schema;
      if (!scope || !schema || !get().conflict) return false;
      const owner = generation;
      const revision = get().revision;
      try {
        const remote = await api.getForm(schema.id, scope);
        if (!current(scope, owner) || get().revision !== revision) return false;
        baseUpdatedAt = remote.updatedAt;
        hydrateEditor(remote, false, null);
        persistDraft(scope, { schema: remote, baseUpdatedAt, dirty: false }, owner);
        return true;
      } catch (error) {
        if (current(scope, owner)) recordSaveError(error);
        return false;
      }
    },
    resolveConflictOverwrite: async () => {
      const scope = getWorkspaceSession();
      const { schema, conflict } = get();
      if (!scope || !schema || !conflict) return false;
      const owner = generation;
      try {
        const expected = conflict.currentUpdatedAt ?? (await api.getForm(schema.id, scope)).updatedAt;
        return current(scope, owner) && await flush(expected);
      } catch (error) {
        if (current(scope, owner)) recordSaveError(error);
        return false;
      }
    },
    publishForm: async () => {
      const scope = getWorkspaceSession();
      const owner = generation;
      if (!scope || get().publishing) return null;
      if (!await get().saveNow() || !current(scope, owner) || get().publishing) return null;
      const { schema, revision } = get();
      if (!schema || get().dirty) return null;
      set({ publishing: true, saveError: null });
      try {
        const remote = await api.publishForm(schema.id, scope);
        if (!current(scope, owner)) return null;
        baseUpdatedAt = remote.updatedAt;
        const latest = get();
        const dirty = latest.revision !== revision;
        const next = dirty && latest.schema ? alignServerFields(latest.schema, remote) : remote;
        set({ schema: next, dirty, version: remote.version, publishing: false });
        persistDraft(scope, { schema: next, baseUpdatedAt, dirty }, owner);
        if (dirty) scheduleSave();
        return remote;
      } catch (error) {
        if (current(scope, owner)) {
          set({ publishing: false });
          recordSaveError(error);
          if (get().dirty) scheduleSave();
        }
        return null;
      }
    },
    reset: () => {
      ++generation;
      clearTimeout(timer);
      saveTask = null;
      baseUpdatedAt = '';
      set(empty);
    },
  };
});

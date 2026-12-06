import { create } from 'zustand';
import type { FieldType, FormField, FormSchema } from '../../shared/schema.ts';
import { toast } from 'sonner';
import { ApiError, api } from '../api.ts';
import '../plugins/index.ts';
import { fieldRegistry } from '../registry.ts';
import { useWorkspaceStore } from './workspaceStore.ts';

export type StudioTab = 'build' | 'logic' | 'integrations' | 'data';
export type ViewportSize = 'desktop' | 'tablet' | 'mobile';
type ThemeDrawerTab = 'theme' | 'settings';
type MutationOptions = { mergeKey?: string };
export type UpdateFieldOptions = MutationOptions & { merge?: boolean };

const HISTORY_LIMIT = 120;
const MERGE_WINDOW = 700;
const CONFLICT_MESSAGE = '表单已在其他标签页或设备更新';
const savedStatus = { saveStatus: 'saved', saveConflict: false, saveError: null } as const;

function withServerMetadata(form: FormSchema, server: FormSchema, dirty: boolean): FormSchema {
  if (server.status === 'draft' && form.status === 'draft' && form.updatedAt === server.updatedAt
    && form.version === server.version && form.hasUnpublishedChanges === server.hasUnpublishedChanges
    && form.publishedAt === server.publishedAt && form.publishedVersion === server.publishedVersion) return form;
  return {
    ...form,
    status: server.status,
    version: server.version,
    publishedVersion: server.publishedVersion,
    publishedAt: server.publishedAt,
    hasUnpublishedChanges: dirty && server.status === 'published' ? true : server.hasUnpublishedChanges,
    updatedAt: server.updatedAt,
  };
}

interface StudioStore {
  form: FormSchema | null;
  past: FormSchema[];
  future: FormSchema[];
  activeTab: StudioTab;
  viewport: ViewportSize;
  saveStatus: 'saved' | 'saving' | 'error';
  saveConflict: boolean;
  saveError: string | null;
  lastSavedUpdatedAt: string | undefined;
  selectedPageId: string;
  selectedFieldId: string | null;
  inspectorOpen: boolean;
  themeDrawerOpen: boolean;
  themeDrawerTab: ThemeDrawerTab;
  aiOpen: boolean;
  highlightedFieldIds: string[];
  aiRefineFieldId: string | null;
  locateFieldIds: string[];
  privateKeys: Record<string, JsonWebKey>;
  loadForm: (id: string) => Promise<void>;
  resetForm: (schema: FormSchema | null) => void;
  mutateForm: (updater: (prev: FormSchema) => FormSchema, options?: MutationOptions) => void;
  undo: () => void;
  redo: () => void;
  insertField: (type: FieldType, pageId?: string, index?: number, label?: string) => void;
  updateField: (fieldId: string, patch: Partial<FormField>, options?: UpdateFieldOptions) => void;
  deleteField: (fieldId: string) => void;
  duplicateField: (fieldId: string) => void;
  moveField: (pageId: string, fromIdx: number, toIdx: number) => void;
  moveFieldToPage: (fieldId: string, targetPageId: string, targetIndex?: number) => void;
  reorderFieldOption: (fieldId: string, fromIdx: number, toIdx: number) => void;
  addPage: (title?: string, afterPageId?: string) => void;
  splitPage: (pageId: string, index: number) => void;
  renamePage: (pageId: string, title: string) => void;
  deletePage: (pageId: string) => void;
  applyAiArtifact: (schema: FormSchema, changedFieldIds?: string[]) => boolean;
  setHighlightedFields: (ids: string[]) => void;
  locateFields: (ids: string[]) => void;
  openInspector: (fieldId: string) => void;
  closeInspector: () => void;
  setThemeDrawerOpen: (open: boolean, tab?: ThemeDrawerTab) => void;
  setAiOpen: (open: boolean, fieldId?: string) => void;
  setSelectedPageId: (id: string) => void;
  setSelectedFieldId: (id: string | null) => void;
  setActiveTab: (tab: StudioTab) => void;
  setViewport: (viewport: ViewportSize) => void;
  publishCurrentForm: () => Promise<FormSchema | null>;
  rollbackToVersion: (version: number) => Promise<void>;
  reloadFromServer: () => Promise<void>;
  forceOverwriteServer: () => Promise<void>;
  cachePrivateKey: (formId: string, jwk: JsonWebKey) => void;
  flushAutoSave: () => Promise<void>;
}

function removeLogicReferences(form: FormSchema, fieldIds: Set<string>, pageId?: string): FormSchema['logicRules'] {
  return form.logicRules.flatMap((rule) => {
    if (rule.conditions.some((condition) => fieldIds.has(condition.fieldId))) return [];
    const actions = rule.actions.filter((action) => {
      if (action.type === 'jump_page') return action.targetId !== pageId;
      return action.type === 'jump_submit' || !fieldIds.has(action.targetId);
    });
    return actions.length ? [{ ...rule, actions }] : [];
  });
}

export const useStudioStore = create<StudioStore>((set, get) => {
  let savedForm: FormSchema | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let highlightTimer: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> | undefined;
  let publishing: Promise<FormSchema | null> | undefined;
  let loadRequest = 0;
  let session = 0;
  let lastEdit: { key: string; at: number } | undefined;
  let lastSaveErrorToast = -Infinity;

  const refreshForms = () => { void useWorkspaceStore.getState().fetchForms().catch(() => {}); };

  function setSaveError(error: unknown) {
    const conflict = error instanceof ApiError && error.status === 409;
    const message = conflict ? CONFLICT_MESSAGE : error instanceof Error ? error.message : '自动保存失败';
    if (conflict && !get().saveConflict) toast.error(message);
    if (!conflict && Date.now() - lastSaveErrorToast >= 4000) {
      lastSaveErrorToast = Date.now();
      toast.error('自动保存失败，可点击顶栏重试');
    }
    set({ saveStatus: 'error', saveConflict: conflict || get().saveConflict, saveError: message });
  }

  function acceptSaved(form: FormSchema, server: FormSchema) {
    const current = get().form;
    if (!current) return;
    savedForm = server;
    const dirty = current !== form;
    set({
      ...savedStatus,
      form: dirty ? withServerMetadata(current, server, true) : server,
      lastSavedUpdatedAt: server.updatedAt,
      saveStatus: dirty ? 'saving' : 'saved',
    });
    refreshForms();
  }

  function saveSnapshot(form: FormSchema, overwrite = false) {
    const requestSession = session;
    const expected = get().lastSavedUpdatedAt;
    set({ saveStatus: 'saving' });
    saving = (overwrite ? api.updateForm(form.id, form) : api.updateForm(form.id, form, expected))
      .then((server) => {
        if (requestSession === session) acceptSaved(form, server);
      }).catch((error: unknown) => {
        if (requestSession === session) setSaveError(error);
        throw error;
      }).finally(() => { saving = undefined; });
    return saving;
  }

  async function savePending(): Promise<void> {
    clearTimeout(saveTimer);
    const requestSession = session;
    while (requestSession === session) {
      if (saving) {
        await saving;
        continue;
      }
      const { form, saveConflict } = get();
      if (!form || form === savedForm) return;
      if (saveConflict) throw new ApiError(CONFLICT_MESSAGE, 409);
      await saveSnapshot(form);
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    const { form, saveConflict } = get();
    if (saveConflict) return;
    const dirty = form !== savedForm || !!saving || !!publishing;
    if (!dirty) {
      set(savedStatus);
    } else {
      set({ saveStatus: 'saving', saveError: null });
      if (!publishing && !saving) {
        saveTimer = setTimeout(() => { void savePending().catch(() => {}); }, 450);
      }
    }
  }

  function commit(form: FormSchema, past: FormSchema[], future: FormSchema[], alreadySaved = false) {
    const state = get();
    const page = form.pages.find((item) => item.id === state.selectedPageId) ?? form.pages[0];
    const selectedFieldId = page?.fields.some((field) => field.id === state.selectedFieldId)
      ? state.selectedFieldId
      : null;
    set({
      ...(alreadySaved ? { ...savedStatus, lastSavedUpdatedAt: form.updatedAt } : {}),
      form, past, future, selectedPageId: page?.id ?? '', selectedFieldId,
      inspectorOpen: selectedFieldId !== null && state.inspectorOpen,
    });
    if (!alreadySaved) scheduleSave();
  }

  function reset(schema: FormSchema | null) {
    session++;
    lastEdit = undefined;
    lastSaveErrorToast = -Infinity;
    clearTimeout(saveTimer);
    clearTimeout(highlightTimer);
    savedForm = schema;
    set({
      form: schema, past: [], future: [], ...savedStatus, lastSavedUpdatedAt: schema?.updatedAt,
      selectedPageId: schema?.pages[0]?.id ?? '', selectedFieldId: null, inspectorOpen: false,
      highlightedFieldIds: [], locateFieldIds: [], themeDrawerOpen: false, aiRefineFieldId: null,
    });
  }

  return {
    form: null,
    past: [],
    future: [],
    activeTab: 'build',
    viewport: 'desktop',
    ...savedStatus,
    lastSavedUpdatedAt: undefined,
    selectedPageId: '',
    selectedFieldId: null,
    inspectorOpen: false,
    themeDrawerOpen: false,
    themeDrawerTab: 'theme',
    aiOpen: false,
    aiRefineFieldId: null,
    locateFieldIds: [],
    highlightedFieldIds: [],
    privateKeys: {},
    resetForm(schema) {
      loadRequest++;
      reset(schema);
    },
    async loadForm(id) {
      const request = ++loadRequest;
      await get().flushAutoSave();
      if (request !== loadRequest) return;
      const schema = await api.getForm(id);
      if (request !== loadRequest) return;
      await get().flushAutoSave();
      if (request === loadRequest) get().resetForm(schema);
    },
    mutateForm(updater, options) {
      const { form, past } = get();
      if (!form) return;
      const next = updater(form);
      if (next === form) return;
      const key = options?.mergeKey;
      const at = Date.now();
      const merge = key && lastEdit?.key === key && at - lastEdit.at <= MERGE_WINDOW;
      lastEdit = key ? { key, at } : undefined;
      commit(withServerMetadata(next, form, true), merge ? past : [...past.slice(1 - HISTORY_LIMIT), form], []);
    },
    undo() {
      const { form, past, future } = get();
      const previous = past.at(-1);
      lastEdit = undefined;
      if (form && previous) {
        const restored = previous === savedForm ? previous : withServerMetadata(previous, form, true);
        commit(restored, past.slice(0, -1), [form, ...future]);
      }
    },
    redo() {
      const { form, past, future } = get();
      lastEdit = undefined;
      if (form && future[0]) commit(withServerMetadata(future[0], form, true), [...past, form], future.slice(1));
    },
    insertField(type, pageId, index, label) {
      const { form, selectedPageId } = get();
      const plugin = fieldRegistry.get(type);
      if (!form || !plugin) return;
      const target = form.pages.find((page) => page.id === (pageId ?? selectedPageId))
        ?? (pageId === undefined ? form.pages[0] : undefined);
      if (!target) return;

      const field = { ...plugin.defaultField(), id: 'f_' + Math.random().toString(36).slice(2) };
      if (label !== undefined) field.label = label;
      const fields = [...target.fields];
      const position = index === undefined || !Number.isFinite(index) ? fields.length : Math.max(0, Math.min(index, fields.length));
      fields.splice(position, 0, field);
      get().mutateForm((prev) => ({
        ...prev,
        pages: prev.pages.map((page) => page.id === target.id ? { ...page, fields } : page),
      }));
      set({ selectedPageId: target.id, selectedFieldId: field.id });
    },
    updateField(fieldId, patch, options) {
      const current = get().form?.pages.flatMap((page) => page.fields).find((field) => field.id === fieldId);
      const keys = (Object.keys(patch) as (keyof FormField)[]).filter((key) => key !== 'id' && !Object.is(patch[key], current?.[key]));
      if (!current || !keys.length) return;
      const textOnly = keys.every((key) => key === 'label' || key === 'placeholder'
        || (key === 'options' && current.options?.length === patch.options?.length));
      const shouldMerge = options?.merge ?? textOnly;
      const mutationOptions: MutationOptions | undefined = options?.merge === false
        ? undefined
        : options?.mergeKey !== undefined
          ? { mergeKey: options.mergeKey }
          : shouldMerge
            ? { mergeKey: `field:${fieldId}:${keys.sort().join(',')}` }
            : undefined;
      get().mutateForm((form) => ({
        ...form,
        pages: form.pages.map((page) => page.fields.includes(current)
          ? { ...page, fields: page.fields.map((field) => field === current ? { ...field, ...patch, id: field.id } : field) }
          : page),
      }), mutationOptions);
    },
    deleteField(fieldId) {
      get().mutateForm((form) => {
        const page = form.pages.find((item) => item.fields.some((field) => field.id === fieldId));
        if (!page) return form;
        return {
          ...form,
          pages: form.pages.map((item) => item === page ? { ...item, fields: item.fields.filter((field) => field.id !== fieldId) } : item),
          logicRules: removeLogicReferences(form, new Set([fieldId])),
        };
      });
    },
    duplicateField(fieldId) {
      const { form } = get();
      const page = form?.pages.find((item) => item.fields.some((field) => field.id === fieldId));
      if (!page) return;
      const fields = [...page.fields];
      const position = fields.findIndex((field) => field.id === fieldId);
      const copy = structuredClone(fields[position]);
      copy.id = 'f_' + Math.random().toString(36).slice(2);
      copy.label += ' (副本)';
      fields.splice(position + 1, 0, copy);
      get().mutateForm((prev) => ({ ...prev, pages: prev.pages.map((item) => item === page ? { ...item, fields } : item) }));
      set({ selectedPageId: page.id, selectedFieldId: copy.id });
    },
    moveField(pageId, fromIdx, toIdx) {
      const page = get().form?.pages.find((item) => item.id === pageId);
      if (!page || !Number.isInteger(toIdx) || toIdx < 0 || toIdx >= page.fields.length) return;
      const field = page.fields[fromIdx];
      if (field) get().moveFieldToPage(field.id, pageId, toIdx);
    },
    moveFieldToPage(fieldId, targetPageId, targetIndex) {
      const { form, selectedFieldId, inspectorOpen } = get();
      const source = form?.pages.find((page) => page.fields.some((field) => field.id === fieldId));
      const target = form?.pages.find((page) => page.id === targetPageId);
      if (!form || !source || !target) return;
      const from = source.fields.findIndex((field) => field.id === fieldId);
      const sourceFields = source.fields.filter((field) => field.id !== fieldId);
      const targetFields = source === target ? sourceFields : [...target.fields];
      const to = targetIndex === undefined || !Number.isFinite(targetIndex)
        ? targetFields.length : Math.max(0, Math.min(Math.trunc(targetIndex), targetFields.length));
      if (source === target && from === to) return;
      targetFields.splice(to, 0, source.fields[from]);
      get().mutateForm((prev) => ({
        ...prev, pages: prev.pages.map((page) => page === target ? { ...page, fields: targetFields }
          : page === source ? { ...page, fields: sourceFields } : page),
      }));
      if (selectedFieldId === fieldId) set({ selectedPageId: targetPageId, selectedFieldId, inspectorOpen });
    },
    reorderFieldOption(fieldId, fromIdx, toIdx) {
      const field = get().form?.pages.flatMap((page) => page.fields).find((item) => item.id === fieldId);
      if (!field?.options || fromIdx === toIdx || !Number.isInteger(fromIdx) || !Number.isInteger(toIdx)
        || fromIdx < 0 || toIdx < 0 || fromIdx >= field.options.length || toIdx >= field.options.length) return;
      const options = [...field.options];
      const [option] = options.splice(fromIdx, 1);
      options.splice(toIdx, 0, option);
      get().updateField(fieldId, { options }, { merge: false });
    },
    addPage(title, afterPageId) {
      const { form } = get();
      if (!form) return;
      const pages = [...form.pages];
      const after = pages.findIndex((page) => page.id === afterPageId);
      const id = 'page_' + Math.random().toString(36).slice(2);
      pages.splice(after < 0 ? pages.length : after + 1, 0, { id, title: title ?? `步骤 ${pages.length + 1}`, fields: [] });
      get().mutateForm((prev) => ({ ...prev, pages }));
      set({ selectedPageId: id, selectedFieldId: null, inspectorOpen: false });
    },
    splitPage(pageId, index) {
      const form = get().form;
      const position = form?.pages.findIndex((page) => page.id === pageId) ?? -1;
      if (!form || position < 0) return;
      const pages = [...form.pages];
      const page = pages[position];
      const id = 'page_' + Math.random().toString(36).slice(2);
      pages.splice(position, 1,
        { ...page, fields: page.fields.slice(0, index) },
        { id, title: `步骤 ${pages.length + 1}`, fields: page.fields.slice(index) },
      );
      get().mutateForm((prev) => ({ ...prev, pages }));
      set({ selectedPageId: id, selectedFieldId: null, inspectorOpen: false });
    },
    renamePage(pageId, title) {
      get().mutateForm((form) => form.pages.some((page) => page.id === pageId && page.title !== title)
        ? { ...form, pages: form.pages.map((page) => page.id === pageId ? { ...page, title } : page) }
        : form, { mergeKey: `page:${pageId}:title` });
    },
    deletePage(pageId) {
      get().mutateForm((form) => {
        const page = form.pages.find((item) => item.id === pageId);
        if (!page || form.pages.length <= 1) return form;
        return {
          ...form,
          pages: form.pages.filter((item) => item !== page),
          logicRules: removeLogicReferences(form, new Set(page.fields.map((field) => field.id)), pageId),
        };
      });
    },
    applyAiArtifact(schema, changedFieldIds = []) {
      if (get().form?.id !== schema.id) return false;
      get().mutateForm((form) => ({
        ...schema, id: form.id, status: form.status, version: form.version, createdAt: form.createdAt,
      }));
      get().setHighlightedFields(changedFieldIds);
      return true;
    },
    setHighlightedFields(ids) {
      clearTimeout(highlightTimer);
      set({ highlightedFieldIds: [...new Set(ids)] });
      if (ids.length) highlightTimer = setTimeout(() => set({ highlightedFieldIds: [] }), 2600);
    },
    locateFields(ids) {
      get().setHighlightedFields(ids);
      set({ activeTab: 'build', locateFieldIds: [...ids] });
    },
    openInspector(fieldId) {
      const page = get().form?.pages.find((item) => item.fields.some((field) => field.id === fieldId));
      if (page) set({ selectedPageId: page.id, selectedFieldId: fieldId, inspectorOpen: true });
    },
    closeInspector: () => set({ inspectorOpen: false }),
    setThemeDrawerOpen: (themeDrawerOpen, tab) => set({
      themeDrawerOpen, themeDrawerTab: tab ?? get().themeDrawerTab,
    }),
    setAiOpen: (aiOpen, fieldId) => set({ aiOpen, aiRefineFieldId: fieldId ?? null }),
    setSelectedPageId: (selectedPageId) => set({ selectedPageId }),
    setSelectedFieldId: (selectedFieldId) => set({ selectedFieldId }),
    setActiveTab: (activeTab) => set({ activeTab }),
    setViewport: (viewport) => set({ viewport }),
    publishCurrentForm() {
      if (publishing) return publishing;
      const { form } = get();
      if (form && form === savedForm && form.status === 'published' && form.hasUnpublishedChanges === false && !saving) {
        return Promise.resolve(form);
      }
      lastEdit = undefined;
      const requestSession = session;
      publishing = (async () => {
        await savePending();
        const snapshot = savedForm;
        if (!snapshot || requestSession !== session) return null;
        set({ saveStatus: 'saving' });
        const published = await api.publishForm(snapshot.id);
        if (requestSession === session) {
          lastEdit = undefined;
          acceptSaved(snapshot, published);
        }
        return published;
      })().then((published) => {
        publishing = undefined;
        if (requestSession === session && get().form !== savedForm) scheduleSave();
        return published;
      }, (error: unknown) => {
        publishing = undefined;
        if (requestSession === session && get().saveStatus !== 'error') scheduleSave();
        throw error;
      });
      return publishing;
    },
    async rollbackToVersion(version) {
      const requestSession = session;
      await get().flushAutoSave();
      while (saving || publishing) await get().flushAutoSave();
      const { form } = get();
      if (!form || requestSession !== session) return;
      lastEdit = undefined;
      set({ saveStatus: 'saving' });
      saving = api.rollbackVersion(form.id, version).then((restored) => {
        if (requestSession !== session) return;
        const { form: latest, past } = get();
        if (!latest) return;
        savedForm = restored;
        lastEdit = undefined;
        commit(restored, [...past.slice(1 - HISTORY_LIMIT), latest], [], true);
        refreshForms();
      }).finally(() => { saving = undefined; });
      try {
        await saving;
      } catch (error) {
        if (requestSession === session) scheduleSave();
        throw error;
      }
    },
    async reloadFromServer() {
      const requestSession = session;
      while (publishing || saving) await (publishing ?? saving)?.catch(() => {});
      const form = get().form;
      if (!form || requestSession !== session) return;
      clearTimeout(saveTimer);
      saving = api.getForm(form.id).then((schema) => {
        if (requestSession !== session) return;
        if (get().form !== form) throw new Error('刷新期间有新的编辑，请重试');
        reset(schema);
      }).finally(() => { saving = undefined; });
      try {
        await saving;
      } catch (error) {
        if (requestSession === session) scheduleSave();
        throw error;
      }
    },
    async forceOverwriteServer() {
      const requestSession = session;
      while (publishing || saving) await (publishing ?? saving)?.catch(() => {});
      const { form, saveConflict } = get();
      if (!form || requestSession !== session) return;
      if (saveConflict || form !== savedForm) await saveSnapshot(form, true);
      if (requestSession === session) await savePending();
    },
    cachePrivateKey: (formId, jwk) => set((state) => ({ privateKeys: { ...state.privateKeys, [formId]: jwk } })),
    async flushAutoSave() {
      if (publishing) await publishing;
      await savePending();
    },
  };
});

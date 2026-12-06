import { create } from 'zustand';
import type { FormSchema, FormSummary, FormTemplate } from '../../shared/schema.ts';
import { api } from '../api.ts';

export type WorkspaceStatusFilter = 'all' | 'published' | 'draft' | 'paused' | 'trash';

interface WorkspaceStore {
  forms: FormSummary[];
  trashForms: FormSummary[];
  templates: FormTemplate[];
  loading: boolean;
  trashLoading: boolean;
  searchQuery: string;
  statusFilter: WorkspaceStatusFilter;
  pendingAiPrompt: string | null;
  pendingAiFormId: string | null;
  fetchForms: () => Promise<void>;
  fetchTrash: () => Promise<void>;
  fetchTemplates: () => Promise<FormTemplate[]>;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (status: WorkspaceStatusFilter) => void;
  setPendingAiPrompt: (prompt: string | null, formId?: string) => void;
  createBlankForm: (title?: string) => Promise<FormSchema>;
  createFormFromTemplate: (template: FormTemplate | FormTemplate['schema'], title?: string) => Promise<FormSchema>;
  createFromTemplate: (template: FormTemplate | FormTemplate['schema'], title?: string) => Promise<FormSchema>;
  duplicateForm: (id: string) => Promise<FormSchema>;
  deleteForm: (id: string) => Promise<void>;
  restoreForm: (id: string) => Promise<void>;
  purgeForm: (id: string) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  toggleAccepting: (id: string, accepting?: boolean) => Promise<boolean>;
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => {
  let listRequest = 0;
  let trashRequest = 0;

  const rememberCreatedForm = (form: FormSchema) => {
    const summary: FormSummary = {
      id: form.id,
      title: form.title,
      status: form.status,
      version: form.version,
      publishedVersion: form.publishedVersion,
      hasUnpublishedChanges: form.hasUnpublishedChanges,
      folder: form.settings?.folder,
      slug: form.slug ?? form.settings?.slug ?? null,
      updatedAt: form.updatedAt,
      acceptingResponses: form.settings?.acceptingResponses !== false,
      submissionCount: 0,
      completionRate: 0,
    };
    set((state) => ({ forms: [summary, ...state.forms.filter((item) => item.id !== form.id)] }));
    void get().fetchForms().catch(() => {});
    return form;
  };

  const createFromTemplateImpl = async (template: FormTemplate | FormTemplate['schema'], title?: string) => {
    const schema = 'schema' in template ? template.schema : template;
    return rememberCreatedForm(await api.createForm({
      ...structuredClone(schema),
      title: title ?? schema.title,
      status: 'draft',
    }));
  };

  return {
    forms: [],
    trashForms: [],
    templates: [],
    loading: false,
    trashLoading: false,
    searchQuery: '',
    statusFilter: 'all',
    pendingAiPrompt: null,
    pendingAiFormId: null,
    async fetchForms() {
      const request = ++listRequest;
      set({ loading: true });
      try {
        const forms = await api.listForms();
        if (request === listRequest) set({ forms });
      } finally {
        if (request === listRequest) set({ loading: false });
      }
    },
    async fetchTrash() {
      const request = ++trashRequest;
      set({ trashLoading: true });
      try {
        const items = await api.listForms({ includeDeleted: true });
        if (request === trashRequest) {
          set({ trashForms: items.filter((item) => Boolean(item.deletedAt)) });
        }
      } finally {
        if (request === trashRequest) set({ trashLoading: false });
      }
    },
    async fetchTemplates() {
      const templates = await api.listTemplates();
      set({ templates });
      return templates;
    },
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setStatusFilter: (statusFilter) => set({ statusFilter }),
    setPendingAiPrompt: (pendingAiPrompt, formId) => set({ pendingAiPrompt, pendingAiFormId: pendingAiPrompt ? formId ?? null : null }),
    async createBlankForm(title = '未命名新表单') {
      return rememberCreatedForm(await api.createForm({
        title,
        description: '',
        status: 'draft',
        pages: [{ id: 'page_1', title: '步骤 1', fields: [] }],
        logicRules: [],
        submitLabel: '提交表单',
        thankYouTitle: '提交成功',
        thankYouMessage: '感谢您的填写。',
        security: { e2eeEnabled: false, retentionDays: 365, honeypotEnabled: true, gdprConsentRequired: false },
      }));
    },
    createFormFromTemplate: createFromTemplateImpl,
    createFromTemplate: createFromTemplateImpl,
    async duplicateForm(id) {
      return rememberCreatedForm(await api.duplicateForm(id));
    },
    async deleteForm(id) {
      await api.deleteForm(id);
      set((state) => ({ forms: state.forms.filter((form) => form.id !== id) }));
      void get().fetchForms().catch(() => {});
      void get().fetchTrash().catch(() => {});
    },
    async restoreForm(id) {
      await api.restoreForm(id);
      set((state) => ({ trashForms: state.trashForms.filter((form) => form.id !== id) }));
      await get().fetchForms().catch(() => {});
      void get().fetchTrash().catch(() => {});
    },
    async purgeForm(id) {
      await api.purgeForm(id);
      set((state) => ({ trashForms: state.trashForms.filter((form) => form.id !== id) }));
    },
    async deleteTemplate(id) {
      await api.deleteTemplate(id);
      set((state) => ({ templates: state.templates.filter((tpl) => tpl.id !== id) }));
    },
    async toggleAccepting(id, accepting) {
      const current = await api.getForm(id);
      const nextValue = accepting ?? (current.settings?.acceptingResponses === false);
      const updated: FormSchema = {
        ...current,
        settings: { ...(current.settings ?? { acceptingResponses: true }), acceptingResponses: nextValue },
      };
      await api.updateForm(id, updated, current.updatedAt);
      set((state) => ({
        forms: state.forms.map((item) => (item.id === id ? { ...item, acceptingResponses: nextValue } : item)),
      }));
      void get().fetchForms().catch(() => {});
      return nextValue;
    },
  };
});

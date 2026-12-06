import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, Eye, Layers, ListChecks, Search, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useWorkspaceStore } from '../../core/stores/workspaceStore.ts';
import type { FieldType, FormField, FormTemplate } from '../../shared/schema.ts';
import { countAnswerableFields } from '../../shared/shareMeta.ts';
import { FormCoverStrip } from '../ui/FormCover.tsx';
import { SpecularSurface } from '../ui/FrostedGlass.tsx';
import { SPRING_SNAPPY } from '../ui/motion.ts';

const ALL_TAB = '__all__';
const CUSTOM_TAB = '__custom__';

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: '单行文本',
  long_text: '多行文本',
  email: '邮箱',
  phone: '手机号',
  url: '网址',
  number: '数字',
  radio: '单选',
  checkbox: '多选',
  select: '下拉选择',
  rating: '评分',
  nps: 'NPS',
  date: '日期',
  time: '时间',
  file: '附件',
  signature: '签名',
  consent: '协议确认',
  payment: '收款',
  heading: '标题',
  paragraph: '说明',
  divider: '分割线',
  hidden: '隐藏',
};

function PreviewFieldItem({ field }: { field: FormField }) {
  if (field.type === 'divider') {
    return <hr className="border-[#BFD3EE]/70" />;
  }
  if (field.type === 'heading') {
    return <h4 className="pt-1 text-sm font-semibold text-[#121A2B]">{field.label}</h4>;
  }
  if (field.type === 'paragraph') {
    return <p className="text-xs leading-relaxed text-[#475569]">{field.label}</p>;
  }
  if (field.type === 'hidden') return null;

  return (
    <div className="rounded-xl border border-[#BFD3EE]/65 bg-white/85 px-3.5 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words text-sm font-medium text-[#121A2B]">
          {field.label}
          {field.required && <span className="ml-1 text-[#DC2626]">*</span>}
        </span>
        <span className="shrink-0 rounded-full border border-[#BFD3EE]/70 bg-[#F5F9FF] px-2 py-0.5 text-[10px] font-medium text-[#475569]">
          {FIELD_TYPE_LABELS[field.type] ?? field.type}
        </span>
      </div>
      {field.meta?.description && (
        <p className="mt-1 text-xs text-[#64748B]">{field.meta.description}</p>
      )}
      {field.options && field.options.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {field.options.map((option) => (
            <span
              key={option}
              className="rounded-lg border border-[#DCE7F7] bg-[#F8FBFF] px-2 py-0.5 text-xs text-[#334155]"
            >
              {option}
            </span>
          ))}
        </div>
      )}
      {field.type === 'rating' && (
        <div className="mt-2 flex gap-1 text-xs text-[#94A3B8]">
          {Array.from({ length: field.meta?.maxRating ?? 5 }, (_, i) => (
            <span key={i} className="grid size-6 place-items-center rounded-md border border-[#DCE7F7] bg-[#F8FBFF]">
              {i + 1}
            </span>
          ))}
        </div>
      )}
      {field.type === 'nps' && (
        <div className="mt-2 flex flex-wrap gap-1 text-[11px] tabular-nums text-[#64748B]">
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i} className="grid size-6 place-items-center rounded-md border border-[#DCE7F7] bg-[#F8FBFF]">
              {i}
            </span>
          ))}
        </div>
      )}
      {field.placeholder && !field.options?.length && (
        <div className="mt-2 rounded-lg border border-dashed border-[#BFD3EE]/80 bg-[#F8FBFF]/80 px-2.5 py-1.5 text-xs text-[#94A3B8]">
          {field.placeholder}
        </div>
      )}
    </div>
  );
}

export function TemplateGalleryModal({
  onClose,
  onCreate,
  busy,
}: {
  onClose: () => void;
  onCreate: (template: FormTemplate) => void;
  busy: boolean;
}) {
  const fetchTemplates = useWorkspaceStore((s) => s.fetchTemplates);
  const removeTemplate = useWorkspaceStore((s) => s.deleteTemplate);
  const [templates, setTemplates] = useState<FormTemplate[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState<string>(ALL_TAB);
  const [search, setSearch] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<FormTemplate | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FormTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchTemplates()
      .then((items) => {
        if (active) setTemplates(items);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt, fetchTemplates]);

  const categories = useMemo(() => {
    if (!templates) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const tpl of templates) {
      const cat = tpl.category?.trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    }
    return list;
  }, [templates]);

  const customCount = useMemo(
    () => (templates ?? []).filter((tpl) => tpl.isCustom === true).length,
    [templates]
  );

  const visibleTemplates = useMemo(() => {
    if (!templates) return [];
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (category === CUSTOM_TAB && !tpl.isCustom) return false;
      if (category !== ALL_TAB && category !== CUSTOM_TAB && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [templates, category, search]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete || deleting) return;
    setDeleting(true);
    try {
      await removeTemplate(confirmDelete.id);
      setTemplates((prev) => prev?.filter((item) => item.id !== confirmDelete.id));
      if (previewTemplate?.id === confirmDelete.id) setPreviewTemplate(null);
      toast.success(`已删除模板「${confirmDelete.name}」`);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除模板失败');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog.Root
        open
        onOpenChange={(open) => {
          if (!open && !confirmDelete) onClose();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/28 backdrop-blur-sm" />
          <Dialog.Content asChild aria-describedby={undefined}>
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={SPRING_SNAPPY}
              className="tp-glass-heavy fixed top-1/2 left-1/2 z-50 flex max-h-[86dvh] w-[calc(100%-1.5rem)] max-w-4xl -translate-1/2 flex-col overflow-hidden rounded-2xl border border-[#BFD3EE]/70 text-[#121A2B]"
            >
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#BFD3EE]/65 bg-white/60 px-5 py-2.5 sm:px-7">
                <div className="flex min-w-0 items-center gap-2.5">
                  {previewTemplate && (
                    <button
                      type="button"
                      onClick={() => setPreviewTemplate(null)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[#BFD3EE]/75 bg-white/85 px-2.5 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-8"
                    >
                      <ArrowLeft className="size-3.5" />
                      返回
                    </button>
                  )}
                  <Dialog.Title className="truncate text-lg font-semibold text-[#121A2B]">
                    {previewTemplate ? previewTemplate.name : '模板库'}
                  </Dialog.Title>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {previewTemplate && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onCreate(previewTemplate)}
                      className="tp-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-50 sm:min-h-9"
                    >
                      使用此模板
                      <ArrowUpRight className="size-3.5" />
                    </button>
                  )}
                  <Dialog.Close
                    aria-label="关闭模板库"
                    className="grid size-11 place-items-center rounded-xl text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B]"
                  >
                    <X className="size-4" />
                  </Dialog.Close>
                </div>
              </header>

              {!previewTemplate && (
                <div className="flex shrink-0 flex-col gap-2.5 border-b border-[#BFD3EE]/50 bg-white/45 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                  <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
                    {[
                      { id: ALL_TAB, label: '全部' },
                      ...categories.map((cat) => ({ id: cat, label: cat })),
                      { id: CUSTOM_TAB, label: customCount > 0 ? `我的模板 (${customCount})` : '我的模板' },
                    ].map((tab) => {
                      const active = category === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCategory(tab.id)}
                          className={`min-h-11 shrink-0 rounded-xl px-3 text-xs font-medium transition-colors sm:min-h-8 ${
                            active
                              ? 'bg-[#121A2B] text-white shadow-xs'
                              : 'border border-[#BFD3EE]/65 bg-white/80 text-[#475569] hover:border-[#93C5FD] hover:text-[#121A2B]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="relative w-full shrink-0 sm:w-56">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      aria-label="搜索模板"
                      placeholder="搜索"
                      className="h-11 w-full rounded-xl border border-[#BFD3EE]/80 bg-white/90 pr-3 pl-8 text-sm text-[#121A2B] placeholder:text-[#64748B] outline-none transition-colors focus:border-[#3B82F6] focus:bg-white sm:h-8 sm:text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7">
                {previewTemplate ? (
                  <div className="mx-auto max-w-2xl space-y-5">
                    <div className="overflow-hidden rounded-2xl border border-[#BFD3EE]/70 bg-white/90 shadow-xs">
                      <div className="h-32 overflow-hidden bg-[#E7EFFA] [&>div]:!h-full">
                        {previewTemplate.schema.cover && previewTemplate.schema.cover.style !== 'none' ? (
                          <FormCoverStrip cover={previewTemplate.schema.cover} />
                        ) : (
                          <img
                            src="/brand/frosted/cube-prism.webp"
                            alt=""
                            className="h-full w-full object-cover object-center"
                          />
                        )}
                      </div>
                      <div className="p-5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#475569]">
                          <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF] px-2.5 py-0.5 text-[#1D4ED8]">
                            {previewTemplate.category}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#BFD3EE]/60 bg-[#F5F9FF] px-2.5 py-0.5 tabular-nums">
                            <Layers className="size-3 text-[#2563EB]" />
                            {previewTemplate.schema.pages.length} 页
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#BFD3EE]/60 bg-[#F5F9FF] px-2.5 py-0.5 tabular-nums">
                            <ListChecks className="size-3 text-[#2563EB]" />
                            {countAnswerableFields(previewTemplate.schema)} 题
                          </span>
                          {previewTemplate.schema.logicRules.length > 0 && (
                            <span className="rounded-full border border-[#BFD3EE]/60 bg-[#F5F9FF] px-2.5 py-0.5 tabular-nums">
                              {previewTemplate.schema.logicRules.length} 条逻辑
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 text-lg font-semibold text-[#121A2B]">
                          {previewTemplate.schema.title || previewTemplate.name}
                        </h3>
                        {previewTemplate.schema.description && (
                          <p className="mt-1 text-sm text-[#64748B]">
                            {previewTemplate.schema.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {previewTemplate.schema.pages.map((page, pageIndex) => (
                      <section key={page.id} className="space-y-2.5">
                        <div className="flex items-center gap-2 px-1">
                          <span className="rounded-md bg-[#E2ECF9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                            P{pageIndex + 1}
                          </span>
                          <h4 className="text-xs font-semibold text-[#334155]">{page.title}</h4>
                        </div>
                        <div className="space-y-2">
                          {page.fields.map((field) => (
                            <PreviewFieldItem key={field.id} field={field} />
                          ))}
                        </div>
                      </section>
                    ))}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#BFD3EE]/60 pt-4">
                      {previewTemplate.isCustom ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(previewTemplate)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#FCA5A5]/80 bg-white px-3 text-xs font-medium text-[#DC2626] transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2] sm:min-h-9"
                        >
                          <Trash2 className="size-3.5" />
                          删除模板
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCreate(previewTemplate)}
                        className="tp-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-medium disabled:opacity-50 sm:min-h-9 sm:text-xs"
                      >
                        基于此模板创建
                        <ArrowUpRight className="size-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {error && (
                      <div role="alert" className="flex items-center gap-3 text-sm text-[#9F1239]">
                        模板加载失败
                        <button
                          type="button"
                          className="min-h-11 underline"
                          onClick={() => {
                            setError(false);
                            setAttempt(attempt + 1);
                          }}
                        >
                          重试
                        </button>
                      </div>
                    )}
                    {!templates && !error && (
                      <div role="status" aria-label="加载模板中" className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="tp-shimmer h-56 rounded-2xl border border-[#BFD3EE]/60" />
                        ))}
                      </div>
                    )}
                    {templates && visibleTemplates.length === 0 && (
                      <div className="grid min-h-40 place-items-center rounded-2xl border border-dashed border-[#BFD3EE]/80 bg-white/50 text-sm text-[#64748B]">
                        {category === CUSTOM_TAB && customCount === 0
                          ? '暂无自定义模板'
                          : '没有匹配的模板'}
                      </div>
                    )}
                    <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
                      {visibleTemplates.map((template) => {
                        const hasCover = Boolean(template.schema.cover && template.schema.cover.style !== 'none');
                        const pageCount = template.schema.pages.length;
                        const fieldCount = countAnswerableFields(template.schema);
                        return (
                          <article key={template.id} className="min-w-0">
                            <SpecularSurface className="tp-ceramic-card flex h-full flex-col rounded-2xl p-3.5 sm:p-4">
                              <div className="relative z-20 flex h-full flex-col">
                                <div className="relative mb-3 h-24 overflow-hidden rounded-xl border border-[#BFD3EE]/60 bg-[#E7EFFA] [&>div]:!h-full">
                                  {hasCover ? (
                                    <FormCoverStrip cover={template.schema.cover} />
                                  ) : (
                                    <img
                                      src="/brand/frosted/cube-prism.webp"
                                      alt=""
                                      loading="lazy"
                                      decoding="async"
                                      className="h-full w-full object-cover object-center"
                                    />
                                  )}
                                  {template.isCustom && (
                                    <span className="absolute top-2 left-2 rounded-full border border-white/70 bg-[#121A2B]/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                                      我的模板
                                    </span>
                                  )}
                                </div>
                                <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#475569]">
                                  <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/90 px-2 py-0.5 text-[#1D4ED8]">
                                    {template.category}
                                  </span>
                                  <span className="rounded-full border border-[#BFD3EE]/60 bg-[#F5F9FF] px-2 py-0.5 tabular-nums">
                                    {pageCount} 页 · {fieldCount} 题
                                  </span>
                                </div>
                                <h3 className="mb-4 break-words font-semibold text-[#121A2B]">{template.name}</h3>
                                <div className="mt-auto flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onCreate(template)}
                                    className="flex min-h-11 flex-1 items-center justify-between gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 text-xs font-medium text-[#121A2B] transition-[background-color,border-color,color,transform] duration-150 hover:border-[#3B82F6] hover:bg-[#EFF6FF]/80 hover:text-[#1D4ED8] active:scale-[0.98] disabled:opacity-50 sm:min-h-9"
                                  >
                                    使用模板
                                    <ArrowUpRight className="size-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewTemplate(template)}
                                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-3 text-xs font-medium text-[#475569] transition-colors hover:border-[#3B82F6] hover:text-[#121A2B] sm:min-h-9"
                                  >
                                    <Eye className="size-3.5" />
                                    预览
                                  </button>
                                  {template.isCustom && (
                                    <button
                                      type="button"
                                      aria-label={`删除模板 ${template.name}`}
                                      onClick={() => setConfirmDelete(template)}
                                      className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#FCA5A5]/70 bg-white/85 text-[#DC2626] transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2] sm:size-9"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </SpecularSurface>
                          </article>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={Boolean(confirmDelete)} onOpenChange={(open) => { if (!open && !deleting) setConfirmDelete(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#0F172A]/35 backdrop-blur-xs" />
          <Dialog.Content aria-describedby={undefined} className="tp-glass-heavy fixed top-1/2 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-2xl border border-[#BFD3EE]/80 p-5 text-[#121A2B] shadow-xl focus:outline-none">
            <Dialog.Title className="text-base font-semibold text-[#121A2B]">删除自定义模板？</Dialog.Title>
            <p className="mt-1.5 truncate text-sm text-[#475569]">{confirmDelete?.name}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
                className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-11 rounded-xl bg-[#DC2626] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 sm:min-h-9"
              >
                {deleting ? '删除中…' : '确认删除'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { motion } from 'framer-motion';
import {
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  Check,
  Code2,
  Copy,
  FileText,
  Folder,
  LayoutTemplate,
  Link2,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { api } from '../../core/api.ts';
import { navigate, publicFormPath, studioPath } from '../../core/router.ts';
import { useAuthStore } from '../../core/stores/authStore.ts';
import { useDevModeStore } from '../../core/stores/devModeStore.ts';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import { useWorkspaceStore, type WorkspaceStatusFilter } from '../../core/stores/workspaceStore.ts';
import type { FeedbackRecord, FormSchema, FormSummary } from '../../shared/schema.ts';
import { SmoothNumber, SpecularSurface, useLenisScroll } from '../ui/FrostedGlass.tsx';
import { SPRING_SNAPPY } from '../ui/motion.ts';
import { TemplateGalleryModal } from './TemplateGalleryModal.tsx';

type SortKey = 'updated' | 'submissions' | 'title';

const filters: ReadonlyArray<readonly [WorkspaceStatusFilter, string]> = [
  ['all', '全部'],
  ['published', '已发布'],
  ['draft', '草稿'],
  ['paused', '已暂停'],
  ['trash', '回收站'],
];

const sortOptions: ReadonlyArray<readonly [SortKey, string]> = [
  ['updated', '最近更新'],
  ['submissions', '回收最多'],
  ['title', '名称'],
];

const examples = [
  ['黑客松报名', '创建黑客松报名表，收集姓名、邮箱、团队名称、参赛方向和住宿需求'],
  ['NPS 调研', '创建 NPS 调研表，收集 0–10 分推荐意愿、评分原因和可选联系邮箱'],
  ['周边预购', '创建周边预购表，收集购买数量和收货信息，计算总价并使用 Stripe 收款'],
];

const relativeTime = new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' });
const feedbackDateFmt = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', hour12: false });
const menuItem =
  'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#E5EFFB]/85 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45 sm:min-h-9';

function updatedTime(date?: string | null) {
  if (!date) return '—';
  const time = Date.parse(date);
  if (!Number.isFinite(time)) return '—';
  const minutes = Math.round((time - Date.now()) / 60000);
  if (Math.abs(minutes) < 1) return '刚刚';
  if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute');
  if (Math.abs(minutes) < 1440) return relativeTime.format(Math.round(minutes / 60), 'hour');
  if (Math.abs(minutes) < 43200) return relativeTime.format(Math.round(minutes / 1440), 'day');
  return new Date(time).toLocaleDateString('zh-CN');
}

function openStudioData(formId: string) {
  useStudioStore.getState().setActiveTab('data');
  navigate(`${studioPath(formId)}?tab=data`);
}

function FormCard({
  form,
  onDuplicate,
  onRequestDelete,
  busy,
}: {
  form: FormSummary;
  onDuplicate: () => void;
  onRequestDelete: () => void;
  busy: boolean;
}) {
  const isPaused = form.acceptingResponses === false;
  const isPublished = form.status === 'published';
  const status = isPaused ? '已暂停' : isPublished ? '已发布' : '草稿';
  const url = studioPath(form.id);
  const dataUrl = `${url}?tab=data`;
  const shareSlug = form.slug?.trim() || form.id;

  const badgeClass = isPaused
    ? 'border border-[#FCD34D]/80 bg-[#FFFBEB] text-[#B45309]'
    : isPublished
      ? 'border border-[#A7F3D0]/85 bg-[#ECFDF5] text-[#059669]'
      : 'border border-[#BFD3EE]/60 bg-[#EEF3FA] text-[#475569]';
  const dotClass = isPaused ? 'bg-[#D97706]' : isPublished ? 'bg-[#10B981]' : 'bg-[#64748B]/70';

  const copyLinkItem = (
    <DropdownMenu.Item
      disabled={!isPublished}
      className={menuItem}
      onSelect={async () => {
        if (!isPublished) return;
        const link = window.location.origin + publicFormPath(shareSlug);
        try {
          await navigator.clipboard.writeText(link);
          toast.success('已复制填写链接');
        } catch {
          toast.error('复制失败，请手动复制链接');
        }
      }}
    >
      <Link2 className="size-4 text-[#475569]" />
      <span>复制链接</span>
    </DropdownMenu.Item>
  );

  return (
    <article className="group relative min-w-0 transition-transform duration-200 hover:-translate-y-0.5">
      <SpecularSurface className="tp-ceramic-card flex h-full flex-col rounded-2xl transition-colors group-hover:border-[#93C5FD]/90 focus-within:border-[#3B82F6]">
        <a
          href={url}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            navigate(url);
          }}
          className="relative z-20 block flex-1 rounded-t-2xl p-4 pb-3 sm:p-5 sm:pb-3"
        >
          <div className="mb-3.5 flex flex-wrap items-center gap-1.5 pr-9">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#BFD3EE]/70 bg-[#F5F9FF] text-[#2563EB]">
              <FileText className="size-[18px]" strokeWidth={1.6} />
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass}`}>
              <span className={`size-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
              {status}
            </span>
            {form.hasUnpublishedChanges && isPublished && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FCD34D]/75 bg-[#FFFBEB]/90 px-2 py-0.5 text-[10px] font-medium text-[#B45309]">
                <span className="size-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                待发布
              </span>
            )}
          </div>
          <h3 className="truncate text-lg font-semibold tracking-tight text-[#121A2B]">
            {form.title || '未命名表单'}
          </h3>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[#64748B]">
            <span className="inline-flex items-baseline gap-1">
              <SmoothNumber value={form.submissionCount} className="font-semibold text-[#121A2B]" />
              <span>份提交</span>
            </span>
            <span className="inline-flex items-baseline gap-1">
              <SmoothNumber value={form.completionRate ?? 0} suffix="%" className="font-semibold text-[#121A2B]" />
              <span>完成率</span>
            </span>
            {form.folder && (
              <span className="inline-flex max-w-28 items-center gap-1 truncate text-[#475569]">
                <Folder className="size-3 shrink-0 text-[#64748B]" />
                <span className="truncate">{form.folder}</span>
              </span>
            )}
          </div>
        </a>
        <div className="relative z-20 flex items-center justify-between gap-2 border-t border-[#BFD3EE]/55 px-4 py-2 text-xs text-[#64748B] sm:px-5 sm:py-2.5">
          <time dateTime={form.updatedAt} className="truncate">
            {updatedTime(form.updatedAt)}
          </time>
          <div className="flex shrink-0 items-center gap-1">
            <a
              href={dataUrl}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                openStudioData(form.id);
              }}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#2563EB] transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8] sm:min-h-7 sm:px-2"
            >
              <BarChart3 className="size-3.5" />
              查看数据
            </a>
          </div>
        </div>
      </SpecularSurface>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={`${form.title || '未命名表单'}的操作`}
          className="absolute top-2 right-2 z-30 grid size-11 place-items-center rounded-xl text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B] sm:top-3 sm:right-3 sm:size-9"
        >
          <MoreHorizontal className="size-5" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={5} className="tp-glass-heavy z-40 min-w-40 rounded-xl border p-1">
            {copyLinkItem}
            <DropdownMenu.Item className={menuItem} onSelect={() => openStudioData(form.id)}>
              <BarChart3 className="size-4 text-[#475569]" />
              查看数据
            </DropdownMenu.Item>
            <DropdownMenu.Item disabled={busy} className={menuItem} onSelect={onDuplicate}>
              <Copy className="size-4 text-[#475569]" />
              复制表单
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-[#BFD3EE]/55" />
            <DropdownMenu.Item disabled={busy} className={`${menuItem} text-[#9F1239]`} onSelect={onRequestDelete}>
              <Trash2 className="size-4" />
              移入回收站
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </article>
  );
}

function TrashFormCard({
  form,
  busy,
  onRestore,
  onRequestPurge,
}: {
  form: FormSummary;
  busy: boolean;
  onRestore: () => void;
  onRequestPurge: () => void;
}) {
  return (
    <article className="min-w-0">
      <SpecularSurface className="tp-ceramic-card flex h-full flex-col rounded-2xl border-dashed p-4 opacity-95 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
            已删除
          </span>
          <span className="text-xs tabular-nums text-[#64748B]">
            {form.submissionCount} 份提交
          </span>
        </div>
        <h3 className="truncate text-base font-semibold text-[#121A2B]">
          {form.title || '未命名表单'}
        </h3>
        <p className="mt-1 text-xs text-[#64748B]">
          删除于 {updatedTime(form.deletedAt ?? form.updatedAt)}
        </p>
        <div className="mt-4 flex items-center gap-2 border-t border-[#BFD3EE]/55 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={onRestore}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#BFD3EE]/85 bg-white/90 px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:bg-[#EFF6FF]/75 hover:text-[#1D4ED8] disabled:opacity-50 sm:min-h-9"
          >
            <RotateCcw className="size-3.5" />
            恢复
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onRequestPurge}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FCA5A5]/80 bg-white/90 px-3 text-xs font-medium text-[#DC2626] transition-colors hover:border-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-50 sm:min-h-9"
          >
            <Trash2 className="size-3.5" />
            彻底删除
          </button>
        </div>
      </SpecularSurface>
    </article>
  );
}

function FeedbackInboxModal({
  open,
  onClose,
  forms,
}: {
  open: boolean;
  onClose: () => void;
  forms: FormSummary[];
}) {
  const [items, setItems] = useState<FeedbackRecord[] | null>(null);
  const [error, setError] = useState(false);

  const formTitleMap = useMemo(() => new Map(forms.map((f) => [f.id, f.title])), [forms]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setItems(null);
    setError(false);
    void api
      .listFeedback()
      .then((res) => {
        if (!cancelled) setItems(res);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/28 backdrop-blur-sm" />
        <Dialog.Content aria-describedby={undefined} className="tp-glass-heavy fixed top-1/2 left-1/2 z-50 flex max-h-[82dvh] w-[calc(100%-1.5rem)] max-w-xl -translate-1/2 flex-col overflow-hidden rounded-2xl border border-[#BFD3EE]/80 text-[#121A2B] focus:outline-none">
          <header className="flex shrink-0 items-center justify-between border-b border-[#BFD3EE]/65 bg-white/60 px-5 py-3">
            <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-[#121A2B]">
              <MessageSquare className="size-4 text-[#2563EB]" />
              用户反馈箱
            </Dialog.Title>
            <Dialog.Close
              aria-label="关闭用户反馈箱"
              className="grid size-11 place-items-center rounded-xl text-[#475569] transition-colors hover:bg-[#E5EFFB]/80 hover:text-[#121A2B] sm:size-9"
            >
              <X className="size-4" />
            </Dialog.Close>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-5">
            {error && <p role="alert" className="text-sm text-[#9F1239]">反馈加载失败</p>}
            {!items && !error && (
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="tp-shimmer h-20 rounded-xl border border-[#BFD3EE]/60" />
                ))}
              </div>
            )}
            {items && items.length === 0 && (
              <div className="grid min-h-36 place-items-center rounded-xl border border-dashed border-[#BFD3EE]/80 bg-white/50 text-sm text-[#64748B]">
                暂无用户反馈
              </div>
            )}
            {items?.map((item) => (
              <article key={item.id} className="rounded-xl border border-[#BFD3EE]/70 bg-white/85 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-[#F59E0B]" aria-label={`${item.rating} 星`}>
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        className={`size-3.5 ${idx < item.rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#CBD5E1]'}`}
                      />
                    ))}
                  </div>
                  <time className="font-mono text-[11px] text-[#64748B]">
                    {Number.isFinite(Date.parse(item.createdAt))
                      ? feedbackDateFmt.format(new Date(item.createdAt))
                      : item.createdAt}
                  </time>
                </div>
                {item.comment && (
                  <p className="mt-2 break-words whitespace-pre-wrap text-sm text-[#121A2B]">
                    {item.comment}
                  </p>
                )}
                {item.formId && formTitleMap.has(item.formId) && (
                  <p className="mt-1.5 truncate text-[11px] text-[#64748B]">
                    {formTitleMap.get(item.formId)}
                  </p>
                )}
              </article>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function WorkspaceDashboard() {
  useLenisScroll(true);

  const {
    forms,
    trashForms,
    loading,
    trashLoading,
    fetchForms,
    fetchTrash,
    searchQuery,
    statusFilter,
    setSearchQuery,
    setStatusFilter,
  } = useWorkspaceStore(
    useShallow((s) => ({
      forms: s.forms,
      trashForms: s.trashForms,
      loading: s.loading,
      trashLoading: s.trashLoading,
      fetchForms: s.fetchForms,
      fetchTrash: s.fetchTrash,
      searchQuery: s.searchQuery,
      statusFilter: s.statusFilter,
      setSearchQuery: s.setSearchQuery,
      setStatusFilter: s.setStatusFilter,
    }))
  );
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const devMode = useDevModeStore((s) => s.devMode);
  const toggleDevMode = useDevModeStore((s) => s.toggleDevMode);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [selectedFolder, setSelectedFolder] = useState<string>('');
  const [confirmAction, setConfirmAction] = useState<{ mode: 'delete' | 'purge'; form: FormSummary } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [prompt, setPrompt] = useState('');
  const promptInput = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  async function refresh() {
    setError(false);
    try {
      await fetchForms();
      void fetchTrash().catch(() => {});
    } catch {
      setError(true);
    }
  }

  useEffect(() => {
    void refresh();
  }, [fetchForms]);

  useEffect(() => {
    if (statusFilter === 'trash') {
      void fetchTrash().catch(() => {
        toast.error('回收站加载失败');
      });
    }
  }, [statusFilter, fetchTrash]);

  async function run(action: () => Promise<unknown>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败，请重试');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function create(action: () => Promise<FormSchema>, aiPrompt?: string) {
    void run(async () => {
      const form = await action();
      useWorkspaceStore.getState().setPendingAiPrompt(aiPrompt ?? null, form.id);
      useStudioStore.getState().setAiOpen(Boolean(aiPrompt));
      navigate(studioPath(form.id));
    });
  }

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const form of forms) {
      const folder = form.folder?.trim();
      if (folder) set.add(folder);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [forms]);

  useEffect(() => {
    if (selectedFolder && !folders.includes(selectedFolder)) {
      setSelectedFolder('');
    }
  }, [folders, selectedFolder]);

  const queryNeedle = searchQuery.trim().toLowerCase();

  const visibleForms = useMemo(() => {
    if (statusFilter === 'trash') return [];
    const filtered = forms.filter((form) => {
      if (statusFilter === 'published' && form.status !== 'published') return false;
      if (statusFilter === 'draft' && form.status !== 'draft') return false;
      if (statusFilter === 'paused' && form.acceptingResponses !== false) return false;
      if (selectedFolder && (form.folder?.trim() || '') !== selectedFolder) return false;
      if (queryNeedle && !form.title.toLowerCase().includes(queryNeedle)) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'submissions') return b.submissionCount - a.submissionCount;
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '', 'zh-CN');
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  }, [forms, statusFilter, selectedFolder, queryNeedle, sortBy]);

  const visibleTrash = useMemo(() => {
    if (statusFilter !== 'trash') return [];
    return trashForms.filter((form) => !queryNeedle || form.title.toLowerCase().includes(queryNeedle));
  }, [trashForms, statusFilter, queryNeedle]);

  const activeSortLabel = sortOptions.find(([key]) => key === sortBy)?.[1] ?? '最近更新';
  const avatarInitial = (user?.name?.trim() || user?.email?.trim() || 'U').slice(0, 1).toUpperCase();

  const handleConfirmSubmit = () => {
    if (!confirmAction) return;
    const target = confirmAction;
    setConfirmAction(null);
    if (target.mode === 'delete') {
      void run(async () => {
        await useWorkspaceStore.getState().deleteForm(target.form.id);
        toast.success('已移入回收站');
      });
    } else {
      void run(async () => {
        await useWorkspaceStore.getState().purgeForm(target.form.id);
        toast.success('已彻底删除表单');
      });
    }
  };

  return (
      <div className="tp-stage-bg min-h-dvh overflow-x-hidden text-[#121A2B]">
        <header className="tp-glass sticky top-0 z-30 border-b">
          <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-2 px-3 sm:gap-5 sm:px-8">
            <a href="/" className="flex w-fit shrink-0 items-center gap-2 whitespace-nowrap text-sm font-bold tracking-tight text-[#121A2B]">
              <img
                src="/brand/frosted/tp-mark.webp"
                alt=""
                width={28}
                height={28}
                className="size-7 object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.22)]"
              />
              TP Form
            </a>
            <div className="hidden min-w-0 max-w-[22rem] flex-1 items-center gap-2 rounded-xl border border-[#BFD3EE]/70 bg-white/75 px-3 transition-colors focus-within:border-[#3B82F6] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#3B82F6]/12 sm:flex">
              <Search className="size-4 shrink-0 text-[#64748B]" />
              <input
                type="search"
                aria-label="搜索表单"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="搜索"
                className="h-9 w-full min-w-0 bg-transparent text-sm text-[#121A2B] placeholder:text-[#64748B] outline-none focus-visible:outline-none"
              />
            </div>
            <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
              <a
                href="https://github.com/TPGoFighting/tp-form/releases/latest"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="下载 App"
                className="hidden min-h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-sm font-medium text-[#475569] transition-colors hover:bg-[#E5EFFB]/75 hover:text-[#1D4ED8] lg:inline-flex"
              >
                <Smartphone className="size-4 shrink-0 text-[#2563EB]" />
                <span>下载 App</span>
                <ArrowUpRight className="size-3.5 shrink-0 text-[#64748B]" />
              </a>
              <button
                type="button"
                aria-label="模板库"
                onClick={() => setGalleryOpen(true)}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#E5EFFB]/75 hover:text-[#121A2B] sm:min-h-9 sm:gap-1.5 sm:px-3 sm:text-sm"
              >
                <LayoutTemplate className="size-4 shrink-0" />
                <span className="hidden sm:inline">模板库</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => create(() => useWorkspaceStore.getState().createBlankForm())}
                className="tp-btn-primary flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs font-medium disabled:opacity-50 sm:min-h-9 sm:gap-1.5 sm:px-3.5 sm:text-sm"
              >
                <Plus className="size-4 shrink-0" />
                空白表单
              </button>
              {user && (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger
                    aria-label="用户账号菜单"
                    className="ml-0.5 flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#BFD3EE]/80 bg-white/80 px-1.5 text-left transition-colors hover:border-[#3B82F6] hover:bg-white sm:min-h-9 sm:pr-2.5"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-xs font-semibold text-white">
                      {avatarInitial}
                    </span>
                    <span className="hidden max-w-24 truncate text-xs font-medium text-[#121A2B] md:inline">
                      {user.name}
                    </span>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content align="end" sideOffset={6} className="tp-glass-heavy z-40 w-56 rounded-xl border p-1.5">
                      <div className="border-b border-[#BFD3EE]/55 px-2.5 py-2">
                        <p className="truncate text-xs font-semibold text-[#121A2B]">{user.name}</p>
                        <p className="truncate text-[11px] text-[#64748B]">{user.workspaceName || user.email}</p>
                      </div>
                      <div className="pt-1">
                        <DropdownMenu.Item className={menuItem} onSelect={() => setFeedbackOpen(true)}>
                          <MessageSquare className="size-4 text-[#2563EB]" />
                          用户反馈箱
                        </DropdownMenu.Item>
                        <DropdownMenu.Item asChild className={menuItem}>
                          <a
                            href="https://github.com/TPGoFighting/tp-form/releases/latest"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Smartphone className="size-4 text-[#2563EB]" />
                            <span className="flex-1">下载 App</span>
                            <ArrowUpRight className="size-3.5 text-[#64748B]" />
                          </a>
                        </DropdownMenu.Item>
                        <DropdownMenu.CheckboxItem
                          checked={devMode}
                          className={`${menuItem} justify-between`}
                          onSelect={(e) => {
                            e.preventDefault();
                            toggleDevMode();
                          }}
                        >
                          <span className="flex items-center gap-2">
                            <Code2 className="size-4 text-[#475569]" />
                            开发者模式
                          </span>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                              devMode ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
                            }`}
                          >
                            <span
                              className={`size-3 rounded-full bg-white shadow-xs transition-transform ${
                                devMode ? 'translate-x-3.5' : 'translate-x-0.5'
                              }`}
                            />
                          </span>
                        </DropdownMenu.CheckboxItem>
                        <DropdownMenu.Separator className="my-1 h-px bg-[#BFD3EE]/55" />
                        <DropdownMenu.Item
                          className={`${menuItem} text-[#9F1239]`}
                          onSelect={() => {
                            void logout().then(() => {
                              toast.success('已退出登录');
                            });
                          }}
                        >
                          <LogOut className="size-4" />
                          退出登录
                        </DropdownMenu.Item>
                      </div>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1180px] px-4 pt-6 pb-16 sm:px-8 sm:pt-11 lg:pt-14">
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#BFD3EE]/70 bg-white/85 px-3 transition-colors focus-within:border-[#3B82F6] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#3B82F6]/12 sm:hidden">
            <Search className="size-4 shrink-0 text-[#64748B]" />
            <input
              type="search"
              aria-label="搜索表单"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="搜索"
              className="h-11 w-full min-w-0 bg-transparent text-base text-[#121A2B] placeholder:text-[#64748B] outline-none focus-visible:outline-none"
            />
          </div>

          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING_SNAPPY}>
            <SpecularSurface className="tp-ceramic-card isolate rounded-[28px] p-5 sm:px-10 sm:py-11 lg:px-14">
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden w-[64%] md:block">
                <img
                  src="/brand/frosted/hero-checklist.webp"
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover object-[58%_50%]"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden md:block"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.92) 48%, rgba(255,255,255,0.12) 74%, transparent 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 right-0 h-40 w-[64%] md:hidden"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(ellipse 92% 86% at 88% 24%, rgba(0,0,0,0.92) 28%, rgba(0,0,0,0.38) 62%, transparent 88%)',
                  maskImage:
                    'radial-gradient(ellipse 92% 86% at 88% 24%, rgba(0,0,0,0.92) 28%, rgba(0,0,0,0.38) 62%, transparent 88%)',
                }}
              >
                <img
                  src="/brand/frosted/hero-checklist.webp"
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover object-[66%_46%]"
                />
              </div>

              <div className="relative z-20 mx-auto w-full max-w-xl md:mx-0 md:max-w-[56%]">
                <span className="mb-3 grid size-11 place-items-center overflow-hidden rounded-full border border-[#93C5FD]/85 bg-gradient-to-br from-[#F8FBFF] to-[#DBEAFE] shadow-[0_6px_18px_-8px_rgba(37,99,235,0.38)] sm:mb-4">
                  <img src="/brand/frosted/tp-orb.webp" alt="" width={44} height={44} className="size-full scale-[1.24] object-contain" />
                </span>
                <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#121A2B] sm:text-5xl">AI 一句话建表</h1>
                <form
                  className="mt-5 flex items-center gap-2 rounded-2xl border border-[#BFD3EE]/80 bg-white/85 py-1.5 pr-1.5 pl-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_24px_-16px_rgba(37,99,235,0.18)] backdrop-blur-md transition-colors focus-within:border-[#3B82F6] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#3B82F6]/12 sm:mt-6 sm:pl-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (prompt.trim()) create(() => useWorkspaceStore.getState().createBlankForm(), prompt.trim());
                  }}
                >
                  <input
                    ref={promptInput}
                    aria-label="描述想创建的表单"
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder="描述你想创建的表单…"
                    className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-[#121A2B] placeholder:text-[#64748B] outline-none focus-visible:outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="生成表单"
                    disabled={busy || !prompt.trim()}
                    className={`grid size-11 shrink-0 place-items-center rounded-xl sm:size-9 ${
                      busy || !prompt.trim() ? 'bg-[#E2EAF5] text-[#64748B]' : 'tp-btn-ice'
                    }`}
                  >
                    <ArrowUp className="size-5" />
                  </button>
                </form>
                <div className="mt-2.5 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
                  {examples.map(([label, example]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setPrompt(example);
                        promptInput.current?.focus();
                      }}
                      className="flex min-h-11 items-center gap-1 rounded-full border border-[#BFD3EE]/70 bg-white/80 px-3 text-xs font-medium text-[#475569] backdrop-blur-xs transition-colors hover:border-[#3B82F6]/70 hover:bg-[#EFF6FF]/90 hover:text-[#1D4ED8] sm:min-h-8 sm:px-3"
                    >
                      {label}
                      <ArrowUpRight className="size-3" />
                    </button>
                  ))}
                </div>
              </div>
            </SpecularSurface>
          </motion.section>

          <section aria-labelledby="workspace-forms" className="mt-8 sm:mt-11">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-5">
              <h2 id="workspace-forms" className="text-xl font-semibold tracking-tight text-[#121A2B] sm:text-2xl">
                {statusFilter === 'trash' ? '回收站' : '我的表单'}
              </h2>
              <div className="flex max-w-full flex-wrap items-center gap-2">
                <div
                  aria-label="筛选表单"
                  className="no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-[#BFD3EE]/70 bg-white/75 p-1 backdrop-blur-md"
                >
                  {filters.map(([id, label]) => {
                    const count = id === 'trash' && trashForms.length > 0 ? trashForms.length : null;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={statusFilter === id}
                        onClick={() => setStatusFilter(id)}
                        className={`relative min-h-11 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors sm:min-h-8 ${
                          statusFilter === id ? 'text-white' : 'text-[#475569] hover:text-[#121A2B]'
                        }`}
                      >
                        {statusFilter === id && (
                          <motion.span
                            layoutId="workspace-filter-pill"
                            transition={SPRING_SNAPPY}
                            className="absolute inset-0 rounded-lg bg-[#121A2B] shadow-xs"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1">
                          {label}
                          {count !== null && (
                            <span
                              className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                                statusFilter === id ? 'bg-white/20 text-white' : 'bg-[#E2ECF9] text-[#475569]'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {statusFilter !== 'trash' && (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger
                      aria-label="排序方式"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/75 bg-white/80 px-3 text-xs font-medium text-[#475569] backdrop-blur-md transition-colors hover:border-[#3B82F6] hover:text-[#121A2B] sm:min-h-10"
                    >
                      <ArrowDownWideNarrow className="size-3.5 text-[#2563EB]" />
                      {activeSortLabel}
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content align="end" sideOffset={5} className="tp-glass-heavy z-40 min-w-36 rounded-xl border p-1">
                        {sortOptions.map(([key, label]) => (
                          <DropdownMenu.Item key={key} className={menuItem} onSelect={() => setSortBy(key)}>
                            <Check className={`size-3.5 text-[#2563EB] ${sortBy === key ? 'opacity-100' : 'opacity-0'}`} />
                            {label}
                          </DropdownMenu.Item>
                        ))}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                )}
              </div>
            </div>

            {statusFilter !== 'trash' && folders.length > 0 && (
              <div aria-label="按文件夹筛选" className="no-scrollbar mb-4 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  aria-pressed={selectedFolder === ''}
                  onClick={() => setSelectedFolder('')}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-8 ${
                    selectedFolder === ''
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#BFD3EE]/70 bg-white/75 text-[#475569] hover:border-[#93C5FD] hover:text-[#121A2B]'
                  }`}
                >
                  全部文件夹
                </button>
                {folders.map((folder) => {
                  const active = selectedFolder === folder;
                  return (
                    <button
                      key={folder}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedFolder(active ? '' : folder)}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-8 ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#BFD3EE]/70 bg-white/75 text-[#475569] hover:border-[#93C5FD] hover:text-[#121A2B]'
                      }`}
                    >
                      <Folder className="size-3" />
                      {folder}
                    </button>
                  );
                })}
              </div>
            )}

            {error && (
              <p role="alert" className="mb-2 flex items-center gap-2 text-sm text-[#9F1239]">
                表单加载失败
                <button type="button" className="min-h-11 underline" onClick={() => void refresh()}>
                  重试
                </button>
              </p>
            )}

            {statusFilter === 'trash' ? (
              visibleTrash.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                  {visibleTrash.map((form) => (
                    <TrashFormCard
                      key={form.id}
                      form={form}
                      busy={busy}
                      onRestore={() =>
                        void run(async () => {
                          await useWorkspaceStore.getState().restoreForm(form.id);
                          toast.success(`已恢复「${form.title || '未命名表单'}」`);
                        })
                      }
                      onRequestPurge={() => setConfirmAction({ mode: 'purge', form })}
                    />
                  ))}
                </div>
              ) : (
                <div className="tp-ceramic-card grid min-h-44 place-content-center justify-items-center rounded-2xl border-dashed px-6 py-10 text-sm text-[#64748B]">
                  {trashLoading ? (
                    <span role="status">加载回收站…</span>
                  ) : queryNeedle ? (
                    '回收站中没有匹配的表单'
                  ) : (
                    '回收站为空'
                  )}
                </div>
              )
            ) : visibleForms.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {visibleForms.map((form) => (
                  <FormCard
                    key={form.id}
                    form={form}
                    busy={busy}
                    onDuplicate={() =>
                      void run(async () => {
                        await useWorkspaceStore.getState().duplicateForm(form.id);
                        toast.success('已复制表单');
                      })
                    }
                    onRequestDelete={() => setConfirmAction({ mode: 'delete', form })}
                  />
                ))}
              </div>
            ) : (
              !error && (
                <div className="tp-ceramic-card grid min-h-44 place-content-center justify-items-center rounded-2xl border-dashed px-6 py-10 text-sm text-[#64748B]">
                  {loading ? (
                    <div role="status" aria-label="加载表单中" className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="tp-shimmer h-36 rounded-2xl border border-[#BFD3EE]/60" />
                      ))}
                    </div>
                  ) : forms.length > 0 || searchQuery ? (
                    '没有匹配的表单'
                  ) : (
                    <>
                      <div className="mb-4 h-32 w-48 overflow-hidden rounded-2xl border border-[#BFD3EE]/70 bg-[#EEF3FA]/70 shadow-sm">
                        <img
                          src="/brand/frosted/creator-tablet.webp"
                          alt=""
                          width={192}
                          height={128}
                          className="h-full w-full object-cover object-[52%_32%]"
                        />
                      </div>
                      <span>暂无表单</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => create(() => useWorkspaceStore.getState().createBlankForm())}
                        className="mt-1 flex min-h-11 items-center gap-1 font-medium text-[#2563EB] transition-colors hover:text-[#1D4ED8] hover:underline"
                      >
                        创建表单
                        <ArrowRight className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              )
            )}
          </section>
        </main>

        {galleryOpen && (
          <TemplateGalleryModal
            busy={busy}
            onClose={() => setGalleryOpen(false)}
            onCreate={(template) => create(() => useWorkspaceStore.getState().createFormFromTemplate(template))}
          />
        )}

        <FeedbackInboxModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} forms={forms} />

        <Dialog.Root
          open={Boolean(confirmAction)}
          onOpenChange={(next) => {
            if (!next && !busy) setConfirmAction(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/30 backdrop-blur-xs" />
            <Dialog.Content aria-describedby={undefined} className="tp-glass-heavy fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-2xl border border-[#BFD3EE]/80 p-5 text-[#121A2B] shadow-xl focus:outline-none">
              <Dialog.Title className="text-base font-semibold text-[#121A2B]">
                {confirmAction?.mode === 'purge' ? '彻底删除表单？' : '移入回收站？'}
              </Dialog.Title>
              <p className="mt-1.5 truncate text-sm text-[#475569]">
                {confirmAction?.form.title || '未命名表单'}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction(null)}
                  className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmSubmit}
                  className="min-h-11 rounded-xl bg-[#DC2626] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50 sm:min-h-9"
                >
                  {confirmAction?.mode === 'purge' ? '彻底删除' : '移入回收站'}
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
  );
}

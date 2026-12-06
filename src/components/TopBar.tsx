import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronDown,
  Eye,
  GitBranch,
  Layers,
  LoaderCircle,
  Palette,
  Redo2,
  RotateCw,
  Search,
  Share2,
  Sparkles,
  Undo2,
  Webhook,
} from 'lucide-react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { api } from '../core/api.ts';
import type { FormVersionSnapshot } from '../shared/schema.ts';
import { navigate, studioPath } from '../core/router.ts';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { useWorkspaceStore } from '../core/stores/workspaceStore.ts';
import { SPRING_SNAPPY } from './ui/motion.ts';
import { TpTooltip } from './ui/Primitives.tsx';

export const STUDIO_TABS = [
  { id: 'build', label: '编辑', icon: Layers },
  { id: 'logic', label: '逻辑', icon: GitBranch },
  { id: 'integrations', label: '集成', icon: Webhook },
  { id: 'data', label: '数据', icon: BarChart3 },
] as const;

const control =
  'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#475569] transition-[background-color,color,transform] duration-150 hover:bg-[#E5EFFB]/75 hover:text-[#121A2B] active:scale-[0.96] disabled:pointer-events-none disabled:opacity-30 sm:min-h-8 sm:min-w-8 pointer-coarse:min-h-11 pointer-coarse:min-w-11';
const switchItem = 'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#E5EFFB]/85 sm:min-h-9 pointer-coarse:min-h-11';
const dialogInput = 'min-h-11 w-full rounded-lg border border-[#BFD3EE] bg-white/85 px-3 py-2 text-base outline-none focus:border-[#2563EB] sm:text-sm';
const dialogButton = 'min-h-11 rounded-lg border border-[#BFD3EE] bg-white/75 px-3 text-sm font-medium transition-colors hover:bg-[#EEF3FA] disabled:opacity-50';
const primaryButton = 'tp-btn-primary min-h-11 rounded-lg px-3 text-sm font-semibold disabled:opacity-50';

const dialogTitles = {
  template: '另存为模板', versions: '版本历史', leave: '保存失败',
  conflict: '版本冲突',
};
type StudioDialog = keyof typeof dialogTitles;

export function TopBar({
  onOpenPreview,
  onPublish,
  onOpenCommand,
  onOpenShare,
  publishing,
}: {
  onOpenPreview: () => void;
  onPublish: () => void;
  onOpenCommand: () => void;
  onOpenShare?: () => void;
  publishing: boolean;
}) {
  const {
    form,
    activeTab,
    saveStatus,
    saveConflict,
    saveError,
    canUndo,
    canRedo,
    aiOpen,
    mutateForm,
    undo,
    redo,
    setActiveTab,
    setAiOpen,
    setThemeDrawerOpen,
    flushAutoSave,
    resetForm,
    reloadFromServer,
    forceOverwriteServer,
    rollbackToVersion,
  } = useStudioStore(
    useShallow((s) => ({
      form: s.form,
      activeTab: s.activeTab,
      saveStatus: s.saveStatus,
      saveConflict: s.saveConflict,
      saveError: s.saveError,
      canUndo: s.past.length > 0,
      canRedo: s.future.length > 0,
      aiOpen: s.aiOpen,
      mutateForm: s.mutateForm,
      undo: s.undo,
      redo: s.redo,
      setActiveTab: s.setActiveTab,
      setAiOpen: s.setAiOpen,
      setThemeDrawerOpen: s.setThemeDrawerOpen,
      flushAutoSave: s.flushAutoSave,
      resetForm: s.resetForm,
      reloadFromServer: s.reloadFromServer,
      forceOverwriteServer: s.forceOverwriteServer,
      rollbackToVersion: s.rollbackToVersion,
    }))
  );
  const devMode = useDevMode();
  const forms = useWorkspaceStore((state) => state.forms);
  const [dialog, setDialog] = useState<StudioDialog | null>(null);
  const [versions, setVersions] = useState<FormVersionSnapshot[]>([]);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const switcher = useRef<HTMLButtonElement>(null);
  const dialogOrigin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (saveStatus === 'saved') return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveStatus]);

  if (!form) return null;
  const isPublished = form.status === 'published';
  const shareOnly = isPublished && !form.hasUnpublishedChanges;
  const saveLabel = saveConflict ? '版本冲突' : '保存失败 · 重试';

  function openDialog(next: StudioDialog, origin: HTMLElement | null = switcher.current) {
    dialogOrigin.current = origin;
    setDialogError('');
    setDialog(next);
  }

  async function runDialog(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setDialogError('');
    try {
      await action();
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function leave() {
    setAiOpen(false);
    navigate('/');
  }

  async function back(origin: HTMLElement | null = dialogOrigin.current) {
    setBusy(true);
    try {
      await flushAutoSave();
      setDialog(null);
      leave();
    } catch {
      openDialog('leave', origin);
    } finally {
      setBusy(false);
    }
  }

  function retrySave(origin: HTMLElement | null) {
    if (useStudioStore.getState().saveConflict) {
      openDialog('conflict', origin);
      return;
    }
    void flushAutoSave().catch(() => {
      if (useStudioStore.getState().saveConflict) openDialog('conflict', origin);
    });
  }

  return (
    <header className="tp-glass relative z-30 flex shrink-0 flex-wrap items-center gap-x-2 border-b px-1 text-[#121A2B] sm:px-3 md:h-14 md:flex-nowrap lg:px-5">
      {/* Left: Back, form switcher, inline title, save state */}
      <div className="flex min-w-0 flex-[1_0_100%] items-center gap-1 py-1 sm:flex-1 md:gap-1.5">
        <TpTooltip content="返回工作区">
          <button type="button" aria-label="返回工作区" onClick={(event) => void back(event.currentTarget)} className={control} disabled={busy}>
            <ArrowLeft className="size-4" />
          </button>
        </TpTooltip>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger ref={switcher} aria-label="切换表单" className={control}>
            <ChevronDown className="size-4" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              sideOffset={6}
              align="start"
              className="tp-glass-heavy z-50 max-h-[min(55dvh,320px)] w-64 overflow-y-auto rounded-xl border p-1"
            >
              {forms.map((entry) => (
                <DropdownMenu.Item
                  key={entry.id}
                  onSelect={() => navigate(studioPath(entry.id))}
                  className={switchItem}
                >
                  <span className="truncate">{entry.title || '未命名表单'}</span>
                  {entry.id === form.id && <Check className="size-4 shrink-0 text-[#2563EB]" />}
                </DropdownMenu.Item>
              ))}
              {forms.length === 0 && (
                <DropdownMenu.Item disabled className="p-2 text-sm text-[#64748B]">
                  {form.title || '未命名表单'}
                </DropdownMenu.Item>
              )}
              <DropdownMenu.Separator className="my-1 h-px bg-[#BFD3EE]/70" />
              <DropdownMenu.Item className={switchItem} onSelect={() => openDialog('template')}>另存为模板</DropdownMenu.Item>
              <DropdownMenu.Item className={switchItem} onSelect={() => {
                openDialog('versions');
                setVersions([]);
                void runDialog(async () => setVersions(await api.listVersions(form.id)), '版本历史加载失败');
              }}>版本历史</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <input
          aria-label="表单名称"
          value={form.title}
          placeholder="未命名表单"
          onChange={(event) => {
            const title = event.target.value;
            mutateForm((prev) => ({ ...prev, title }), { mergeKey: 'form:title' });
          }}
          className="min-h-11 w-full min-w-0 truncate rounded-lg px-2 text-base font-semibold text-[#121A2B] placeholder:text-[#64748B] outline-none transition-colors hover:bg-[#E5EFFB]/55 focus:bg-white/90 focus:ring-2 focus:ring-[#3B82F6]/20 sm:min-h-8 sm:text-sm pointer-coarse:min-h-11"
        />
        {saveStatus === 'error' ? (
          <button type="button" aria-label={saveLabel} title={saveError ?? saveLabel}
            onClick={(event) => retrySave(event.currentTarget)}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg bg-rose-50 px-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 sm:min-h-8 pointer-coarse:min-h-11">
            <RotateCw aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">{saveLabel}</span>
          </button>
        ) : (
          <span role="status" title={saveStatus === 'saving' ? '保存中' : '已保存'}
            className="inline-flex shrink-0 items-center gap-1 pr-1 text-xs text-[#64748B]">
            {saveStatus === 'saving' ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Check aria-hidden="true" className="size-4" />}
            <span className="sr-only 2xl:not-sr-only">{saveStatus === 'saving' ? '保存中' : '已保存'}</span>
          </span>
        )}
      </div>

      {/* Center: Studio Tab Switcher */}
      <nav
        aria-label="工作室导航"
        className="hidden shrink-0 items-center rounded-xl border border-[#BFD3EE]/65 bg-[#E5EFFB]/70 p-0.5 md:flex"
      >
        {STUDIO_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => setActiveTab(id)}
            className={
              'relative h-8 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors lg:px-4 pointer-coarse:h-11 ' +
              (activeTab === id ? 'text-white' : 'text-[#475569] hover:text-[#121A2B]')
            }
          >
            {activeTab === id && (
              <motion.span
                layoutId="studio-nav-pill"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-[#121A2B] shadow-sm"
              />
            )}
            <span className="relative z-10">{label}</span>
          </button>
        ))}
      </nav>

      {/* Right: Grouped history, frosted ⌘K search keycap, studio tools (外观 / AI), and primary actions (预览 / 发布) */}
      <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-0.5 border-t border-[#BFD3EE]/55 py-1 sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-1 sm:border-0 md:flex-1 lg:gap-1.5">
        {/* History group */}
        <div className="flex shrink-0 items-center">
          <TpTooltip content="撤销">
            <button type="button" className={control} aria-label="撤销" disabled={!canUndo} onClick={undo}>
              <Undo2 className="size-4" />
            </button>
          </TpTooltip>
          <TpTooltip content="重做">
            <button type="button" className={control} aria-label="重做" disabled={!canRedo} onClick={redo}>
              <Redo2 className="size-4" />
            </button>
          </TpTooltip>
        </div>

        {/* Tactile frosted Command Palette keycap */}
        {devMode && (
          <TpTooltip content="快捷命令">
            <button
              type="button"
              aria-label="快捷命令 ⌘K"
              onClick={onOpenCommand}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-transparent text-xs font-medium text-[#475569] transition-[background-color,border-color,color,transform] duration-150 hover:bg-[#E5EFFB]/75 hover:text-[#121A2B] active:scale-[0.96] sm:h-8 sm:min-h-0 sm:min-w-0 sm:border-[#BFD3EE]/80 sm:bg-white/80 sm:px-2.5 sm:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_1px_2px_rgba(15,23,42,0.04)] sm:hover:border-[#93C5FD] sm:hover:bg-white pointer-coarse:h-11 pointer-coarse:min-w-11"
            >
              <Search className="size-4 text-[#64748B] sm:size-3.5" />
              <kbd className="hidden font-mono text-[10.5px] font-semibold tracking-[0.04em] text-[#475569] sm:inline">
                ⌘K
              </kbd>
            </button>
          </TpTooltip>
        )}

        <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px shrink-0 bg-[#BFD3EE]/75 lg:block" />

        {/* Creative tools: Theme & Signature AI Pill */}
        <TpTooltip content="外观">
          <button
            type="button"
            aria-label="外观"
            className={control + ' lg:px-2.5'}
            onClick={() => setThemeDrawerOpen(true, 'theme')}
          >
            <Palette className="size-4" />
            <span className="hidden xl:inline">外观</span>
          </button>
        </TpTooltip>

        <TpTooltip content="AI 助手">
          <button
            type="button"
            aria-label="AI 建表助手"
            aria-pressed={aiOpen}
            onClick={() => setAiOpen(!aiOpen)}
            className={
              aiOpen
                ? 'tp-btn-ice inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white sm:h-8 sm:min-h-0 sm:min-w-0 sm:px-3 pointer-coarse:h-11 pointer-coarse:min-w-11'
                : 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE]/90 bg-gradient-to-b from-[#F2F7FF] to-[#E5F0FF] px-2 text-xs font-semibold text-[#1D4ED8] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_3px_rgba(37,99,235,0.1)] transition-[border-color,background,transform,color] duration-150 hover:border-[#60A5FA] hover:from-[#EAF3FF] hover:to-[#DBEAFE] active:scale-[0.96] sm:h-8 sm:min-h-0 sm:min-w-0 sm:px-3 pointer-coarse:h-11 pointer-coarse:min-w-11'
            }
          >
            <Sparkles className="size-3.5 shrink-0" />
            <span className="hidden sm:inline">AI</span>
          </button>
        </TpTooltip>

        <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px shrink-0 bg-[#BFD3EE]/75 lg:block" />

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <TpTooltip content="预览">
            <button type="button" aria-label="预览表单" className={control + ' lg:px-2.5'} onClick={onOpenPreview}>
              <Eye className="size-4" />
              <span className="hidden xl:inline">预览</span>
            </button>
          </TpTooltip>
          {isPublished && !shareOnly && onOpenShare && (
            <TpTooltip content="分享">
              <button type="button" aria-label="分享" onClick={onOpenShare}
                className={control + ' border border-[#BFD3EE]/80 bg-white/75'}>
                <Share2 className="size-4" />
              </button>
            </TpTooltip>
          )}
          <button
            type="button"
            onClick={shareOnly ? onOpenShare ?? onPublish : onPublish}
            disabled={publishing}
            className="tp-btn-primary inline-flex min-h-11 min-w-[48px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold disabled:opacity-60 sm:h-8 sm:min-h-0 sm:px-3.5 lg:px-4 pointer-coarse:h-11"
          >
            {isPublished && !shareOnly && !publishing && <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-300" />}
            {publishing ? '发布中' : shareOnly ? '分享' : isPublished ? '发布更新' : '发布'}
          </button>
        </div>
      </div>
      <Dialog.Root open={dialog !== null} onOpenChange={(open) => { if (!open && !busy) setDialog(null); }}>
        {dialog && (
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-[#121A2B]/25 backdrop-blur-sm" />
            <Dialog.Content aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                (dialogOrigin.current?.isConnected ? dialogOrigin.current : switcher.current)?.focus();
              }}
              className="tp-glass-heavy fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#BFD3EE]/70 p-4 text-[#121A2B] outline-none sm:p-5">
              <Dialog.Title className="mb-3 text-base font-semibold">{dialogTitles[dialog]}</Dialog.Title>
              {dialogError && <p role="alert" className="mb-3 text-sm text-rose-800">{dialogError}</p>}
              {dialog === 'template' && (
                <form className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const name = String(data.get('name') ?? '').trim();
                  if (!name) { setDialogError('请输入模板名称'); return; }
                  const schema = useStudioStore.getState().form;
                  if (!schema) return;
                  void runDialog(async () => {
                    await api.saveTemplate({
                      name,
                      category: String(data.get('category') ?? '').trim() || '个人模板',
                      description: String(data.get('description') ?? '').trim(),
                      schema,
                    });
                    setDialog(null);
                    toast.success('已另存为模板');
                  }, '保存模板失败');
                }}>
                  <label className="block text-sm font-medium">名称
                    <input name="name" required defaultValue={form.title} className={dialogInput + ' mt-1'} />
                  </label>
                  <label className="block text-sm font-medium">分类
                    <input name="category" defaultValue="个人模板" className={dialogInput + ' mt-1'} />
                  </label>
                  <label className="block text-sm font-medium">说明
                    <textarea name="description" rows={2} defaultValue={form.description} className={dialogInput + ' mt-1'} />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Dialog.Close disabled={busy} className={dialogButton}>取消</Dialog.Close>
                    <button type="submit" disabled={busy} className={primaryButton}>保存模板</button>
                  </div>
                </form>
              )}
              {dialog === 'versions' && (
                <>
                  {versions.length ? (
                    <ul className="max-h-[45dvh] divide-y divide-[#BFD3EE]/65 overflow-y-auto">
                      {versions.map((version) => (
                        <li key={version.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">v{version.version} · {version.title}</p>
                            <time dateTime={version.createdAt} className="text-xs text-[#475569]">{new Date(version.createdAt).toLocaleString('zh-CN', { hour12: false })}</time>
                          </div>
                          <button type="button" disabled={busy} className={dialogButton + ' shrink-0'}
                            onClick={() => void runDialog(async () => {
                              await rollbackToVersion(version.version);
                              setDialog(null);
                              toast.success('已恢复到草稿');
                            }, '恢复版本失败')}>恢复到草稿</button>
                        </li>
                      ))}
                    </ul>
                  ) : !dialogError && <p role="status" className="text-sm text-[#475569]">{busy ? '加载中…' : '暂无发布版本'}</p>}
                  <div className="mt-3 flex justify-end">
                    <Dialog.Close disabled={busy} className={dialogButton}>关闭</Dialog.Close>
                  </div>
                </>
              )}
              {dialog === 'leave' && (
                <div className="flex flex-wrap justify-end gap-2">
                  <Dialog.Close disabled={busy} className={dialogButton}>取消</Dialog.Close>
                  <button type="button" disabled={busy} className={dialogButton + ' text-rose-800'} onClick={() => {
                    resetForm(null);
                    setDialog(null);
                    leave();
                  }}>放弃改动离开</button>
                  <button type="button" disabled={busy} className={primaryButton} onClick={() => {
                    if (useStudioStore.getState().saveConflict) openDialog('conflict', dialogOrigin.current);
                    else void back();
                  }}>重试保存</button>
                </div>
              )}
              {dialog === 'conflict' && (
                <div className="flex flex-wrap justify-end gap-2">
                  <Dialog.Close disabled={busy} className={dialogButton}>取消</Dialog.Close>
                  <button type="button" disabled={busy} className={dialogButton}
                    onClick={() => void runDialog(async () => {
                      await reloadFromServer();
                      setDialog(null);
                    }, '刷新失败')}>刷新最新</button>
                  <button type="button" disabled={busy} className={primaryButton}
                    onClick={() => void runDialog(async () => {
                      await forceOverwriteServer();
                      setDialog(null);
                    }, '覆盖保存失败')}>覆盖保存</button>
                </div>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </header>
  );
}

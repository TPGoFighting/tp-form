import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Check,
  Eye,
  FileText,
  GitBranch,
  Layers,
  Palette,
  Plus,
  Redo2,
  Rocket,
  Search,
  Sparkles,
  Undo2,
  Webhook,
} from 'lucide-react';
import { fieldRegistry } from '../core/registry.ts';
import { navigate, studioPath } from '../core/router.ts';
import { useStudioStore, type StudioTab } from '../core/stores/studioStore.ts';
import { useWorkspaceStore } from '../core/stores/workspaceStore.ts';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import { fieldCommands } from './studio/SlashCommandMenu.tsx';
import { PluginIcon } from './PluginIcon.tsx';
import { SPRING_SNAPPY } from './ui/motion.ts';

const VIEW_TABS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'build', label: '编辑', icon: Layers },
  { id: 'logic', label: '逻辑', icon: GitBranch },
  { id: 'integrations', label: '集成', icon: Webhook },
  { id: 'data', label: '数据', icon: BarChart3 },
];

export function CommandPalette({
  open,
  onOpenChange,
  onOpenPreview,
  onOpenPublish,
  onToggleAi,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onOpenPreview: () => void;
  onOpenPublish: () => void;
  onToggleAi: () => void;
}) {
  const { form, activeTab, canUndo, canRedo, insertField, setActiveTab, undo, redo, flushAutoSave } = useStudioStore(
    useShallow((s) => ({
      form: s.form,
      activeTab: s.activeTab,
      canUndo: s.past.length > 0,
      canRedo: s.future.length > 0,
      insertField: s.insertField,
      setActiveTab: s.setActiveTab,
      undo: s.undo,
      redo: s.redo,
      flushAutoSave: s.flushAutoSave,
    }))
  );
  const forms = useWorkspaceStore((state) => state.forms);
  const createBlankForm = useWorkspaceStore((state) => state.createBlankForm);

  const createNewForm = async () => {
    await flushAutoSave();
    const schema = await createBlankForm();
    await flushAutoSave();
    navigate(studioPath(schema.id));
    toast('已创建新表单');
  };

  const plugins = fieldRegistry.getAll();

  const close = () => onOpenChange(false);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-50 bg-[#0F172A]/25 backdrop-blur-sm"
              />
            </Dialog.Overlay>

            <Dialog.Content asChild aria-describedby={undefined}>
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -4 }}
                transition={SPRING_SNAPPY}
                className="tp-glass-heavy fixed left-1/2 top-[15%] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl border border-[#BFD3EE]/70 focus:outline-none"
              >
                <Dialog.Title className="sr-only">快捷命令面板</Dialog.Title>

                <Command label="快捷命令面板" className="flex flex-col">
                  <div className="flex items-center gap-2.5 border-b border-[#BFD3EE]/70 px-3.5">
                    <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <Command.Input
                      autoFocus
                      placeholder="搜索字段、视图、操作或项目..."
                      className="h-11 w-full bg-transparent text-base text-[#121A2B] placeholder:text-[#64748B] focus:outline-none sm:text-xs"
                    />
                    <kbd className="shrink-0 rounded-md border border-[#BFD3EE]/70 bg-[#EEF3FA]/80 px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">
                      ESC
                    </kbd>
                  </div>

                  <Command.List className="max-h-80 overflow-y-auto p-1.5">
                    <Command.Empty className="py-8 text-center text-xs text-[#64748B]">
                      未找到匹配的命令
                    </Command.Empty>

                    <Command.Group heading="快速插入字段">
                      {plugins.map((p) => (
                        <Command.Item
                          key={p.type}
                          value={`field-${p.type}-${fieldCommands[p.type].label}`}
                          keywords={[p.label, p.type, p.category, ...fieldCommands[p.type].aliases]}
                          onSelect={() => {
                            insertField(p.type);
                            setActiveTab('build');
                            close();
                          }}
                          className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                        >
                          <span className="flex items-center gap-2.5">
                            <PluginIcon name={p.iconName} className="h-4 w-4 shrink-0 text-[#475569]" />
                            <span>{fieldCommands[p.type].label}</span>
                          </span>
                        </Command.Item>
                      ))}
                    </Command.Group>

                    <Command.Group heading="切换视图">
                      <Command.Item
                        value="外观设置 theme appearance"
                        onSelect={() => {
                          useStudioStore.getState().setThemeDrawerOpen(true, 'theme');
                          close();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-xs text-[#121A2B] transition-colors select-none sm:min-h-8 pointer-coarse:min-h-11"
                      >
                        <Palette className="h-4 w-4 shrink-0 text-[#475569]" />
                        外观设置
                      </Command.Item>
                      {VIEW_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                          <Command.Item
                            key={tab.id}
                            value={`view-${tab.id}-${tab.label}`}
                            keywords={[tab.label, tab.id]}
                            onSelect={() => {
                              setActiveTab(tab.id);
                              close();
                            }}
                            className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon className="h-4 w-4 shrink-0 text-[#475569]" />
                              <span>{tab.label}</span>
                            </span>
                            {isActive && <Check className="h-3.5 w-3.5" />}
                          </Command.Item>
                        );
                      })}
                    </Command.Group>

                    <Command.Group heading="工作区操作">
                      <Command.Item
                        value="action-ai-assistant-AI建表助手"
                        keywords={['ai', '建表', '对话', '生成', 'assistant']}
                        onSelect={() => {
                          close();
                          onToggleAi();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <span className="flex items-center gap-2.5">
                          <Sparkles className="h-4 w-4 shrink-0 text-[#475569]" />
                          <span>打开 / 收起 AI 建表助手</span>
                        </span>
                        <kbd className="font-mono text-[10px] opacity-60">⌘J</kbd>
                      </Command.Item>

                      <Command.Item
                        value="action-preview-预览表单"
                        keywords={['预览', 'preview']}
                        onSelect={() => {
                          close();
                          onOpenPreview();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <Eye className="h-4 w-4 shrink-0 text-[#475569]" />
                        <span>预览表单</span>
                      </Command.Item>

                      <Command.Item
                        value="action-publish-发布表单"
                        keywords={['发布', 'publish']}
                        onSelect={() => {
                          close();
                          onOpenPublish();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <Rocket className="h-4 w-4 shrink-0 text-[#475569]" />
                        <span>发布表单</span>
                      </Command.Item>

                      <Command.Item
                        value="action-create-新建表单"
                        keywords={['新建', 'create', 'new']}
                        onSelect={() => {
                          close();
                          void createNewForm().catch(() => toast.error('创建表单失败'));
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <Plus className="h-4 w-4 shrink-0 text-[#475569]" />
                        <span>新建表单</span>
                      </Command.Item>

                      <Command.Item
                        value="action-undo-撤销"
                        keywords={['撤销', 'undo']}
                        disabled={!canUndo}
                        onSelect={() => {
                          undo();
                          close();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40 sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <span className="flex items-center gap-2.5">
                          <Undo2 className="h-4 w-4 shrink-0 text-[#475569]" />
                          <span>撤销</span>
                        </span>
                        <kbd className="font-mono text-[10px] opacity-60">⌘Z</kbd>
                      </Command.Item>

                      <Command.Item
                        value="action-redo-重做"
                        keywords={['重做', 'redo']}
                        disabled={!canRedo}
                        onSelect={() => {
                          redo();
                          close();
                        }}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40 sm:min-h-0 pointer-coarse:min-h-11"
                      >
                        <span className="flex items-center gap-2.5">
                          <Redo2 className="h-4 w-4 shrink-0 text-[#475569]" />
                          <span>重做</span>
                        </span>
                        <kbd className="font-mono text-[10px] opacity-60">⌘⇧Z</kbd>
                      </Command.Item>
                    </Command.Group>

                    <Command.Group heading="切换项目">
                      {forms.map((f) => {
                        const isCurrent = f.id === form?.id;
                        return (
                          <Command.Item
                            key={f.id}
                            value={`form-${f.id}-${f.title}`}
                            keywords={[f.title, f.id]}
                            onSelect={() => {
                              navigate(studioPath(f.id));
                              close();
                            }}
                            className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[#121A2B] transition-colors select-none sm:min-h-0 pointer-coarse:min-h-11"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <FileText className="h-4 w-4 shrink-0 text-[#475569]" />
                              <span className="truncate">{f.title}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-[11px] tabular-nums opacity-60">
                                {f.submissionCount}
                              </span>
                              {isCurrent && <Check className="h-3.5 w-3.5" />}
                            </span>
                          </Command.Item>
                        );
                      })}
                    </Command.Group>
                  </Command.List>
                </Command>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

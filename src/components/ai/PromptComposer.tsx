import React, { useEffect, useRef, useState } from 'react';
import {
  ComposerPrimitive,
  useAui,
  useAuiState,
} from '@assistant-ui/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  AtSign,
  Check,
  ChevronDown,
  Cpu,
  FilePlus2,
  GitBranch,
  Layers,
  MoonStar,
  PenLine,
  ShieldCheck,
  Slash,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import type { FormField } from '../../shared/schema.ts';
import { fieldRegistry } from '../../core/registry.ts';
import { PluginIcon } from '../PluginIcon.tsx';
import { SPRING_FLUID, SPRING_SNAPPY, prefersReducedMotion } from '../ui/motion.ts';
import { TpTooltip } from '../ui/Primitives.tsx';
import { BorderTrail } from './AgentMotionPrimitives.tsx';

export interface ComposerModelItem {
  id: string;
  label: string;
  provider: 'antigravity' | 'tokenpool' | 'fallback' | 'local';
}

const REFINE_PLACEHOLDERS = [
  '加一个微信号字段…',
  '切换单题卡片模式…',
  '追加电子签名…',
  '添加条件分支…',
];

const NEW_PLACEHOLDERS = [
  '黑客松报名表…',
  'NPS 满意度调研…',
  '周边预购订单表…',
  '合作意向登记表…',
];

const QUICK_COMMANDS: Array<{
  id: string;
  label: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'sig',
    label: '追加电子签名',
    prompt: '在表单末尾添加一个必填的手写电子签名字段',
    icon: PenLine,
  },
  {
    id: 'card',
    label: '切换单题卡片',
    prompt: '将当前表单切换为单题卡片展示模式，并开启进度条',
    icon: Layers,
  },
  {
    id: 'gdpr',
    label: '加入隐私同意书',
    prompt: '在最后一页追加 GDPR 隐私授权同意书（必填）',
    icon: ShieldCheck,
  },
  {
    id: 'logic',
    label: '补充条件分支',
    prompt: '根据当前选择题选项补充一条合理的条件显示逻辑规则',
    icon: GitBranch,
  },
  {
    id: 'night',
    label: '切换冰蓝暗夜',
    prompt: '切换为冰蓝暗夜主题，并搭配雾岚水境封面',
    icon: MoonStar,
  },
  {
    id: 'polish',
    label: '润色字段文案',
    prompt: '优化全部字段的标题与占位提示文案，使其更简洁专业',
    icon: Wand2,
  },
];

function formatCompactModel(selectedModel: string, active?: ComposerModelItem): string {
  if (selectedModel === 'auto') return 'AI 助手';
  const id = active?.id || selectedModel;
  if (id === 'custom') return '自定义 API';
  if (id === 'architect') return '本地建筑师';
  if (id.startsWith('gemini-4-neon')) return 'Gemini 4 Neon';
  if (id.startsWith('gemini-4-carbon')) return 'Gemini 4 Carbon';
  if (id.startsWith('gemini-4-hydrogen')) return 'Gemini 4 Hydrogen';
  if (id.startsWith('claude-sonnet')) return 'Claude Sonnet';
  if (id.startsWith('claude-opus')) return 'Claude Opus';
  return active?.label ?? id;
}

function providerTag(model: ComposerModelItem): string {
  if (model.id === 'custom') return 'API';
  if (model.provider === 'antigravity') return 'AI';
  if (model.provider === 'local') return '本地';
  return 'LLM';
}

type PromptTrigger = { kind: 'mention' | 'command'; start: number; end: number; query: string };

function findPromptTrigger(text: string, caret: number): PromptTrigger | null {
  const prefix = text.slice(0, caret);
  const command = prefix.match(/^\/([^\s/]*)$/u);
  if (command) {
    const tail = text.slice(caret).match(/^[^\s/]*/u)?.[0] ?? '';
    return { kind: 'command', start: 0, end: caret + tail.length, query: command[1] };
  }
  const mention = prefix.match(/(?:^|\s)@([^\s@]*)$/u);
  if (mention) {
    const tail = text.slice(caret).match(/^[^\s@]*/u)?.[0] ?? '';
    return { kind: 'mention', start: caret - mention[1].length - 1, end: caret + tail.length, query: mention[1] };
  }
  return null;
}

/**
 * Floating two-tier frosted ceramic AI Prompt Composer.
 * Architecture combines:
 * - Vercel AI Elements <PromptInput> (Header / Body / Footer / Tools / Select / Submit)
 * - prompt-kit (ibelick) modular PromptInputActions layout
 * - KokonutUI AI_Prompt double-bezel porcelain tray & spring micro-interactions
 * - Aceternity PlaceholdersAndVanishInput rotating animated placeholder
 * - @assistant-ui/react ComposerPrimitive + useAuiState runtime bindings
 */
export const PromptComposer = React.memo(function PromptComposer({
  inputRef,
  buildMode,
  onChangeMode,
  fields,
  scopedField,
  onScopeField,
  models,
  selectedModel,
  onSelectModel,
  isStreaming,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  buildMode: 'new' | 'refine';
  onChangeMode: (mode: 'new' | 'refine') => void;
  fields: FormField[];
  scopedField?: FormField;
  onScopeField: (fieldId?: string) => void;
  models: ComposerModelItem[];
  selectedModel: string;
  onSelectModel: (id: string) => void;
  isStreaming: boolean;
}) {
  const aui = useAui();
  const isEmpty = useAuiState((s) => s.composer.isEmpty);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const [focused, setFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const composing = useRef(false);
  const [menu, setMenu] = useState<{ kind: PromptTrigger['kind']; token?: PromptTrigger } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const menuId = React.useId();

  const effectiveMode = scopedField ? 'refine' : buildMode;
  const placeholders = effectiveMode === 'new' ? NEW_PLACEHOLDERS : REFINE_PLACEHOLDERS;
  const activeModel = models.find((m) => m.id === selectedModel) ?? models[0];

  useEffect(() => {
    setPlaceholderIdx(0);
  }, [effectiveMode]);

  useEffect(() => {
    if (!isEmpty || isRunning || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % placeholders.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [isEmpty, isRunning, placeholders.length]);

  const running = isRunning || isStreaming;
  const canSend = !isEmpty && !running;
  const scopedPlugin = scopedField ? fieldRegistry.get(scopedField.type) : undefined;
  const mentionableFields = fields.filter((field) => field.type !== 'divider');
  const query = menu?.token?.query.toLowerCase() ?? '';
  const matchingFields = mentionableFields.filter((field) =>
    [field.label, field.id, field.type].some((part) => part.toLowerCase().includes(query))
  );
  const matchingCommands = QUICK_COMMANDS.filter((command) =>
    [command.id, command.label, command.prompt].some((part) => part.toLowerCase().includes(query))
  );
  const visibleMenu = running ? null : menu;
  const options = visibleMenu?.kind === 'mention'
    ? matchingFields.map((field) => ({ id: field.id, label: field.label || '未命名字段', field }))
    : matchingCommands.map((command) => ({ id: command.id, label: command.label, command }));
  const highlighted = Math.min(activeIndex, options.length - 1);

  const focusInput = (caret?: number) => {
    requestAnimationFrame(() => {
      const input = inputRef.current;
      input?.focus();
      if (caret !== undefined) input?.setSelectionRange(caret, caret);
    });
  };

  const toggleMenu = (kind: PromptTrigger['kind']) => {
    setMenu((current) => current?.kind === kind ? null : { kind });
    setActiveIndex(0);
    focusInput();
  };

  const selectOption = (option: typeof options[number]) => {
    const text = inputRef.current?.value ?? '';
    const token = visibleMenu?.token;
    if ('field' in option) {
      onScopeField(option.id);
      if (token) aui.composer().setText(text.slice(0, token.start) + text.slice(token.end));
      focusInput(token?.start);
    } else {
      if (buildMode === 'new' && !scopedField) onChangeMode('refine');
      const { prompt } = option.command;
      const next = token ? text.slice(0, token.start) + prompt + text.slice(token.end) : prompt;
      aui.composer().setText(next);
      focusInput((token?.start ?? 0) + prompt.length);
    }
    setMenu(null);
  };

  return (
    <div
      data-vaul-no-drag
      data-prompt-menu-open={visibleMenu ? "" : undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null);
      }}
      onKeyDown={(event) => {
        if (!visibleMenu || event.key !== 'Escape' || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        event.stopPropagation();
        setMenu(null);
        focusInput();
      }}
      className="relative z-20 shrink-0 bg-gradient-to-t from-[#EBF2FB] via-[#EFF5FD]/95 to-transparent px-3 pt-2 pb-3"
    >
      {visibleMenu && (
        <div
          id={menuId}
          role="listbox"
          aria-label={visibleMenu.kind === 'mention' ? '引用字段' : '快捷指令'}
          className="absolute inset-x-3 bottom-full z-30 max-h-56 overflow-y-auto rounded-2xl border border-[#BFD3EE]/85 bg-white/96 p-1.5 shadow-[0_18px_44px_-14px_rgba(15,23,42,0.22)] backdrop-blur-xl sm:right-auto sm:w-64"
        >
          {options.length === 0 && (
            <div role="status" className="px-2.5 py-2 text-xs text-[#64748B]">
              {visibleMenu.kind === 'mention' ? '无匹配字段' : '无匹配指令'}
            </div>
          )}
          {options.map((option, index) => {
            const Icon = 'command' in option ? option.command.icon : undefined;
            const active = 'field' in option && option.id === scopedField?.id;
            return (
              <button
                key={option.id}
                id={`${menuId}-${index}`}
                type="button"
                role="option"
                aria-selected={index === highlighted}
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2.5 text-left text-xs transition-colors md:min-h-8 ${
                  index === highlighted ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#121A2B]'
                }`}
              >
                {Icon ? <Icon className="size-3.5 shrink-0 text-[#3B82F6]" /> : 'field' in option && (
                  <PluginIcon name={fieldRegistry.get(option.field.type)?.iconName ?? 'Type'} className="size-3.5 shrink-0 text-[#3B82F6]" />
                )}
                <span className="flex-1 truncate">{option.label}</span>
                {active && <Check className="size-3 shrink-0 text-[#2563EB]" />}
              </button>
            );
          })}
        </div>
      )}
      {/* KokonutUI / Apple Vision inspired recessed frosted double-bezel tray */}
      <div
        className={`relative rounded-[24px] border p-[4px] transition-[border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          running
            ? 'border-[#93C5FD]/90 bg-white/85 shadow-[0_14px_38px_-14px_rgba(37,99,235,0.32),inset_0_1px_0_rgba(255,255,255,0.95)]'
            : focused
              ? 'border-[#93C5FD]/85 bg-white/82 shadow-[0_16px_40px_-16px_rgba(37,99,235,0.26),0_2px_8px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.98)]'
              : 'border-[#BFD3EE]/70 bg-white/62 shadow-[0_10px_28px_-16px_rgba(30,58,138,0.18),0_1px_3px_rgba(15,23,42,0.03),inset_0_1px_0_rgba(255,255,255,0.9)]'
        }`}
      >
        <ComposerPrimitive.Root
          className={`relative overflow-hidden rounded-[20px] border bg-white/98 transition-[border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            running
              ? 'border-[#BFDBFE]'
              : focused
                ? 'border-[#93C5FD]/70 shadow-[inset_0_1px_0_rgba(255,255,255,1)]'
                : 'border-[#DCE7F7] shadow-[inset_0_1px_0_rgba(255,255,255,1)]'
          }`}
        >
          {/* Orbiting luminous ice-blue border beam only while actively streaming */}
          <BorderTrail active={running} size={78} duration={2.5} radius="20px" />

          {/* PromptInputHeader — Inline pinned field context chip */}
          <AnimatePresence initial={false}>
            {scopedField && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING_FLUID}
                className="relative z-10 overflow-hidden"
              >
                <div className="flex items-center gap-1.5 border-b border-[#E5EFFB] bg-[#F7FAFF]/90 px-3 py-1.5">
                  <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] py-0.5 pr-1 pl-2 text-[11px] font-medium text-[#1D4ED8]">
                    <PluginIcon
                      name={scopedPlugin?.iconName ?? 'Type'}
                      className="size-3 shrink-0 text-[#2563EB]"
                    />
                    <span className="truncate">{scopedField.label || '未命名字段'}</span>
                    <button
                      type="button"
                      aria-label="清除字段范围"
                      onClick={() => onScopeField(undefined)}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-[#3B82F6] transition-colors hover:bg-[#DBEAFE] hover:text-[#1E3A8A] md:size-4"
                    >
                      <X className="size-2.5" />
                    </button>
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* PromptInputBody — Autosizing textarea + Aceternity rotating placeholder */}
          <div className="relative z-10 px-3.5 pt-3 pb-1.5">
            {isEmpty && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3.5 top-3 overflow-hidden text-sm leading-relaxed text-[#94A3B8] select-none sm:text-[13.5px]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={`${effectiveMode}-${placeholderIdx}`}
                    initial={prefersReducedMotion() ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion() ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                    className="block truncate"
                  >
                    {scopedField ? `优化「${scopedField.label}」…` : placeholders[placeholderIdx]}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}

            <ComposerPrimitive.Input
              ref={inputRef}
              minRows={1}
              maxRows={6}
              submitMode="enter"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onCompositionStart={() => {
                composing.current = true;
                setMenu(null);
              }}
              onCompositionEnd={() => { composing.current = false; }}
              onChange={(event) => {
                if (composing.current || (event.nativeEvent as InputEvent).isComposing) return;
                const input = event.currentTarget;
                const token = findPromptTrigger(input.value, input.selectionStart);
                setMenu(token ? { kind: token.kind, token } : null);
                setActiveIndex(0);
              }}
              onKeyDown={(event) => {
                if (!visibleMenu || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  setMenu(null);
                } else if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (options[highlighted]) selectOption(options[highlighted]);
                } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
                  event.preventDefault();
                  const next = (highlighted + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
                  setActiveIndex(next);
                  document.getElementById(`${menuId}-${next}`)?.scrollIntoView({ block: 'nearest' });
                }
              }}
              aria-controls={visibleMenu ? menuId : undefined}
              aria-activedescendant={visibleMenu && highlighted >= 0 ? `${menuId}-${highlighted}` : undefined}
              aria-autocomplete="list"
              placeholder=""
              aria-label="告诉 TP AI 你想添加或修改什么"
              className="relative z-10 block min-h-11 md:min-h-[26px] w-full resize-none bg-transparent text-base leading-relaxed text-[#121A2B] outline-none focus:outline-none focus-visible:outline-none sm:text-[13.5px]"
            />
          </div>

          {/* PromptInputFooter — Integrated two-side action toolbar */}
          <div className="relative z-10 flex items-center justify-between gap-1.5 px-2 pt-1 pb-2">
            {/* Left Tools: @ field mention, / quick macros, mode toggle pill */}
            <div className="flex min-w-0 items-center gap-0.5">
              <TpTooltip content="引用字段 @" side="top">
                <button
                  type="button"
                  disabled={running || mentionableFields.length === 0}
                  aria-label="引用表单字段"
                  aria-expanded={visibleMenu?.kind === 'mention'}
                  aria-controls={visibleMenu?.kind === 'mention' ? menuId : undefined}
                  onClick={() => toggleMenu('mention')}
                  className={`grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,color,transform] duration-150 active:scale-[0.93] disabled:opacity-35 md:size-7.5 ${
                    scopedField ? 'bg-[#EFF6FF] text-[#2563EB]' : 'text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#121A2B]'
                  }`}
                >
                  <AtSign className="size-3.5" />
                </button>
              </TpTooltip>
              <TpTooltip content="快捷指令 /" side="top">
                <button
                  type="button"
                  disabled={running}
                  aria-label="AI 快捷指令"
                  aria-expanded={visibleMenu?.kind === 'command'}
                  aria-controls={visibleMenu?.kind === 'command' ? menuId : undefined}
                  onClick={() => toggleMenu('command')}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-[#64748B] transition-[background-color,color,transform] duration-150 hover:bg-[#EFF6FF] hover:text-[#121A2B] active:scale-[0.93] disabled:opacity-35 md:size-7.5"
                >
                  <Slash className="size-3.5" />
                </button>
              </TpTooltip>

              {/* Compact Mode Pill (修改 ↔ 新建) */}
              <button
                type="button"
                disabled={running}
                onClick={() => {
                  setMenu(null);
                  if (scopedField) onScopeField(undefined);
                  onChangeMode(effectiveMode === 'refine' ? 'new' : 'refine');
                }}
                aria-label={effectiveMode === 'new' ? '当前为新建表单模式，点击切换为修改当前表单' : '当前为修改当前表单模式，点击切换为新建表单'}
                className={`ml-0.5 inline-flex h-11 min-w-11 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.95] disabled:opacity-40 md:h-7 ${
                  effectiveMode === 'new'
                    ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]/80'
                    : 'border-transparent bg-[#F1F5FB] text-[#475569] hover:border-[#BFD3EE]/80 hover:bg-[#E8F0FC] hover:text-[#121A2B]'
                }`}
              >
                {effectiveMode === 'new' ? (
                  <>
                    <FilePlus2 className="size-3 text-[#2563EB]" />
                    <span>新建</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-3 text-[#3B82F6]" />
                    <span>修改</span>
                  </>
                )}
              </button>
            </div>

            {/* Right Controls: Borderless Model Selector + Morphing Send / Stop Orb */}
            <div className="flex min-w-0 items-center gap-1.5">
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label="选择 AI 模型"
                    className="inline-flex h-11 min-w-11 max-w-[128px] items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[#475569] transition-[background-color,color,transform] duration-150 hover:bg-[#EFF6FF] hover:text-[#121A2B] active:scale-[0.96] md:h-7"
                  >
                    <Cpu className="size-3 shrink-0 text-[#2563EB]" />
                    <span className="truncate">{formatCompactModel(selectedModel, activeModel)}</span>
                    <ChevronDown className="size-3 shrink-0 opacity-65" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    side="top"
                    align="end"
                    sideOffset={10}
                    className="z-50 w-72 origin-bottom-right rounded-2xl border border-[#BFD3EE]/85 bg-white/96 p-1.5 shadow-[0_18px_44px_-14px_rgba(15,23,42,0.22)] backdrop-blur-xl focus:outline-none"
                  >
                    <div className="px-2.5 py-1 text-[10px] font-semibold text-[#64748B]">模型</div>
                    {models.map((m) => {
                      const active = m.id === selectedModel;
                      return (
                        <DropdownMenu.Item
                          key={m.id}
                          onSelect={() => onSelectModel(m.id)}
                          className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs outline-none select-none md:min-h-8 ${
                            active
                              ? 'bg-gradient-to-r from-[#1E293B] to-[#2563EB] font-medium text-white'
                              : 'text-[#121A2B] data-[highlighted]:bg-[#EFF6FF]'
                          }`}
                        >
                          <span className="truncate">{m.label}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-medium ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : m.provider === 'antigravity'
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                    : 'bg-[#F1F5F9] text-[#64748B]'
                              }`}
                            >
                              {providerTag(m)}
                            </span>
                            {active && <Check className="size-3.5 shrink-0" />}
                          </span>
                        </DropdownMenu.Item>
                      );
                    })}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>

              {/* Morphing Circular Send / Stop Orb */}
              <AnimatePresence mode="wait" initial={false}>
                {running ? (
                  <ComposerPrimitive.Cancel key="stop" asChild>
                    <motion.button
                      type="button"
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      whileTap={{ scale: 0.88 }}
                      transition={SPRING_SNAPPY}
                      aria-label="停止生成"
                      className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#F43F5E] to-[#E11D48] text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,0.5)] md:size-8"
                    >
                      <Square className="size-3 fill-current rounded-[2px]" />
                    </motion.button>
                  </ComposerPrimitive.Cancel>
                ) : (
                  <ComposerPrimitive.Send key="send" asChild>
                    <motion.button
                      type="submit"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: canSend ? 1 : 0.96, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      whileTap={canSend ? { scale: 0.88 } : undefined}
                      transition={SPRING_SNAPPY}
                      aria-label="发送给 TP AI"
                      className={`grid size-11 shrink-0 place-items-center rounded-full transition-[background,color,box-shadow] duration-200 md:size-8 ${
                        canSend
                          ? 'bg-gradient-to-br from-[#1E293B] via-[#1D4ED8] to-[#2563EB] text-white shadow-[0_6px_18px_-4px_rgba(37,99,235,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] hover:brightness-110'
                          : 'cursor-not-allowed bg-[#EBF2FC] text-[#94A3B8]'
                      }`}
                    >
                      <ArrowUp className="size-4" strokeWidth={2.2} />
                    </motion.button>
                  </ComposerPrimitive.Send>
                )}
              </AnimatePresence>
            </div>
          </div>
        </ComposerPrimitive.Root>
      </div>
    </div>
  );
});

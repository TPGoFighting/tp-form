import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  MessagePrimitive,
  ThreadPrimitive,
  useExternalStoreRuntime,
  type ThreadMessageLike,
} from '@assistant-ui/react';
import { Drawer } from 'vaul';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  Check,
  Copy,
  GripVertical,
  PanelRightClose,
  RotateCcw,
  RotateCw,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../core/api.ts';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { useWorkspaceStore } from '../core/stores/workspaceStore.ts';
import type { FormSchema } from '../shared/schema.ts';
import { countAnswerableFields } from '../shared/shareMeta.ts';
import { SpecularSurface } from './ui/FrostedGlass.tsx';
import {
  EASE_OUT_EXPO,
  SPRING_SNAPPY,
  fireGlacialConfetti,
  prefersReducedMotion,
} from './ui/motion.ts';
import { TpTooltip } from './ui/Primitives.tsx';
import { AgentOrb, type AgentOrbState } from './ai/AgentOrb.tsx';
import { AgentTimeline, type AgentStepItem } from './ai/AgentTimeline.tsx';
import { AgentThinkingSkeleton } from './ai/AgentMotionPrimitives.tsx';
import { MarkdownReply } from './ai/MarkdownReply.tsx';
import { PromptComposer, type ComposerModelItem } from './ai/PromptComposer.tsx';
import { SchemaArtifactCard, type ArtifactDiffItem, type ArtifactStatus } from './ai/SchemaArtifactCard.tsx';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: AgentStepItem[];
  artifact?: {
    title: string;
    highlights: string[];
    patchSummary?: string[];
    changedFieldIds?: string[];
  };
  artifactStatus?: ArtifactStatus;
  candidateSchema?: FormSchema;
  beforeSchema?: FormSchema;
  diffItems?: ArtifactDiffItem[];
  hadConcurrentEdit?: boolean;
  modeUsed?: 'new' | 'refine';
  engine?: string;
  model?: string;
  isStreaming?: boolean;
  promptForRetry?: string;
  scopeId?: string | null;
}

interface LlmLocalConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

interface AiModelItem {
  id: string;
  label: string;
  provider: 'antigravity' | 'tokenpool' | 'fallback' | 'local';
}

interface AiThreadContextValue {
  byId: Map<string, ChatMessage>;
  isRunning: boolean;
  onOpenPreview: () => void;
  onOpenLogic: () => void;
  onArtifactAction: (id: string, action: 'apply' | 'discard' | 'revert') => void;
  onLocate: (ids: string[]) => void;
  onRetry: (prompt: string, mode: 'new' | 'refine', scopeId: string | null) => void;
}

const AiThreadContext = createContext<AiThreadContextValue | null>(null);

const WIDTH_STORAGE_KEY = 'tp_ai_drawer_width';
const LLM_STORAGE_KEY = 'tp_ai_llm_config';
const MODEL_STORAGE_KEY = 'tp_ai_selected_model';
const AUTO_APPLY_STORAGE_KEY = 'tp_ai_auto_apply';
const CHAT_MESSAGE_LIMIT = 30;
const CHAT_STORAGE_BUDGET = 500_000;
const DEFAULT_WIDTH = 408;
const MIN_WIDTH = 316;

export function loadStoredLlmConfig(): LlmLocalConfig {
  const config = { baseUrl: '', apiKey: '', model: '' };
  try {
    const stored = JSON.parse(localStorage.getItem(LLM_STORAGE_KEY) ?? 'null') as Partial<LlmLocalConfig> | null;
    if (typeof stored?.baseUrl === 'string') config.baseUrl = stored.baseUrl;
    if (typeof stored?.model === 'string') config.model = stored.model;
    if (typeof stored?.apiKey === 'string') {
      if (stored.apiKey && sessionStorage.getItem(LLM_STORAGE_KEY) === null) {
        sessionStorage.setItem(LLM_STORAGE_KEY, stored.apiKey);
      }
      localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify({ baseUrl: config.baseUrl, model: config.model }));
    }
  } catch {
    // Storage can be disabled or contain malformed legacy data.
  }
  try {
    config.apiKey = sessionStorage.getItem(LLM_STORAGE_KEY) ?? '';
  } catch {
    // Session storage may be unavailable independently of local storage.
  }
  return config;
}

export function brandAiCopy(text: string): string {
  return text
    .replace(/Antigravity/gi, 'AI 助手')
    .replace(/TokenPool/gi, 'AI 助手')
    .replace(/FormCraft/gi, 'TP Form')
    .replace(/https?:\/\/(?:127\.0\.0\.1|localhost):\d+\S*/gi, '服务器节点');
}

function formatEngineBadge(engine?: string, model?: string): { text: string; title: string; cls: string } | null {
  if (!engine) return null;
  if (engine === 'antigravity') {
    const shortModel = model ? model.replace(/-low$/i, '') : '';
    return {
      text: shortModel ? `AI 助手 · ${shortModel}` : 'AI 助手',
      title: `AI 助手${model ? ` (${model})` : ''}`,
      cls: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
    };
  }
  if (engine === 'llm' || engine === 'tokenpool') {
    return {
      text: model ? `LLM · ${model}` : '实网 LLM',
      title: `由在线模型 (${model || engine}) 执行`,
      cls: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]',
    };
  }
  if (engine === 'architect-fallback') {
    return {
      text: '容灾 · 本地建筑师',
      title: '远端模型暂不可用，已自动切换为本地规则建筑师',
      cls: 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]',
    };
  }
  if (engine === 'architect') {
    return {
      text: '本地建筑师',
      title: '本地规则引擎',
      cls: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]',
    };
  }
  return null;
}

function loadChatHistory(formId: string): ChatMessage[] {
  try {
    const history = JSON.parse(localStorage.getItem(`tp_ai_chat_${formId}`) ?? '[]') as ChatMessage[];
    if (Array.isArray(history)) {
      return history.filter((message) => message && typeof message.id === 'string' &&
        typeof message.content === 'string' && (message.role === 'user' || message.role === 'assistant')
      ).slice(-CHAT_MESSAGE_LIMIT);
    }
  } catch {
    // A malformed entry should not prevent opening the drawer.
  }
  return [];
}

function saveChatHistory(formId: string, messages: ChatMessage[]) {
  try {
    const key = `tp_ai_chat_${formId}`;
    if (!messages.length) {
      localStorage.removeItem(key);
      return;
    }
    const history = messages.slice(-CHAT_MESSAGE_LIMIT).flatMap((message) =>
      message.isStreaming && !message.artifact ? [] : [{ ...message, isStreaming: false }]
    );
    let serialized = JSON.stringify(history);
    for (const message of history) {
      if (serialized.length <= CHAT_STORAGE_BUDGET) break;
      if (!message.beforeSchema && !message.candidateSchema) continue;
      delete message.beforeSchema;
      delete message.candidateSchema;
      serialized = JSON.stringify(history);
    }
    while (serialized.length > CHAT_STORAGE_BUDGET && history.length) {
      history.shift();
      serialized = JSON.stringify(history);
    }
    localStorage.setItem(key, serialized);
  } catch {
    // The live thread remains usable if storage is unavailable or full.
  }
}

function describeArtifactDiff(before: FormSchema, after: FormSchema): ArtifactDiffItem[] {
  const items: ArtifactDiffItem[] = [];
  const previousFields = new Map(before.pages.flatMap((page) => page.fields.map((field) => [field.id, { field, pageId: page.id }] as const)));
  const candidateFields = new Map(after.pages.flatMap((page) => page.fields.map((field) => [field.id, { field, pageId: page.id }] as const)));
  for (const [id, entry] of candidateFields) {
    const previous = previousFields.get(id);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(entry)) {
      items.push({ kind: previous ? '~' : '+', label: entry.field.label || '未命名字段', fieldId: id });
    }
  }
  for (const [id, { field }] of previousFields) {
    if (!candidateFields.has(id)) items.push({ kind: '-', label: field.label || '未命名字段', fieldId: id });
  }
  if (before.title !== after.title) items.push({ kind: '~', label: '表单标题' });
  if (before.description !== after.description) items.push({ kind: '~', label: '表单说明' });
  if (before.submitLabel !== after.submitLabel) items.push({ kind: '~', label: '提交按钮文案' });
  if (before.thankYouTitle !== after.thankYouTitle || before.thankYouMessage !== after.thankYouMessage) {
    items.push({ kind: '~', label: '提交成功页' });
  }
  if (before.displayMode !== after.displayMode) {
    items.push({ kind: '~', label: after.displayMode === 'card' ? '单题卡片模式' : '经典分页模式' });
  }
  if (JSON.stringify(before.theme) !== JSON.stringify(after.theme)) items.push({ kind: '~', label: '表单主题' });
  if (JSON.stringify(before.cover) !== JSON.stringify(after.cover)) items.push({ kind: '~', label: '表单封面' });
  if (JSON.stringify(before.settings) !== JSON.stringify(after.settings)) items.push({ kind: '~', label: '表单设置' });
  if (JSON.stringify(before.security) !== JSON.stringify(after.security)) items.push({ kind: '~', label: '安全设置' });
  if (JSON.stringify(before.integrations) !== JSON.stringify(after.integrations)) items.push({ kind: '~', label: '集成设置' });
  if (JSON.stringify(before.share) !== JSON.stringify(after.share)) items.push({ kind: '~', label: '分享设置' });
  const pageLayout = (schema: FormSchema) => schema.pages.map(({ id, title, description }) => ({ id, title, description }));
  if (JSON.stringify(pageLayout(before)) !== JSON.stringify(pageLayout(after))) items.push({ kind: '~', label: '页面结构' });
  const previousRules = new Map(before.logicRules.map((rule) => [rule.id, rule]));
  const candidateRules = new Map(after.logicRules.map((rule) => [rule.id, rule]));
  const added = after.logicRules.filter((rule) => !previousRules.has(rule.id)).length;
  const removed = before.logicRules.filter((rule) => !candidateRules.has(rule.id)).length;
  const modified = after.logicRules.filter((rule) => previousRules.has(rule.id) &&
    JSON.stringify(previousRules.get(rule.id)) !== JSON.stringify(rule)).length;
  if (added) items.push({ kind: '+', label: `${added} 条条件逻辑` });
  if (removed) items.push({ kind: '-', label: `${removed} 条条件逻辑` });
  if (modified) items.push({ kind: '~', label: `${modified} 条条件逻辑` });
  return items;
}

const EXAMPLE_PROMPTS: Array<{ label: string; prompt: string; mode: 'new' | 'refine' }> = [
  {
    label: '黑客松报名 + 条件住宿',
    prompt:
      '帮我做一个AI黑客松报名表，分两页，收集姓名、邮箱、参赛方向（Agent、多模态、基础设施），选需要住宿时显示饮食偏好，加GDPR同意书',
    mode: 'new',
  },
  {
    label: 'NPS 调研 · 单题卡片',
    prompt: '创建一个产品满意度调研表单，采用单题卡片模式，包含星级评分、低分改进建议和联系邮箱',
    mode: 'new',
  },
  {
    label: '周边预购 + 自动算价',
    prompt: '做一个限量周边预购订单表，单价299元，支持选择数量并自动计算总价',
    mode: 'new',
  },
  {
    label: '追加手写签名 + 暗夜主题',
    prompt: '给当前表单加上手写电子签名字段，并切换为暗夜主题',
    mode: 'refine',
  },
];

function getMaxWidth(): number {
  if (typeof window === 'undefined') return 720;
  return Math.min(720, Math.floor(window.innerWidth * 0.62));
}

function clampWidth(w: number): number {
  if (typeof window === 'undefined') return DEFAULT_WIDTH;
  return Math.max(MIN_WIDTH, Math.min(getMaxWidth(), w));
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

const AgentUserMessage = React.memo(function AgentUserMessage({ messageId }: { messageId: string }) {
  const ctx = useContext(AiThreadContext);
  const msg = ctx?.byId.get(messageId);
  if (!msg) return null;

  return (
    <MessagePrimitive.Root asChild>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        className="flex flex-col items-end"
      >
        <div className="max-w-[88%] break-words rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#1E293B] to-[#0F172A] px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-[0_8px_22px_-12px_rgba(15,23,42,0.55)]">
          {msg.content}
        </div>
      </motion.div>
    </MessagePrimitive.Root>
  );
});

const AgentAssistantMessage = React.memo(function AgentAssistantMessage({ messageId }: { messageId: string }) {
  const ctx = useContext(AiThreadContext);
  const msg = ctx?.byId.get(messageId);
  if (!msg || !ctx) return null;

  const runningStep = msg.steps?.find((s) => s.status === 'running');

  return (
    <MessagePrimitive.Root asChild>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
        className="group/msg flex flex-col items-start"
      >
        <div className="tp-ceramic-card relative w-full rounded-2xl p-3.5">
          {msg.steps && msg.steps.length > 0 && (
            <div className="[&_button]:min-h-11 [&_ol_li>div]:flex-wrap [&_ol_li_span.hidden]:inline [&_ol_li_span.hidden]:whitespace-normal md:[&_button]:min-h-0">
              <AgentTimeline steps={msg.steps} isStreaming={Boolean(msg.isStreaming)} />
            </div>
          )}

          {msg.isStreaming && !msg.content ? (
            <AgentThinkingSkeleton label={runningStep?.label || 'TP AI 正在构思…'} />
          ) : (
            <MarkdownReply content={brandAiCopy(msg.content)} isStreaming={Boolean(msg.isStreaming)} />
          )}

          {msg.artifact && (
            <SchemaArtifactCard
              title={msg.artifact.title}
              schema={msg.candidateSchema}
              highlights={msg.artifact.highlights}
              patchSummary={msg.artifact.patchSummary}
              diffItems={msg.diffItems}
              status={msg.artifactStatus}
              hadConcurrentEdit={msg.hadConcurrentEdit}
              canRevert={Boolean(msg.beforeSchema)}
              disabled={ctx.isRunning}
              onApply={() => ctx.onArtifactAction(msg.id, 'apply')}
              onDiscard={() => ctx.onArtifactAction(msg.id, 'discard')}
              onRevert={() => ctx.onArtifactAction(msg.id, 'revert')}
              onLocate={msg.artifact.changedFieldIds?.length ? () => ctx.onLocate(msg.artifact?.changedFieldIds ?? []) : undefined}
              onOpenPreview={ctx.onOpenPreview}
              onOpenLogic={ctx.onOpenLogic}
              onRegenerate={() => {
                if (msg.promptForRetry) ctx.onRetry(msg.promptForRetry, msg.modeUsed ?? 'new', msg.scopeId ?? null);
              }}
            />
          )}

          {!msg.isStreaming && (
            <ActionBarPrimitive.Root
              hideWhenRunning
              className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#BFD3EE]/45 pt-2"
            >
              <div className="flex items-center gap-1">
                {msg.content && (
                  <ActionBarPrimitive.Copy
                    copiedDuration={1600}
                    aria-label="复制回复"
                    className="group inline-flex min-h-11 min-w-11 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#121A2B] md:min-h-7"
                  >
                    <Copy className="size-3 group-data-[copied=true]:hidden" />
                    <Check className="hidden size-3 text-[#059669] group-data-[copied=true]:block" />
                    <span className="group-data-[copied=true]:hidden">复制</span>
                    <span className="hidden text-[#059669] group-data-[copied=true]:inline">已复制</span>
                  </ActionBarPrimitive.Copy>
                )}
                {!msg.artifact && msg.promptForRetry && (
                  <ActionBarPrimitive.Reload
                    aria-label="重新生成"
                    className="inline-flex min-h-11 min-w-11 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB] md:min-h-7"
                  >
                    <RotateCw className="size-3" />
                    重新生成
                  </ActionBarPrimitive.Reload>
                )}
              </div>
              {(() => {
                const badge = formatEngineBadge(msg.engine, msg.model);
                if (!badge) return null;
                return (
                  <span
                    title={badge.title}
                    className={`max-w-[240px] truncate rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${badge.cls}`}
                  >
                    {badge.text}
                  </span>
                );
              })()}
            </ActionBarPrimitive.Root>
          )}
        </div>
      </motion.div>
    </MessagePrimitive.Root>
  );
});

export function AiFormDrawer({
  open,
  onOpenChange,
  onOpenPreview,
  onStreamingStateChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenPreview: () => void;
  onStreamingStateChange?: (state: AgentOrbState) => void;
}) {
  const devMode = useDevMode();
  const { form, aiRefineFieldId, setActiveTab, setAiOpen } = useStudioStore();
  const pendingAiPrompt = useWorkspaceStore((state) => state.pendingAiPrompt);
  const pendingAiFormId = useWorkspaceStore((state) => state.pendingAiFormId);
  const scopedField = form?.pages.flatMap((page) => page.fields).find((field) => field.id === aiRefineFieldId);

  const isDesktop = useIsDesktop();
  const [width, setWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(WIDTH_STORAGE_KEY));
      return Number.isFinite(saved) && saved >= MIN_WIDTH ? clampWidth(saved) : DEFAULT_WIDTH;
    } catch {
      return DEFAULT_WIDTH;
    }
  });
  const [isResizing, setIsResizing] = useState(false);

  const formId = form?.id;
  const [modeOverride, setModeOverride] = useState<{ formId: string; mode: 'new' | 'refine' }>();
  const buildMode = modeOverride && modeOverride.formId === formId
    ? modeOverride.mode
    : form && countAnswerableFields(form) > 0 ? 'refine' : 'new';
  const [streamingState, setStreamingState] = useState<AgentOrbState>('idle');

  useEffect(() => {
    onStreamingStateChange?.(streamingState);
  }, [onStreamingStateChange, streamingState]);
  const [liveStatusText, setLiveStatusText] = useState('');
  const [threads, setThreads] = useState<Record<string, ChatMessage[]>>({});
  const threadsRef = useRef(threads);
  const storedMessages = useMemo(() => formId ? loadChatHistory(formId) : [], [formId]);
  const messages = (formId && threads[formId]) || storedMessages;
  const [clearFormId, setClearFormId] = useState<string>();
  const confirmClear = Boolean(formId && clearFormId === formId);
  const [showSettings, setShowSettings] = useState(false);

  const updateMessages = useCallback((
    id: string,
    update: (previous: ChatMessage[]) => ChatMessage[],
    persist = false,
  ) => {
    const next = update(threadsRef.current[id] ?? loadChatHistory(id));
    threadsRef.current = { ...threadsRef.current, [id]: next };
    setThreads(threadsRef.current);
    if (persist) saveChatHistory(id, next);
  }, []);

  const [antigravityOnline, setAntigravityOnline] = useState(false);
  const [models, setModels] = useState<AiModelItem[]>([
    { id: 'auto', label: 'AI 助手 · 智能自动', provider: 'antigravity' },
    { id: 'architect', label: 'TP 本地表单建筑师 (零延迟)', provider: 'local' },
  ]);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try {
      return localStorage.getItem(MODEL_STORAGE_KEY) || 'auto';
    } catch {
      return 'auto';
    }
  });
  const [autoApply, setAutoApply] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_APPLY_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });

  const [llmConfig, setLlmConfig] = useState(loadStoredLlmConfig);
  const statusLoadedRef = useRef(false);

  const composerModels = useMemo<ComposerModelItem[]>(() => {
    if (!devMode || !llmConfig.apiKey.trim()) return models;
    const customLabel = `自定义 API (${llmConfig.model.trim() || 'OpenAI'})`;
    return [...models, { id: 'custom', label: customLabel, provider: 'fallback' }];
  }, [devMode, llmConfig.apiKey, llmConfig.model, models]);

  const effectiveSelectedModel = !devMode && selectedModel === 'custom' ? 'auto' : selectedModel;

  const asideRef = useRef<HTMLElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<{ controller: AbortController; formId: string } | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const tokenBufferRef = useRef<{ formId: string; msgId: string; text: string } | null>(null);
  const tokenRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (statusLoadedRef.current && !open) return;
    if (statusLoadedRef.current) return;
    let active = true;
    void api
      .getAiStatus()
      .then((res) => {
        if (!active) return;
        statusLoadedRef.current = true;
        setAntigravityOnline(Boolean(res.antigravityConfigured));
        if (res.models?.length) {
          const nextModels = res.models.map((model) => ({
            ...model,
            label: brandAiCopy(model.label),
          }));
          setModels(nextModels);
          setSelectedModel((prev) => {
            if (prev === 'custom' && loadStoredLlmConfig().apiKey.trim()) return 'custom';
            return nextModels.some((m) => m.id === prev) ? prev : 'auto';
          });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_APPLY_STORAGE_KEY, autoApply ? '1' : '0');
    } catch {
      // ignore
    }
  }, [autoApply]);

  useEffect(() => {
    try {
      localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify({ baseUrl: llmConfig.baseUrl, model: llmConfig.model }));
    } catch {
      // ignore
    }
    try {
      sessionStorage.setItem(LLM_STORAGE_KEY, llmConfig.apiKey);
    } catch {
      // ignore
    }
  }, [llmConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, selectedModel);
    } catch {
      // ignore
    }
  }, [selectedModel]);

  useEffect(() => {
    const onResize = () => setWidth((w) => clampWidth(w));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.controller.abort();
      resizeCleanupRef.current?.();
      if (tokenRafRef.current !== null) cancelAnimationFrame(tokenRafRef.current);
    };
  }, []);

  const flushBufferedTokens = useCallback(() => {
    if (tokenRafRef.current !== null) cancelAnimationFrame(tokenRafRef.current);
    tokenRafRef.current = null;
    const buf = tokenBufferRef.current;
    if (!buf || !buf.text) return;
    const { formId: id, msgId, text } = buf;
    tokenBufferRef.current = null;
    updateMessages(id, (prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, content: m.content + text } : m))
    );
  }, [updateMessages]);

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = width;
    let latestWidth = startWidth;
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: PointerEvent) => {
      latestWidth = clampWidth(startWidth + (startX - ev.clientX));
      if (asideRef.current) {
        asideRef.current.style.width = `${latestWidth}px`;
      }
    };

    const cleanup = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      resizeCleanupRef.current = null;
      setWidth(latestWidth);
      try {
        localStorage.setItem(WIDTH_STORAGE_KEY, String(latestWidth));
      } catch {
        // ignore
      }
    };

    resizeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
  };

  const resetWidth = useCallback(() => {
    const next = clampWidth(DEFAULT_WIDTH);
    setWidth(next);
    if (asideRef.current) asideRef.current.style.width = `${next}px`;
    try {
      localStorage.setItem(WIDTH_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  const handleSeparatorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 20;
    let next = width;
    if (e.key === 'ArrowLeft') next = clampWidth(width + step);
    else if (e.key === 'ArrowRight') next = clampWidth(width - step);
    else if (e.key === 'Home') next = clampWidth(getMaxWidth());
    else if (e.key === 'End') next = MIN_WIDTH;
    else if (e.key === 'Enter' || e.key === ' ') next = clampWidth(DEFAULT_WIDTH);
    else return;

    e.preventDefault();
    setWidth(next);
    try {
      localStorage.setItem(WIDTH_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const stopGeneration = useCallback(() => {
    const request = abortRef.current;
    if (!request) return;
    request.controller.abort();
    abortRef.current = null;
    flushBufferedTokens();
    setStreamingState('idle');
    setLiveStatusText('已停止生成');
    updateMessages(request.formId, (prev) =>
      prev.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              content: m.content || '已停止',
              steps: m.steps?.map((s) =>
                s.status === 'running' ? { ...s, status: 'fallback', detail: '已中止' } : s
              ),
            }
          : m
      ), true
    );
    toast('已停止生成');
  }, [flushBufferedTokens, updateMessages]);

  const handleSend = useCallback(
    async (promptText: string, overrideMode?: 'new' | 'refine', scopeOverride?: string | null) => {
      const text = promptText.trim();
      const studio = useStudioStore.getState();
      const snapshot = studio.form;
      if (!text || !snapshot || snapshot.id !== formId || abortRef.current) return;

      const scopeId = scopeOverride === undefined ? studio.aiRefineFieldId : scopeOverride;
      const field = snapshot.pages.flatMap((page) => page.fields).find((item) => item.id === scopeId);
      const effectiveMode = field ? 'refine' : overrideMode ?? buildMode;
      if (scopeId && !field) {
        toast.error('此字段已移除');
        return;
      }
      const messageId = Date.now() + '_' + Math.random().toString(36).slice(2);
      const userMsgId = 'u_' + messageId;
      const aiMsgId = 'a_' + messageId;

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: text,
        modeUsed: effectiveMode,
      };
      const initialAiMsg: ChatMessage = {
        id: aiMsgId,
        role: 'assistant',
        content: '',
        steps: [],
        modeUsed: effectiveMode,
        isStreaming: true,
        promptForRetry: text,
        scopeId: field?.id ?? null,
      };

      const historySnapshot = effectiveMode === 'new' ? [] : messages
        .filter((m) => !m.isStreaming && m.content)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const setMessages = (update: (previous: ChatMessage[]) => ChatMessage[], persist = false) =>
        updateMessages(snapshot.id, update, persist);
      setClearFormId(undefined);
      setMessages((prev) => [...prev, userMsg, initialAiMsg], true);
      setStreamingState('thinking');
      setLiveStatusText('TP AI 正在解析需求并生成表单');

      const controller = new AbortController();
      abortRef.current = { controller, formId: snapshot.id };
      const canFillBlankDraft = effectiveMode === 'new' && snapshot.status === 'draft' && countAnswerableFields(snapshot) === 0;
      const shouldAutoApply = autoApply || canFillBlankDraft;
      const useCustomLlm = devMode && selectedModel === 'custom' && Boolean(llmConfig.apiKey.trim());
      const requestModel = selectedModel === 'custom' && !useCustomLlm ? 'auto' : selectedModel;
      let artifactStatus: ArtifactStatus | undefined;
      let resolvedEngine: string | undefined;
      let resolvedModel: string | undefined;
      let failed = false;

      try {
        await api.streamFormWithAI(
          {
            prompt: field ? `仅优化当前表单中 ID 为 ${field.id} 的字段「${field.label}」。保留其他字段、规则及设置。\n${text}` : text,
            mode: effectiveMode,
            currentSchema: snapshot,
            history: historySnapshot,
            model: requestModel,
            llmConfig: useCustomLlm ? llmConfig : undefined,
          },
          {
            onStep: (event) => {
              if (controller.signal.aborted) return;
              const step = {
                ...event,
                label: brandAiCopy(event.label),
                detail: event.detail && brandAiCopy(event.detail),
              };
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== aiMsgId) return m;
                  const existing = m.steps ?? [];
                  const idx = existing.findIndex((s) => s.id === step.id);
                  const nextSteps =
                    idx >= 0 ? existing.map((s, i) => (i === idx ? step : s)) : [...existing, step];
                  return { ...m, steps: nextSteps };
                })
              );
            },
            onToken: (delta) => {
              if (controller.signal.aborted) return;
              setStreamingState('streaming');
              const curr = tokenBufferRef.current;
              if (curr && curr.msgId === aiMsgId) {
                curr.text += delta;
              } else {
                tokenBufferRef.current = { formId: snapshot.id, msgId: aiMsgId, text: delta };
              }
              if (tokenRafRef.current === null) {
                tokenRafRef.current = requestAnimationFrame(flushBufferedTokens);
              }
            },
            onArtifact: (art) => {
              if (controller.signal.aborted) return;
              if (artifactStatus) return;
              const currentForm = useStudioStore.getState().form;
              const hadConcurrentEdit = currentForm !== snapshot;
              let schema = { ...art.schema, id: snapshot.id };
              let changedFieldIds = art.changedFieldIds;
              let patchSummary = art.patchSummary;
              if (field) {
                const updated = schema.pages.flatMap((page) => page.fields).find((item) => item.id === field.id);
                if (!updated || JSON.stringify(updated) === JSON.stringify(field)) return;
                schema = {
                  ...snapshot,
                  pages: snapshot.pages.map((page) => ({
                    ...page, fields: page.fields.map((item) => item.id === field.id ? updated : item),
                  })),
                };
                changedFieldIds = [field.id];
                patchSummary = ['更新当前字段'];
              }
              resolvedEngine = art.engine;
              resolvedModel = art.model;
              const diffItems = describeArtifactDiff(snapshot, schema);
              if (effectiveMode === 'refine' && !diffItems.length && !patchSummary?.length) return;
              changedFieldIds ??= diffItems.flatMap((item) => item.fieldId && item.kind !== '-' ? [item.fieldId] : []);

              let beforeSchema = snapshot;
              artifactStatus = 'pending';
              if (shouldAutoApply && !hadConcurrentEdit && currentForm) {
                beforeSchema = structuredClone(currentForm);
                if (studio.applyAiArtifact(schema, changedFieldIds)) {
                  artifactStatus = 'applied';
                  if (effectiveMode === 'new') fireGlacialConfetti();
                  setModeOverride((override) => override?.formId === snapshot.id ? undefined : override);
                }
              }
              setMessages((prev) =>
                prev.map((m) => m.id === aiMsgId ? {
                  ...m,
                  artifact: { title: schema.title, changedFieldIds, patchSummary, highlights: art.highlights },
                  artifactStatus,
                  candidateSchema: schema,
                  beforeSchema,
                  diffItems,
                  hadConcurrentEdit,
                  engine: art.engine,
                  model: art.model,
                } : m), true
              );
            },
            onDone: (done) => {
              if (controller.signal.aborted) return;
              flushBufferedTokens();
              if (failed) return;
              const finalEngine = done.engine || resolvedEngine;
              const finalModel = done.model || resolvedModel;
              const message = artifactStatus === 'applied'
                ? '表单变更已同步到文档'
                : artifactStatus === 'pending' ? '表单变更待确认'
                  : field ? 'AI 未返回对此字段的修改' : '未生成表单变更';
              setLiveStatusText(message);
              setMessages((prev) =>
                prev.map((m) => m.id === aiMsgId
                  ? {
                      ...m,
                      content: m.content.trim() || done.reply?.trim() || message,
                      engine: finalEngine,
                      model: finalModel,
                      isStreaming: false,
                    }
                  : m), true
              );
              if (artifactStatus === 'applied') {
                if (finalEngine === 'antigravity') {
                  toast.success(effectiveMode === 'new' ? 'AI 助手已生成表单' : 'AI 助手已更新表单');
                } else if (finalEngine === 'architect-fallback') {
                  toast('AI 助手暂不可用，已由本地模式兜底更新');
                } else {
                  toast.success(effectiveMode === 'new' ? '已生成表单' : '已更新表单');
                }
              } else if (finalEngine === 'architect-fallback') {
                toast('AI 助手暂不可用，已由本地模式响应');
              }
            },
            onError: (errorMessage) => {
              if (controller.signal.aborted) return;
              const message = brandAiCopy(errorMessage);
              failed = true;
              flushBufferedTokens();
              setLiveStatusText(`生成中断：${message}`);
              toast.error(message);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === aiMsgId
                    ? {
                        ...m,
                        content: `生成中断：${message}`,
                        isStreaming: false,
                        steps: m.steps?.map((s) =>
                          s.status === 'running' ? { ...s, status: 'fallback', detail: '中断' } : s
                        ),
                      }
                    : m
                )
              );
            },
          },
          controller.signal
        );
      } catch (err) {
        if (!controller.signal.aborted && (err as Error)?.name !== 'AbortError') {
          flushBufferedTokens();
          const msg = err instanceof Error ? brandAiCopy(err.message) : '请求失败，请稍后重试';
          setLiveStatusText(`连接异常：${msg}`);
          toast.error(msg);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId
                ? {
                    ...m,
                    content: `连接异常：${msg}`,
                    isStreaming: false,
                    steps: m.steps?.map((s) =>
                      s.status === 'running' ? { ...s, status: 'fallback', detail: '异常' } : s
                    ),
                  }
                : m
            )
          );
        }
      } finally {
        if (abortRef.current?.controller === controller) {
          abortRef.current = null;
          setStreamingState('idle');
          setMessages((prev) => prev.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false } : m)), true);
        }
      }
    },
    [autoApply, buildMode, devMode, flushBufferedTokens, formId, llmConfig, messages, selectedModel, updateMessages]
  );

  useEffect(() => {
    if (!open || !form || streamingState !== 'idle' || !pendingAiPrompt || (pendingAiFormId && pendingAiFormId !== form.id)) return;
    const start = window.setTimeout(() => {
      const workspace = useWorkspaceStore.getState();
      if (workspace.pendingAiPrompt !== pendingAiPrompt || workspace.pendingAiFormId !== pendingAiFormId) return;
      workspace.setPendingAiPrompt(null);
      void handleSend(pendingAiPrompt, 'new', null);
    }, 0);
    return () => window.clearTimeout(start);
  }, [open, form, pendingAiPrompt, pendingAiFormId, handleSend, streamingState]);

  const openLogicView = useCallback(() => {
    if (!isDesktop) onOpenChange(false);
    setActiveTab('logic');
  }, [isDesktop, onOpenChange, setActiveTab]);

  const locateChanges = useCallback((ids: string[]) => {
    const studio = useStudioStore.getState();
    const existing = new Set(studio.form?.pages.flatMap((page) => page.fields.map((field) => field.id)));
    const visible = ids.filter((id) => existing.has(id));
    if (!visible.length) {
      toast('变更的字段已移除');
      return;
    }
    if (!isDesktop) onOpenChange(false);
    studio.locateFields(visible);
  }, [isDesktop, onOpenChange]);

  const convertMessage = useCallback(
    (msg: ChatMessage): ThreadMessageLike => ({
      id: msg.id,
      role: msg.role,
      content: [{ type: 'text', text: msg.role === 'assistant' ? brandAiCopy(msg.content) : msg.content }],
      ...(msg.role === 'assistant'
        ? {
            status: msg.isStreaming
              ? { type: 'running' as const }
              : { type: 'complete' as const, reason: 'stop' as const },
          }
        : {}),
    }),
    []
  );

  const runtime = useExternalStoreRuntime<ChatMessage>({
    messages,
    isRunning: streamingState !== 'idle',
    convertMessage,
    onNew: async (appendMsg) => {
      const text = appendMsg.content
        .filter((part): part is { type: 'text'; text: string } => part.type === 'text')
        .map((part) => part.text)
        .join('\n')
        .trim();
      if (text) await handleSend(text);
    },
    onCancel: async () => {
      stopGeneration();
    },
    onReload: async (parentId) => {
      const target = parentId
        ? messages.find((m, idx) => idx > 0 && messages[idx - 1]?.id === parentId && m.role === 'assistant')
        : [...messages].reverse().find((m) => m.role === 'assistant');
      if (target?.promptForRetry) {
        await handleSend(target.promptForRetry, target.modeUsed ?? 'new', target.scopeId ?? null);
      }
    },
  });

  useEffect(() => {
    setClearFormId(undefined);
  }, [formId, open]);

  const onArtifactAction = useCallback((id: string, action: 'apply' | 'discard' | 'revert') => {
    const studio = useStudioStore.getState();
    const currentForm = studio.form;
    if (!currentForm || currentForm.id !== formId || abortRef.current) return;
    const message = (threadsRef.current[formId] ?? loadChatHistory(formId)).find((item) => item.id === id);
    if (!message?.artifact) return;
    const updateArtifact = (patch: Partial<ChatMessage>) =>
      updateMessages(formId, (previous) => previous.map((item) => item.id === id ? { ...item, ...patch } : item), true);

    if (action === 'discard') {
      if (message.artifactStatus === 'pending') {
        updateArtifact({ artifactStatus: 'discarded', candidateSchema: undefined, beforeSchema: undefined });
      }
      return;
    }
    if (action === 'revert') {
      const before = message.beforeSchema;
      if (message.artifactStatus === 'applied' && before) {
        studio.mutateForm(() => structuredClone(before));
        updateArtifact({ artifactStatus: 'reverted', beforeSchema: undefined });
        toast('已撤回本次改动');
      }
      return;
    }

    let candidate = message.candidateSchema;
    if (!candidate || (message.artifactStatus !== 'pending' && message.artifactStatus !== 'reverted')) return;
    if (message.scopeId) {
      const updated = candidate.pages.flatMap((page) => page.fields).find((field) => field.id === message.scopeId);
      if (!updated || !currentForm.pages.some((page) => page.fields.some((field) => field.id === updated.id))) {
        toast.error('此字段已移除');
        return;
      }
      candidate = {
        ...currentForm,
        pages: currentForm.pages.map((page) => ({
          ...page,
          fields: page.fields.map((field) => field.id === updated.id ? updated : field),
        })),
      };
    }
    const beforeSchema = structuredClone(currentForm);
    if (studio.applyAiArtifact(candidate, message.artifact.changedFieldIds)) {
      updateArtifact({ artifactStatus: 'applied', beforeSchema });
      if (message.modeUsed === 'new') setModeOverride(undefined);
      toast.success('已应用表单变更');
    }
  }, [formId, updateMessages]);

  const threadContextValue = useMemo<AiThreadContextValue>(
    () => ({
      byId: new Map(messages.map((m) => [m.id, m])),
      isRunning: streamingState !== 'idle',
      onOpenPreview: () => {
        if (!isDesktop) onOpenChange(false);
        onOpenPreview();
      },
      onOpenLogic: openLogicView,
      onArtifactAction,
      onLocate: locateChanges,
      onRetry: (p, m, fieldId) => void handleSend(p, m, fieldId),
    }),
    [handleSend, isDesktop, locateChanges, messages, onArtifactAction, onOpenChange, onOpenPreview, openLogicView, streamingState]
  );

  const allFields = useMemo(
    () => form?.pages.flatMap((page) => page.fields) ?? [],
    [form]
  );

  const renderDrawerInner = (isMobile: boolean) => (
    <AssistantRuntimeProvider runtime={runtime}>
      <AiThreadContext.Provider value={threadContextValue}>
        <ThreadPrimitive.Root key={formId} className="flex h-full flex-col overflow-hidden bg-transparent">
          <div className="sr-only" aria-live="polite">
            {liveStatusText}
          </div>

          {/* Minimalist Frosted Header (Model & Mode live ergonomically in the floating PromptComposer toolbar) */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#BFD3EE]/60 bg-white/60 px-3.5 md:h-11">
            <div className="flex min-w-0 items-center gap-2">
              <AgentOrb state={streamingState} />
              <span className="truncate text-xs font-bold tracking-[-0.01em] text-[#121A2B]">
                AI 助手
              </span>
              {antigravityOnline && (
                <span
                  title="AI 助手在线"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#A7F3D0]/85 bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-medium text-[#059669]"
                >
                  <span className="size-1.5 rounded-full bg-[#10B981]" />
                  在线
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!isMobile && width !== DEFAULT_WIDTH && (
                <TpTooltip content="重置面板宽度">
                  <button
                    type="button"
                    onClick={resetWidth}
                    aria-label="重置面板宽度"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </TpTooltip>
              )}

              <TpTooltip content="AI 设置">
                <button
                  type="button"
                  onClick={() => setShowSettings((v) => !v)}
                  aria-label="AI 设置"
                  className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors md:h-7 md:w-7 ${
                    showSettings
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-[#475569] hover:bg-[#EFF6FF] hover:text-[#121A2B]'
                  }`}
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
              </TpTooltip>

              {messages.length > 0 && streamingState === 'idle' && (
                <TpTooltip content="清空对话">
                  <button
                    type="button"
                    onClick={() => setClearFormId(confirmClear ? undefined : formId)}
                    aria-label="清空对话"
                    aria-expanded={confirmClear}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] md:h-7 md:w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </TpTooltip>
              )}

              <TpTooltip content="收起面板 (⌘J)">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="收起 AI 对话框"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#EFF6FF] hover:text-[#121A2B] md:h-7 md:w-7"
                >
                  {isMobile ? <X className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
                </button>
              </TpTooltip>
            </div>
          </div>

          {confirmClear && streamingState === 'idle' && formId && (
            <div className="flex shrink-0 flex-wrap items-center gap-x-2 border-b border-[#BFD3EE]/70 bg-[#F5F9FF] px-3 text-xs">
              <span className="mr-auto font-medium text-[#121A2B]">确认清空对话？</span>
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-lg px-2 text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] md:min-h-8"
                onClick={() => {
                  if (useStudioStore.getState().form?.id === formId) updateMessages(formId, () => [], true);
                  setClearFormId(undefined);
                }}
              >
                清空
              </button>
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-lg px-2 text-[#475569] transition-colors hover:bg-white md:min-h-8"
                onClick={() => setClearFormId(undefined)}
              >
                取消
              </button>
            </div>
          )}

          {/* Custom API Settings Drawer */}
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              showSettings ? 'grid-rows-[1fr] border-b border-[#BFD3EE]/70 opacity-100' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden bg-[#F5F9FF]/80">
              <div className="space-y-2.5 p-3 text-xs">
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoApply}
                  onClick={() => setAutoApply((v) => !v)}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[#BFD3EE]/70 bg-white/85 px-2.5 py-2 text-left transition-colors hover:bg-white md:min-h-0"
                >
                  <span className="font-medium text-[#121A2B]">自动应用到画布</span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      autoApply ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`inline-block size-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        autoApply ? 'translate-x-[19px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>
                {devMode && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#121A2B]">自定义 OpenAI 兼容端点</span>
                    </div>
                    <input
                      type="url"
                      value={llmConfig.baseUrl}
                      onChange={(e) => setLlmConfig((c) => ({ ...c, baseUrl: e.target.value }))}
                      aria-label="Base URL"
                      placeholder="https://api.openai.com/v1"
                      className="h-11 w-full rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2.5 font-mono text-base text-[#121A2B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/15 focus:outline-none md:h-8 sm:text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="password"
                        autoComplete="off"
                        aria-label="API Key"
                        value={llmConfig.apiKey}
                        onChange={(e) => setLlmConfig((c) => ({ ...c, apiKey: e.target.value }))}
                        placeholder="API Key (sk-...)"
                        className="h-11 w-full min-w-0 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2.5 font-mono text-base text-[#121A2B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/15 focus:outline-none md:h-8 sm:text-sm"
                      />
                      <input
                        type="text"
                        aria-label="Model ID"
                        value={llmConfig.model}
                        onChange={(e) => setLlmConfig((c) => ({ ...c, model: e.target.value }))}
                        placeholder="Model ID"
                        className="h-11 w-full min-w-0 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2.5 font-mono text-base text-[#121A2B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/15 focus:outline-none md:h-8 sm:text-sm"
                      />
                    </div>
                    {llmConfig.apiKey.trim() && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setSelectedModel(selectedModel === 'custom' ? 'auto' : 'custom')}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            selectedModel === 'custom'
                              ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#BFD3EE]/80 bg-white text-[#334155] hover:bg-[#EFF6FF]'
                          }`}
                        >
                          {selectedModel === 'custom' ? '已启用 · 切回 AI 助手' : '切换到自定义 API'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLlmConfig({ baseUrl: '', apiKey: '', model: '' });
                            if (selectedModel === 'custom') setSelectedModel('auto');
                          }}
                          className="rounded-lg px-2 py-1 text-[11px] text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                        >
                          清空密钥
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* assistant-ui Thread Viewport */}
          <div data-vaul-no-drag className="relative flex-1 overflow-hidden bg-[#EEF4FC]/45">
            <ThreadPrimitive.Viewport className="overscroll-contain-y h-full overflow-y-auto px-3.5 pt-3.5 pb-4">
              <div className="space-y-3.5">
                <ThreadPrimitive.Empty>
                  <div className="flex flex-col items-center px-1 py-2 text-center md:py-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={SPRING_SNAPPY}
                      className="relative mb-2 flex h-28 w-28 items-center justify-center md:h-32 md:w-32"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.34),transparent_70%)]"
                      />
                      <img
                        src="/brand/frosted/ai-creator.webp"
                        alt="TP AI Creator"
                        width={128}
                        height={128}
                        className="relative z-10 h-full w-full object-contain drop-shadow-[0_12px_22px_rgba(37,99,235,0.18)]"
                      />
                    </motion.div>

                    <div className="mt-3 grid w-full grid-cols-1 gap-1.5 text-left md:mt-4 md:gap-2">
                      {EXAMPLE_PROMPTS.map((ex, idx) => (
                        <motion.div
                          key={ex.label}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: idx * 0.035, ease: EASE_OUT_EXPO }}
                        >
                          <SpecularSurface
                            radius={180}
                            className="rounded-2xl border border-[#BFD3EE]/75 bg-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-[border-color,background-color] hover:border-[#3B82F6] hover:bg-[#EFF6FF]/70"
                          >
                            <button
                              type="button"
                              disabled={!formId || streamingState !== 'idle'}
                              onClick={() => {
                                if (!formId) return;
                                setAiOpen(true);
                                setModeOverride({ formId, mode: ex.mode });
                                runtime.thread.composer.setText(ex.prompt);
                                requestAnimationFrame(() => {
                                  const input = composerInputRef.current;
                                  input?.focus();
                                  input?.setSelectionRange(ex.prompt.length, ex.prompt.length);
                                });
                              }}
                              className="relative z-10 flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left active:scale-[0.99]"
                            >
                              <span className="truncate text-xs font-medium text-[#121A2B]">{ex.label}</span>
                              <span className="shrink-0 rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/70 px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                                {ex.mode === 'new' ? '新建' : '修改'}
                              </span>
                            </button>
                          </SpecularSurface>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </ThreadPrimitive.Empty>

                <ThreadPrimitive.Messages>
                  {({ message }) =>
                    message.role === 'user' ? (
                      <AgentUserMessage messageId={message.id} />
                    ) : (
                      <AgentAssistantMessage messageId={message.id} />
                    )
                  }
                </ThreadPrimitive.Messages>
              </div>
            </ThreadPrimitive.Viewport>

            <ThreadPrimitive.ScrollToBottom asChild>
              <button
                type="button"
                aria-label="滚动到底部"
                className="tp-glass absolute bottom-3 left-1/2 z-10 flex min-h-11 -translate-x-1/2 items-center gap-1 rounded-full border border-[#BFD3EE]/85 px-3 text-[11px] font-medium text-[#121A2B] transition-[opacity,transform,border-color,color] duration-200 hover:border-[#3B82F6] hover:text-[#2563EB] disabled:pointer-events-none disabled:translate-y-2 disabled:opacity-0 md:min-h-[34px]"
              >
                <ArrowDown className="h-3 w-3" />
                回到底部
              </button>
            </ThreadPrimitive.ScrollToBottom>
          </div>

          <PromptComposer
            inputRef={composerInputRef}
            buildMode={buildMode}
            onChangeMode={(mode) => {
              if (!formId) return;
              setAiOpen(true);
              setModeOverride({ formId, mode });
            }}
            fields={allFields}
            scopedField={scopedField}
            onScopeField={(fieldId) => setAiOpen(true, fieldId)}
            models={composerModels}
            selectedModel={effectiveSelectedModel}
            onSelectModel={(id) => setSelectedModel(!devMode && id === 'custom' ? 'auto' : id)}
            isStreaming={streamingState !== 'idle'}
          />
        </ThreadPrimitive.Root>
      </AiThreadContext.Provider>
    </AssistantRuntimeProvider>
  );

  // Single-mount architecture: render ONLY the active breakpoint tree
  if (isDesktop) {
    return (
      <>
        <AnimatePresence initial={false}>
          {open && (
            <motion.aside
              ref={asideRef}
              aria-label="AI 表单创建助手"
              initial={prefersReducedMotion() ? { opacity: 1, x: 0 } : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion() ? { opacity: 0 } : { opacity: 0, x: 24 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              style={{ width }}
              className="tp-glass-heavy relative z-20 flex h-full shrink-0 flex-col overflow-visible border-l border-[#BFD3EE]/70"
            >
              <div
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label="拖拽或使用左右方向键调整 AI 对话框宽度"
                aria-valuenow={width}
                aria-valuemin={MIN_WIDTH}
                aria-valuemax={getMaxWidth()}
                onPointerDown={startResize}
                onDoubleClick={resetWidth}
                onKeyDown={handleSeparatorKeyDown}
                title="左右拖拽调整宽度（双击或回车重置）"
                className="group absolute inset-y-0 -left-1.5 z-30 flex w-3 cursor-col-resize items-center justify-center touch-none transition-colors hover:bg-[#3B82F6]/30 focus-visible:outline-none"
              >
                <div
                  className={`h-full w-px transition-colors ${
                    isResizing ? 'bg-[#2563EB]' : 'bg-transparent group-hover:bg-[#3B82F6]/60'
                  }`}
                />
                <div
                  className={`pointer-events-none absolute flex h-8 w-3.5 items-center justify-center rounded-full border border-[#BFD3EE]/90 bg-white/95 shadow-xs transition-opacity ${
                    isResizing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                  }`}
                >
                  <GripVertical className="h-3 w-3 text-[#2563EB]" />
                </div>
              </div>

              {renderDrawerInner(false)}
            </motion.aside>
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/28 backdrop-blur-[2px]" />
        <Drawer.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => {
            if (composerInputRef.current?.closest('[data-prompt-menu-open]')) event.preventDefault();
          }}
          className="tp-glass-heavy pb-safe fixed inset-x-0 bottom-0 z-50 flex h-[86dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-[#BFD3EE]/80 focus:outline-none"
        >
          <Drawer.Title className="sr-only">TP AI 表单创建助手</Drawer.Title>
          <div className="flex shrink-0 justify-center pt-2.5 pb-1">
            <Drawer.Handle className="!h-1 !w-10 !rounded-full !bg-[#94A3B8]/55" />
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">{renderDrawerInner(true)}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

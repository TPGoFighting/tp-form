import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { AI_MODEL_STORAGE_KEY, brandAiCopy, loadStoredLlmConfig } from '../../core/aiConfig.ts';
import { api } from '../../core/api.ts';
import { useDevModeStore } from '../../core/stores/devModeStore.ts';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import type { FormField, FormSchema } from '../../shared/schema.ts';
import { SPRING_SNAPPY } from '../ui/motion.ts';
import { AgentWaveLoader, BorderTrail, TextShimmer } from '../ai/AgentMotionPrimitives.tsx';
import { MarkdownReply } from '../ai/MarkdownReply.tsx';

interface PendingInsertion {
  formId: string;
  pageId: string;
  index: number;
  previousId?: string;
  nextId?: string;
  fields: FormField[];
}

function mergeInlineFields(current: FormSchema, pending: PendingInsertion): FormSchema | null {
  const page = current.pages.find((item) => item.id === pending.pageId);
  if (current.id !== pending.formId || !page) return null;
  const existingIds = new Set(current.pages.flatMap((item) => item.fields.map((field) => field.id)));
  if (pending.fields.some((field) => existingIds.has(field.id))) return null;
  const nextIndex = page.fields.findIndex((field) => field.id === pending.nextId);
  const previousIndex = page.fields.findIndex((field) => field.id === pending.previousId);
  const index = nextIndex >= 0 ? nextIndex
    : previousIndex >= 0 ? previousIndex + 1 : Math.min(pending.index, page.fields.length);
  const fields = [...page.fields.slice(0, index), ...pending.fields, ...page.fields.slice(index)];
  return { ...current, pages: current.pages.map((item) => item === page ? { ...item, fields } : item) };
}

export function InlineAiPrompt({ pageId, index, onClose }: {
  pageId: string;
  index: number;
  onClose: () => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [step, setStep] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingInsertion | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  function confirmInsertion() {
    const studio = useStudioStore.getState();
    if (!pending || !studio.form || request.current) return;
    const schema = mergeInlineFields(studio.form, pending);
    const ids = pending.fields.map((field) => field.id);
    if (!schema || !studio.applyAiArtifact(schema, ids)) {
      setError('插入位置已变更');
      return;
    }
    studio.locateFields(ids);
    onClose();
  }

  async function send() {
    const { form } = useStudioStore.getState();
    const page = form?.pages.find((item) => item.id === pageId);
    if (!prompt.trim() || !form || !page || request.current || pending) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setText('');
    setStep('生成中…');
    let received = false;
    let awaitingApproval = false;
    try {
      let model = 'auto';
      try { model = localStorage.getItem(AI_MODEL_STORAGE_KEY) || model; } catch { /* storage may be unavailable */ }
      const devMode = useDevModeStore.getState().devMode;
      const llmConfig = loadStoredLlmConfig();
      const useCustomLlm = devMode && model === 'custom' && Boolean(llmConfig.apiKey.trim());
      setStep('生成中…');
      await api.streamFormWithAI({
        prompt: prompt.trim(),
        mode: 'inline',
        currentSchema: form,
        insertAt: { pageId, index },
        model: model === 'custom' && !useCustomLlm ? 'auto' : model,
        llmConfig: useCustomLlm ? llmConfig : undefined,
      }, {
        onStep: (next) => setStep(brandAiCopy([next.label, next.detail].filter(Boolean).join(' · '))),
        onToken: (token) => setText((previous) => (previous + token).slice(-350)),
        onArtifact: (artifact) => {
          if (controller.signal.aborted || received || awaitingApproval) return;
          const originalIds = new Set(form.pages.flatMap((item) => item.fields.map((field) => field.id)));
          const fields = artifact.schema.pages.find((item) => item.id === pageId)?.fields
            .filter((field) => !originalIds.has(field.id)) ?? [];
          if (!fields.length) return;
          const studio = useStudioStore.getState();
          if (studio.form !== form) {
            awaitingApproval = true;
            setPending({
              formId: form.id,
              pageId,
              index,
              previousId: page.fields[index - 1]?.id,
              nextId: page.fields[index]?.id,
              fields,
            });
            return;
          }
          received = studio.applyAiArtifact(artifact.schema, artifact.changedFieldIds);
          if (received) studio.locateFields(artifact.changedFieldIds ?? []);
        },
        onError: (message) => setError(brandAiCopy(message)),
      }, controller.signal);
      if (controller.signal.aborted) return;
      if (received) onClose();
      else if (!awaitingApproval) setError((message) => message || '未生成内容');
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? brandAiCopy(err.message) : '生成失败，请重试');
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <motion.form initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
      transition={SPRING_SNAPPY}
      onSubmit={(event) => { event.preventDefault(); void send(); }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.stopPropagation();
        request.current?.abort();
        onClose();
      }}
      className="relative col-span-full my-2 min-w-0 rounded-[22px] border border-[#BFD3EE]/80 bg-white/75 p-[4px] text-[#121A2B] shadow-[0_14px_36px_-16px_rgba(37,99,235,0.24),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl">
      <div className="relative overflow-hidden rounded-[18px] border border-[#DCE7F7] bg-white/98 p-1.5">
        <BorderTrail active={busy} size={76} duration={2.4} radius="18px" />
        <div className="relative z-10 flex items-center gap-1.5">
          <Sparkles className="ml-2 size-4 shrink-0 text-[#2563EB]" />
          <input autoFocus value={prompt} onChange={(event) => setPrompt(event.target.value)} readOnly={busy || Boolean(pending)}
            aria-label="在此处用 TP AI 生成" placeholder="加一个微信号字段…"
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-[#121A2B] placeholder:text-[#94A3B8] outline-none focus-visible:outline-none sm:text-sm" />
          <button type="submit" disabled={busy || Boolean(pending) || !prompt.trim()} aria-label="生成区块"
            className={`grid size-11 shrink-0 place-items-center rounded-full transition-[background,color,transform] duration-150 active:scale-[0.9] md:size-8 ${
              prompt.trim() && !busy && !pending
                ? 'bg-gradient-to-br from-[#1E293B] via-[#1D4ED8] to-[#2563EB] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.5)] hover:brightness-110'
                : 'cursor-not-allowed bg-[#EBF2FC] text-[#94A3B8]'
            }`}><ArrowUp className="size-4" strokeWidth={2.2} /></button>
          <button type="button" onClick={() => { request.current?.abort(); onClose(); }} aria-label="关闭行内 AI"
            className="grid size-11 shrink-0 place-items-center rounded-full text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#121A2B] active:scale-[0.93] md:size-8"><X className="size-4" /></button>
        </div>
        {(busy || error || pending) && (
          <div className="relative z-10 space-y-1.5 px-2 pb-2 text-xs text-[#64748B]">
            {busy && (
              <div className="flex items-start gap-2.5 pt-1">
                <div className="size-7 shrink-0 overflow-hidden rounded-lg border border-[#BFD3EE]/80 bg-[#EFF6FF] p-0.5">
                  <img src="/brand/frosted/creator-tablet.webp" alt="" width={28} height={28}
                    className="size-full rounded object-cover" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2" role="status">
                    <AgentWaveLoader />
                    <TextShimmer className="font-medium">{step}</TextShimmer>
                  </div>
                  {text && (
                    <div className="line-clamp-2">
                      <MarkdownReply content={brandAiCopy(text)} isStreaming />
                    </div>
                  )}
                </div>
              </div>
            )}
            {pending && (
              <div className="flex flex-wrap items-center gap-x-2 rounded-lg bg-[#FFFBEB] px-2 py-1 text-[#92400E]">
                <span className="mr-auto">已生成 {pending.fields.length} 项（表单已变动）</span>
                <button type="button" disabled={busy} onClick={confirmInsertion}
                  className="tp-btn-ice min-h-11 min-w-11 rounded-lg px-2.5 font-medium disabled:opacity-40 md:min-h-8">仍要插入</button>
                <button type="button" onClick={() => { request.current?.abort(); onClose(); }}
                  className="min-h-11 min-w-11 rounded-lg px-2.5 transition-colors hover:bg-[#FEF3C7] md:min-h-8">取消</button>
              </div>
            )}
            {error && <p role="alert" className="break-words text-[#BE123C]">{error}</p>}
          </div>
        )}
      </div>
    </motion.form>
  );
}

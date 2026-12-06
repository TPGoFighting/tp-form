import {
  AntigravityBusyError,
  describeAgyFailure,
  getDefaultAgyModel,
  runAntigravityStream,
} from './antigravityCli.ts';
import { generateLocally } from './ai/localArchitect.ts';
import {
  requestLlm,
  resolveLlmTargets,
  shouldUseAntigravity,
  type GenerateFormInput,
  type GenerateFormResult,
  type StreamEmitter,
} from './ai/providers.ts';
import {
  buildAntigravityPrompt,
  buildLlmMessages,
  consumeOpenAISseStream,
  createProseStreamer,
  extractMarkdownAndSchemaOrPatch,
} from './ai/sanitize.ts';

export type {
  AiChatHistoryItem,
  AiModelOption,
  AiProviderStatus,
  GenerateFormInput,
  GenerateFormResult,
  LlmConfig,
  StreamEmitter,
  StreamEventName,
} from './ai/providers.ts';
export { getAiProviderStatus } from './ai/providers.ts';
export { sanitizeGeneratedSchema } from './ai/sanitize.ts';

export const LLM_REQUEST_TIMEOUT_MS = 32_000;

export async function streamFormFromPrompt(
  input: GenerateFormInput,
  emit: StreamEmitter,
  externalSignal?: AbortSignal
): Promise<void> {
  const stepStart = Date.now();
  emit('step', { id: 'intent', label: '解析表单需求与字段结构', status: 'running' });

  const targets = resolveLlmTargets(input);
  let attemptedRemote = targets.length > 0;
  emit('step', {
    id: 'intent',
    label: '解析表单需求与字段结构',
    status: 'done',
    durationMs: Date.now() - stepStart,
  });

  if (shouldUseAntigravity(input)) {
    attemptedRemote = true;
    const agyModel = input.model && input.model !== 'auto' ? input.model : getDefaultAgyModel();
    const agyStart = Date.now();
    emit('step', {
      id: 'agy',
      label: '连接 AI 助手',
      status: 'running',
      detail: agyModel,
    });

    const proseStreamer = createProseStreamer(emit);

    try {
      const agyResult = await runAntigravityStream({
        prompt: buildAntigravityPrompt(input),
        model: agyModel,
        timeoutSeconds: Number(process.env.AGY_TIMEOUT_SECONDS || 75),
        signal: externalSignal,
        onQueuePosition: (position) => emit('step', {
          id: 'agy', label: '等待 AI 助手', status: 'running', detail: `队列第 ${position} 位`, queuePosition: position,
        }),
        onInit: (connectedModel) => {
          emit('step', {
            id: 'agy',
            label: '连接 AI 助手',
            status: 'running',
            detail: connectedModel,
          });
        },
        onDelta: (delta) => {
          proseStreamer.push(delta);
        },
      });

      emit('step', {
        id: 'agy',
        label: '连接 AI 助手',
        status: 'done',
        detail: agyResult.model,
        durationMs: Date.now() - agyStart,
      });

      const valStart = Date.now();
      emit('step', { id: 'validate', label: '校验 Schema 与逻辑规则', status: 'running' });

      const rawText = proseStreamer.getText() || agyResult.text;
      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(rawText, input);
      const finalReply =
        reply ||
        `已由 AI 助手为你构建 **「${sanitized.schema.title}」**（${sanitized.highlights.join(' · ')}），并同步写入画布。`;

      if (!proseStreamer.getEmittedLen() && finalReply) {
        emit('token', { text: finalReply });
      }

      emit('step', {
        id: 'validate',
        label: '校验 Schema 与逻辑规则',
        status: 'done',
        durationMs: Date.now() - valStart,
      });

      emit('artifact', {
        ...sanitized,
        engine: 'antigravity',
        model: agyResult.model,
      });

      emit('done', {
        reply: finalReply,
        engine: 'antigravity',
        model: agyResult.model,
        highlights: sanitized.highlights,
        changedFieldIds: sanitized.changedFieldIds,
        patchSummary: sanitized.patchSummary,
      });
      return;
    } catch (err) {
      if (externalSignal?.aborted) return;
      if (err instanceof AntigravityBusyError) {
        emit('error', { message: err.message });
        return;
      }
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-antigravity-fallback] model=${agyModel} mode=${input.mode ?? 'auto'} err=${errMsg.slice(0, 240)}`);
      emit('step', {
        id: 'agy',
        label: 'AI 助手切换容灾',
        status: 'fallback',
        detail: describeAgyFailure(err),
        durationMs: Date.now() - agyStart,
      });
    }
  }

  const messages = buildLlmMessages(input);

  for (const target of targets) {
    if (externalSignal?.aborted) return;

    const llmStart = Date.now();
    emit('step', {
      id: 'llm',
      label: `连接 ${target.label}`,
      status: 'running',
      detail: `模型 ${target.model}`,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LLM_REQUEST_TIMEOUT_MS);
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort, { once: true });

    try {
      const res = await requestLlm(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${target.apiKey}`,
        },
        body: JSON.stringify({
          model: target.model,
          temperature: 0.25,
          stream: true,
          messages,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        void res.body?.cancel().catch(() => {});
        throw new Error('模型服务暂不可用');
      }

      // Stream prose before ```json fence directly to UI
      const proseStreamer = createProseStreamer(emit);

      await consumeOpenAISseStream(res, (delta) => {
        proseStreamer.push(delta);
      });

      emit('step', {
        id: 'llm',
        label: `连接 ${target.label}`,
        status: 'done',
        detail: `${target.model}`,
        durationMs: Date.now() - llmStart,
      });

      const valStart = Date.now();
      emit('step', { id: 'validate', label: '校验 Schema 与逻辑规则', status: 'running' });

      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(proseStreamer.getText(), input);
      const finalReply =
        reply ||
        `已为你构建 **「${sanitized.schema.title}」**（${sanitized.highlights.join(' · ')}），并同步写入画布。`;

      if (!proseStreamer.getEmittedLen() && finalReply) {
        emit('token', { text: finalReply });
      }

      emit('step', {
        id: 'validate',
        label: '校验 Schema 与逻辑规则',
        status: 'done',
        durationMs: Date.now() - valStart,
      });

      const engine = target.provider === 'tokenpool' ? 'tokenpool' : 'llm';
      emit('artifact', {
        ...sanitized,
        engine,
        model: target.model,
      });

      emit('done', {
        reply: finalReply,
        engine,
        model: target.model,
        highlights: sanitized.highlights,
        changedFieldIds: sanitized.changedFieldIds,
        patchSummary: sanitized.patchSummary,
      });
      return;
    } catch (err) {
      if (externalSignal?.aborted) return;
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error(`[ai-llm-fallback] provider=${target.provider} model=${target.model} err=${errMsg.slice(0, 180)}`);
      emit('step', {
        id: 'llm',
        label: `${target.label} 切换容灾`,
        status: 'fallback',
        detail: '模型服务暂不可用',
        durationMs: Date.now() - llmStart,
      });
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }

  // Fallback to deterministic local Form Architect
  if (externalSignal?.aborted) return;
  const archStart = Date.now();
  emit('step', { id: 'architect', label: '启用 TP 本地表单建筑师', status: 'running' });
  const local = generateLocally(input);

  // Smooth chunked token stream for local architect summary
  const chunks = local.reply.match(/.{1,6}/gs) ?? [local.reply];
  for (const ch of chunks) {
    if (externalSignal?.aborted) return;
    emit('token', { text: ch });
    await new Promise((r) => setTimeout(r, 12));
  }

  emit('step', {
    id: 'architect',
    label: '启用 TP 本地表单建筑师',
    status: 'done',
    durationMs: Date.now() - archStart,
  });

  const engine = attemptedRemote ? 'architect-fallback' : 'architect';
  emit('artifact', {
    schema: local.schema,
    highlights: local.highlights,
    changedFieldIds: local.changedFieldIds,
    patchSummary: local.patchSummary,
    engine,
    model: 'tp-architect',
  });
  emit('done', {
    reply: local.reply,
    engine,
    model: 'tp-architect',
    highlights: local.highlights,
    changedFieldIds: local.changedFieldIds,
    patchSummary: local.patchSummary,
  });
}

export async function generateFormFromPrompt(input: GenerateFormInput, externalSignal?: AbortSignal): Promise<GenerateFormResult> {
  externalSignal?.throwIfAborted();
  let attemptedRemote = false;
  if (shouldUseAntigravity(input)) {
    attemptedRemote = true;
    const agyModel = input.model && input.model !== 'auto' ? input.model : getDefaultAgyModel();
    try {
      const agyResult = await runAntigravityStream({
        prompt: buildAntigravityPrompt(input),
        model: agyModel,
        timeoutSeconds: Number(process.env.AGY_TIMEOUT_SECONDS || 75),
        signal: externalSignal,
      });
      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(agyResult.text, input);
      return {
        reply: reply || `已由 AI 助手为你生成「${sanitized.schema.title}」。`,
        ...sanitized,
        engine: 'antigravity',
        model: agyResult.model,
      };
    } catch (error) {
      externalSignal?.throwIfAborted();
      if (error instanceof AntigravityBusyError) throw error;
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error(`[ai-antigravity-fallback] sync model=${agyModel} err=${errMsg.slice(0, 240)}`);
      // fall through to configured HTTP LLM targets or local architect
    }
  }

  const targets = resolveLlmTargets(input);
  if (targets.length === 0) {
    const local = generateLocally(input);
    return attemptedRemote
      ? { ...local, engine: 'architect-fallback', reply: `${local.reply}\n\n（AI 助手暂不可用，已由 TP 本地表单建筑师即时生成）` }
      : local;
  }

  const messages = buildLlmMessages(input);

  for (const target of targets) {
    externalSignal?.throwIfAborted();
    const timeout = AbortSignal.timeout(LLM_REQUEST_TIMEOUT_MS);
    const signal = externalSignal ? AbortSignal.any([externalSignal, timeout]) : timeout;
    try {
      const res = await requestLlm(target, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${target.apiKey}`,
        },
        body: JSON.stringify({
          model: target.model,
          temperature: 0.25,
          messages,
        }),
        signal,
      });

      if (!res.ok) {
        void res.body?.cancel().catch(() => {});
        throw new Error('模型服务暂不可用');
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty LLM response');

      const { reply, ...sanitized } = extractMarkdownAndSchemaOrPatch(content, input);
      return {
        reply: reply || `已为你生成「${sanitized.schema.title}」。`,
        ...sanitized,
        engine: target.provider === 'tokenpool' ? 'tokenpool' : 'llm',
        model: target.model,
      };
    } catch {
      externalSignal?.throwIfAborted();
      // try next target
    }
  }

  const fallback = generateLocally(input);
  return {
    ...fallback,
    engine: 'architect-fallback',
    reply: `${fallback.reply}\n\n（外部模型暂不可用，已由 TP 本地表单建筑师即时生成）`,
  };
}

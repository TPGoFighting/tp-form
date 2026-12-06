import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

export interface AgyModelDefinition {
  id: string;
  label: string;
}

export const ANTIGRAVITY_MODELS: readonly AgyModelDefinition[] = [
  { id: 'gemini-4-neon-low', label: 'Gemini 4 Neon · 极速 (Antigravity)' },
  { id: 'gemini-4-carbon-low', label: 'Gemini 4 Carbon · 均衡 (Antigravity)' },
  { id: 'gemini-4-hydrogen-low', label: 'Gemini 4 Hydrogen · 深度 (Antigravity)' },
  { id: 'claude-sonnet-5-5-low', label: 'Claude Sonnet 5.5 (Antigravity)' },
  { id: 'claude-opus-5-5-low', label: 'Claude Opus 5.5 (Antigravity)' },
];

const ANTIGRAVITY_MODEL_ID_SET = new Set(ANTIGRAVITY_MODELS.map((m) => m.id));
const ANTIGRAVITY_MODEL_PATTERN = /^(?:gemini-4-|gemini-pro-orchestrator|claude-(?:sonnet|opus)-5-5)[a-zA-Z0-9._-]*$/;
const SAFE_MODEL_FLAG_PATTERN = /^[a-zA-Z0-9._-]+$/;

export type ParsedAgyStreamLine =
  | { kind: 'init'; model?: string }
  | { kind: 'thinking' }
  | { kind: 'delta'; text: string }
  | { kind: 'result'; status?: string; response?: string; error?: string }
  | { kind: 'ignored' };

export function getAgyBin(): string {
  return process.env.AGY_BIN?.trim() || '/usr/local/bin/agy';
}

export function getDefaultAgyModel(): string {
  return process.env.AGY_MODEL?.trim() || 'gemini-4-neon-low';
}

export function isAntigravityAvailable(): boolean {
  if (process.env.AGY_DISABLED === '1') return false;
  return fs.existsSync(getAgyBin());
}

export function isAntigravityModelId(model?: string): boolean {
  if (!model) return false;
  return ANTIGRAVITY_MODEL_ID_SET.has(model) || ANTIGRAVITY_MODEL_PATTERN.test(model);
}

export function parseAgyStreamLine(line: string): ParsedAgyStreamLine {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{')) return { kind: 'ignored' };

  let ev: Record<string, unknown>;
  try {
    ev = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    return { kind: 'ignored' };
  }

  if (ev.event === 'init') {
    const init = (ev.init ?? {}) as Record<string, unknown>;
    return {
      kind: 'init',
      model: typeof init.model === 'string' && init.model ? init.model : undefined,
    };
  }

  if (ev.event === 'step_update') {
    const su = (ev.step_update ?? {}) as Record<string, unknown>;
    const stepType = String(su.step_type ?? '');
    if (stepType === 'thinking') {
      return { kind: 'thinking' };
    }
    if (stepType === 'agent_response' && typeof su.text_delta === 'string' && su.text_delta.length > 0) {
      return { kind: 'delta', text: su.text_delta };
    }
    return { kind: 'ignored' };
  }

  if (ev.event === 'result') {
    const r = (ev.result ?? {}) as Record<string, unknown>;
    return {
      kind: 'result',
      status: typeof r.status === 'string' ? r.status : undefined,
      response: typeof r.response === 'string' ? r.response : undefined,
      error: r.error ? String(r.error) : undefined,
    };
  }

  return { kind: 'ignored' };
}

// Simple in-process FIFO concurrency limiter so concurrent requests stay within server RAM budget.
let activeWorkers = 0;
const MAX_QUEUE_LENGTH = 10;
const waitQueue: Array<{ grant: () => void; notify?: (pos: number) => void }> = [];

export function getQueueDepth(): number {
  return waitQueue.length;
}

export class AntigravityBusyError extends Error {
  constructor() {
    super('Antigravity 队列已满，请稍后重试');
  }
}

function notifyQueue() {
  waitQueue.forEach((entry, index) => entry.notify?.(index + 1));
}

function acquireSlot(signal?: AbortSignal, onQueuePosition?: (pos: number) => void): Promise<() => void> {
  const configured = Number(process.env.AGY_MAX_CONCURRENCY || 2);
  const maxConcurrency = Number.isFinite(configured) ? Math.max(1, Math.floor(configured)) : 2;
  if (signal?.aborted) {
    return Promise.reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
  }

  const grant = (): (() => void) => {
    activeWorkers += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      activeWorkers = Math.max(0, activeWorkers - 1);
      const next = waitQueue.shift();
      if (next) {
        next.grant();
        notifyQueue();
      }
    };
  };

  if (activeWorkers < maxConcurrency) {
    return Promise.resolve(grant());
  }

  if (waitQueue.length >= MAX_QUEUE_LENGTH) return Promise.reject(new AntigravityBusyError());

  return new Promise<() => void>((resolve, reject) => {
    const entry = {
      grant: () => {
        signal?.removeEventListener('abort', onAbort);
        resolve(grant());
      },
      notify: onQueuePosition,
    };
    const onAbort = () => {
      const idx = waitQueue.indexOf(entry);
      if (idx >= 0) {
        waitQueue.splice(idx, 1);
        notifyQueue();
      }
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    waitQueue.push(entry);
    onQueuePosition?.(waitQueue.length);
  });
}

const SCRUBBED_ENV_KEYS = new Set([
  'WECHAT_APPSECRET',
  'RESEND_API_KEY',
  'TOKENPOOL_API_KEY',
  'TOKENPOOL_SECONDARY_KEY',
  'LLM_FALLBACK_API_KEY',
  'AI_API_KEY',
  'OPENAI_API_KEY',
  'SESSION_SECRET',
  'COOKIE_SECRET',
  'NODE_CHANNEL_FD',
  'NODE_CHANNEL_SERIALIZATION_MODE',
  'pm_id',
]);
const SCRUBBED_ENV_PATTERN = /^(?:PM2_.*)|(?:^.*(?:APPSECRET|_SECRET|_PASSWORD|_API_KEY)$)/i;

function buildAgyChildEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (name.startsWith('AGY_') || name.startsWith('ANTIGRAVITY_')) {
      env[name] = value;
      continue;
    }
    if (SCRUBBED_ENV_KEYS.has(name) || SCRUBBED_ENV_PATTERN.test(name)) continue;
    env[name] = value;
  }
  return env;
}

export function describeAgyFailure(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (err instanceof AntigravityBusyError || /队列已满/.test(msg)) return '队列已满';
  if (/超时|timeout/i.test(msg)) return '响应超时';
  if (/无法启动|ENOENT|EACCES/i.test(msg)) return 'CLI 未就绪';
  if (/FormSchema|JSON|有效内容|Unexpected token/i.test(msg)) return '输出格式校验失败';
  const codeMatch = msg.match(/异常退出\s*\((\d+)\)/);
  if (codeMatch) return `进程退出 (${codeMatch[1]})`;
  return '暂不可用，已切换容灾';
}

export async function runAntigravityStream(opts: {
  prompt: string;
  model?: string;
  timeoutSeconds?: number;
  signal?: AbortSignal;
  onQueuePosition?: (pos: number) => void;
  onInit?: (model: string) => void;
  onThinking?: () => void;
  onDelta?: (delta: string) => void;
}): Promise<{ text: string; model: string }> {
  const agyBin = getAgyBin();
  const requestedModel = opts.model?.trim() || getDefaultAgyModel();
  if (!SAFE_MODEL_FLAG_PATTERN.test(requestedModel)) {
    throw new Error(`非法的 Antigravity 模型标识: ${requestedModel}`);
  }

  const timeoutSec = Math.max(15, Math.min(300, Math.round(opts.timeoutSeconds ?? Number(process.env.AGY_TIMEOUT_SECONDS || 75))));
  const release = await acquireSlot(opts.signal, opts.onQueuePosition);

  try {
    if (opts.signal?.aborted) {
      throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
    }

    const args = [
      '--print-timeout',
      `${timeoutSec}s`,
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--disable-slash-commands',
      '--model',
      requestedModel,
    ];

    return await new Promise<{ text: string; model: string }>((resolve, reject) => {
      const detached = process.platform !== 'win32';
      const child = spawn(agyBin, args, {
        cwd: os.tmpdir(),
        env: buildAgyChildEnv(),
        detached,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdoutBuf = '';
      let stderrTail = '';
      let accumulatedText = '';
      let activeModel = requestedModel;
      let resultStatus: string | undefined;
      let resultResponse: string | undefined;
      let resultError: string | undefined;
      let settled = false;
      let aborted = false;
      let timedOut = false;

      const killTree = () => {
        try {
          if (detached && child.pid !== undefined) {
            process.kill(-child.pid, 'SIGKILL');
          } else {
            child.kill('SIGKILL');
          }
        } catch {
          // Process may have already exited.
        }
      };

      const cleanup = () => {
        clearTimeout(hardTimer);
        opts.signal?.removeEventListener('abort', onAbort);
      };

      const processLine = (line: string) => {
        const parsed = parseAgyStreamLine(line);
        if (parsed.kind === 'init') {
          if (parsed.model) activeModel = parsed.model;
          opts.onInit?.(activeModel);
        } else if (parsed.kind === 'thinking') {
          opts.onThinking?.();
        } else if (parsed.kind === 'delta') {
          accumulatedText += parsed.text;
          opts.onDelta?.(parsed.text);
        } else if (parsed.kind === 'result') {
          resultStatus = parsed.status;
          resultResponse = parsed.response;
          resultError = parsed.error;
        }
      };

      const onAbort = () => {
        if (settled) return;
        aborted = true;
        killTree();
      };

      opts.signal?.addEventListener('abort', onAbort, { once: true });

      const hardTimer = setTimeout(() => {
        if (settled) return;
        timedOut = true;
        killTree();
      }, (timeoutSec + 10) * 1000);

      child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        if (aborted) return;
        stdoutBuf += chunk;
        const lines = stdoutBuf.split('\n');
        stdoutBuf = lines.pop() ?? '';
        for (const line of lines) {
          processLine(line);
        }
      });

      child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
        stderrTail = (stderrTail + chunk).slice(-800);
      });

      child.once('error', (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        console.error(`[antigravity] spawn failed (${agyBin}, model=${requestedModel}): ${err.message}`);
        reject(new Error(`无法启动 Antigravity (${agyBin}): ${err.message}`));
      });

      child.once('close', (code) => {
        if (!aborted && stdoutBuf.trim()) {
          processLine(stdoutBuf);
          stdoutBuf = '';
        }

        if (settled) return;
        settled = true;
        cleanup();

        if (aborted) {
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
          return;
        }
        if (timedOut) {
          console.error(`[antigravity] timed out after ${timeoutSec}s (model=${activeModel})`);
          reject(new Error(`Antigravity 响应超时 (${timeoutSec}s)`));
          return;
        }
        if (resultStatus && resultStatus !== 'SUCCESS') {
          const reason = resultError || `Antigravity 执行失败 (${resultStatus})`;
          console.error(`[antigravity] result status=${resultStatus} (model=${activeModel}): ${reason.slice(0, 200)}`);
          reject(new Error(reason));
          return;
        }
        if (code !== 0) {
          const tail = stderrTail.trim().slice(-240);
          console.error(`[antigravity] exit code=${code} (model=${activeModel}): ${(resultError || tail).slice(0, 240)}`);
          reject(new Error(resultError || `Antigravity 异常退出 (${code}): ${tail}`));
          return;
        }

        const finalText = accumulatedText || resultResponse || '';
        if (!finalText.trim()) {
          console.error(`[antigravity] empty response (model=${activeModel})`);
          reject(new Error('Antigravity 未返回有效内容'));
          return;
        }

        resolve({ text: finalText, model: activeModel });
      });

      const payload = JSON.stringify({
        event: 'user',
        message: { role: 'user', content: opts.prompt },
      });
      child.stdin.on('error', () => {});
      child.stdin.end(payload + '\n');
    });
  } finally {
    release();
  }
}

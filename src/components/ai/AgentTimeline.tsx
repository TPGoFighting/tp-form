import React, { useEffect, useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, ChevronDown, Sparkles } from 'lucide-react';
import { EASE_OUT_EXPO, SPRING_FLUID } from '../ui/motion.ts';
import { SmoothNumber } from '../ui/FrostedGlass.tsx';
import { AgentWaveLoader, TextShimmer } from './AgentMotionPrimitives.tsx';

export interface AgentStepItem {
  id: string;
  label: string;
  status: 'running' | 'done' | 'fallback';
  detail?: string;
  durationMs?: number;
}

/**
 * Vercel AI Elements <ChainOfThought /> & prompt-kit reasoning timeline.
 * Connects multi-step agent telemetry along a vertical crystalline rail with live TextShimmer & SmoothNumber timing.
 */
export const AgentTimeline = React.memo(function AgentTimeline({
  steps,
  isStreaming,
}: {
  steps: AgentStepItem[];
  isStreaming: boolean;
}) {
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (isStreaming) {
      setOpen(true);
    } else if (steps.length > 0 && steps.every((s) => s.status !== 'running')) {
      const timer = window.setTimeout(() => setOpen(false), 700);
      return () => window.clearTimeout(timer);
    }
  }, [isStreaming, steps]);

  if (steps.length === 0) return null;

  const runningStep = steps.find((s) => s.status === 'running');
  const totalMs = steps.reduce((sum, s) => sum + (s.durationMs ?? 0), 0);

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      className="mb-3 overflow-hidden rounded-2xl border border-[#BFD3EE]/75 bg-gradient-to-b from-[#EFF6FF]/80 to-[#F8FBFF]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
    >
      <Collapsible.Trigger asChild>
        <button
          type="button"
          className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-medium text-[#121A2B] transition-colors hover:bg-[#EFF6FF] active:scale-[0.99] sm:min-h-0"
        >
          <span className="flex min-w-0 items-center gap-2">
            {runningStep ? (
              <AgentWaveLoader />
            ) : (
              <span className="grid size-4 shrink-0 place-items-center rounded-full bg-[#2563EB]/12 text-[#2563EB]">
                <Sparkles className="size-2.5" />
              </span>
            )}
            {runningStep ? (
              <TextShimmer className="truncate font-semibold">{runningStep.label}</TextShimmer>
            ) : (
              <span className="truncate tabular-nums text-[#334155]">
                思考链 · 已完成 <SmoothNumber value={steps.length} /> 步
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#64748B]">
            {totalMs > 0 && (
              <span className="inline-flex items-center rounded-full border border-[#BFD3EE]/70 bg-white/90 px-2 py-0.5 text-[#475569]">
                <SmoothNumber value={totalMs} suffix="ms" />
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 text-[#475569] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            />
          </span>
        </button>
      </Collapsible.Trigger>

      <AnimatePresence initial={false}>
        {open && (
          <Collapsible.Content forceMount asChild>
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING_FLUID}
              className="overflow-hidden border-t border-[#BFD3EE]/60 bg-white/85"
            >
              <ol className="relative space-y-2 px-3.5 py-3">
                {steps.map((step, idx) => {
                  const isLast = idx === steps.length - 1;
                  return (
                    <motion.li
                      key={step.id}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03, ease: EASE_OUT_EXPO }}
                      className="relative flex items-start justify-between gap-2 pl-5 text-[11px]"
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute top-4 bottom-[-10px] left-[6.5px] w-px bg-gradient-to-b from-[#93C5FD]/90 to-[#DBEAFE]"
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className={`absolute top-0.5 left-0 grid size-3.5 place-items-center rounded-full border ${
                          step.status === 'running'
                            ? 'border-[#3B82F6] bg-[#EFF6FF] shadow-[0_0_8px_rgba(59,130,246,0.45)]'
                            : step.status === 'fallback'
                              ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#D97706]'
                              : 'border-[#38BDF8] bg-[#E0F2FE] text-[#0284C7]'
                        }`}
                      >
                        {step.status === 'running' ? (
                          <span className="size-1.5 animate-pulse rounded-full bg-[#2563EB]" />
                        ) : step.status === 'fallback' ? (
                          <AlertCircle className="size-2.5" />
                        ) : (
                          <Check className="size-2.5" strokeWidth={2.6} />
                        )}
                      </span>
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        {step.status === 'running' ? (
                          <TextShimmer className="truncate font-medium">{step.label}</TextShimmer>
                        ) : (
                          <span className="truncate text-[#121A2B]">{step.label}</span>
                        )}
                        {step.detail && (
                          <span className="hidden truncate font-mono text-[10px] text-[#64748B] sm:inline">
                            · {step.detail}
                          </span>
                        )}
                      </div>
                      {step.durationMs !== undefined && (
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#64748B]">
                          {step.durationMs}ms
                        </span>
                      )}
                    </motion.li>
                  );
                })}
              </ol>
            </motion.div>
          </Collapsible.Content>
        )}
      </AnimatePresence>
    </Collapsible.Root>
  );
});

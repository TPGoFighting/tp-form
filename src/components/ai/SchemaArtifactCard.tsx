import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crosshair, Eye, GitBranch, Layers, RotateCw, Undo2 } from 'lucide-react';
import type { FormSchema } from '../../shared/schema.ts';
import { fieldRegistry } from '../../core/registry.ts';
import { PluginIcon } from '../PluginIcon.tsx';
import { SmoothNumber, SpecularSurface } from '../ui/FrostedGlass.tsx';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../ui/motion.ts';
import { BorderTrail } from './AgentMotionPrimitives.tsx';

export type ArtifactStatus = 'pending' | 'applied' | 'discarded' | 'reverted';
export type ArtifactDiffItem = { kind: '+' | '-' | '~'; label: string; fieldId?: string };

const actionClass = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-2.5 text-[11px] font-medium transition-colors disabled:opacity-40 md:min-h-7';
const secondaryClass = `${actionClass} border border-[#BFD3EE]/80 bg-white/90 text-[#475569] hover:bg-[#EFF6FF] hover:text-[#121A2B]`;

/**
 * Vercel AI Elements <Artifact /> inspired form schema card with SpecularSurface & arrival BorderTrail.
 */
export const SchemaArtifactCard = React.memo(function SchemaArtifactCard({
  title,
  schema,
  highlights,
  patchSummary,
  diffItems,
  status,
  hadConcurrentEdit,
  canRevert,
  disabled,
  onApply,
  onDiscard,
  onRevert,
  onLocate,
  onOpenPreview,
  onOpenLogic,
  onRegenerate,
}: {
  title: string;
  schema?: FormSchema;
  highlights: string[];
  patchSummary?: string[];
  diffItems?: ArtifactDiffItem[];
  status?: ArtifactStatus;
  hadConcurrentEdit?: boolean;
  canRevert: boolean;
  disabled: boolean;
  onApply: () => void;
  onDiscard: () => void;
  onRevert: () => void;
  onLocate?: () => void;
  onOpenPreview: () => void;
  onOpenLogic: () => void;
  onRegenerate: () => void;
}) {
  const [freshGlow, setFreshGlow] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setFreshGlow(false), 2400);
    return () => window.clearTimeout(t);
  }, []);

  const allFields = schema?.pages.flatMap((p) => p.fields) ?? [];
  const previewFields = allFields.slice(0, 8);
  const overflowCount = Math.max(0, allFields.length - previewFields.length);

  const isPending = status === 'pending';
  const isApplied = status === 'applied';
  const isReverted = status === 'reverted';
  const summary = diffItems?.length ? [] : [...new Set(patchSummary?.length ? patchSummary : highlights)];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={SPRING_SNAPPY}
      className="mt-3"
    >
      <SpecularSurface
        radius={220}
        className="rounded-2xl border border-[#BFD3EE]/85 bg-gradient-to-b from-white/95 to-[#F2F7FF]/92 shadow-[0_14px_34px_-20px_rgba(37,99,235,0.3)]"
      >
        <BorderTrail active={freshGlow} size={76} duration={2.2} radius="16px" />

        <div className="relative z-10 border-b border-[#BFD3EE]/60 bg-white/85 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#BFD3EE]/80">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-xs font-bold text-[#121A2B]">{title}</span>
            </div>
            {schema && (
              <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[#475569]">
                <span className="rounded-full border border-[#BFD3EE]/70 bg-[#F8FBFF] px-2 py-0.5">
                  <SmoothNumber value={allFields.length} suffix=" 题" />
                </span>
                {schema.logicRules.length > 0 && (
                  <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF] px-2 py-0.5 text-[#2563EB]">
                    <SmoothNumber value={schema.logicRules.length} suffix=" 规则" />
                  </span>
                )}
              </div>
            )}
          </div>

          {diffItems && diffItems.length > 0 && (
            <ul aria-label="表单变更" className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
              {diffItems.map(({ kind, label, fieldId }) => (
                <li
                  key={`${kind}:${fieldId ?? label}`}
                  className={`max-w-full break-words rounded-md border px-1.5 py-0.5 text-[11px] ${
                    kind === '+' ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                      : kind === '-' ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
                        : 'border-[#DCE7F7] bg-[#F4F7FC] text-[#334155]'
                  }`}
                >
                  <span className="font-mono">{kind}</span> {label}
                </li>
              ))}
            </ul>
          )}
          {summary.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {summary.map((label) => (
                <span key={label} className="rounded-md border border-[#BFD3EE]/70 bg-[#EFF6FF]/90 px-1.5 py-0.5 text-[10px] text-[#1D4ED8]">
                  {label}
                </span>
              ))}
            </div>
          )}
          {isPending && hadConcurrentEdit && (
            <p className="mt-2 rounded-lg bg-[#FFFBEB] px-2 py-1 text-[11px] font-medium text-[#92400E]">
              表单已变动
            </p>
          )}
          {status === 'discarded' && <p className="mt-2 text-[11px] text-[#64748B]">已丢弃</p>}
        </div>

        {/* Staggered Field Preview Pills */}
        {previewFields.length > 0 && (
          <div className="relative z-10 flex flex-wrap gap-1.5 px-3.5 py-2.5">
            {previewFields.map((f, idx) => {
              const plugin = fieldRegistry.get(f.type);
              return (
                <motion.span
                  key={f.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.025, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#BFD3EE]/75 bg-white/95 px-2 py-1 text-[11px] text-[#121A2B] shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <PluginIcon name={plugin?.iconName ?? 'Type'} className="h-3 w-3 shrink-0 text-[#3B82F6]" />
                  <span className="max-w-[110px] truncate">{f.label}</span>
                  {f.required && <span className="text-[#2563EB]">*</span>}
                </motion.span>
              );
            })}
            {overflowCount > 0 && (
              <span className="inline-flex items-center rounded-lg border border-dashed border-[#93C5FD] bg-[#EFF6FF]/75 px-2 py-1 font-mono text-[10px] tabular-nums text-[#2563EB]">
                +{overflowCount}
              </span>
            )}
          </div>
        )}

        <div className="relative z-10 flex flex-wrap items-center gap-1.5 border-t border-[#BFD3EE]/60 bg-white/90 px-3 py-2">
          {(isPending || isReverted) && schema && (
            <button type="button" onClick={onApply} disabled={disabled} className={`tp-btn-ice ${actionClass}`}>
              {isReverted ? '重新应用' : hadConcurrentEdit ? '仍要应用' : '应用变更'}
            </button>
          )}
          {isPending && (
            <button type="button" onClick={onDiscard} disabled={disabled} className={secondaryClass}>丢弃</button>
          )}
          {isApplied && (
            <>
              <button type="button" onClick={onOpenPreview} className={secondaryClass}>
                <Eye className="size-3 text-[#2563EB]" />
                试填预览
              </button>
              <button type="button" onClick={onOpenLogic} className={secondaryClass}>
                <GitBranch className="size-3 text-[#2563EB]" />
                查看逻辑
              </button>
              {onLocate && (
                <button type="button" onClick={onLocate} className={secondaryClass}>
                  <Crosshair className="size-3 text-[#2563EB]" />
                  定位变更
                </button>
              )}
              {canRevert && (
                <button type="button" onClick={onRevert} disabled={disabled} className={secondaryClass}>
                  <Undo2 className="size-3" />
                  撤回本次改动
                </button>
              )}
            </>
          )}
          {(!isPending || !schema) && (
            <button type="button" onClick={onRegenerate} disabled={disabled}
              className={`${actionClass} ml-auto text-[#475569] hover:bg-[#EFF6FF] hover:text-[#2563EB]`}>
              <RotateCw className="size-3" />
              重试
            </button>
          )}
        </div>
      </SpecularSurface>
    </motion.div>
  );
});

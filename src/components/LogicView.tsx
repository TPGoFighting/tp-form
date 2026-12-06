import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { detectLogicCycles } from '../shared/logicEngine.ts';
import type { FieldType, FormField, LogicAction, LogicActionType, LogicCondition, LogicOperator, LogicRule } from '../shared/schema.ts';
import { EASE_OUT_EXPO, SPRING_SMOOTH } from './ui/motion.ts';
import { TpSwitch } from './ui/Primitives.tsx';

const OPERATORS: Array<{ id: LogicOperator; label: string }> = [
  { id: 'equals', label: '等于' },
  { id: 'not_equals', label: '不等于' },
  { id: 'contains', label: '包含' },
  { id: 'greater_than', label: '大于' },
  { id: 'less_than', label: '小于' },
  { id: 'is_empty', label: '为空' },
  { id: 'is_not_empty', label: '不为空' },
];

const ACTION_TYPES: Array<{ value: LogicActionType; label: string }> = [
  { value: 'show_field', label: '显示字段' },
  { value: 'hide_field', label: '隐藏字段' },
  { value: 'require_field', label: '设为必填' },
  { value: 'set_value', label: '自动赋值' },
  { value: 'jump_page', label: '跳转到步骤页' },
  { value: 'jump_submit', label: '直接跳至提交' },
];

const STRUCTURE_TYPES = new Set<FieldType>(['heading', 'paragraph', 'divider']);
const CHOICE_TYPES = new Set<FieldType>(['radio', 'checkbox', 'select']);
const NUMERIC_TYPES = new Set<FieldType>(['number', 'rating', 'nps']);

function getOperatorsForField(field: FormField | undefined, current: LogicOperator) {
  const isNumeric = field !== undefined && NUMERIC_TYPES.has(field.type);
  const allowed = new Set<LogicOperator>(
    isNumeric
      ? ['equals', 'not_equals', 'greater_than', 'less_than', 'is_empty', 'is_not_empty']
      : ['equals', 'not_equals', 'contains', 'is_empty', 'is_not_empty'],
  );
  allowed.add(current);
  return OPERATORS.filter((op) => allowed.has(op.id));
}

function getValueInputType(field: FormField | undefined): string {
  switch (field?.type) {
    case 'number':
    case 'rating':
    case 'nps':
      return 'number';
    case 'date':
      return 'date';
    case 'time':
      return 'time';
    case 'phone':
      return 'tel';
    case 'url':
      return 'url';
    default:
      return 'text';
  }
}

function FieldValueControl({
  field,
  value,
  placeholder,
  ariaLabel,
  onChange,
}: {
  field: FormField | undefined;
  value: string;
  placeholder: string;
  ariaLabel: string;
  onChange: (next: string) => void;
}) {
  if (field && CHOICE_TYPES.has(field.type)) {
    const options = field.options ?? [];
    const hasCustomLegacy = value.length > 0 && !options.includes(value);
    return (
      <select
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 min-w-[120px] flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-8"
      >
        <option value="">选择选项...</option>
        {options.map((opt, idx) => (
          <option key={`${idx}_${opt}`} value={opt}>
            {opt}
          </option>
        ))}
        {hasCustomLegacy && (
          <option value={value}>{value}（自定义）</option>
        )}
      </select>
    );
  }

  const inputType = getValueInputType(field);
  return (
    <input
      type={inputType}
      step={inputType === 'number' ? 'any' : undefined}
      value={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 min-w-[110px] flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2.5 text-[#121A2B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/15 focus:outline-none sm:min-h-8"
    />
  );
}

export function LogicView() {
  const devMode = useDevMode();
  const form = useStudioStore((state) => state.form);
  const mutateForm = useStudioStore((state) => state.mutateForm);
  const flowGraphRef = useRef<HTMLDivElement>(null);

  const allFields = useMemo(
    () => form?.pages.flatMap((p) => p.fields.filter((f) => f.type !== 'heading')) ?? [],
    [form]
  );

  const answerableFields = useMemo(
    () => form?.pages.flatMap((p) => p.fields.filter((f) => !STRUCTURE_TYPES.has(f.type))) ?? [],
    [form]
  );

  const fieldById = useMemo(() => {
    const map = new Map<string, FormField>();
    for (const page of form?.pages ?? []) {
      for (const field of page.fields) {
        map.set(field.id, field);
      }
    }
    return map;
  }, [form]);

  const cycleReport = useMemo(() => (form ? detectLogicCycles(form) : { hasCycle: false, cycles: [] }), [form]);

  const jumpEdges = useMemo(() => {
    if (!form) return [];
    const fieldToPage = new Map<string, string>();
    for (const p of form.pages) {
      for (const f of p.fields) fieldToPage.set(f.id, p.id);
    }

    const edges: Array<{ fromIdx: number; toIdx: number; label: string; isBackEdge: boolean }> = [];
    for (const r of form.logicRules) {
      if (!r.enabled) continue;
      const fromPid = r.conditions[0] ? fieldToPage.get(r.conditions[0].fieldId) : undefined;
      const fromIdx = form.pages.findIndex((p) => p.id === fromPid);
      if (fromIdx === -1) continue;
      for (const act of r.actions) {
        if (act.type === 'jump_page') {
          const toIdx = form.pages.findIndex((p) => p.id === act.targetId);
          if (toIdx !== -1) {
            edges.push({ fromIdx, toIdx, label: r.name, isBackEdge: toIdx <= fromIdx });
          }
        }
      }
    }
    return edges;
  }, [form]);

  useEffect(() => {
    const container = flowGraphRef.current;
    if (!container) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const nodes = container.querySelectorAll('.flow-node');
        if (nodes.length > 0) {
          gsap.fromTo(
            nodes,
            { opacity: 0, y: 10 },
            {
              opacity: 1,
              y: 0,
              stagger: 0.06,
              duration: 0.4,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }
          );
        }

        const edges = container.querySelectorAll('.flow-edge');
        if (edges.length > 0) {
          gsap.fromTo(
            edges,
            { opacity: 0 },
            {
              opacity: 1,
              stagger: 0.05,
              duration: 0.35,
              delay: 0.12,
              ease: 'power2.out',
              clearProps: 'opacity',
            }
          );
        }
      }, container);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, [form?.id]);

  if (!form) return null;

  const cyclicPageIds = new Set(cycleReport.cycles.flat());

  const addRule = () => {
    const firstFieldId = answerableFields[0]?.id ?? allFields[0]?.id ?? '';
    const secondFieldId = answerableFields[1]?.id ?? allFields.find((f) => f.id !== firstFieldId)?.id ?? firstFieldId;
    const newRule: LogicRule = {
      id: 'rule_' + Math.random().toString(36).slice(2, 8),
      name: `规则 ${form.logicRules.length + 1}`,
      enabled: true,
      combinator: 'AND',
      conditions: [{ id: 'c_' + Date.now(), fieldId: firstFieldId, operator: 'equals', value: '' }],
      actions: [{ id: 'a_' + Date.now(), type: 'show_field', targetId: secondFieldId }],
    };
    mutateForm((prev) => ({ ...prev, logicRules: [...prev.logicRules, newRule] }));
  };

  const updateRule = (ruleId: string, updater: (r: LogicRule) => LogicRule) => {
    mutateForm((prev) => ({
      ...prev,
      logicRules: prev.logicRules.map((r) => (r.id === ruleId ? updater(r) : r)),
    }));
  };

  const deleteRule = (ruleId: string) => {
    mutateForm((prev) => ({
      ...prev,
      logicRules: prev.logicRules.filter((r) => r.id !== ruleId),
    }));
  };

  const nodeWidth = 152;
  const nodeHeight = 62;
  const gapX = 40;
  const svgWidth = Math.max(460, form.pages.length * (nodeWidth + gapX) + 8);

  return (
    <div className="tp-stage-bg flex flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Left: Rules Editor */}
      <div className="flex-1 overflow-y-auto p-6 pb-24 lg:max-w-[58%] lg:pb-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-[-0.01em] text-[#121A2B]">
            <span>条件逻辑编排</span>
            <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/85 px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#2563EB]">
              {form.logicRules.length}
            </span>
          </h2>
          <button
            type="button"
            onClick={addRule}
            disabled={answerableFields.length === 0}
            className="tp-btn-ice inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-35 sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" />
            新建规则
          </button>
        </div>

        {cycleReport.hasCycle && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#FCA5A5]/80 bg-[#FEF2F2]/90 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] backdrop-blur-sm"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              检测到跳页循环
              {cycleReport.cycles[0]?.length
                ? `（${cycleReport.cycles[0]
                    .map((pid) => form.pages.find((p) => p.id === pid)?.title || (devMode ? pid : '未命名页'))
                    .join(' → ')}）`
                : ''}
            </span>
          </div>
        )}

        <div className="space-y-3">
          {form.logicRules.length === 0 && (
            <div className="tp-ceramic-card flex flex-col items-center justify-center rounded-2xl px-6 py-8 text-center">
              <div className="tp-glass mb-4 w-full max-w-xs overflow-hidden rounded-2xl border border-[#BFD3EE]/80 p-1.5">
                <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-[#E7EFFA]">
                  <img
                    src="/brand/frosted/cover-library.webp"
                    alt="条件逻辑画布"
                    className="h-full w-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121A2B]/14 via-transparent to-white/20"
                  />
                </div>
              </div>
              <p className="text-xs font-medium text-[#475569]">暂无规则</p>
            </div>
          )}

          <AnimatePresence initial={false} mode="popLayout">
            {form.logicRules.map((rule) => (
              <motion.div
                key={rule.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
                transition={SPRING_SMOOTH}
                className="tp-ceramic-card rounded-2xl p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#BFD3EE]/60 pb-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <TpSwitch
                      checked={rule.enabled}
                      onCheckedChange={(checked) => updateRule(rule.id, (r) => ({ ...r, enabled: checked }))}
                      ariaLabel={`启用规则 ${rule.name}`}
                    />
                    <input
                      type="text"
                      value={rule.name}
                      onChange={(e) => updateRule(rule.id, (r) => ({ ...r, name: e.target.value }))}
                      className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-[#121A2B] focus:outline-none"
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={rule.combinator}
                      aria-label="条件组合方式"
                      onChange={(e) => updateRule(rule.id, (r) => ({ ...r, combinator: e.target.value as 'AND' | 'OR' }))}
                      className="min-h-11 rounded-lg border border-[#BFD3EE]/80 bg-[#F5F9FF] px-2 text-[11px] font-medium text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-7"
                    >
                      <option value="AND">满足全部</option>
                      <option value="OR">满足任一</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => deleteRule(rule.id)}
                      aria-label="删除规则"
                      className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[#DC2626] transition-colors hover:bg-[#FEF2F2] sm:min-h-7 sm:min-w-7"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {rule.conditions.map((cond, idx) => {
                    const condField = fieldById.get(cond.fieldId);
                    const condOptions =
                      condField && !answerableFields.some((f) => f.id === condField.id)
                        ? [condField, ...answerableFields]
                        : answerableFields;
                    const availableOps = getOperatorsForField(condField, cond.operator);

                    return (
                      <div key={cond.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="inline-flex h-6 w-10 shrink-0 items-center justify-center rounded-md bg-gradient-to-b from-[#1E293B] to-[#0F172A] text-[10px] font-semibold text-white">
                          {idx === 0 ? '当' : rule.combinator === 'AND' ? '且' : '或'}
                        </span>
                        <select
                          value={cond.fieldId}
                          aria-label="条件字段"
                          onChange={(e) => {
                            const nextFieldId = e.target.value;
                            const nextField = fieldById.get(nextFieldId);
                            const nextIsNumeric = nextField !== undefined && NUMERIC_TYPES.has(nextField.type);
                            const opUnsupported =
                              (nextIsNumeric && cond.operator === 'contains') ||
                              (!nextIsNumeric && (cond.operator === 'greater_than' || cond.operator === 'less_than'));
                            const nextOperator: LogicOperator = opUnsupported ? 'equals' : cond.operator;
                            const nextValue =
                              nextField && CHOICE_TYPES.has(nextField.type) && !(nextField.options ?? []).includes(cond.value ?? '')
                                ? ''
                                : cond.value;
                            updateRule(rule.id, (r) => ({
                              ...r,
                              conditions: r.conditions.map((c) =>
                                c.id === cond.id
                                  ? { ...c, fieldId: nextFieldId, operator: nextOperator, value: nextValue }
                                  : c,
                              ),
                            }));
                          }}
                          className="min-h-11 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-8"
                        >
                          {condOptions.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label.trim() || (devMode ? f.id : '未命名字段')}
                            </option>
                          ))}
                        </select>

                        <select
                          value={cond.operator}
                          aria-label="条件运算符"
                          onChange={(e) =>
                            updateRule(rule.id, (r) => ({
                              ...r,
                              conditions: r.conditions.map((c) =>
                                c.id === cond.id ? { ...c, operator: e.target.value as LogicOperator } : c
                              ),
                            }))
                          }
                          className="min-h-11 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-8"
                        >
                          {availableOps.map((op) => (
                            <option key={op.id} value={op.id}>
                              {op.label}
                            </option>
                          ))}
                        </select>

                        {!['is_empty', 'is_not_empty'].includes(cond.operator) && (
                          <FieldValueControl
                            field={condField}
                            value={cond.value ?? ''}
                            placeholder="对比值"
                            ariaLabel="条件对比值"
                            onChange={(value) =>
                              updateRule(rule.id, (r) => ({
                                ...r,
                                conditions: r.conditions.map((c) => (c.id === cond.id ? { ...c, value } : c)),
                              }))
                            }
                          />
                        )}

                        {rule.conditions.length > 1 && (
                          <button
                            type="button"
                            aria-label="删除条件"
                            onClick={() =>
                              updateRule(rule.id, (r) => ({
                                ...r,
                                conditions: r.conditions.filter((c) => c.id !== cond.id),
                              }))
                            }
                            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] sm:min-h-8 sm:min-w-8"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateRule(rule.id, (r) => ({
                        ...r,
                        conditions: [
                          ...r.conditions,
                          {
                            id: 'c_' + Math.random().toString(36).slice(2, 7),
                            fieldId: answerableFields[0]?.id ?? allFields[0]?.id ?? '',
                            operator: 'equals',
                            value: '',
                          } as LogicCondition,
                        ],
                      }))
                    }
                    className="ml-11 inline-flex min-h-11 items-center text-[11px] font-medium text-[#2563EB] underline-offset-2 transition-colors hover:text-[#1D4ED8] hover:underline sm:min-h-6"
                  >
                    + 添加条件
                  </button>
                </div>

                <div className="mt-3 space-y-2 border-t border-[#BFD3EE]/55 pt-3">
                  {rule.actions.map((act) => {
                    const isAnswerableAction = act.type === 'set_value' || act.type === 'require_field';
                    const targetPool = isAnswerableAction ? answerableFields : allFields;
                    const targetField = act.type === 'jump_page' || act.type === 'jump_submit'
                      ? undefined
                      : fieldById.get(act.targetId);
                    const targetOptions =
                      targetField && !targetPool.some((f) => f.id === targetField.id)
                        ? [targetField, ...targetPool]
                        : targetPool;

                    return (
                      <div key={act.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="inline-flex h-6 w-10 shrink-0 items-center justify-center rounded-md border border-[#93C5FD] bg-[#EFF6FF] text-[10px] font-semibold text-[#2563EB]">
                          则
                        </span>
                        <select
                          value={act.type}
                          aria-label="执行动作"
                          onChange={(e) => {
                            const nextType = e.target.value as LogicAction['type'];
                            const nextPool =
                              nextType === 'set_value' || nextType === 'require_field' ? answerableFields : allFields;
                            const keepFieldTarget =
                              nextType !== 'jump_page' &&
                              nextType !== 'jump_submit' &&
                              nextPool.some((f) => f.id === act.targetId);
                            const fallbackTarget =
                              nextType === 'jump_page'
                                ? (form.pages[0]?.id ?? '')
                                : nextType === 'jump_submit'
                                  ? ''
                                  : keepFieldTarget
                                    ? act.targetId
                                    : (nextPool[0]?.id ?? '');
                            updateRule(rule.id, (r) => ({
                              ...r,
                              actions: r.actions.map((a) =>
                                a.id === act.id
                                  ? {
                                      ...a,
                                      type: nextType,
                                      targetId: fallbackTarget,
                                      value: nextType === 'set_value' ? (a.value ?? '') : undefined,
                                    }
                                  : a,
                              ),
                            }));
                          }}
                          className="min-h-11 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-8"
                        >
                          {ACTION_TYPES.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>

                        {act.type !== 'jump_submit' && (
                          <select
                            value={act.targetId}
                            aria-label={act.type === 'jump_page' ? '目标步骤页' : '目标字段'}
                            onChange={(e) => {
                              const nextTargetId = e.target.value;
                              const nextField = act.type === 'set_value' ? fieldById.get(nextTargetId) : undefined;
                              const nextValue =
                                act.type === 'set_value'
                                  ? nextField &&
                                    CHOICE_TYPES.has(nextField.type) &&
                                    !(nextField.options ?? []).includes(act.value ?? '')
                                    ? ''
                                    : (act.value ?? '')
                                  : act.value;
                              updateRule(rule.id, (r) => ({
                                ...r,
                                actions: r.actions.map((a) =>
                                  a.id === act.id ? { ...a, targetId: nextTargetId, value: nextValue } : a,
                                ),
                              }));
                            }}
                            className="min-h-11 min-w-[130px] flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:min-h-8"
                          >
                            {act.type === 'jump_page'
                              ? form.pages.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.title}
                                  </option>
                                ))
                              : targetOptions.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label.trim() || (devMode ? f.id : '未命名字段')}
                                  </option>
                                ))}
                          </select>
                        )}

                        {act.type === 'set_value' && (
                          <FieldValueControl
                            field={targetField}
                            value={act.value ?? ''}
                            placeholder="赋值内容"
                            ariaLabel="自动赋值内容"
                            onChange={(value) =>
                              updateRule(rule.id, (r) => ({
                                ...r,
                                actions: r.actions.map((a) => (a.id === act.id ? { ...a, value } : a)),
                              }))
                            }
                          />
                        )}

                        {rule.actions.length > 1 && (
                          <button
                            type="button"
                            aria-label="删除动作"
                            onClick={() =>
                              updateRule(rule.id, (r) => ({
                                ...r,
                                actions: r.actions.filter((a) => a.id !== act.id),
                              }))
                            }
                            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] sm:min-h-8 sm:min-w-8"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      updateRule(rule.id, (r) => {
                        const usedTargets = new Set(r.actions.map((a) => a.targetId));
                        const nextTarget =
                          allFields.find((f) => !usedTargets.has(f.id))?.id ??
                          allFields[0]?.id ??
                          '';
                        return {
                          ...r,
                          actions: [
                            ...r.actions,
                            {
                              id: 'a_' + Math.random().toString(36).slice(2, 7),
                              type: 'show_field',
                              targetId: nextTarget,
                            },
                          ],
                        };
                      })
                    }
                    className="ml-11 inline-flex min-h-11 items-center text-[11px] font-medium text-[#2563EB] underline-offset-2 transition-colors hover:text-[#1D4ED8] hover:underline sm:min-h-6"
                  >
                    + 添加动作
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Frosted Ice-Blue SVG Flow Graph */}
      <div className="tp-glass flex flex-col border-t border-[#BFD3EE]/70 p-6 pb-24 lg:w-[42%] lg:border-l lg:border-t-0 lg:pb-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[#121A2B]">步骤流转</h3>
          <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF]/80 px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#2563EB]">
            {form.pages.length} 页
          </span>
        </div>

        <div
          ref={flowGraphRef}
          className="studio-grid flex-1 overflow-auto rounded-2xl border border-[#BFD3EE]/80 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
        >
          <svg
            viewBox={`0 0 ${svgWidth} 240`}
            width={svgWidth}
            height={240}
            className="mx-auto h-auto w-full max-w-full"
          >
            <defs>
              <marker id="arrow-seq" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker id="arrow-jump" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#3B82F6" />
              </marker>
              <marker id="arrow-err" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#DC2626" />
              </marker>
              <filter id="tp-node-shadow" x="-10%" y="-10%" width="120%" height="135%">
                <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#1E40AF" floodOpacity="0.1" />
              </filter>
            </defs>

            {form.pages.slice(0, -1).map((p, idx) => {
              const x1 = 24 + idx * (nodeWidth + gapX) + nodeWidth;
              const x2 = 24 + (idx + 1) * (nodeWidth + gapX);
              const y = 110 + nodeHeight / 2;
              return (
                <line
                  key={`seq_${p.id}`}
                  className="flow-edge"
                  x1={x1}
                  y1={y}
                  x2={x2 - 4}
                  y2={y}
                  stroke="#94A3B8"
                  strokeWidth="1.6"
                  markerEnd="url(#arrow-seq)"
                />
              );
            })}

            {jumpEdges.map((e, i) => {
              const x1 = 24 + e.fromIdx * (nodeWidth + gapX) + nodeWidth / 2;
              const x2 = 24 + e.toIdx * (nodeWidth + gapX) + nodeWidth / 2;
              const yStart = 110;
              const arcHeight = 45 + i * 22;
              const midX = (x1 + x2) / 2;
              return (
                <g key={`jmp_${i}`}>
                  <path
                    className="flow-edge"
                    d={`M ${x1} ${yStart} Q ${midX} ${yStart - arcHeight} ${x2} ${yStart - 4}`}
                    fill="none"
                    stroke={e.isBackEdge ? '#DC2626' : '#3B82F6'}
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                    markerEnd={e.isBackEdge ? 'url(#arrow-err)' : 'url(#arrow-jump)'}
                  />
                </g>
              );
            })}

            {form.pages.map((p, idx) => {
              const x = 24 + idx * (nodeWidth + gapX);
              const y = 110;
              const isCyclic = cyclicPageIds.has(p.id);
              return (
                <g key={p.id} transform={`translate(${x}, ${y})`}>
                  <g className="flow-node" filter="url(#tp-node-shadow)">
                    <rect
                      width={nodeWidth}
                      height={nodeHeight}
                      rx="14"
                      fill="rgba(255,255,255,0.95)"
                      stroke={isCyclic ? '#DC2626' : '#93C5FD'}
                      strokeWidth={isCyclic ? '2' : '1.4'}
                    />
                    <text x="14" y="26" fontSize="10" fontWeight="700" fill={isCyclic ? '#DC2626' : '#2563EB'}>
                      STEP {String(idx + 1).padStart(2, '0')}
                    </text>
                    <text x="14" y="46" fontSize="12" fontWeight="600" fill="#121A2B">
                      {p.title.slice(0, 12)}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Copy, Sparkles, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { fieldRegistry } from '../../core/registry.ts';
import { useDevMode } from '../../core/stores/devModeStore.ts';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import type { FieldMeta, FieldType, FieldValidation, FormField, FormSchema } from '../../shared/schema.ts';
import { SegmentedControl, Setting, StudioSheet, SwitchSetting, studioButton, studioInput } from './StudioSheet.tsx';
import { VariableChips, insertAtCursor } from './VariableChips.tsx';

const NUMERIC_RULES = [['min', '最小值'], ['max', '最大值']] as const;
const TEXT_RULES = [['minLength', '最短字符数'], ['maxLength', '最长字符数']] as const;
const CHECKBOX_RULES = [['minSelected', '最少选择'], ['maxSelected', '最多选择']] as const;

const TEXT_TYPES = new Set<FieldType>(['short_text', 'long_text', 'email', 'phone', 'url']);
const CHOICE_TYPES = new Set<FieldType>(['radio', 'checkbox', 'select']);
const STRUCTURAL_TYPES = new Set<FieldType>(['heading', 'paragraph', 'divider', 'hidden']);

const TYPE_FAMILIES: ReadonlyArray<ReadonlyArray<FieldType>> = [
  ['short_text', 'long_text', 'email', 'phone', 'url'],
  ['radio', 'checkbox', 'select'],
  ['rating', 'nps'],
  ['date', 'time'],
];

const RATING_SCALES: ReadonlyArray<readonly [string, string]> = [
  ['3', '3 星'],
  ['5', '5 星'],
  ['7', '7 星'],
  ['10', '10 星'],
];

const FILE_TYPE_PRESETS: ReadonlyArray<{ label: string; value: string }> = [
  { label: '全部', value: '' },
  { label: '文档', value: '.pdf,.doc,.docx' },
  { label: '图片', value: 'image/*' },
  { label: '表格', value: '.xls,.xlsx,.csv' },
];

function updateOptionMap(
  current: Record<string, number> | undefined,
  option: string,
  raw: string,
  opts?: { integer?: boolean; min?: number },
): Record<string, number> | undefined {
  const next: Record<string, number> = { ...(current ?? {}) };
  const trimmed = raw.trim();
  if (trimmed === '') {
    delete next[option];
    return Object.keys(next).length > 0 ? next : undefined;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return current;
  let value = opts?.integer ? Math.trunc(parsed) : parsed;
  if (opts?.min !== undefined && value < opts.min) value = opts.min;
  next[option] = value;
  return next;
}

function ChoiceQuotaScoreSection({
  field,
  onUpdateMeta,
}: {
  field: FormField;
  onUpdateMeta: (patch: Partial<FieldMeta>) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = field.options ?? [];
  const configuredCount = useMemo(() => {
    const keys = new Set<string>([
      ...Object.keys(field.meta?.optionQuotas ?? {}),
      ...Object.keys(field.meta?.optionScores ?? {}),
    ]);
    return options.filter((opt) => keys.has(opt)).length;
  }, [options, field.meta?.optionQuotas, field.meta?.optionScores]);

  if (options.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#BFD3EE]/70 bg-white/65">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-medium text-[#121A2B] transition-colors hover:bg-[#EFF6FF]/60 sm:min-h-9"
      >
        <span className="flex items-center gap-2">
          <span>选项名额与赋分</span>
          {configuredCount > 0 && (
            <span className="rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#1D4ED8]">
              {configuredCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-[#64748B] transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="space-y-2 border-t border-[#BFD3EE]/55 p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_72px_72px] gap-1.5 text-[11px] font-medium text-[#64748B]">
            <span>选项</span>
            <span>名额</span>
            <span>赋分</span>
          </div>
          {options.map((opt, idx) => {
            const disabled = !opt.trim();
            const quota = field.meta?.optionQuotas?.[opt];
            const score = field.meta?.optionScores?.[opt];
            return (
              <div key={`${idx}_${opt}`} className="grid grid-cols-[minmax(0,1fr)_72px_72px] items-center gap-1.5">
                <span className="truncate text-xs text-[#121A2B]" title={opt}>
                  {opt || `选项 ${idx + 1}`}
                </span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  disabled={disabled}
                  placeholder="不限"
                  aria-label={`${opt || `选项 ${idx + 1}`} 名额`}
                  value={quota ?? ''}
                  onChange={(event) =>
                    onUpdateMeta({
                      optionQuotas: updateOptionMap(field.meta?.optionQuotas, opt, event.target.value, {
                        integer: true,
                        min: 0,
                      }),
                    })
                  }
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-xs text-[#121A2B] placeholder:text-[#94A3B8] outline-none transition-colors focus-visible:border-[#2563EB] disabled:opacity-40 sm:min-h-8"
                />
                <input
                  type="number"
                  step="any"
                  disabled={disabled}
                  placeholder="0"
                  aria-label={`${opt || `选项 ${idx + 1}`} 赋分`}
                  value={score ?? ''}
                  onChange={(event) =>
                    onUpdateMeta({
                      optionScores: updateOptionMap(field.meta?.optionScores, opt, event.target.value),
                    })
                  }
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2 text-xs text-[#121A2B] placeholder:text-[#94A3B8] outline-none transition-colors focus-visible:border-[#2563EB] disabled:opacity-40 sm:min-h-8"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PaymentInspectorControls({
  field,
  form,
  devMode,
  onUpdateMeta,
}: {
  field: FormField;
  form: FormSchema;
  devMode: boolean;
  onUpdateMeta: (patch: Partial<FieldMeta>) => void;
}) {
  const initialPrice = field.meta?.price ?? 99;
  const [priceDraft, setPriceDraft] = useState<string>(() => String(initialPrice));
  const lastEmittedRef = useRef<number | undefined>(field.meta?.price);

  useEffect(() => {
    if (!Object.is(field.meta?.price, lastEmittedRef.current)) {
      lastEmittedRef.current = field.meta?.price;
      setPriceDraft(field.meta?.price === undefined ? '99' : String(field.meta.price));
    }
  }, [field.meta?.price]);

  const numericFields = useMemo(
    () =>
      form.pages.flatMap((page) =>
        page.fields.filter((item) => item.id !== field.id && item.type === 'number'),
      ),
    [form, field.id],
  );

  const handlePriceChange = (raw: string) => {
    setPriceDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') return;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed >= 0) {
      lastEmittedRef.current = parsed;
      onUpdateMeta({ price: parsed });
    }
  };

  const handlePriceBlur = () => {
    const trimmed = priceDraft.trim();
    if (trimmed === '') {
      lastEmittedRef.current = 0;
      setPriceDraft('0');
      onUpdateMeta({ price: 0 });
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed >= 0) {
      lastEmittedRef.current = parsed;
      setPriceDraft(String(parsed));
      if (!Object.is(field.meta?.price, parsed)) {
        onUpdateMeta({ price: parsed });
      }
    } else {
      const fallback = field.meta?.price ?? 99;
      lastEmittedRef.current = fallback;
      setPriceDraft(String(fallback));
    }
  };

  const linkedAmount = Boolean(field.meta?.amountFieldId);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-xs font-medium text-amber-800">
        <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
        <span>模拟演示收款</span>
      </div>
      <Setting label="商品 / 服务名称">
        <input
          className={studioInput}
          value={field.meta?.productName ?? ''}
          onChange={(event) => onUpdateMeta({ productName: event.target.value })}
        />
      </Setting>
      <Setting label="金额关联计算字段">
        <select
          className={studioInput}
          value={field.meta?.amountFieldId ?? ''}
          onChange={(event) => onUpdateMeta({ amountFieldId: event.target.value || undefined })}
        >
          <option value="">固定金额</option>
          {numericFields.map((item) => (
            <option key={item.id} value={item.id}>
              {(item.label.trim() || (devMode ? item.id : '未命名字段')) + (item.meta?.calcFormula ? ' (公式)' : '')}
            </option>
          ))}
        </select>
      </Setting>
      <div className="grid grid-cols-2 gap-2">
        <Setting label={linkedAmount ? '默认金额' : '金额'}>
          <input
            className={studioInput}
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            value={priceDraft}
            onChange={(event) => handlePriceChange(event.target.value)}
            onBlur={handlePriceBlur}
          />
        </Setting>
        <Setting label="币种">
          <select
            className={studioInput}
            value={field.meta?.currency ?? 'CNY'}
            onChange={(event) => onUpdateMeta({ currency: event.target.value as FieldMeta['currency'] })}
          >
            {(['CNY', 'USD', 'EUR'] as const).map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </Setting>
      </div>
    </div>
  );
}

function InspectorBody({
  field,
  form,
  devMode,
  onUpdate,
  onUpdateMeta,
  onUpdateValidation,
  onDuplicate,
  onDelete,
  onAiRefine,
}: {
  field: FormField;
  form: FormSchema;
  devMode: boolean;
  onUpdate: (patch: Partial<FormField>) => void;
  onUpdateMeta: (patch: Partial<FieldMeta>) => void;
  onUpdateValidation: (patch: Partial<FieldValidation>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAiRefine: () => void;
}) {
  const labelRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);
  const formulaRef = useRef<HTMLInputElement>(null);

  if (field.type === 'divider') {
    return (
      <div className="space-y-4">
        <span className="inline-flex items-center rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8]">
          {fieldRegistry.get(field.type)?.label ?? '分割线'}
        </span>
        <div className="space-y-1.5">
          <div className="text-sm font-medium text-[#121A2B]">栏宽</div>
          <SegmentedControl
            label="栏宽"
            options={([['full', '全行'], ['half', '半宽']] as const)}
            value={field.width}
            onChange={(width) => onUpdate({ width })}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-[#BFD3EE]/60 pt-4">
          <button type="button" className={studioButton} onClick={onDuplicate}>
            <Copy className="size-4" />复制
          </button>
          <button
            type="button"
            className={studioButton + ' border-[#FECDD3]/80 text-[#BE123C] hover:border-[#FDA4AF] hover:bg-[#FFF1F2]'}
            onClick={onDelete}
          >
            <Trash2 className="size-4" />删除
          </button>
        </div>
      </div>
    );
  }

  const family = TYPE_FAMILIES.find((group) => group.includes(field.type));
  const structural = STRUCTURAL_TYPES.has(field.type);
  const isText = TEXT_TYPES.has(field.type);
  const isChoice = CHOICE_TYPES.has(field.type);
  const supportsPlaceholder = isText || field.type === 'number' || field.type === 'select';
  const supportsValidation = isText || field.type === 'number' || field.type === 'checkbox';

  const convertType = (nextType: FieldType) => {
    if (nextType === field.type) return;
    const patch: Partial<FormField> = { type: nextType };
    if (CHOICE_TYPES.has(nextType) && (!field.options || field.options.length === 0)) {
      patch.options = fieldRegistry.get(nextType)?.defaultField().options ?? ['选项 1', '选项 2'];
    }
    onUpdate(patch);
  };

  const activeAccepted = (field.meta?.acceptedTypes ?? '').trim();

  return (
    <div className="space-y-4">
      {family ? (
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#64748B]">题型转换</div>
          <div role="group" aria-label="切换字段类型" className="flex flex-wrap gap-1.5">
            {family.map((type) => {
              const active = type === field.type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => convertType(type)}
                  className={
                    'inline-flex min-h-11 items-center rounded-xl border px-2.5 text-xs font-medium transition-[transform,background-color,border-color,color] duration-150 active:scale-[0.98] sm:min-h-8 ' +
                    (active
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                      : 'border-[#BFD3EE]/75 bg-white/80 text-[#475569] hover:border-[#93C5FD] hover:bg-white hover:text-[#121A2B]')
                  }
                >
                  {fieldRegistry.get(type)?.label ?? type}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <span className="inline-flex items-center rounded-full border border-[#BFD3EE]/70 bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8]">
          {fieldRegistry.get(field.type)?.label ?? field.type}
        </span>
      )}

      <div className="space-y-2">
        <Setting label="字段标题">
          <input
            ref={labelRef}
            className={studioInput}
            value={field.label}
            onChange={(event) => onUpdate({ label: event.target.value })}
          />
        </Setting>
        <VariableChips
          form={form}
          excludeId={field.id}
          onInsert={(token) => onUpdate({ label: insertAtCursor(labelRef.current, field.label, token) })}
        />
      </div>

      <div className="space-y-2">
        <Setting label="说明">
          <textarea
            ref={descRef}
            rows={2}
            className={studioInput}
            value={field.meta?.description ?? ''}
            onChange={(event) => onUpdateMeta({ description: event.target.value || undefined })}
          />
        </Setting>
        <VariableChips
          form={form}
          excludeId={field.id}
          onInsert={(token) =>
            onUpdateMeta({
              description: insertAtCursor(descRef.current, field.meta?.description ?? '', token) || undefined,
            })
          }
        />
      </div>

      <div className="space-y-1.5">
        <div className="text-sm font-medium text-[#121A2B]">栏宽</div>
        <SegmentedControl
          label="栏宽"
          options={([['full', '全行'], ['half', '半宽']] as const)}
          value={field.width}
          onChange={(width) => onUpdate({ width })}
        />
      </div>

      {!structural && (
        <SwitchSetting label="必填" checked={field.required} onChange={(required) => onUpdate({ required })} />
      )}

      {supportsPlaceholder && (
        <Setting label="占位提示">
          <input
            className={studioInput}
            value={field.placeholder ?? ''}
            onChange={(event) => onUpdate({ placeholder: event.target.value })}
          />
        </Setting>
      )}

      {field.type === 'rating' && (
        <div className="space-y-1.5">
          <div className="text-sm font-medium text-[#121A2B]">最高星级</div>
          <SegmentedControl
            label="最高星级"
            options={RATING_SCALES}
            value={String(field.meta?.maxRating ?? 5)}
            onChange={(value) => onUpdateMeta({ maxRating: Number(value) })}
          />
        </div>
      )}

      {field.type === 'file' && (
        <div className="space-y-3 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
          <Setting label="单文件上限 (MB)">
            <input
              type="number"
              min={1}
              max={10}
              step={1}
              placeholder="5"
              className={studioInput}
              value={field.meta?.maxFileSizeMB ?? ''}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === '') {
                  onUpdateMeta({ maxFileSizeMB: undefined });
                  return;
                }
                const parsed = Math.max(1, Math.min(10, Math.trunc(Number(raw))));
                if (Number.isFinite(parsed)) onUpdateMeta({ maxFileSizeMB: parsed });
              }}
            />
          </Setting>
          <div className="space-y-1.5">
            <Setting label="允许文件类型">
              <input
                className={studioInput + ' font-mono'}
                placeholder=".pdf,image/*"
                value={field.meta?.acceptedTypes ?? ''}
                onChange={(event) => onUpdateMeta({ acceptedTypes: event.target.value || undefined })}
              />
            </Setting>
            <div className="flex flex-wrap gap-1.5">
              {FILE_TYPE_PRESETS.map((preset) => {
                const active = activeAccepted === preset.value;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateMeta({ acceptedTypes: preset.value || undefined })}
                    className={
                      'inline-flex min-h-11 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors sm:min-h-7 ' +
                      (active
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#BFD3EE]/70 bg-white/85 text-[#475569] hover:border-[#93C5FD] hover:text-[#121A2B]')
                    }
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {isChoice && (
        <div className="space-y-2.5">
          {(field.type === 'radio' || field.type === 'checkbox') && (
            <SwitchSetting
              label="允许填写「其他」"
              checked={Boolean(field.meta?.allowOther)}
              onChange={(allowOther) => onUpdateMeta({ allowOther: allowOther || undefined })}
            />
          )}
          <ChoiceQuotaScoreSection field={field} onUpdateMeta={onUpdateMeta} />
        </div>
      )}

      {supportsValidation && (
        <fieldset className="space-y-2.5 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
          <legend className="px-1 text-sm font-medium text-[#121A2B]">验证</legend>
          <div className="grid grid-cols-2 gap-2">
            {(field.type === 'number'
              ? NUMERIC_RULES
              : field.type === 'checkbox'
                ? CHECKBOX_RULES
                : TEXT_RULES
            ).map(([key, label]) => (
              <Setting key={key} label={label}>
                <input
                  type="number"
                  step={field.type === 'number' ? 'any' : 1}
                  min={field.type === 'number' ? undefined : 0}
                  className={studioInput}
                  value={field.validation?.[key] ?? ''}
                  onChange={(event) =>
                    onUpdateValidation({
                      [key]: event.target.value === '' ? undefined : Number(event.target.value),
                    })
                  }
                />
              </Setting>
            ))}
          </div>
          {devMode && isText && (
            <Setting label="正则表达式">
              <input
                className={studioInput + ' font-mono'}
                value={field.validation?.pattern ?? ''}
                onChange={(event) => onUpdateValidation({ pattern: event.target.value || undefined })}
              />
            </Setting>
          )}
          <Setting label="自定义错误提示">
            <input
              className={studioInput}
              value={field.validation?.message ?? ''}
              onChange={(event) => onUpdateValidation({ message: event.target.value || undefined })}
            />
          </Setting>
        </fieldset>
      )}

      {field.type === 'number' && (
        <div className="space-y-2 rounded-xl border border-[#BFD3EE]/70 bg-white/60 p-3">
          <Setting label="计算公式">
            <input
              ref={formulaRef}
              className={studioInput + ' font-mono'}
              placeholder="{qty} * 99"
              value={field.meta?.calcFormula ?? ''}
              onChange={(event) => onUpdateMeta({ calcFormula: event.target.value || undefined })}
            />
          </Setting>
          <VariableChips
            form={form}
            excludeId={field.id}
            syntax="formula"
            onInsert={(token) =>
              onUpdateMeta({
                calcFormula: insertAtCursor(formulaRef.current, field.meta?.calcFormula ?? '', token) || undefined,
              })
            }
          />
        </div>
      )}

      {devMode && (!structural || field.type === 'hidden') && (
        <Setting label="URL 预填参数">
          <input
            className={studioInput + ' font-mono'}
            placeholder={field.id}
            value={field.meta?.prefillKey ?? ''}
            onChange={(event) => onUpdateMeta({ prefillKey: event.target.value || undefined })}
          />
        </Setting>
      )}

      {field.type === 'heading' && (
        <Setting label="副标题">
          <input
            className={studioInput}
            value={field.meta?.subtitle ?? ''}
            onChange={(event) => onUpdateMeta({ subtitle: event.target.value })}
          />
        </Setting>
      )}

      {field.type === 'consent' && (
        <>
          <Setting label="同意书文案">
            <textarea
              className={studioInput}
              rows={3}
              value={field.meta?.consentText ?? ''}
              onChange={(event) => onUpdateMeta({ consentText: event.target.value })}
            />
          </Setting>
          <Setting label="条款版本">
            <input
              className={studioInput}
              value={field.meta?.policyVersion ?? 'v1.0'}
              onChange={(event) => onUpdateMeta({ policyVersion: event.target.value })}
            />
          </Setting>
        </>
      )}

      {field.type === 'payment' && (
        <PaymentInspectorControls field={field} form={form} devMode={devMode} onUpdateMeta={onUpdateMeta} />
      )}

      <div className="flex flex-wrap gap-2 border-t border-[#BFD3EE]/60 pt-4">
        <button type="button" className={studioButton} onClick={onDuplicate}>
          <Copy className="size-4" />复制
        </button>
        <button
          type="button"
          className={studioButton + ' border-[#FECDD3]/80 text-[#BE123C] hover:border-[#FDA4AF] hover:bg-[#FFF1F2]'}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />删除
        </button>
        <button
          type="button"
          className="tp-btn-ice inline-flex min-h-11 grow items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium sm:min-h-9"
          onClick={onAiRefine}
        >
          <Sparkles className="size-4" />用 AI 优化此题
        </button>
      </div>
    </div>
  );
}

export function ContextualInspectorDrawer() {
  const devMode = useDevMode();
  const {
    form,
    selectedPageId,
    selectedFieldId,
    inspectorOpen,
    closeInspector,
    setAiOpen,
    updateField,
    deleteField,
    duplicateField,
  } = useStudioStore(
    useShallow((s) => ({
      form: s.form,
      selectedPageId: s.selectedPageId,
      selectedFieldId: s.selectedFieldId,
      inspectorOpen: s.inspectorOpen,
      closeInspector: s.closeInspector,
      setAiOpen: s.setAiOpen,
      updateField: s.updateField,
      deleteField: s.deleteField,
      duplicateField: s.duplicateField,
    }))
  );
  const field = form?.pages
    .find((page) => page.id === selectedPageId)
    ?.fields.find((item) => item.id === selectedFieldId);

  function update(patch: Partial<FormField>) {
    if (field) updateField(field.id, patch);
  }
  function updateMeta(patch: Partial<FieldMeta>) {
    update({ meta: { ...field?.meta, ...patch } });
  }
  function updateValidation(patch: Partial<FieldValidation>) {
    update({ validation: { ...field?.validation, ...patch } });
  }

  return (
    <StudioSheet title="字段设置" open={Boolean(inspectorOpen && field)} onClose={closeInspector}>
      {field && form && (
        <InspectorBody
          key={field.id}
          field={field}
          form={form}
          devMode={devMode}
          onUpdate={update}
          onUpdateMeta={updateMeta}
          onUpdateValidation={updateValidation}
          onDuplicate={() => duplicateField(field.id)}
          onDelete={() => deleteField(field.id)}
          onAiRefine={() => {
            closeInspector();
            setAiOpen(true, field.id);
          }}
        />
      )}
    </StudioSheet>
  );
}

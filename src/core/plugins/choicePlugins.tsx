import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Star, X } from 'lucide-react';
import type { BuilderPluginProps, FieldPlugin, RendererPluginProps } from '../registry.ts';
import { getRadiusClass } from '../registry.ts';
import type { FormField } from '../../shared/schema.ts';
import { SPRING_SNAPPY, isDarkHex } from '../../components/ui/motion.ts';

type ChoiceRendererProps = RendererPluginProps & {
  optionCounts?: Record<string, number>;
};

const OTHER_LABEL = '其他';
const OTHER_PREFIX = '其他：';

function extractOtherText(raw: string): string {
  if (raw === OTHER_LABEL) return '';
  if (raw.startsWith(OTHER_PREFIX)) return raw.slice(OTHER_PREFIX.length);
  return raw;
}

function encodeOtherValue(text: string): string {
  return text.length > 0 ? `${OTHER_PREFIX}${text}` : OTHER_LABEL;
}

function getQuotaInfo(field: FormField, option: string, optionCounts?: Record<string, number>) {
  const quota = field.meta?.optionQuotas?.[option];
  if (typeof quota !== 'number' || !Number.isFinite(quota) || quota < 0) return null;
  const used = Math.max(0, Number(optionCounts?.[option] ?? 0));
  const remaining = Math.max(0, quota - used);
  return { quota, remaining, soldOut: remaining === 0 };
}

function OptionsBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  const options = field.options ?? ['选项 1', '选项 2'];

  const updateOption = (idx: number, val: string) => {
    const next = [...options];
    next[idx] = val;
    onUpdateField({ options: next });
  };

  const addOption = () => {
    onUpdateField({ options: [...options, `选项 ${options.length + 1}`] });
  };

  const removeOption = (idx: number) => {
    if (options.length <= 1) return;
    onUpdateField({ options: options.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
      {options.map((opt, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#D4D4D8] text-[10px] text-[#71717A]">
            {field.type === 'checkbox' ? '□' : field.type === 'select' ? idx + 1 : '○'}
          </span>
          <input
            type="text"
            value={opt}
            onChange={(e) => updateOption(idx, e.target.value)}
            aria-label={`选项 ${idx + 1}`}
            className="flex-1 rounded border border-transparent bg-[#FAFAFA] px-2.5 py-1.5 text-sm text-[#09090B] focus:border-[#0A0A0A] focus:bg-white focus:outline-none"
          />
          {options.length > 1 && (
            <button
              type="button"
              onClick={() => removeOption(idx)}
              aria-label={`删除选项 ${opt}`}
              className="rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={addOption}
        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#09090B] hover:bg-[#F4F4F5]"
      >
        <Plus className="h-3.5 w-3.5" />
        添加选项
      </button>
    </div>
  );
}

function ChoiceRendererView({
  field,
  value,
  error,
  required,
  theme,
  showKeyHints,
  optionCounts,
  onChange,
  onBlur,
}: ChoiceRendererProps) {
  const options = field.options ?? [];
  const allowOther = Boolean(field.meta?.allowOther);
  const radius = getRadiusClass(theme.borderRadius);
  const darkSurface = isDarkHex(theme.surfaceColor);
  const baseBorder = error
    ? '#DC2626'
    : darkSurface
      ? 'rgba(147,197,253,0.22)'
      : 'rgba(191,211,238,0.85)';
  const inputStyle = { accentColor: theme.accentColor, colorScheme: darkSurface ? 'dark' : 'light' };
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const otherInputRef = useRef<HTMLInputElement | null>(null);
  const [otherDraft, setOtherDraft] = useState('');
  const [domOptionCounts, setDomOptionCounts] = useState<Record<string, number> | undefined>(undefined);

  const hasQuotas = Boolean(field.meta?.optionQuotas && Object.keys(field.meta.optionQuotas).length > 0);
  useEffect(() => {
    if (optionCounts !== undefined || !hasQuotas) return;
    const node = containerRef.current ?? selectRef.current;
    const host = node?.closest('[data-option-counts]');
    const read = () => {
      const raw = host?.getAttribute('data-option-counts');
      if (!raw) {
        setDomOptionCounts(undefined);
        return;
      }
      try {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') setDomOptionCounts(parsed);
      } catch {
        // ignore malformed dataset attribute
      }
    };
    read();
    if (!host || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(read);
    mo.observe(host, { attributes: true, attributeFilter: ['data-option-counts'] });
    return () => mo.disconnect();
  }, [optionCounts, hasQuotas, field.id]);

  const effectiveOptionCounts = optionCounts ?? domOptionCounts;

  const keyHint = (index: number) =>
    showKeyHints &&
    index < 26 && (
      <kbd
        aria-hidden="true"
        className={`ml-auto hidden size-5 shrink-0 place-items-center rounded border font-mono text-[10px] md:inline-grid ${
          darkSurface ? 'border-white/25' : 'border-black/15'
        }`}
      >
        {String.fromCharCode(65 + index)}
      </kbd>
    );

  const renderQuotaBadge = (opt: string) => {
    const info = getQuotaInfo(field, opt, effectiveOptionCounts);
    if (!info) return null;
    return (
      <span
        className={`ml-auto shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
          info.soldOut
            ? darkSurface
              ? 'bg-red-500/20 text-red-300'
              : 'bg-[#FEE2E2] text-[#B91C1C]'
            : darkSurface
              ? 'bg-white/10 text-slate-300'
              : 'bg-[#EFF6FF] text-[#1D4ED8]'
        }`}
      >
        {info.soldOut ? '已满' : `剩 ${info.remaining}`}
      </span>
    );
  };

  if (field.type === 'select') {
    const current = String(value ?? '');
    return (
      <select
        ref={selectRef}
        id={`field_${field.id}`}
        value={current}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `err_${field.id}` : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        style={{
          color: theme.textColor,
          backgroundColor: theme.surfaceColor,
          colorScheme: inputStyle.colorScheme,
        }}
        className={`min-h-[44px] w-full border px-3 py-2 text-base sm:text-sm transition-colors focus:outline-none ${
          error
            ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-3 focus:ring-[#DC2626]/15'
            : darkSurface
              ? 'border-white/25 focus:border-[#60A5FA]'
              : 'border-[#BFD3EE]/85 focus:border-[#2563EB] focus:ring-3 focus:ring-[#3B82F6]/15'
        } ${radius}`}
      >
        <option value="">{field.placeholder?.trim() || '请选择...'}</option>
        {options.map((opt, idx) => {
          const info = getQuotaInfo(field, opt, effectiveOptionCounts);
          const disabled = Boolean(info?.soldOut && current !== opt);
          const suffix = info ? (info.soldOut ? '（已满）' : `（剩 ${info.remaining}）`) : '';
          return (
            <option key={idx} value={opt} disabled={disabled}>
              {opt}
              {suffix}
            </option>
          );
        })}
      </select>
    );
  }

  if (field.type === 'checkbox') {
    const selected = Array.isArray(value) ? value.map(String) : [];
    const customEntry = allowOther ? selected.find((item) => !options.includes(item)) : undefined;
    const otherChecked = customEntry !== undefined;
    const otherText = customEntry !== undefined ? extractOtherText(customEntry) : otherDraft;

    const toggle = (opt: string) => {
      if (selected.includes(opt)) {
        onChange(selected.filter((x) => x !== opt));
      } else {
        onChange([...selected, opt]);
      }
    };

    const toggleOther = () => {
      if (otherChecked) {
        onChange(selected.filter((item) => options.includes(item)));
      } else {
        onChange([...selected, encodeOtherValue(otherDraft)]);
        requestAnimationFrame(() => otherInputRef.current?.focus());
      }
    };

    const updateOtherText = (nextText: string) => {
      setOtherDraft(nextText);
      const presets = selected.filter((item) => options.includes(item));
      onChange([...presets, encodeOtherValue(nextText)]);
    };

    return (
      <div
        ref={containerRef}
        className="space-y-2"
        role="group"
        aria-labelledby={`label_${field.id}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `err_${field.id}` : undefined}
      >
        {options.map((opt, idx) => {
          const checked = selected.includes(opt);
          const quota = getQuotaInfo(field, opt, effectiveOptionCounts);
          const disabled = Boolean(quota?.soldOut && !checked);
          const hasHint = Boolean(showKeyHints && idx < 26);
          return (
            <motion.label
              key={idx}
              whileTap={disabled ? undefined : { scale: 0.992 }}
              transition={{ duration: 0.1 }}
              style={{
                borderColor: checked ? theme.accentColor : baseBorder,
                backgroundColor: checked ? `${theme.accentColor}0A` : theme.surfaceColor,
              }}
              className={`flex min-h-[44px] items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors ${
                disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              } ${radius}`}
            >
              <input
                id={idx === 0 ? `field_${field.id}` : undefined}
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={() => !disabled && toggle(opt)}
                onBlur={onBlur}
                style={inputStyle}
                className="h-4 w-4 shrink-0"
              />
              <span className="min-w-0 break-words">{opt}</span>
              {renderQuotaBadge(opt)}
              {hasHint && (
                <kbd
                  aria-hidden="true"
                  className={`${quota ? 'ml-1.5' : 'ml-auto'} hidden size-5 shrink-0 place-items-center rounded border font-mono text-[10px] md:inline-grid ${
                    darkSurface ? 'border-white/25' : 'border-black/15'
                  }`}
                >
                  {String.fromCharCode(65 + idx)}
                </kbd>
              )}
            </motion.label>
          );
        })}

        {allowOther && (
          <div
            style={{
              borderColor: otherChecked ? theme.accentColor : baseBorder,
              backgroundColor: otherChecked ? `${theme.accentColor}0A` : theme.surfaceColor,
            }}
            className={`border px-3.5 py-2.5 text-sm transition-colors ${radius}`}
          >
            <label className="flex min-h-[24px] cursor-pointer items-center gap-3">
              <input
                id={options.length === 0 ? `field_${field.id}` : undefined}
                type="checkbox"
                checked={otherChecked}
                onChange={toggleOther}
                onBlur={onBlur}
                style={inputStyle}
                className="h-4 w-4 shrink-0"
              />
              <span>{OTHER_LABEL}</span>
            </label>
            {otherChecked && (
              <input
                ref={otherInputRef}
                type="text"
                value={otherText}
                onChange={(e) => updateOtherText(e.target.value)}
                onBlur={onBlur}
                placeholder="请填写其他内容..."
                aria-label={`${field.label} 其他内容`}
                style={{ color: theme.textColor }}
                className={`mt-2 min-h-[38px] w-full rounded-lg border bg-transparent px-3 py-1.5 text-base sm:text-sm focus:outline-none ${
                  darkSurface
                    ? 'border-white/20 focus:border-[#60A5FA]'
                    : 'border-[#BFD3EE] focus:border-[#2563EB]'
                }`}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  // Radio
  const strVal = typeof value === 'string' ? value : value == null ? '' : String(value);
  const otherSelected = allowOther && strVal.length > 0 && !options.includes(strVal);
  const otherText = otherSelected ? extractOtherText(strVal) : otherDraft;

  const selectOther = () => {
    onChange(encodeOtherValue(otherDraft));
    requestAnimationFrame(() => otherInputRef.current?.focus());
  };

  return (
    <div
      ref={containerRef}
      className="space-y-2"
      role="radiogroup"
      aria-labelledby={`label_${field.id}`}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
    >
      {options.map((opt, idx) => {
        const checked = strVal === opt;
        const quota = getQuotaInfo(field, opt, optionCounts);
        const disabled = Boolean(quota?.soldOut && !checked);
        return (
          <motion.label
            key={idx}
            whileTap={disabled ? undefined : { scale: 0.992 }}
            transition={{ duration: 0.1 }}
            style={{
              borderColor: checked ? theme.accentColor : baseBorder,
              backgroundColor: checked ? `${theme.accentColor}0D` : theme.surfaceColor,
            }}
            className={`flex min-h-[44px] items-center gap-3 border px-3.5 py-2.5 text-sm transition-colors ${
              disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            } ${radius}`}
          >
            <input
              id={idx === 0 ? `field_${field.id}` : undefined}
              type="radio"
              name={`radio_${field.id}`}
              checked={checked}
              disabled={disabled}
              onClick={() => {
                if (!required && checked) onChange('');
              }}
              onChange={() => !disabled && onChange(opt)}
              onBlur={onBlur}
              style={inputStyle}
              className="h-4 w-4 shrink-0"
            />
            <span className="min-w-0 break-words">{opt}</span>
            {quota ? renderQuotaBadge(opt) : null}
            {quota && showKeyHints && idx < 26 ? (
              <kbd
                aria-hidden="true"
                className={`ml-1.5 hidden size-5 shrink-0 place-items-center rounded border font-mono text-[10px] md:inline-grid ${
                  darkSurface ? 'border-white/25' : 'border-black/15'
                }`}
              >
                {String.fromCharCode(65 + idx)}
              </kbd>
            ) : (
              keyHint(idx)
            )}
          </motion.label>
        );
      })}

      {allowOther && (
        <div
          style={{
            borderColor: otherSelected ? theme.accentColor : baseBorder,
            backgroundColor: otherSelected ? `${theme.accentColor}0D` : theme.surfaceColor,
          }}
          className={`border px-3.5 py-2.5 text-sm transition-colors ${radius}`}
        >
          <label className="flex min-h-[24px] cursor-pointer items-center gap-3">
            <input
              id={options.length === 0 ? `field_${field.id}` : undefined}
              type="radio"
              name={`radio_${field.id}`}
              checked={otherSelected}
              onClick={() => {
                if (!required && otherSelected) onChange('');
              }}
              onChange={selectOther}
              onBlur={onBlur}
              style={inputStyle}
              className="h-4 w-4 shrink-0"
            />
            <span>{OTHER_LABEL}</span>
          </label>
          {otherSelected && (
            <input
              ref={otherInputRef}
              type="text"
              value={otherText}
              onChange={(e) => {
                setOtherDraft(e.target.value);
                onChange(encodeOtherValue(e.target.value));
              }}
              onBlur={onBlur}
              placeholder="请填写其他内容..."
              aria-label={`${field.label} 其他内容`}
              style={{ color: theme.textColor }}
              className={`mt-2 min-h-[38px] w-full rounded-lg border bg-transparent px-3 py-1.5 text-base sm:text-sm focus:outline-none ${
                darkSurface
                  ? 'border-white/20 focus:border-[#60A5FA]'
                  : 'border-[#BFD3EE] focus:border-[#2563EB]'
              }`}
            />
          )}
        </div>
      )}
    </div>
  );
}

function RatingBuilderView({ field }: BuilderPluginProps) {
  const max = field.meta?.maxRating ?? 5;
  return (
    <div className="flex flex-wrap items-center gap-1.5 py-1">
      {Array.from({ length: max }).map((_, idx) => (
        <Star key={idx} className="h-5 w-5 text-[#CBD5E1]" />
      ))}
    </div>
  );
}

function RatingRendererView({ field, value, error, required, theme, onChange }: RendererPluginProps) {
  const max = field.meta?.maxRating ?? 5;
  const current = Number(value ?? 0);
  const darkSurface = isDarkHex(theme.surfaceColor);
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="radiogroup"
      aria-label={field.label}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
    >
      {Array.from({ length: max }).map((_, idx) => {
        const score = idx + 1;
        const active = score <= current;
        return (
          <motion.button
            key={score}
            id={score === 1 ? `field_${field.id}` : undefined}
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={SPRING_SNAPPY}
            onClick={() => onChange(!required && current === score ? undefined : score)}
            aria-label={`${score} 星`}
            aria-pressed={active}
            className="flex h-11 w-11 items-center justify-center rounded-lg border transition-colors hover:border-[#3B82F6]/60"
            style={{
              borderColor: active
                ? theme.accentColor
                : error
                  ? '#DC2626'
                  : darkSurface
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(191,211,238,0.85)',
              backgroundColor: active ? `${theme.accentColor}12` : theme.surfaceColor,
            }}
          >
            <Star
              className="h-5 w-5"
              style={{
                color: active ? theme.accentColor : '#A1A1AA',
                fill: active ? theme.accentColor : 'transparent',
              }}
            />
          </motion.button>
        );
      })}
    </div>
  );
}

function NpsBuilderView() {
  return (
    <div className="space-y-1.5 py-1">
      <div className="grid grid-cols-11 gap-1">
        {Array.from({ length: 11 }, (_, score) => (
          <div
            key={score}
            className="flex h-7 items-center justify-center rounded border border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[11px] tabular-nums text-[#71717A]"
          >
            {score}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-[#71717A]">
        <span>不可能</span>
        <span>非常愿意</span>
      </div>
    </div>
  );
}

function NpsRendererView({ field, value, error, required, theme, onChange }: RendererPluginProps) {
  const darkSurface = isDarkHex(theme.surfaceColor);
  const hasValue = value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value));
  const current = hasValue ? Number(value) : null;
  const radius = getRadiusClass(theme.borderRadius);
  const textOnAccent = isDarkHex(theme.accentColor) ? '#FFFFFF' : '#121A2B';

  return (
    <div className="space-y-2">
      <div
        className="grid grid-cols-6 gap-1.5 sm:grid-cols-11"
        role="radiogroup"
        aria-label={field.label}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `err_${field.id}` : undefined}
      >
        {Array.from({ length: 11 }, (_, score) => {
          const selected = current === score;
          return (
            <motion.button
              key={score}
              id={score === 0 ? `field_${field.id}` : undefined}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${score} 分`}
              whileTap={{ scale: 0.92 }}
              transition={SPRING_SNAPPY}
              onClick={() => onChange(!required && selected ? undefined : score)}
              style={{
                borderColor: selected
                  ? theme.accentColor
                  : error
                    ? '#DC2626'
                    : darkSurface
                      ? 'rgba(147,197,253,0.22)'
                      : 'rgba(191,211,238,0.85)',
                backgroundColor: selected ? theme.accentColor : theme.surfaceColor,
                color: selected ? textOnAccent : theme.textColor,
              }}
              className={`flex min-h-[44px] items-center justify-center border font-mono text-sm font-semibold tabular-nums transition-colors hover:border-[#3B82F6] ${radius}`}
            >
              {score}
            </motion.button>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs opacity-65">
        <span>0 · 不可能</span>
        <span>10 · 非常愿意</span>
      </div>
    </div>
  );
}

export const radioPlugin: FieldPlugin = {
  type: 'radio',
  label: '单项选择',
  category: 'choice',
  iconName: 'CircleDot',
  defaultField: () => ({ type: 'radio', label: '单项选择', required: false, width: 'full', options: ['选项 A', '选项 B', '选项 C'] }),
  BuilderView: OptionsBuilderView,
  RendererView: ChoiceRendererView,
  validate: (val, field, req) => {
    const str = typeof val === 'string' ? val.trim() : '';
    if (req && !str) return `请选择「${field.label}」`;
    if (field.meta?.allowOther && !field.options?.includes(OTHER_LABEL) && str === OTHER_LABEL) {
      return field.validation?.message?.trim() || '请补充填写「其他」项内容';
    }
    return null;
  },
  serializeForExport: (val) => (val ? String(val) : ''),
};

export const checkboxPlugin: FieldPlugin = {
  type: 'checkbox',
  label: '多项选择',
  category: 'choice',
  iconName: 'CheckSquare',
  defaultField: () => ({ type: 'checkbox', label: '多项选择', required: false, width: 'full', options: ['选项 1', '选项 2', '选项 3'] }),
  BuilderView: OptionsBuilderView,
  RendererView: ChoiceRendererView,
  validate: (val, field, req) => {
    const selected = Array.isArray(val)
      ? val.map(String).filter((item) => item.trim().length > 0)
      : [];
    const customMsg = field.validation?.message?.trim() || undefined;
    if (req && selected.length === 0) return `请至少选择一项「${field.label}」`;
    if (selected.length === 0) return null;
    if (field.meta?.allowOther && !field.options?.includes(OTHER_LABEL) && selected.includes(OTHER_LABEL)) {
      return customMsg ?? '请补充填写「其他」项内容';
    }
    if (field.validation?.minSelected !== undefined && selected.length < field.validation.minSelected) {
      return customMsg ?? `请至少选择 ${field.validation.minSelected} 项`;
    }
    if (field.validation?.maxSelected !== undefined && selected.length > field.validation.maxSelected) {
      return customMsg ?? `最多只能选择 ${field.validation.maxSelected} 项`;
    }
    return null;
  },
  serializeForExport: (val) => (Array.isArray(val) ? val.join(' | ') : ''),
};

export const selectPlugin: FieldPlugin = {
  type: 'select',
  label: '下拉菜单',
  category: 'choice',
  iconName: 'ChevronDownSquare',
  defaultField: () => ({ type: 'select', label: '下拉选择', placeholder: '请选择...', required: false, width: 'full', options: ['选项一', '选项二'] }),
  BuilderView: OptionsBuilderView,
  RendererView: ChoiceRendererView,
  validate: (val, field, req) => (req && !val ? `请选择「${field.label}」` : null),
  serializeForExport: (val) => (val ? String(val) : ''),
};

export const ratingPlugin: FieldPlugin = {
  type: 'rating',
  label: '星级评分',
  category: 'choice',
  iconName: 'Star',
  defaultField: () => ({ type: 'rating', label: '满意度评分', required: false, width: 'full', meta: { maxRating: 5 } }),
  BuilderView: RatingBuilderView,
  RendererView: RatingRendererView,
  validate: (val, field, req) => (req && (!val || Number(val) < 1) ? `请完成「${field.label}」` : null),
  serializeForExport: (val) => (val ? String(val) : ''),
};

export const npsPlugin: FieldPlugin = {
  type: 'nps',
  label: 'NPS 推荐度',
  category: 'choice',
  iconName: 'Gauge',
  defaultField: () => ({ type: 'nps', label: '您向朋友或同事推荐我们的意愿有多大？', required: false, width: 'full' }),
  BuilderView: NpsBuilderView,
  RendererView: NpsRendererView,
  validate: (val, field, req) => {
    const empty = val === undefined || val === null || val === '';
    if (req && empty) return `请完成「${field.label}」`;
    if (empty) return null;
    const num = Number(val);
    if (!Number.isInteger(num) || num < 0 || num > 10) {
      return field.validation?.message?.trim() || '请选择 0 到 10 之间的分值';
    }
    return null;
  },
  serializeForExport: (val) => (val === undefined || val === null || val === '' ? '' : String(val)),
};

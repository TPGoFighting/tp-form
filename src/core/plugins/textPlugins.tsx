import React, { useEffect, useRef, useState } from 'react';
import type { BuilderPluginProps, FieldPlugin, RendererPluginProps } from '../registry.ts';
import { getRadiusClass } from '../registry.ts';
import type { FormField } from '../../shared/schema.ts';
import { isDarkHex } from '../../components/ui/motion.ts';

function TextBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  return (
    <input
      type="text"
      value={field.placeholder ?? ''}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onUpdateField({ placeholder: e.target.value })}
      placeholder="输入占位提示文本..."
      aria-label={`${field.label} 占位符编辑`}
      className="h-9 w-full rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3 text-sm text-[#52525B] placeholder:text-[#A1A1AA] focus:border-[#0A0A0A] focus:bg-white focus:outline-none"
    />
  );
}

function LongTextBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  return (
    <textarea
      rows={2}
      value={field.placeholder ?? ''}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onUpdateField({ placeholder: e.target.value })}
      placeholder="输入多行文本占位提示..."
      aria-label={`${field.label} 占位符编辑`}
      className="w-full resize-none rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-sm text-[#52525B] placeholder:text-[#A1A1AA] focus:border-[#0A0A0A] focus:bg-white focus:outline-none"
    />
  );
}

const INTERMEDIATE_NUMBER_RE = /^[+-]?$|^[+-]?\.$|^[+-]?\d+\.$|^[+-]?\d+\.\d*0+$/;
const COMPLETE_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

function NumberInputView({
  field,
  value,
  error,
  required,
  theme,
  borderClass,
  radius,
  onChange,
  onBlur,
}: RendererPluginProps & { borderClass: string; radius: string }) {
  const formatVal = (v: unknown) => (v === undefined || v === null ? '' : String(v));
  const [draft, setDraft] = useState<string>(() => formatVal(value));
  const lastEmittedRef = useRef<unknown>(value);

  useEffect(() => {
    if (!Object.is(value, lastEmittedRef.current)) {
      lastEmittedRef.current = value;
      setDraft(formatVal(value));
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      lastEmittedRef.current = '';
      onChange('');
      return;
    }
    if (INTERMEDIATE_NUMBER_RE.test(trimmed)) {
      if (COMPLETE_NUMBER_RE.test(trimmed)) {
        const parsed = Number(trimmed);
        if (Number.isFinite(parsed)) {
          lastEmittedRef.current = parsed;
          onChange(parsed);
        }
      }
      return;
    }
    if (COMPLETE_NUMBER_RE.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        lastEmittedRef.current = parsed;
        onChange(parsed);
        return;
      }
    }
    lastEmittedRef.current = raw;
    onChange(raw);
  };

  const handleBlur = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft('');
      if (lastEmittedRef.current !== '') {
        lastEmittedRef.current = '';
        onChange('');
      }
    } else if (COMPLETE_NUMBER_RE.test(trimmed) && Number.isFinite(Number(trimmed))) {
      const parsed = Number(trimmed);
      setDraft(String(parsed));
      if (!Object.is(lastEmittedRef.current, parsed)) {
        lastEmittedRef.current = parsed;
        onChange(parsed);
      }
    } else if (INTERMEDIATE_NUMBER_RE.test(trimmed)) {
      lastEmittedRef.current = trimmed;
      onChange(trimmed);
    }
    onBlur?.();
  };

  return (
    <input
      id={`field_${field.id}`}
      type="text"
      inputMode="decimal"
      required={required}
      value={draft}
      placeholder={field.placeholder}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
      onChange={handleChange}
      onBlur={handleBlur}
      style={{
        color: theme.textColor,
        backgroundColor: theme.surfaceColor,
      }}
      className={`min-h-[44px] w-full border px-3.5 py-2 text-base sm:text-sm transition-colors focus:outline-none ${borderClass} ${radius}`}
    />
  );
}

function TextRendererView(props: RendererPluginProps) {
  const { field, value, computedValue, error, required, theme, onChange, onBlur } = props;
  const radius = getRadiusClass(theme.borderRadius);
  const darkSurface = isDarkHex(theme.surfaceColor);
  const displayVal = computedValue !== undefined ? String(computedValue) : String(value ?? '');
  const isComputed = Boolean(field.meta?.calcFormula);
  const borderClass = error
    ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-3 focus:ring-[#DC2626]/15'
    : darkSurface
      ? 'border-white/20 focus:border-[#60A5FA] focus:ring-3 focus:ring-[#60A5FA]/15'
      : 'border-[#BFD3EE]/85 focus:border-[#2563EB] focus:ring-3 focus:ring-[#3B82F6]/15';

  if (field.type === 'long_text') {
    return (
      <textarea
        id={`field_${field.id}`}
        rows={3}
        required={required}
        value={displayVal}
        placeholder={field.placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `err_${field.id}` : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        style={{
          color: theme.textColor,
          backgroundColor: theme.surfaceColor,
        }}
        className={`min-h-[44px] w-full border px-3.5 py-2.5 text-base sm:text-sm transition-colors focus:outline-none ${borderClass} ${radius}`}
      />
    );
  }

  if (field.type === 'number' && !isComputed) {
    return <NumberInputView {...props} borderClass={borderClass} radius={radius} />;
  }

  const inputType =
    field.type === 'email'
      ? 'email'
      : field.type === 'phone'
        ? 'tel'
        : field.type === 'url'
          ? 'url'
          : field.type === 'number'
            ? 'text'
            : 'text';
  const inputMode =
    field.type === 'email'
      ? 'email'
      : field.type === 'phone'
        ? 'tel'
        : field.type === 'url'
          ? 'url'
          : field.type === 'number'
            ? 'decimal'
            : 'text';

  return (
    <input
      id={`field_${field.id}`}
      type={inputType}
      inputMode={inputMode}
      required={required}
      readOnly={isComputed}
      value={displayVal}
      placeholder={field.placeholder}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      style={{
        color: theme.textColor,
        backgroundColor: isComputed
          ? darkSurface
            ? 'rgba(148,163,184,0.14)'
            : 'rgba(229,239,251,0.65)'
          : theme.surfaceColor,
      }}
      className={`min-h-[44px] w-full border px-3.5 py-2 text-base sm:text-sm transition-colors focus:outline-none ${isComputed ? 'font-mono tabular-nums' : ''} ${borderClass} ${radius}`}
    />
  );
}

function isValidPhone(raw: string): boolean {
  const compact = raw.replace(/[\s\-()]/g, '');
  if (/^1[3-9]\d{9}$/.test(compact)) return true;
  if (/^\+?861[3-9]\d{9}$/.test(compact)) return true;
  return /^\+[1-9]\d{6,14}$/.test(compact);
}

function isValidHttpUrl(raw: string): boolean {
  if (!/^https?:\/\//i.test(raw)) return false;
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      && (parsed.hostname.includes('.') || parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

function validateTextual(value: unknown, field: FormField, required: boolean): string | null {
  const str = value === undefined || value === null ? '' : String(value).trim();
  const customMsg = field.validation?.message?.trim() || undefined;

  if (required && str.length === 0) {
    return `请填写「${field.label}」`;
  }
  if (str.length === 0) return null;

  if (field.type === 'email') {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
    if (!emailOk) return customMsg ?? '请输入有效的电子邮箱地址';
  }

  if (field.type === 'phone') {
    if (!isValidPhone(str)) return customMsg ?? '请输入有效的手机号或国际号码（如 +86...）';
  }

  if (field.type === 'url') {
    if (!isValidHttpUrl(str)) return customMsg ?? '请输入以 http:// 或 https:// 开头的有效网址';
  }

  if (field.type === 'number') {
    const num = Number(str);
    if (!COMPLETE_NUMBER_RE.test(str) || !Number.isFinite(num)) {
      return customMsg ?? '请输入有效数字';
    }
    if (field.validation?.min !== undefined && num < field.validation.min) {
      return customMsg ?? `数值不能小于 ${field.validation.min}`;
    }
    if (field.validation?.max !== undefined && num > field.validation.max) {
      return customMsg ?? `数值不能大于 ${field.validation.max}`;
    }
  }

  if (field.validation?.minLength !== undefined && str.length < field.validation.minLength) {
    return customMsg ?? `至少需要 ${field.validation.minLength} 个字符`;
  }
  if (field.validation?.maxLength !== undefined && str.length > field.validation.maxLength) {
    return customMsg ?? `不能超过 ${field.validation.maxLength} 个字符`;
  }
  if (field.validation?.pattern) {
    try {
      const re = new RegExp(field.validation.pattern);
      if (!re.test(str)) return customMsg ?? '格式不符合校验要求';
    } catch {
      // ignore invalid regex
    }
  }

  return null;
}

const serializeSimple = (value: unknown) => (value === undefined || value === null ? '' : String(value));

export const shortTextPlugin: FieldPlugin = {
  type: 'short_text',
  label: '单行文本',
  category: 'basic',
  iconName: 'Type',
  defaultField: () => ({ type: 'short_text', label: '单行文本', placeholder: '请输入内容', required: false, width: 'full' }),
  BuilderView: TextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

export const longTextPlugin: FieldPlugin = {
  type: 'long_text',
  label: '多行文本',
  category: 'basic',
  iconName: 'AlignLeft',
  defaultField: () => ({ type: 'long_text', label: '详细说明', placeholder: '请输入详细描述', required: false, width: 'full' }),
  BuilderView: LongTextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

export const emailPlugin: FieldPlugin = {
  type: 'email',
  label: '电子邮箱',
  category: 'basic',
  iconName: 'Mail',
  defaultField: () => ({ type: 'email', label: '电子邮箱', placeholder: 'name@example.com', required: true, width: 'full' }),
  BuilderView: TextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

export const phonePlugin: FieldPlugin = {
  type: 'phone',
  label: '手机号',
  category: 'basic',
  iconName: 'Phone',
  defaultField: () => ({ type: 'phone', label: '手机号', placeholder: '138 0000 0000', required: false, width: 'half' }),
  BuilderView: TextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

export const urlPlugin: FieldPlugin = {
  type: 'url',
  label: '链接 / 网址',
  category: 'basic',
  iconName: 'Link2',
  defaultField: () => ({ type: 'url', label: '网址链接', placeholder: 'https://example.com', required: false, width: 'full' }),
  BuilderView: TextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

export const numberPlugin: FieldPlugin = {
  type: 'number',
  label: '数字 / 计算',
  category: 'basic',
  iconName: 'Hash',
  defaultField: () => ({ type: 'number', label: '数量', placeholder: '0', required: false, width: 'half' }),
  BuilderView: TextBuilderView,
  RendererView: TextRendererView,
  validate: validateTextual,
  serializeForExport: serializeSimple,
};

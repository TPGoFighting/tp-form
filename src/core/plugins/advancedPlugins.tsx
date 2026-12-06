import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CreditCard, Eraser, FileText, Loader2, ShieldCheck, Upload, X } from 'lucide-react';
import type { BuilderPluginProps, FieldPlugin, RendererPluginProps } from '../registry.ts';
import { getRadiusClass } from '../registry.ts';
import { api } from '../api.ts';
import type { UploadedFileRef } from '../../shared/schema.ts';
import { SPRING_SNAPPY, isDarkHex } from '../../components/ui/motion.ts';

type ExtendedRendererProps = RendererPluginProps & {
  formId?: string;
  previewMode?: boolean;
  allValues?: Record<string, unknown>;
};

function matchesAcceptPattern(file: File, acceptedTypes?: string): boolean {
  if (!acceptedTypes?.trim()) return true;
  const rules = acceptedTypes
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const fileName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return fileName.endsWith(rule);
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
    return mime === rule;
  });
}

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// 1. Date
function DateBuilderView() {
  return (
    <div className="flex h-9 items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3 font-mono text-xs text-[#A1A1AA]">
      YYYY / MM / DD
    </div>
  );
}

function DateRendererView({ field, value, error, theme, onChange, onBlur }: RendererPluginProps) {
  const darkSurface = isDarkHex(theme.surfaceColor);
  const borderClass = error
    ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-3 focus:ring-[#DC2626]/15'
    : darkSurface
      ? 'border-white/20 focus:border-[#60A5FA] focus:ring-3 focus:ring-[#60A5FA]/15'
      : 'border-[#BFD3EE]/85 focus:border-[#2563EB] focus:ring-3 focus:ring-[#3B82F6]/15';

  return (
    <input
      id={`field_${field.id}`}
      type="date"
      value={String(value ?? '')}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      style={{
        color: theme.textColor,
        backgroundColor: theme.surfaceColor,
        colorScheme: darkSurface ? 'dark' : 'light',
      }}
      className={`min-h-[44px] w-full border px-3.5 py-2 text-base sm:text-sm transition-colors focus:outline-none ${borderClass} ${getRadiusClass(theme.borderRadius)}`}
    />
  );
}

// 1b. Time
function TimeBuilderView() {
  return (
    <div className="flex h-9 items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3 font-mono text-xs text-[#A1A1AA]">
      HH : MM
    </div>
  );
}

function TimeRendererView({ field, value, error, theme, onChange, onBlur }: RendererPluginProps) {
  const darkSurface = isDarkHex(theme.surfaceColor);
  const borderClass = error
    ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-3 focus:ring-[#DC2626]/15'
    : darkSurface
      ? 'border-white/20 focus:border-[#60A5FA] focus:ring-3 focus:ring-[#60A5FA]/15'
      : 'border-[#BFD3EE]/85 focus:border-[#2563EB] focus:ring-3 focus:ring-[#3B82F6]/15';

  return (
    <input
      id={`field_${field.id}`}
      type="time"
      value={String(value ?? '')}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `err_${field.id}` : undefined}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      style={{
        color: theme.textColor,
        backgroundColor: theme.surfaceColor,
        colorScheme: darkSurface ? 'dark' : 'light',
      }}
      className={`min-h-[44px] w-full border px-3.5 py-2 text-base sm:text-sm transition-colors focus:outline-none ${borderClass} ${getRadiusClass(theme.borderRadius)}`}
    />
  );
}

// 2. Real File Upload
function FileBuilderView({ field }: BuilderPluginProps) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-md border border-dashed border-[#D4D4D8] bg-[#FAFAFA] py-4 text-xs text-[#52525B]">
      <Upload className="h-4 w-4" />
      <span>上传文件 · ≤ {field.meta?.maxFileSizeMB ?? 5} MB</span>
    </div>
  );
}

function FileRendererView({ field, value, error, theme, formId, previewMode, onChange }: ExtendedRendererProps) {
  const fileVal = value as UploadedFileRef | undefined;
  const maxMB = field.meta?.maxFileSizeMB ?? 5;
  const acceptedTypes = field.meta?.acceptedTypes?.trim() || undefined;
  const darkSurface = isDarkHex(theme.surfaceColor);
  const radius = getRadiusClass(theme.borderRadius);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resolveUploadContext = () => {
    const ancestorFormId = containerRef.current?.closest('[data-form-id]')?.getAttribute('data-form-id') || undefined;
    const ancestorPreview =
      containerRef.current?.closest('[data-preview="1"], [data-preview-mode="true"]') !== null;
    let routeFormId: string | undefined;
    if (typeof window !== 'undefined' && typeof window.location?.pathname === 'string') {
      const m = window.location.pathname.match(/^\/f\/([^/?#]+)/);
      if (m?.[1]) {
        try {
          routeFormId = decodeURIComponent(m[1]);
        } catch {
          routeFormId = m[1];
        }
      }
    }
    const resolvedFormId = formId || ancestorFormId || routeFormId;
    const isPreview = Boolean(previewMode || ancestorPreview || !resolvedFormId);
    return { resolvedFormId, isPreview };
  };

  const processFile = async (file: File) => {
    setUploadError(null);
    if (!matchesAcceptPattern(file, acceptedTypes)) {
      setUploadError(field.validation?.message?.trim() || `仅支持 ${acceptedTypes}`);
      return;
    }
    if (file.size > maxMB * 1024 * 1024) {
      setUploadError(field.validation?.message?.trim() || `文件超过 ${maxMB} MB`);
      return;
    }

    const { resolvedFormId, isPreview } = resolveUploadContext();
    if (isPreview || !resolvedFormId) {
      onChange({ name: file.name, size: file.size, type: file.type || 'application/octet-stream' });
      return;
    }

    setUploading(true);
    try {
      const uploaded = await api.uploadFile(resolvedFormId, file);
      onChange(uploaded);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '文件上传失败，请重试');
    } finally {
      setUploading(false);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const clearFile = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setUploadError(null);
    if (inputRef.current) inputRef.current.value = '';
    onChange(undefined);
  };

  const hasError = Boolean(error || uploadError);
  const zoneBorder = hasError
    ? '#DC2626'
    : dragging
      ? theme.accentColor
      : darkSurface
        ? 'rgba(147,197,253,0.28)'
        : 'rgba(191,211,238,0.95)';

  return (
    <div ref={containerRef} className="space-y-1.5">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        style={{
          borderColor: zoneBorder,
          backgroundColor: dragging
            ? `${theme.accentColor}0F`
            : darkSurface
              ? 'rgba(255,255,255,0.03)'
              : 'rgba(245,249,255,0.7)',
        }}
        className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed p-4 text-center transition-colors ${uploading ? 'pointer-events-none opacity-75' : ''} ${radius}`}
      >
        {uploading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: theme.accentColor }} />
            <span className="text-sm font-medium">上传中…</span>
          </>
        ) : fileVal?.name ? (
          <div className="flex w-full items-center justify-between gap-3 px-1 text-left">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0" style={{ color: theme.accentColor }} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{fileVal.name}</p>
                <p className="font-mono text-xs tabular-nums opacity-65">
                  {formatFileSize(fileVal.size)}
                  {!fileVal.url ? ' · 预览模式' : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearFile}
              aria-label={`移除文件 ${fileVal.name}`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                darkSurface ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-[#FEE2E2] text-[#64748B] hover:text-[#DC2626]'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <Upload className="h-5 w-5 opacity-60" />
            <span className="text-sm font-medium">上传文件</span>
            <span className="text-xs opacity-60">
              ≤ {maxMB} MB{acceptedTypes ? ` · ${acceptedTypes}` : ''}
            </span>
          </>
        )}
        <input
          ref={inputRef}
          id={`field_${field.id}`}
          type="file"
          accept={acceptedTypes}
          disabled={uploading}
          aria-invalid={hasError}
          aria-describedby={error ? `err_${field.id}` : uploadError ? `uerr_${field.id}` : undefined}
          className="sr-only"
          onChange={handleFileInput}
        />
      </label>
      {uploadError && (
        <p
          id={`uerr_${field.id}`}
          role="alert"
          className={`text-xs font-medium ${darkSurface ? 'text-[#F87171]' : 'text-[#DC2626]'}`}
        >
          {uploadError}
        </p>
      )}
    </div>
  );
}

// 3. Electronic Signature Canvas (responsive DPR + high-contrast white pad + redraw)
const SIGNATURE_CSS_HEIGHT = 130;
const SIGNATURE_INK = '#0F172A';

function SignatureBuilderView() {
  return (
    <div className="flex h-20 items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#5B6678]">
      手写签名
    </div>
  );
}

function SignatureRendererView({ field, value, error, theme, onChange }: RendererPluginProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const valueRef = useRef<string>(typeof value === 'string' ? value : '');
  const lastEmittedRef = useRef<string | null>(null);
  const cssSizeRef = useRef<{ width: number; height: number }>({ width: 480, height: SIGNATURE_CSS_HEIGHT });
  const darkSurface = isDarkHex(theme.surfaceColor);

  valueRef.current = typeof value === 'string' ? value : '';

  const drawDataUrl = useCallback((dataUrl: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = cssSizeRef.current;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (!dataUrl || !dataUrl.startsWith('data:image/')) return;
    const img = new Image();
    img.onload = () => {
      if (valueRef.current !== dataUrl || !canvasRef.current) return;
      const drawCtx = canvasRef.current.getContext('2d');
      if (!drawCtx || !img.naturalWidth || !img.naturalHeight) return;
      const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (width - dw) / 2;
      const dy = (height - dh) / 2;
      drawCtx.drawImage(img, dx, dy, dw, dh);
    };
    img.src = dataUrl;
  }, []);

  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.round(rect.width || 480));
    const cssHeight = Math.max(1, Math.round(rect.height || SIGNATURE_CSS_HEIGHT));
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 3);
    const backingW = Math.round(cssWidth * dpr);
    const backingH = Math.round(cssHeight * dpr);

    cssSizeRef.current = { width: cssWidth, height: cssHeight };
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (valueRef.current) {
      drawDataUrl(valueRef.current);
    }
  }, [drawDataUrl]);

  useEffect(() => {
    syncCanvasSize();
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (!drawingRef.current) syncCanvasSize();
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [syncCanvasSize]);

  useEffect(() => {
    const strVal = typeof value === 'string' ? value : '';
    if (lastEmittedRef.current === strVal) return;
    lastEmittedRef.current = strVal;
    drawDataUrl(strVal);
  }, [value, drawDataUrl]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { width, height } = cssSizeRef.current;
    const scaleX = rect.width > 0 ? width / rect.width : 1;
    const scaleY = rect.height > 0 ? height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(pos.x + 0.01, pos.y + 0.01);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = SIGNATURE_INK;
    ctx.stroke();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handleUp = () => {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    const png = canvasRef.current.toDataURL('image/png');
    lastEmittedRef.current = png;
    onChange(png);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    }
    lastEmittedRef.current = '';
    onChange('');
  };

  return (
    <div className="space-y-1.5">
      <div
        ref={wrapperRef}
        className={`relative h-[130px] w-full overflow-hidden border bg-white transition-colors ${
          error
            ? 'border-[#DC2626]'
            : darkSurface
              ? 'border-white/25'
              : 'border-[#BFD3EE]/90'
        } ${getRadiusClass(theme.borderRadius)}`}
      >
        <canvas
          id={`field_${field.id}`}
          tabIndex={0}
          ref={canvasRef}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `err_${field.id}` : undefined}
          className="block h-full w-full touch-none cursor-crosshair focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          aria-label="电子签名画板"
        />
        {!value && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-[#64748B]">
            手写签名
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={clear}
        className={`inline-flex min-h-[44px] items-center gap-1 rounded px-2.5 py-1 text-xs transition-colors sm:min-h-0 ${
          darkSurface ? 'text-slate-300 hover:bg-white/10' : 'text-[#52525B] hover:bg-[#EFF6FF]'
        }`}
      >
        <Eraser className="h-3.5 w-3.5" />
        清除
      </button>
    </div>
  );
}

// 4. GDPR Consent
function ConsentBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-[#E2E6EC] bg-[#F8FAFC] p-3" onClick={(e) => e.stopPropagation()}>
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
      <input
        type="text"
        value={field.meta?.consentText ?? ''}
        onChange={(e) => onUpdateField({ meta: { ...field.meta, consentText: e.target.value } })}
        aria-label="隐私同意文案"
        className="w-full bg-transparent text-base text-[#09090B] focus:outline-none sm:text-xs"
      />
    </div>
  );
}

function ConsentRendererView({ field, value, error, theme, onChange }: RendererPluginProps) {
  const val = value as { accepted?: boolean } | undefined;
  const accepted = Boolean(val?.accepted);
  const policyVersion = field.meta?.policyVersion ?? 'v1.0';
  const darkSurface = isDarkHex(theme.surfaceColor);

  return (
    <label
      className={`flex min-h-[48px] cursor-pointer items-start gap-3 border p-3.5 text-sm transition-colors ${getRadiusClass(theme.borderRadius)}`}
      style={{
        borderColor: error
          ? '#DC2626'
          : accepted
            ? theme.accentColor
            : darkSurface
              ? 'rgba(147,197,253,0.22)'
              : 'rgba(191,211,238,0.85)',
        backgroundColor: accepted ? `${theme.accentColor}0A` : theme.surfaceColor,
      }}
    >
      <input
        id={`field_${field.id}`}
        type="checkbox"
        checked={accepted}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `err_${field.id}` : undefined}
        onChange={(e) =>
          onChange(
            e.target.checked
              ? { accepted: true, policyVersion, timestamp: new Date().toISOString() }
              : { accepted: false, policyVersion },
          )
        }
        style={{ accentColor: theme.accentColor, colorScheme: darkSurface ? 'dark' : 'light' }}
        className="mt-0.5 h-4 w-4 shrink-0"
      />
      <span className="leading-relaxed">
        {field.meta?.consentText || '我已阅读并同意隐私数据处理条款'}
      </span>
    </label>
  );
}

// 5. Demo Payment Checkout Block
function PaymentBuilderView({ field }: BuilderPluginProps) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <CreditCard className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
        <span className="truncate text-sm font-medium text-[#09090B]">
          {field.meta?.productName ?? '商品/服务结算'}
        </span>
        <span className="shrink-0 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-medium text-[#92400E]">
          演示
        </span>
      </div>
      <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#09090B]">
        {field.meta?.currency ?? 'CNY'} {field.meta?.amountFieldId ? `{${field.meta.amountFieldId}}` : (field.meta?.price ?? 99)}
      </span>
    </div>
  );
}

function PaymentRendererView({ field, value, error, theme, allValues, onChange }: ExtendedRendererProps) {
  const [cardNum, setCardNum] = useState('4242 4242 4242 4242');
  const [exp, setExp] = useState('12/28');
  const [cvc, setCvc] = useState('424');
  const [cardError, setCardError] = useState<string | null>(null);
  const darkSurface = isDarkHex(theme.surfaceColor);

  const paidObj = value as { paid?: boolean; last4?: string; intentId?: string; amount?: number } | undefined;
  const currency = field.meta?.currency ?? 'CNY';

  const linkedRaw = field.meta?.amountFieldId ? allValues?.[field.meta.amountFieldId] : undefined;
  const linkedNum = linkedRaw !== undefined && linkedRaw !== null && linkedRaw !== '' ? Number(linkedRaw) : Number.NaN;
  const displayAmount =
    Number.isFinite(linkedNum) && linkedNum >= 0
      ? Math.round(linkedNum * 100) / 100
      : (field.meta?.price ?? 99);

  const confirmToken = () => {
    const cleanDigits = cardNum.replace(/\D/g, '');
    if (cleanDigits.length < 12) {
      setCardError('卡号至少 12 位');
      return;
    }
    const cleanExp = exp.trim();
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cleanExp)) {
      setCardError('有效期格式 MM/YY');
      return;
    }
    const cleanCvc = cvc.trim();
    if (!/^\d{3,4}$/.test(cleanCvc)) {
      setCardError('安全码 3–4 位');
      return;
    }
    setCardError(null);
    onChange({
      paid: true,
      demo: true,
      last4: cleanDigits.slice(-4),
      amount: displayAmount,
      currency,
      intentId: 'pi_demo_' + Math.random().toString(36).slice(2, 10),
    });
  };

  const hasError = Boolean(error || cardError);
  const inputBorder = darkSurface
    ? 'border-white/20 bg-white/5 text-white placeholder:text-slate-400 focus:border-[#60A5FA]'
    : 'border-[#BFD3EE]/90 bg-white text-[#121A2B] placeholder:text-[#94A3B8] focus:border-[#2563EB]';
  const textOnAccent = isDarkHex(theme.accentColor) ? '#FFFFFF' : '#121A2B';

  return (
    <div
      className={`border p-4 transition-colors ${
        hasError
          ? 'border-[#DC2626]'
          : darkSurface
            ? 'border-white/20'
            : 'border-[#BFD3EE]/85'
      } ${getRadiusClass(theme.borderRadius)}`}
      style={{ backgroundColor: theme.surfaceColor }}
    >
      <div
        className={`mb-3 flex items-center justify-between border-b pb-2.5 ${
          darkSurface ? 'border-white/15' : 'border-[#E2ECF9]'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-medium">
          <CreditCard className="h-4 w-4" style={{ color: theme.accentColor }} />
          <span>{field.meta?.productName ?? '在线结算'}</span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
              darkSurface ? 'bg-amber-500/15 text-amber-200' : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            演示
          </span>
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums">
          {currency} {displayAmount}
        </span>
      </div>

      {paidObj?.paid ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs font-medium ${
            darkSurface ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#ECFDF5] text-[#059669]'
          }`}
        >
          <span>已确认 · **** {paidObj.last4}</span>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="min-h-[44px] px-2 underline sm:min-h-0 sm:px-0"
          >
            重置
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <input
            id={`field_${field.id}`}
            type="text"
            inputMode="numeric"
            value={cardNum}
            aria-invalid={hasError}
            aria-describedby={error ? `err_${field.id}` : cardError ? `perr_${field.id}` : undefined}
            onChange={(e) => {
              setCardNum(e.target.value);
              if (cardError) setCardError(null);
            }}
            placeholder="4242 4242 4242 4242"
            aria-label="模拟银行卡号"
            className={`min-h-[44px] w-full rounded-lg border px-3 py-2 font-mono text-base sm:text-sm transition-colors focus:outline-none ${inputBorder}`}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={exp}
              onChange={(e) => {
                setExp(e.target.value);
                if (cardError) setCardError(null);
              }}
              placeholder="MM/YY"
              aria-label="模拟有效期"
              className={`min-h-[44px] rounded-lg border px-3 py-2 font-mono text-base sm:text-sm transition-colors focus:outline-none ${inputBorder}`}
            />
            <input
              type="text"
              inputMode="numeric"
              value={cvc}
              onChange={(e) => {
                setCvc(e.target.value);
                if (cardError) setCardError(null);
              }}
              placeholder="CVC"
              aria-label="模拟安全码"
              className={`min-h-[44px] rounded-lg border px-3 py-2 font-mono text-base sm:text-sm transition-colors focus:outline-none ${inputBorder}`}
            />
          </div>
          {cardError && (
            <p
              id={`perr_${field.id}`}
              role="alert"
              className={`text-xs font-medium ${darkSurface ? 'text-[#F87171]' : 'text-[#DC2626]'}`}
            >
              {cardError}
            </p>
          )}
          <div className="flex items-center justify-end pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              onClick={confirmToken}
              style={{
                backgroundColor: theme.accentColor,
                color: textOnAccent,
              }}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90"
            >
              确认支付
            </motion.button>
          </div>
        </div>
      )}
    </div>
  );
}

// 6. Heading
function HeadingBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  return (
    <input
      type="text"
      value={field.meta?.subtitle ?? ''}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onUpdateField({ meta: { ...field.meta, subtitle: e.target.value } })}
      placeholder="副标题"
      className="w-full bg-transparent text-xs text-[#5B6678] focus:outline-none"
    />
  );
}

function HeadingRendererView({ field, theme }: RendererPluginProps) {
  const darkSurface = isDarkHex(theme.surfaceColor);
  return (
    <div className={`border-b pb-2 pt-2 ${darkSurface ? 'border-white/15' : 'border-[#BFD3EE]/70'}`}>
      <h3 className="text-base font-semibold">{field.label}</h3>
      {field.meta?.subtitle && <p className="mt-0.5 text-xs opacity-75">{field.meta.subtitle}</p>}
    </div>
  );
}

export const datePlugin: FieldPlugin = {
  type: 'date',
  label: '日期选择',
  category: 'advanced',
  iconName: 'Calendar',
  defaultField: () => ({ type: 'date', label: '日期', required: false, width: 'half' }),
  BuilderView: DateBuilderView,
  RendererView: DateRendererView,
  validate: (val, field, req) => (req && !val ? `请选择「${field.label}」` : null),
  serializeForExport: (val) => (val ? String(val) : ''),
};

export const timePlugin: FieldPlugin = {
  type: 'time',
  label: '时间',
  category: 'advanced',
  iconName: 'Clock',
  defaultField: () => ({ type: 'time', label: '时间', required: false, width: 'half' }),
  BuilderView: TimeBuilderView,
  RendererView: TimeRendererView,
  validate: (val, field, req) => {
    const str = val === undefined || val === null ? '' : String(val).trim();
    if (req && !str) return `请选择「${field.label}」`;
    if (str && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(str)) {
      return field.validation?.message?.trim() || '请输入有效的时间格式（HH:MM）';
    }
    return null;
  },
  serializeForExport: (val) => (val ? String(val) : ''),
};

export const filePlugin: FieldPlugin = {
  type: 'file',
  label: '附件上传',
  category: 'advanced',
  iconName: 'Upload',
  defaultField: () => ({ type: 'file', label: '附件材料', required: false, width: 'full', meta: { maxFileSizeMB: 5 } }),
  BuilderView: FileBuilderView,
  RendererView: FileRendererView,
  validate: (val, field, req) => {
    const f = val as { name?: string } | undefined;
    return req && !f?.name ? `请上传「${field.label}」` : null;
  },
  serializeForExport: (val) => {
    const f = val as { name?: string; url?: string } | undefined;
    if (!f?.name) return '';
    return f.url ? `${f.name} (${f.url})` : f.name;
  },
};

export const signaturePlugin: FieldPlugin = {
  type: 'signature',
  label: '电子签名',
  category: 'advanced',
  iconName: 'PenTool',
  defaultField: () => ({ type: 'signature', label: '手写签名', required: true, width: 'full' }),
  BuilderView: SignatureBuilderView,
  RendererView: SignatureRendererView,
  validate: (val, field, req) => (req && !val ? `请完成「${field.label}」` : null),
  serializeForExport: (val) => (val ? '[Signature PNG]' : ''),
};

export const consentPlugin: FieldPlugin = {
  type: 'consent',
  label: 'GDPR 同意书',
  category: 'advanced',
  iconName: 'ShieldCheck',
  defaultField: () => ({
    type: 'consent',
    label: '隐私授权同意',
    required: true,
    width: 'full',
    meta: { consentText: '我同意按隐私政策收集并处理本表单数据', policyVersion: 'v1.0' },
  }),
  BuilderView: ConsentBuilderView,
  RendererView: ConsentRendererView,
  validate: (val, field, req) => {
    const obj = val as { accepted?: boolean } | undefined;
    return req && !obj?.accepted ? (field.validation?.message?.trim() || '请先阅读并勾选隐私同意条款') : null;
  },
  serializeForExport: (val) => {
    const obj = val as { accepted?: boolean; policyVersion?: string; timestamp?: string } | undefined;
    return obj?.accepted ? `已同意 (${obj.policyVersion ?? ''} @ ${obj.timestamp ?? ''})` : '未同意';
  },
};

export const paymentPlugin: FieldPlugin = {
  type: 'payment',
  label: '模拟收款',
  category: 'payment',
  iconName: 'CreditCard',
  defaultField: () => ({
    type: 'payment',
    label: '在线支付（演示）',
    required: true,
    width: 'full',
    meta: { productName: '咨询服务定金', price: 199, currency: 'CNY', demoMode: true },
  }),
  BuilderView: PaymentBuilderView,
  RendererView: PaymentRendererView,
  validate: (val, field, req) => {
    const obj = val as { paid?: boolean } | undefined;
    return req && !obj?.paid ? (field.validation?.message?.trim() || '请先确认模拟支付凭证') : null;
  },
  serializeForExport: (val) => {
    const obj = val as { paid?: boolean; demo?: boolean; currency?: string; amount?: number; intentId?: string } | undefined;
    if (!obj?.paid) return '未支付';
    const prefix = obj.demo ? '模拟已支付' : '已支付';
    return `${prefix} ${obj.currency} ${obj.amount} (${obj.intentId})`;
  },
};

export const headingPlugin: FieldPlugin = {
  type: 'heading',
  label: '分组标题',
  category: 'advanced',
  iconName: 'Heading',
  defaultField: () => ({ type: 'heading', label: '章节标题', required: false, width: 'full', meta: { subtitle: '' } }),
  BuilderView: HeadingBuilderView,
  RendererView: HeadingRendererView,
  validate: () => null,
  serializeForExport: () => '',
};

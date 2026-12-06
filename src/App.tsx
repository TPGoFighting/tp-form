import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, LoaderCircle, Lock, RotateCw } from 'lucide-react';
import './core/plugins/index.ts';
import { useRoute } from './core/router.ts';
import { ApiError, api } from './core/api.ts';
import { getRadiusClass } from './core/registry.ts';
import { applyPublicFormShareMetadata } from './core/wechatShare.ts';
import type { PublicFormPayload } from './shared/schema.ts';
import { FormRenderer, type FormEditSession } from './components/FormRenderer.tsx';
import { FormCoverStrip, FormLogoBadge } from './components/ui/FormCover.tsx';
import { isDarkHex } from './components/ui/motion.ts';

const StudioApp = lazy(() => import('./components/StudioApp.tsx'));

const FROSTED_STAGE_GRADIENT =
  'radial-gradient(62% 52% at 12% 0%, rgba(147, 197, 253, 0.28) 0%, rgba(147, 197, 253, 0) 68%), radial-gradient(50% 48% at 88% 8%, rgba(186, 230, 253, 0.24) 0%, rgba(186, 230, 253, 0) 66%), radial-gradient(46% 42% at 50% 100%, rgba(191, 219, 254, 0.18) 0%, rgba(191, 219, 254, 0) 70%)';

function readEditParams(): { subId: string; token: string } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const subId = params.get('edit')?.trim();
  const token = params.get('token')?.trim();
  return subId && token ? { subId, token } : null;
}

function StudioFallback() {
  return (
    <main className="tp-stage-bg flex min-h-dvh flex-1 overflow-hidden p-6 md:p-8" aria-label="加载中" role="status">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <div className="tp-shimmer h-9 w-56 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tp-shimmer h-24 rounded-2xl border border-[#BFD3EE]/60" />
          ))}
        </div>
        <div className="tp-shimmer h-72 rounded-2xl border border-[#BFD3EE]/60" />
      </div>
    </main>
  );
}

function StandaloneFormPage({ formId }: { formId: string }) {
  const isEmbedded = typeof window !== 'undefined' && window.parent !== window;
  const [payload, setPayload] = useState<PublicFormPayload | null>(null);
  const [accessPassword, setAccessPassword] = useState<string | undefined>(undefined);
  const accessPasswordRef = useRef<string | undefined>(undefined);
  const [passwordPromptOnly, setPasswordPromptOnly] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const [editParams, setEditParams] = useState<{ subId: string; token: string } | null>(() => readEditParams());
  const [editSession, setEditSession] = useState<FormEditSession | undefined>(undefined);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setPasswordPromptOnly(false);
    void api
      .getPublicForm(formId, accessPasswordRef.current)
      .then((res) => {
        if (!cancelled) setPayload(res);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.code === 'PASSWORD_REQUIRED' || err.status === 401)) {
          setPasswordPromptOnly(true);
          return;
        }
        setError(err instanceof Error ? err.message : '表单不存在或尚未发布');
      });
    return () => {
      cancelled = true;
    };
  }, [formId, retrySeed]);

  // Load edit-by-receipt submission when ?edit=sub_xxx&token=yyy is present (#26)
  const resolvedFormId = payload && !payload.requiresPassword ? payload.schema.id : null;
  useEffect(() => {
    if (!resolvedFormId || !editParams) {
      setEditSession(undefined);
      setEditLoading(false);
      setEditError(null);
      return;
    }
    let cancelled = false;
    setEditLoading(true);
    setEditError(null);
    void api
      .getSubmissionByReceipt(resolvedFormId, editParams.subId, editParams.token)
      .then((record) => {
        if (cancelled) return;
        if (record.isEncrypted) {
          setEditError('该提交已端到端加密，暂不支持在线回执修改');
          setEditSession(undefined);
          return;
        }
        const initialData =
          record.data && typeof record.data === 'object' && !Array.isArray(record.data)
            ? (record.data as Record<string, unknown>)
            : {};
        setEditSession({ subId: editParams.subId, token: editParams.token, initialData });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setEditError(err instanceof Error ? err.message : '回执链接无效或记录不存在');
        setEditSession(undefined);
      })
      .finally(() => {
        if (!cancelled) setEditLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editParams, resolvedFormId, retrySeed]);

  // Apply WeChat / OpenGraph share metadata
  useEffect(() => {
    if (!payload?.schema) return;
    const controller = new AbortController();
    void applyPublicFormShareMetadata(payload.schema, controller.signal);
    return () => controller.abort();
  }, [payload?.schema]);

  // Iframe auto-height postMessage via ResizeObserver (#26)
  useEffect(() => {
    if (!isEmbedded || typeof window === 'undefined' || typeof document === 'undefined') return;
    const targetId = payload?.schema.id ?? formId;
    let lastHeight = -1;
    const postHeight = () => {
      const height = document.documentElement.scrollHeight;
      if (height > 0 && height !== lastHeight) {
        lastHeight = height;
        window.parent.postMessage({ type: 'tp-form:resize', formId: targetId, height }, '*');
      }
    };
    postHeight();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(postHeight) : null;
    observer?.observe(document.documentElement);
    if (document.body) observer?.observe(document.body);
    window.addEventListener('resize', postHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', postHeight);
    };
  }, [formId, isEmbedded, payload?.schema.id, payload?.requiresPassword, editLoading, editError]);

  const handleOpenReached = useCallback(() => {
    setRetrySeed((n) => n + 1);
  }, []);

  const clearEditMode = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('edit');
      url.searchParams.delete('token');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    setEditParams(null);
    setEditSession(undefined);
    setEditError(null);
  };

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (unlocking) return;
    const pwd = passwordInput.trim();
    if (!pwd) {
      setPasswordError('请输入访问密码');
      return;
    }
    setUnlocking(true);
    setPasswordError(null);
    try {
      const res = await api.getPublicForm(formId, pwd);
      if (res.requiresPassword) {
        setPasswordError('访问密码不正确，请重试');
        return;
      }
      accessPasswordRef.current = pwd;
      setAccessPassword(pwd);
      setPayload(res);
      setPasswordPromptOnly(false);
      setPasswordInput('');
    } catch (err: unknown) {
      setPasswordError(err instanceof Error ? err.message : '访问密码不正确，请重试');
    } finally {
      setUnlocking(false);
    }
  };

  if (error) {
    return (
      <div
        role="alert"
        className={`tp-stage-bg flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[#121A2B] ${
          isEmbedded ? 'min-h-[260px]' : 'min-h-screen'
        }`}
      >
        <p>{error}</p>
        <button
          type="button"
          onClick={() => setRetrySeed((n) => n + 1)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-4 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8]"
        >
          <RotateCw className="h-3.5 w-3.5" />
          重新加载
        </button>
      </div>
    );
  }

  if (payload?.requiresPassword || passwordPromptOnly) {
    const schema = payload?.schema;
    const theme = schema?.theme;
    const isDark = isDarkHex(theme?.surfaceColor);
    const isFrosted = !theme || theme.presetId === 'tp-frosted' || theme.presetId === 'glacial-mist';
    const radiusClass = theme ? getRadiusClass(theme.borderRadius) : 'rounded-2xl';
    const accent = theme?.accentColor || '#2563EB';

    return (
      <div
        className={`pb-safe flex flex-col items-center justify-center px-4 py-8 md:py-12 ${
          isEmbedded ? '' : 'min-h-screen'
        }`}
        style={{
          backgroundColor: theme?.backgroundColor || '#EEF3FA',
          color: theme?.textColor || '#121A2B',
          ...(isFrosted ? { backgroundImage: FROSTED_STAGE_GRADIENT } : {}),
        }}
      >
        <section
          aria-label="输入访问密码"
          className={`mx-auto w-full max-w-md overflow-hidden border backdrop-blur-xl ${
            isDark
              ? 'border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_26px_64px_-22px_rgba(2,6,23,0.78)]'
              : 'border-[#BFD3EE]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_24px_60px_-24px_rgba(30,64,175,0.2)]'
          } ${radiusClass}`}
          style={{
            backgroundColor: theme?.surfaceColor || 'rgba(255,255,255,0.88)',
            color: theme?.textColor || '#121A2B',
          }}
        >
          {schema?.cover && <FormCoverStrip cover={schema.cover} />}
          <div className="p-6 sm:p-8">
            {schema?.cover?.logoVisible && <FormLogoBadge logoUrl={schema.cover.logoUrl} />}
            <div className="mb-5 flex items-center gap-3">
              <div
                className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
                  isDark
                    ? 'border-[#60A5FA]/35 bg-[#1E3A8A]/35 text-[#93C5FD]'
                    : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]'
                }`}
              >
                <Lock className="size-4" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-[-0.02em]">
                  {schema?.title || '受密码保护的表单'}
                </h1>
              </div>
            </div>

            <form onSubmit={(e) => void handlePasswordUnlock(e)} noValidate className="space-y-3.5">
              <div>
                <label htmlFor="public-form-password" className="mb-1.5 block text-xs font-medium opacity-85">
                  访问密码
                </label>
                <div className="relative">
                  <input
                    id="public-form-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="off"
                    autoFocus
                    disabled={unlocking}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                    placeholder="输入密码以继续"
                    className={`min-h-11 w-full rounded-xl border px-3.5 pr-11 text-base outline-none transition-[border-color,box-shadow] duration-150 sm:text-sm ${
                      isDark
                        ? 'border-white/20 bg-white/10 text-white placeholder:text-white/45 focus:border-[#60A5FA]'
                        : 'border-[#BFD3EE]/85 bg-white/90 text-[#121A2B] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-3 focus:ring-[#3B82F6]/15'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-r-xl opacity-65 transition-opacity hover:opacity-100"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                    isDark
                      ? 'border-red-500/40 bg-red-950/45 text-red-200'
                      : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  <AlertCircle className="size-3.5 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={unlocking}
                style={{
                  backgroundColor: accent,
                  color: isDarkHex(accent) ? '#FFFFFF' : '#121A2B',
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-opacity hover:opacity-92 disabled:opacity-60"
              >
                {unlocking && <LoaderCircle className="size-4 animate-spin" />}
                <span>{unlocking ? '验证中...' : '解锁表单'}</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    );
  }

  if (!payload || editLoading) {
    return (
      <div
        role="status"
        className={`tp-stage-bg flex items-center justify-center p-6 ${isEmbedded ? 'min-h-[260px]' : 'min-h-screen'}`}
      >
        <div className="w-full max-w-xl space-y-4">
          <div className="tp-shimmer h-10 w-48 rounded-xl" />
          <div className="tp-shimmer h-64 rounded-2xl border border-[#BFD3EE]/70" />
        </div>
      </div>
    );
  }

  const { schema } = payload;
  const isFrosted = schema.theme.presetId === 'tp-frosted' || schema.theme.presetId === 'glacial-mist';

  return (
    <div
      className={`pb-safe px-4 py-8 md:py-12 ${isEmbedded ? '' : 'min-h-screen'}`}
      style={{
        backgroundColor: schema.theme.backgroundColor,
        color: schema.theme.textColor,
        ...(isFrosted ? { backgroundImage: FROSTED_STAGE_GRADIENT } : {}),
      }}
    >
      {editError ? (
        <section
          role="alert"
          className="tp-glass-heavy mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-[#BFD3EE]/80 p-8 text-center text-[#121A2B]"
        >
          <AlertCircle className="size-6 text-[#DC2626]" />
          <p className="text-sm font-medium">{editError}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setRetrySeed((n) => n + 1)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-4 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8]"
            >
              <RotateCw className="size-3.5" />
              重试
            </button>
            <button
              type="button"
              onClick={clearEditMode}
              className="tp-btn-primary inline-flex min-h-11 items-center rounded-xl px-4 text-xs font-medium"
            >
              填写新表单
            </button>
          </div>
        </section>
      ) : (
        <FormRenderer
          key={editSession ? `${schema.id}:${editSession.subId}` : schema.id}
          schema={schema}
          isFull={payload.isFull}
          remainingSlots={payload.remainingSlots}
          notYetOpen={payload.notYetOpen}
          accessPassword={accessPassword}
          optionCounts={payload.optionCounts}
          editSession={editSession}
          onOpenReached={handleOpenReached}
        />
      )}
      <footer className="mt-8 flex items-center justify-center gap-2 text-[11px] opacity-75">
        <img
          src="/brand/frosted/tp-mark.webp"
          alt="TP"
          width={18}
          height={18}
          className="h-[18px] w-[18px] object-contain drop-shadow-[0_2px_6px_rgba(37,99,235,0.22)]"
        />
        <span className="font-semibold tracking-wide">TP FORM</span>
      </footer>
    </div>
  );
}

export default function App() {
  const route = useRoute();

  return (
    <MotionConfig reducedMotion="user">
      {route.view === 'public' ? (
        <StandaloneFormPage key={route.id} formId={route.id} />
      ) : (
        <Suspense fallback={<StudioFallback />}>
          <StudioApp view={route.view} formId={route.view === 'studio' ? route.id : undefined} />
        </Suspense>
      )}
    </MotionConfig>
  );
}

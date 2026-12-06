import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowUpRight, Eye, EyeOff, LoaderCircle, Smartphone } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../../core/stores/authStore.ts';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../ui/motion.ts';

type AuthMode = 'login' | 'register';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MODES: Array<{ id: AuthMode; label: string }> = [
  { id: 'login', label: '登录' },
  { id: 'register', label: '创建账号' },
];

export function AuthPage() {
  const { hasAnyUser, loading, login, register } = useAuthStore(
    useShallow((s) => ({
      hasAnyUser: s.hasAnyUser,
      loading: s.loading,
      login: s.login,
      register: s.register,
    }))
  );
  const [mode, setMode] = useState<AuthMode>(() => (hasAnyUser ? 'login' : 'register'));
  const [modeTouched, setModeTouched] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modeTouched && !hasAnyUser) {
      setMode('register');
    }
  }, [hasAnyUser, modeTouched]);

  const switchMode = (next: AuthMode) => {
    setModeTouched(true);
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanEmail = email.trim();
    const cleanName = name.trim();
    if (mode === 'register' && !cleanName) {
      setError('请输入姓名');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('请输入有效的邮箱地址');
      return;
    }
    if (password.length < 6) {
      setError('密码长度至少为 6 位');
      return;
    }

    setError(null);
    try {
      if (mode === 'login') {
        await login(cleanEmail, password);
      } else {
        await register({
          email: cleanEmail,
          password,
          name: cleanName,
          workspaceName: workspaceName.trim() || undefined,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : mode === 'login' ? '登录失败，请重试' : '注册失败，请重试');
    }
  };

  const inputClass =
    'min-h-11 w-full rounded-xl border border-[#BFD3EE]/85 bg-white/90 px-3.5 text-base text-[#121A2B] placeholder:text-[#94A3B8] shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] outline-none transition-[border-color,background-color,box-shadow] duration-150 hover:border-[#93C5FD] focus:border-[#2563EB] focus:bg-white focus:ring-3 focus:ring-[#3B82F6]/15 disabled:opacity-60 sm:text-sm';

  return (
    <main className="tp-stage-bg pb-safe relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-[34rem] -translate-x-1/2 rounded-full opacity-70 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(96, 165, 250, 0.28) 0%, rgba(191, 219, 254, 0.14) 55%, rgba(238, 243, 250, 0) 75%)',
        }}
      />

      <motion.section
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
        aria-label={mode === 'login' ? '账号登录' : '创建账号'}
        className="tp-glass-heavy relative z-10 w-full max-w-[400px] rounded-[26px] border border-[#BFD3EE]/80 p-6 sm:p-8"
      >
        <div className="mb-6 flex flex-col items-center">
          <div className="mb-3 grid size-14 place-items-center rounded-2xl border border-[#BFD3EE]/85 bg-gradient-to-b from-white to-[#EEF5FF] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_24px_-12px_rgba(37,99,235,0.34)]">
            <img
              src="/brand/frosted/tp-mark.webp"
              alt="TP Form"
              width={36}
              height={36}
              className="size-9 object-contain drop-shadow-[0_3px_8px_rgba(37,99,235,0.28)]"
            />
          </div>
          <h1 className="text-xl font-bold tracking-[-0.025em] text-[#121A2B]">TP Form</h1>
        </div>

        <div
          role="tablist"
          aria-label="认证方式"
          className="mb-5 grid grid-cols-2 rounded-xl border border-[#BFD3EE]/70 bg-[#E5EFFB]/70 p-1"
        >
          {MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={loading}
                onClick={() => switchMode(item.id)}
                className={`relative flex min-h-11 items-center justify-center rounded-lg text-xs font-semibold transition-colors sm:min-h-9 ${
                  active ? 'text-[#121A2B]' : 'text-[#475569] hover:text-[#121A2B]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg border border-[#BFD3EE]/75 bg-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_8px_-4px_rgba(15,23,42,0.16)]"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-[#121A2B]">
                姓名
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                required
                disabled={loading}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="姓名"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#121A2B]">
              邮箱
            </label>
            <input
              id="auth-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              disabled={loading}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="name@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#121A2B]">
              密码
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={6}
                required
                disabled={loading}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="至少 6 位"
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-r-xl text-[#64748B] transition-colors hover:text-[#121A2B]"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-workspace" className="mb-1.5 block text-xs font-medium text-[#121A2B]">
                工作区名称 <span className="font-normal text-[#64748B]">(可选)</span>
              </label>
              <input
                id="auth-workspace"
                type="text"
                autoComplete="organization"
                disabled={loading}
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="产品团队"
                className={inputClass}
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#FCA5A5]/90 bg-[#FEF2F2]/95 px-3 py-2.5 text-xs font-medium text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-[#DC2626]" />
              <span className="break-words">{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="tp-btn-primary mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <LoaderCircle className="size-4 animate-spin" />}
            <span>{loading ? (mode === 'login' ? '登录中...' : '创建中...') : mode === 'login' ? '登录' : '创建账号'}</span>
          </button>
        </form>

        <div className="mt-5 flex justify-center border-t border-[#BFD3EE]/55 pt-4">
          <a
            href="https://github.com/TPGoFighting/tp-form/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#BFD3EE]/80 bg-white/80 px-4 text-xs font-medium text-[#334155] transition-colors hover:border-[#3B82F6] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] sm:min-h-9"
          >
            <Smartphone className="size-3.5 text-[#2563EB]" />
            <span>下载 App</span>
            <ArrowUpRight className="size-3.5 text-[#64748B]" />
          </a>
        </div>
      </motion.section>
    </main>
  );
}

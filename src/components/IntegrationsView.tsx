import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { useShallow } from 'zustand/react/shallow';
import {
  Bell,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  FileSpreadsheet,
  KeyRound,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Shuffle,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import { useDevMode } from '../core/stores/devModeStore.ts';
import { useStudioStore } from '../core/stores/studioStore.ts';
import { api } from '../core/api.ts';
import { generateE2EEKeyPair } from '../shared/crypto.ts';
import type {
  BotWebhookConfig,
  DeliveryLog,
  NotificationsConfig,
  OutboxEventRecord,
  WebhookConfig,
} from '../shared/schema.ts';
import { SpecularSurface } from './ui/FrostedGlass.tsx';
import { EASE_OUT_EXPO, SPRING_SMOOTH } from './ui/motion.ts';
import { TpSwitch } from './ui/Primitives.tsx';

const fieldInputClass =
  'min-h-11 w-full rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 text-sm text-[#121A2B] placeholder:text-[#64748B] transition-[border-color,box-shadow,background-color] focus:border-[#3B82F6] focus:bg-white focus:ring-3 focus:ring-[#3B82F6]/12 focus:outline-none sm:min-h-9 sm:text-xs';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BOT_PROVIDERS: ReadonlyArray<{ id: BotWebhookConfig['provider']; label: string; placeholder: string }> = [
  { id: 'wecom', label: '企业微信', placeholder: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...' },
  { id: 'feishu', label: '飞书', placeholder: 'https://open.feishu.cn/open-apis/bot/v2/hook/...' },
  { id: 'dingtalk', label: '钉钉', placeholder: 'https://oapi.dingtalk.com/robot/send?access_token=...' },
];

const OUTBOX_STATUS_META: Record<OutboxEventRecord['status'], { label: string; cls: string }> = {
  pending: { label: '待投递', cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
  processing: { label: '投递中', cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]' },
  done: { label: '已完成', cls: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]' },
  dlq: { label: '死信 DLQ', cls: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]' },
};

function generateSecret(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    return 'whsec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return 'whsec_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function getWebhookUrlIssue(raw: string): { blocking: boolean; message: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return { blocking: true, message: '请输入 https:// 回调地址' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { blocking: true, message: 'URL 格式无效' };
  }
  if (parsed.protocol === 'http:') {
    return { blocking: false, message: '建议使用 https://' };
  }
  if (parsed.protocol !== 'https:') {
    return { blocking: true, message: '仅支持 https:// 地址' };
  }
  return null;
}

function triggerRecoveryDownload(formId: string, formTitle: string, fingerprint: string, privateKeyJwk: JsonWebKey) {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          formId,
          formTitle,
          fingerprint,
          privateKeyJwk,
          exportedAt: new Date().toISOString(),
        },
        null,
        2
      ),
    ],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tpform-recovery-${formId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

interface PendingE2eeKey {
  mode: 'enable' | 'rotate';
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
  downloaded: boolean;
  acknowledged: boolean;
}

interface HeaderDraftRow {
  id: string;
  key: string;
  value: string;
}

function HeaderRowsEditor({
  headers,
  onChange,
}: {
  headers: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const [rows, setRows] = useState<HeaderDraftRow[]>(() =>
    Object.entries(headers).map(([key, value], idx) => ({ id: `hdr_${idx}_${key}`, key, value }))
  );

  const syncToParent = (nextRows: HeaderDraftRow[]) => {
    setRows(nextRows);
    const record: Record<string, string> = {};
    for (const row of nextRows) {
      const k = row.key.trim();
      if (k) record[k] = row.value;
    }
    onChange(record);
  };

  return (
    <div className="space-y-2 border-t border-[#BFD3EE]/55 pt-2.5">
      {rows.map((row) => (
        <div key={row.id} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
          <input
            type="text"
            value={row.key}
            placeholder="Header Key"
            onChange={(e) =>
              syncToParent(rows.map((item) => (item.id === row.id ? { ...item, key: e.target.value } : item)))
            }
            className="h-11 min-w-0 flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white px-2.5 font-mono text-xs text-[#121A2B] placeholder:text-[#94A3B8] focus:border-[#3B82F6] focus:outline-none sm:h-8"
          />
          <input
            type="text"
            value={row.value}
            placeholder="Header Value"
            onChange={(e) =>
              syncToParent(rows.map((item) => (item.id === row.id ? { ...item, value: e.target.value } : item)))
            }
            className="h-11 min-w-0 flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white px-2.5 font-mono text-xs text-[#121A2B] placeholder:text-[#94A3B8] focus:border-[#3B82F6] focus:outline-none sm:h-8"
          />
          <button
            type="button"
            aria-label="删除请求头"
            onClick={() => syncToParent(rows.filter((item) => item.id !== row.id))}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] sm:size-8"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows((prev) => [...prev, { id: 'hdr_' + Math.random().toString(36).slice(2, 8), key: '', value: '' }])
        }
        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-dashed border-[#BFD3EE] bg-white/70 px-2.5 text-[11px] font-medium text-[#475569] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-7"
      >
        <Plus className="size-3" />
        添加请求头
      </button>
    </div>
  );
}

export function IntegrationsView() {
  const devMode = useDevMode();
  const { form, mutateForm, cachePrivateKey, privateKey, insertField, setActiveTab } = useStudioStore(
    useShallow((s) => ({
      form: s.form,
      mutateForm: s.mutateForm,
      cachePrivateKey: s.cachePrivateKey,
      privateKey: s.form ? s.privateKeys[s.form.id] : undefined,
      insertField: s.insertField,
      setActiveTab: s.setActiveTab,
    }))
  );
  const [deliveries, setDeliveries] = useState<DeliveryLog[]>([]);
  const [outbox, setOutbox] = useState<OutboxEventRecord[]>([]);
  const [logsRefreshing, setLogsRefreshing] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [expandedHeaders, setExpandedHeaders] = useState<Record<string, boolean>>({});
  const [emailDraft, setEmailDraft] = useState('');
  const [pendingE2ee, setPendingE2ee] = useState<PendingE2eeKey | null>(null);
  const [e2eeGenerating, setE2eeGenerating] = useState(false);
  const [confirmDisableE2ee, setConfirmDisableE2ee] = useState(false);

  const formId = form?.id;

  const refreshQueueAndLogs = useCallback(async () => {
    if (!formId || !devMode) return;
    setLogsRefreshing(true);
    try {
      const [deliv, events] = await Promise.all([
        api.listDeliveries(formId).catch(() => [] as DeliveryLog[]),
        api.listOutbox(formId).catch(() => [] as OutboxEventRecord[]),
      ]);
      setDeliveries(deliv);
      setOutbox(events);
    } finally {
      setLogsRefreshing(false);
    }
  }, [devMode, formId]);

  useEffect(() => {
    void refreshQueueAndLogs();
  }, [refreshQueueAndLogs]);

  const dlqCount = useMemo(() => outbox.filter((e) => e.status === 'dlq').length, [outbox]);
  const pendingCount = useMemo(
    () => outbox.filter((e) => e.status === 'pending' || e.status === 'processing').length,
    [outbox]
  );

  if (!form) return null;

  const notifications: NotificationsConfig = form.integrations.notifications ?? {};
  const adminEmails = notifications.adminEmails ?? [];
  const botWebhooks = notifications.botWebhooks ?? [];

  const updateNotifications = (updater: (prev: NotificationsConfig) => NotificationsConfig) => {
    mutateForm((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        notifications: updater(prev.integrations.notifications ?? {}),
      },
    }));
  };

  const commitAdminEmails = (raw: string) => {
    const tokens = raw
      .split(/[,;\s\n]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;
    const invalid = tokens.filter((t) => !EMAIL_RE.test(t));
    const valid = tokens.filter((t) => EMAIL_RE.test(t));
    if (valid.length > 0) {
      updateNotifications((prev) => ({
        ...prev,
        adminEmails: [...new Set([...(prev.adminEmails ?? []), ...valid])],
      }));
    }
    if (invalid.length > 0) {
      toast.error(`邮箱格式无效：${invalid.join(', ')}`);
      setEmailDraft(invalid.join(', '));
    } else {
      setEmailDraft('');
    }
  };

  const addBotWebhook = () => {
    const bot: BotWebhookConfig = {
      id: 'bot_' + Math.random().toString(36).slice(2, 8),
      provider: 'wecom',
      name: '群通知机器人',
      url: '',
      enabled: false,
    };
    updateNotifications((prev) => ({
      ...prev,
      botWebhooks: [...(prev.botWebhooks ?? []), bot],
    }));
  };

  const updateWebhook = (id: string, patch: Partial<WebhookConfig>) => {
    mutateForm((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        webhooks: prev.integrations.webhooks.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      },
    }));
  };

  const addWebhook = () => {
    const newHook: WebhookConfig = {
      id: 'wh_' + Math.random().toString(36).slice(2, 8),
      name: '业务回调',
      url: '',
      secret: generateSecret(),
      enabled: false,
      headers: {},
    };
    mutateForm((prev) => ({
      ...prev,
      integrations: { ...prev.integrations, webhooks: [...prev.integrations.webhooks, newHook] },
    }));
  };

  const handleTestWebhook = async (hook: WebhookConfig) => {
    const issue = getWebhookUrlIssue(hook.url);
    if (issue?.blocking) {
      toast.error(issue.message);
      return;
    }
    setTestResult('发送测试中…');
    try {
      const res = await api.testWebhook(form.id, {
        url: hook.url.trim(),
        secret: hook.secret,
        headers: hook.headers,
      });
      setTestResult(
        `${res.success ? '成功' : '失败'} · HTTP ${res.statusCode} · ${res.latencyMs}ms · 签名 ${res.signature.slice(0, 18)}…`
      );
      if (res.success) {
        toast.success(`Webhook 测试成功 · HTTP ${res.statusCode} (${res.latencyMs}ms)`);
      } else {
        toast.error(`Webhook 测试失败 · HTTP ${res.statusCode}`);
      }
      void refreshQueueAndLogs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '测试失败';
      setTestResult(msg);
      toast.error(`Webhook 测试失败：${msg}`);
    }
  };

  const handleReplay = async (logId: string) => {
    try {
      await api.replayDelivery(logId);
      await refreshQueueAndLogs();
      toast.success('已重新投递 Webhook 事件');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重新投递失败');
    }
  };

  const handleRetryOutbox = async (eventId: string) => {
    setRetryingId(eventId);
    try {
      await api.retryOutbox(eventId);
      await refreshQueueAndLogs();
      toast.success('已加入重试队列');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重新投递失败');
    } finally {
      setRetryingId(null);
    }
  };

  const openE2eeSetup = async (mode: 'enable' | 'rotate') => {
    if (e2eeGenerating) return;
    setE2eeGenerating(true);
    try {
      const kp = await generateE2EEKeyPair();
      setPendingE2ee({
        mode,
        publicKeyJwk: kp.publicKeyJwk,
        privateKeyJwk: kp.privateKeyJwk,
        fingerprint: kp.fingerprint,
        downloaded: false,
        acknowledged: false,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'E2EE 密钥生成失败');
    } finally {
      setE2eeGenerating(false);
    }
  };

  const confirmApplyE2ee = () => {
    if (!pendingE2ee || !pendingE2ee.downloaded || !pendingE2ee.acknowledged) return;
    cachePrivateKey(form.id, pendingE2ee.privateKeyJwk);
    mutateForm((prev) => ({
      ...prev,
      integrations: {
        ...prev.integrations,
        googleSheets: { ...prev.integrations.googleSheets, enabled: false },
      },
      security: {
        ...prev.security,
        e2eeEnabled: true,
        publicKeyJwk: pendingE2ee.publicKeyJwk,
        keyFingerprint: pendingE2ee.fingerprint,
      },
    }));
    toast.success(
      pendingE2ee.mode === 'rotate' ? '已轮换 E2EE 密钥对（旧答卷仍需旧私钥解密）' : '已启用端到端零知识加密'
    );
    setPendingE2ee(null);
  };

  const handleConfirmDisableE2ee = () => {
    mutateForm((prev) => ({
      ...prev,
      security: { ...prev.security, e2eeEnabled: false },
    }));
    setConfirmDisableE2ee(false);
    toast.success('已关闭端到端加密（新提交将按明文存储）');
  };

  const allFields = form.pages
    .flatMap((p) => p.fields)
    .filter((f) => f.type !== 'heading' && f.type !== 'paragraph' && f.type !== 'divider');

  return (
    <div className="tp-stage-bg flex-1 overflow-y-auto p-4 pb-24 sm:p-6 md:p-8 md:pb-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* E2EE & GDPR Security Section */}
        {devMode && (
        <SpecularSurface className="tp-ceramic-card rounded-2xl p-5 sm:p-6">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BFD3EE]/65 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#BFD3EE]/90 bg-[#EFF6FF] shadow-[0_6px_18px_-8px_rgba(37,99,235,0.45)]">
                  <img
                    src="/brand/frosted/cube-prism.webp"
                    alt="Zero-Knowledge E2EE"
                    width={44}
                    height={44}
                    className="h-full w-full scale-115 object-cover"
                  />
                </div>
                <h2 className="text-sm font-semibold text-[#121A2B]">端到端零知识加密 (E2EE) 与隐私合规</h2>
              </div>

              {form.security.e2eeEnabled ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={e2eeGenerating}
                    onClick={() => void openE2eeSetup('rotate')}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#BFD3EE]/85 bg-white/90 px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] disabled:opacity-50 sm:min-h-8"
                  >
                    <RefreshCw className="size-3.5" />
                    轮换密钥
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisableE2ee(true)}
                    className="min-h-11 rounded-xl border border-[#FCA5A5]/85 bg-white/85 px-3 text-xs font-medium text-[#DC2626] transition-[border-color,background-color,transform] hover:border-[#DC2626] hover:bg-[#FEF2F2] active:scale-[0.97] sm:min-h-8"
                  >
                    关闭加密
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={e2eeGenerating}
                  onClick={() => void openE2eeSetup('enable')}
                  className="tp-btn-ice inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium disabled:opacity-50 sm:min-h-8"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {e2eeGenerating ? '生成中…' : '启用 E2EE 密钥对'}
                </button>
              )}
            </div>

            <AnimatePresence initial={false}>
              {form.security.e2eeEnabled && (
                <motion.div
                  key="e2ee-fingerprint-banner"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, transition: { duration: 0.15, ease: EASE_OUT_EXPO } }}
                  transition={SPRING_SMOOTH}
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#93C5FD]/80 bg-[#EFF6FF]/75 px-4 py-3 text-xs"
                >
                  <div className="font-semibold text-[#121A2B]">
                    公钥指纹：<span className="font-mono text-[#2563EB]">{form.security.keyFingerprint}</span>
                  </div>
                  {privateKey && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerRecoveryDownload(
                          form.id,
                          form.title,
                          form.security.keyFingerprint ?? '',
                          privateKey
                        )
                      }
                      className="tp-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 font-medium sm:min-h-8"
                    >
                      <Download className="h-3.5 w-3.5" />
                      再次下载私钥 (.json)
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">GDPR / CCPA 数据保留期限</label>
                <select
                  value={form.security.retentionDays}
                  onChange={(e) =>
                    mutateForm((prev) => ({
                      ...prev,
                      security: { ...prev.security, retentionDays: Number(e.target.value) as 30 | 90 | 365 | 0 },
                    }))
                  }
                  className={fieldInputClass}
                >
                  <option value={30}>30 天</option>
                  <option value={90}>90 天</option>
                  <option value={365}>365 天</option>
                  <option value={0}>永久保留</option>
                </select>
              </div>
              <div className="flex items-end">
                <div className="flex min-h-11 w-full items-center justify-between rounded-xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/80 px-3.5 text-xs sm:min-h-9">
                  <label htmlFor="honeypot-switch" className="cursor-pointer font-medium text-[#121A2B]">
                    隐形蜜罐反垃圾防护 (Honeypot)
                  </label>
                  <TpSwitch
                    id="honeypot-switch"
                    checked={form.security.honeypotEnabled}
                    onCheckedChange={(checked) =>
                      mutateForm((prev) => ({
                        ...prev,
                        security: { ...prev.security, honeypotEnabled: checked },
                      }))
                    }
                    ariaLabel="隐形蜜罐反垃圾防护"
                  />
                </div>
              </div>
            </div>
          </section>
        </SpecularSurface>
        )}

        {/* Native Notifications Card */}
        <SpecularSurface className="tp-ceramic-card rounded-2xl p-5 sm:p-6">
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BFD3EE]/65 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#BFD3EE]/80 bg-[#EFF6FF] text-[#2563EB]">
                  <Bell className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-[#121A2B]">消息通知与群机器人</h2>
              </div>
            </div>

            {/* Email Notifications */}
            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="admin-email-input" className="inline-flex items-center gap-1.5 font-medium text-[#121A2B]">
                    <Mail className="size-3.5 text-[#2563EB]" />
                    管理员提醒邮箱
                  </label>
                </div>
                <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-2.5 py-1.5 focus-within:border-[#3B82F6] focus-within:bg-white focus-within:ring-3 focus-within:ring-[#3B82F6]/12">
                  {adminEmails.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] py-0.5 pr-1 pl-2.5 font-mono text-[11px] text-[#1D4ED8]"
                    >
                      {email}
                      <button
                        type="button"
                        aria-label={`移除 ${email}`}
                        onClick={() =>
                          updateNotifications((prev) => ({
                            ...prev,
                            adminEmails: (prev.adminEmails ?? []).filter((item) => item !== email),
                          }))
                        }
                        className="grid size-4 place-items-center rounded-full hover:bg-[#DBEAFE]"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    id="admin-email-input"
                    type="text"
                    value={emailDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.endsWith(',') || val.endsWith('，')) {
                        commitAdminEmails(val.replace(/，/g, ','));
                      } else {
                        setEmailDraft(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitAdminEmails(emailDraft);
                      } else if (e.key === 'Backspace' && !emailDraft && adminEmails.length > 0) {
                        updateNotifications((prev) => ({
                          ...prev,
                          adminEmails: (prev.adminEmails ?? []).slice(0, -1),
                        }));
                      }
                    }}
                    onBlur={() => {
                      if (emailDraft.trim()) commitAdminEmails(emailDraft);
                    }}
                    placeholder={adminEmails.length ? '继续添加邮箱' : 'ops@company.com'}
                    className="h-7 min-w-44 flex-1 bg-transparent text-xs text-[#121A2B] placeholder:text-[#94A3B8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/75 p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="auto-reply-switch" className="cursor-pointer font-medium text-[#121A2B]">
                    受访者自动邮件回执
                  </label>
                  <TpSwitch
                    id="auto-reply-switch"
                    checked={Boolean(notifications.autoReplyEmail)}
                    onCheckedChange={(checked) =>
                      updateNotifications((prev) => ({ ...prev, autoReplyEmail: checked }))
                    }
                    ariaLabel="受访者自动邮件回执"
                  />
                </div>
                {notifications.autoReplyEmail && (
                  <div className="mt-3 space-y-2.5 border-t border-[#BFD3EE]/55 pt-3">
                    <input
                      type="text"
                      value={notifications.autoReplySubject ?? ''}
                      onChange={(e) =>
                        updateNotifications((prev) => ({ ...prev, autoReplySubject: e.target.value }))
                      }
                      placeholder="回执主题"
                      className={fieldInputClass}
                    />
                    <textarea
                      rows={2}
                      value={notifications.autoReplyBody ?? ''}
                      onChange={(e) =>
                        updateNotifications((prev) => ({ ...prev, autoReplyBody: e.target.value }))
                      }
                      placeholder="回执正文"
                      className="w-full rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 py-2 text-xs text-[#121A2B] placeholder:text-[#64748B] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Bot Webhooks */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#121A2B]">
                  <Bot className="size-3.5 text-[#2563EB]" />
                  群机器人通知
                </span>
                <button
                  type="button"
                  onClick={addBotWebhook}
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-[#BFD3EE]/85 bg-white px-3 text-xs font-medium text-[#121A2B] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:min-h-8"
                >
                  <Plus className="size-3.5" />
                  添加机器人
                </button>
              </div>
              {botWebhooks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#BFD3EE]/80 bg-white/55 px-4 py-4 text-center text-[#64748B]">
                  暂无机器人
                </div>
              ) : (
                <div className="space-y-2">
                  {botWebhooks.map((bot) => {
                    const providerMeta = BOT_PROVIDERS.find((p) => p.id === bot.provider) ?? BOT_PROVIDERS[0];
                    const urlIssue = bot.url.trim() ? getWebhookUrlIssue(bot.url) : null;
                    return (
                      <div key={bot.id} className="space-y-1.5 rounded-xl border border-[#BFD3EE]/70 bg-white/80 p-3">
                        <div className="grid gap-2 md:grid-cols-12 md:items-center">
                          <select
                            aria-label="机器人平台"
                            value={bot.provider}
                            onChange={(e) =>
                              updateNotifications((prev) => ({
                                ...prev,
                                botWebhooks: (prev.botWebhooks ?? []).map((item) =>
                                  item.id === bot.id
                                    ? { ...item, provider: e.target.value as BotWebhookConfig['provider'] }
                                    : item
                                ),
                              }))
                            }
                            className="h-11 rounded-lg border border-[#BFD3EE]/80 bg-white px-2 text-xs font-medium text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:h-8 md:col-span-2"
                          >
                            {BOT_PROVIDERS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={bot.name}
                            onChange={(e) =>
                              updateNotifications((prev) => ({
                                ...prev,
                                botWebhooks: (prev.botWebhooks ?? []).map((item) =>
                                  item.id === bot.id ? { ...item, name: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder="备注名称"
                            className="h-11 rounded-lg border border-[#BFD3EE]/80 bg-white px-2.5 text-xs text-[#121A2B] focus:border-[#3B82F6] focus:outline-none sm:h-8 md:col-span-3"
                          />
                          <input
                            type="url"
                            value={bot.url}
                            onChange={(e) =>
                              updateNotifications((prev) => ({
                                ...prev,
                                botWebhooks: (prev.botWebhooks ?? []).map((item) =>
                                  item.id === bot.id ? { ...item, url: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder={providerMeta.placeholder}
                            className="h-11 rounded-lg border border-[#BFD3EE]/80 bg-white px-2.5 font-mono text-xs text-[#121A2B] placeholder:text-[#94A3B8] focus:border-[#3B82F6] focus:outline-none sm:h-8 md:col-span-5"
                          />
                          <div className="flex items-center justify-end gap-2 md:col-span-2">
                            <TpSwitch
                              checked={bot.enabled}
                              onCheckedChange={(checked) => {
                                if (checked && getWebhookUrlIssue(bot.url)?.blocking) {
                                  toast.error('请先填写有效的 https:// 机器人地址');
                                  return;
                                }
                                updateNotifications((prev) => ({
                                  ...prev,
                                  botWebhooks: (prev.botWebhooks ?? []).map((item) =>
                                    item.id === bot.id ? { ...item, enabled: checked } : item
                                  ),
                                }));
                              }}
                              ariaLabel={`启用 ${bot.name}`}
                            />
                            <button
                              type="button"
                              aria-label={`删除 ${bot.name}`}
                              onClick={() =>
                                updateNotifications((prev) => ({
                                  ...prev,
                                  botWebhooks: (prev.botWebhooks ?? []).filter((item) => item.id !== bot.id),
                                }))
                              }
                              className="grid size-11 place-items-center rounded-lg text-[#DC2626] transition-colors hover:bg-[#FEF2F2] sm:size-8"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>
                        {urlIssue && (
                          <p className={`text-[11px] ${urlIssue.blocking ? 'text-[#DC2626]' : 'text-[#B45309]'}`}>
                            {urlIssue.message}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </SpecularSurface>

        {/* Webhook + Outbox DLQ Section */}
        {devMode && (
        <SpecularSurface className="tp-ceramic-card rounded-2xl p-5 sm:p-6">
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#BFD3EE]/80 bg-[#EFF6FF] text-[#2563EB]">
                  <Webhook className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-[#121A2B]">Webhook 异步事件投递</h2>
              </div>
              <button
                type="button"
                onClick={addWebhook}
                className="tp-btn-primary inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-xs font-medium sm:min-h-8"
              >
                <Plus className="h-3.5 w-3.5" />
                添加 Webhook
              </button>
            </div>

            {testResult && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#BFD3EE]/75 bg-[#EFF6FF]/75 px-3 py-2 font-mono text-xs text-[#121A2B]">
                <span className="min-w-0 break-all">{testResult}</span>
                <button
                  type="button"
                  aria-label="关闭测试结果"
                  onClick={() => setTestResult(null)}
                  className="shrink-0 text-[#64748B] hover:text-[#121A2B]"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-3">
              {form.integrations.webhooks.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#BFD3EE]/80 bg-white/55 px-4 py-5 text-center text-xs text-[#64748B]">
                  暂无 Webhook
                </div>
              )}
              {form.integrations.webhooks.map((hook) => {
                const headerCount = Object.keys(hook.headers ?? {}).length;
                const headersOpen = Boolean(expandedHeaders[hook.id]);
                const urlIssue = hook.url.trim() || hook.enabled ? getWebhookUrlIssue(hook.url) : null;
                return (
                  <div
                    key={hook.id}
                    className="space-y-2.5 rounded-xl border border-[#BFD3EE]/75 bg-white/80 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <TpSwitch
                          checked={hook.enabled}
                          onCheckedChange={(checked) => {
                            if (checked && getWebhookUrlIssue(hook.url)?.blocking) {
                              toast.error('请先输入有效的 https:// 回调地址后再启用');
                              return;
                            }
                            updateWebhook(hook.id, { enabled: checked });
                          }}
                          ariaLabel={`启用 ${hook.name || 'Webhook'}`}
                        />
                        <input
                          type="text"
                          value={hook.name}
                          onChange={(e) => updateWebhook(hook.id, { name: e.target.value })}
                          placeholder="Webhook 名称"
                          className="h-9 min-w-0 max-w-52 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-xs font-semibold text-[#121A2B] transition-colors hover:border-[#BFD3EE]/70 hover:bg-white focus:border-[#3B82F6] focus:bg-white focus:outline-none sm:h-7"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHeaders((prev) => ({ ...prev, [hook.id]: !prev[hook.id] }))
                          }
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#BFD3EE]/75 bg-white px-2.5 font-medium text-[#475569] transition-colors hover:border-[#3B82F6] hover:text-[#121A2B] sm:min-h-8"
                        >
                          请求头{headerCount > 0 ? ` (${headerCount})` : ''}
                          {headersOpen ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTestWebhook(hook)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[#BFD3EE]/80 bg-white/90 px-2.5 font-medium text-[#121A2B] transition-[border-color,background-color,transform] hover:border-[#3B82F6] hover:bg-[#EFF6FF]/75 active:scale-[0.97] sm:min-h-8"
                        >
                          <Send className="h-3 w-3 text-[#2563EB]" />
                          测试
                        </button>
                        <button
                          type="button"
                          aria-label={`删除 ${hook.name || 'Webhook'}`}
                          onClick={() =>
                            mutateForm((prev) => ({
                              ...prev,
                              integrations: {
                                ...prev.integrations,
                                webhooks: prev.integrations.webhooks.filter((w) => w.id !== hook.id),
                              },
                            }))
                          }
                          className="flex size-11 items-center justify-center rounded-lg text-[#DC2626] transition-colors hover:bg-[#FEF2F2] sm:size-8"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 md:grid-cols-12">
                      <div className="md:col-span-7">
                        <input
                          type="url"
                          value={hook.url}
                          onChange={(e) => updateWebhook(hook.id, { url: e.target.value })}
                          placeholder="https://api.yourdomain.com/webhook"
                          className="h-11 w-full rounded-lg border border-[#BFD3EE]/80 bg-white/95 px-2.5 font-mono text-[#121A2B] placeholder:text-[#94A3B8] transition-[border-color,box-shadow] focus:border-[#3B82F6] focus:ring-3 focus:ring-[#3B82F6]/12 focus:outline-none sm:h-8"
                        />
                        {urlIssue && (
                          <p className={`mt-1 text-[11px] ${urlIssue.blocking ? 'text-[#DC2626]' : 'text-[#B45309]'}`}>
                            {urlIssue.message}
                          </p>
                        )}
                      </div>
                      <div className="flex items-start gap-1.5 md:col-span-5">
                        <input
                          type="text"
                          value={hook.secret}
                          onChange={(e) => updateWebhook(hook.id, { secret: e.target.value })}
                          placeholder="HMAC Signing Secret"
                          className="h-11 min-w-0 flex-1 rounded-lg border border-[#BFD3EE]/80 bg-white/95 px-2.5 font-mono text-[#121A2B] placeholder:text-[#94A3B8] transition-[border-color,box-shadow] focus:border-[#3B82F6] focus:ring-3 focus:ring-[#3B82F6]/12 focus:outline-none sm:h-8"
                        />
                        <button
                          type="button"
                          title="随机生成密钥"
                          aria-label="随机生成密钥"
                          onClick={() => {
                            updateWebhook(hook.id, { secret: generateSecret() });
                            toast.success('已生成新的 HMAC 签名密钥');
                          }}
                          className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#BFD3EE]/80 bg-white text-[#475569] transition-colors hover:border-[#3B82F6] hover:text-[#1D4ED8] sm:size-8"
                        >
                          <Shuffle className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    {headersOpen && (
                      <HeaderRowsEditor
                        key={`${form.id}-${hook.id}`}
                        headers={hook.headers ?? {}}
                        onChange={(nextHeaders) => updateWebhook(hook.id, { headers: nextHeaders })}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Outbox & Dead-Letter Queue Panel */}
            <div className="mt-6 border-t border-[#BFD3EE]/55 pt-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#121A2B]">Outbox 队列与死信队列 (DLQ)</span>
                  <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#1D4ED8]">
                    待投递 {pendingCount}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium tabular-nums ${
                      dlqCount > 0
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]'
                        : 'border-[#BFD3EE]/60 bg-[#F5F9FF] text-[#64748B]'
                    }`}
                  >
                    死信 {dlqCount}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={logsRefreshing}
                  onClick={() => void refreshQueueAndLogs()}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#2563EB] transition-colors hover:bg-[#EFF6FF] disabled:opacity-50 sm:min-h-7"
                >
                  <RefreshCw className={`size-3 ${logsRefreshing ? 'animate-spin' : ''}`} />
                  刷新
                </button>
              </div>

              {outbox.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#BFD3EE]/70 bg-white/50 px-4 py-3.5 text-xs text-[#64748B]">
                  暂无任务
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#BFD3EE]/70 bg-white/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F5F9FF]/90 text-[#475569]">
                      <tr>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">通道</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">目标</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">状态</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">重试</th>
                        <th className="px-3 py-2 font-medium">错误详情</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#BFD3EE]/55">
                      {outbox.map((ev) => {
                        const meta = OUTBOX_STATUS_META[ev.status] ?? OUTBOX_STATUS_META.pending;
                        return (
                          <tr key={ev.id} className="transition-colors hover:bg-[#EFF6FF]/45">
                            <td className="px-3 py-2 font-mono text-[11px] text-[#334155] whitespace-nowrap">
                              {ev.connector}
                            </td>
                            <td className="max-w-[200px] truncate px-3 py-2 font-mono text-[#121A2B]">
                              {ev.target}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.cls}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono tabular-nums text-[#475569]">{ev.attempts}</td>
                            <td className="max-w-[220px] truncate px-3 py-2 text-[#64748B]">
                              {ev.lastError || '—'}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              {ev.status === 'dlq' || ev.status === 'pending' ? (
                                <button
                                  type="button"
                                  disabled={retryingId === ev.id}
                                  onClick={() => void handleRetryOutbox(ev.id)}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#BFD3EE]/80 bg-white px-2.5 text-[11px] font-medium text-[#2563EB] transition-colors hover:border-[#3B82F6] hover:bg-[#EFF6FF] disabled:opacity-50 sm:min-h-6"
                                >
                                  <RotateCcw className="size-3" />
                                  {retryingId === ev.id ? '重试中…' : '重新投递'}
                                </button>
                              ) : (
                                <span className="text-[#94A3B8]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {deliveries.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold text-[#475569]">近期投递审计日志</div>
                <div className="overflow-x-auto rounded-xl border border-[#BFD3EE]/70 bg-white/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F5F9FF]/90 text-[#475569]">
                      <tr>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">通道</th>
                        <th className="px-3 py-2 font-medium">目标</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">状态</th>
                        <th className="px-3 py-2 font-medium">响应</th>
                        <th className="px-3 py-2 text-right font-medium whitespace-nowrap">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#BFD3EE]/55">
                      {deliveries.map((d) => (
                        <tr key={d.id} className="transition-colors hover:bg-[#EFF6FF]/45">
                          <td className="px-3 py-2 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                            {d.connector}
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 font-mono text-[#121A2B]">{d.target}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                                d.success ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-[#FEF2F2] text-[#DC2626]'
                              }`}
                            >
                              {d.statusCode || 'ERR'}
                            </span>
                          </td>
                          <td className="max-w-[200px] truncate px-3 py-2 text-[#475569]">{d.responseBody}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void handleReplay(d.id)}
                              className="inline-flex min-h-9 items-center gap-1 font-medium text-[#2563EB] hover:underline sm:min-h-0"
                            >
                              <RefreshCw className="h-3 w-3" />
                              重放
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </SpecularSurface>
        )}

        {/* Google Sheets & Stripe (Honest Demo Placeholders) */}
        <div className={devMode ? 'grid gap-6 md:grid-cols-2' : 'grid gap-6'}>
          <SpecularSurface className="tp-ceramic-card rounded-2xl p-5 sm:p-6">
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#BFD3EE]/80 bg-[#EFF6FF] text-[#2563EB]">
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-[#121A2B]">Google Sheets 同步</h3>
                      <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                        演示占位
                      </span>
                    </div>
                  </div>
                </div>
                <TpSwitch
                  id="google-sheets-switch"
                  disabled={form.security.e2eeEnabled}
                  checked={form.integrations.googleSheets.enabled}
                  onCheckedChange={(checked) =>
                    mutateForm((prev) => ({
                      ...prev,
                      integrations: {
                        ...prev.integrations,
                        googleSheets: { ...prev.integrations.googleSheets, enabled: checked },
                      },
                    }))
                  }
                  ariaLabel="启用 Google Sheets 同步"
                />
              </div>

              {form.security.e2eeEnabled ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/90 p-3 text-xs text-[#B45309]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>E2EE 已锁定同步</span>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <input
                    type="text"
                    value={form.integrations.googleSheets.spreadsheetId}
                    placeholder="Spreadsheet ID"
                    onChange={(e) =>
                      mutateForm((prev) => ({
                        ...prev,
                        integrations: {
                          ...prev.integrations,
                          googleSheets: { ...prev.integrations.googleSheets, spreadsheetId: e.target.value },
                        },
                      }))
                    }
                    className={`${fieldInputClass} font-mono`}
                  />
                  <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-[#BFD3EE]/70 bg-[#F5F9FF]/80 p-3">
                    {allFields.slice(0, 6).map((f, i) => (
                      <div key={f.id} className="flex items-center justify-between gap-3">
                        <span className="truncate pr-2 text-[#475569]">{f.label}</span>
                        <span className="shrink-0 rounded-md border border-[#BFD3EE]/70 bg-white/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#2563EB]">
                          Col {String.fromCharCode(65 + i)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </SpecularSurface>

          {devMode && (
          <SpecularSurface className="tp-ceramic-card rounded-2xl p-5 sm:p-6">
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#BFD3EE]/80 bg-[#EFF6FF] text-[#2563EB]">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-[#121A2B]">Stripe 支付集成</h3>
                      <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                        演示占位
                      </span>
                    </div>
                  </div>
                </div>
                <TpSwitch
                  id="stripe-switch"
                  checked={form.integrations.stripe.enabled}
                  onCheckedChange={(checked) =>
                    mutateForm((prev) => ({
                      ...prev,
                      integrations: {
                        ...prev.integrations,
                        stripe: { ...prev.integrations.stripe, enabled: checked },
                      },
                    }))
                  }
                  ariaLabel="启用 Stripe 支付集成"
                />
              </div>

              <div className="space-y-3 text-xs">
                <input
                  type="text"
                  value={form.integrations.stripe.publishableKey}
                  onChange={(e) =>
                    mutateForm((prev) => ({
                      ...prev,
                      integrations: {
                        ...prev.integrations,
                        stripe: { ...prev.integrations.stripe, publishableKey: e.target.value },
                      },
                    }))
                  }
                  placeholder="pk_test_..."
                  className={`${fieldInputClass} font-mono`}
                />
                <button
                  type="button"
                  onClick={() => {
                    insertField('payment');
                    setActiveTab('build');
                  }}
                  className="tp-btn-ice min-h-11 w-full rounded-xl font-medium sm:min-h-9"
                >
                  插入收款区块
                </button>
              </div>
            </section>
          </SpecularSurface>
          )}
        </div>
      </div>

      {devMode && (
        <>
          {/* E2EE Enable / Rotate Backup Confirmation Dialog */}
          <Dialog.Root
            open={Boolean(pendingE2ee)}
            onOpenChange={(next) => {
              if (!next) setPendingE2ee(null);
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/35 backdrop-blur-xs" />
              <Dialog.Content
                aria-describedby={undefined}
                className="tp-glass-heavy fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-2xl border border-[#BFD3EE]/85 p-5 text-[#121A2B] shadow-2xl focus:outline-none sm:p-6"
              >
                <Dialog.Title className="flex items-center gap-2 text-base font-semibold text-[#121A2B]">
                  <KeyRound className="size-4 text-[#2563EB]" />
                  {pendingE2ee?.mode === 'rotate' ? '轮换 E2EE 密钥对' : '启用端到端零知识加密'}
                </Dialog.Title>

                {pendingE2ee && (
                  <div className="mt-4 space-y-3.5 text-xs">
                    <div className="rounded-xl border border-[#BFD3EE]/75 bg-[#F5F9FF] px-3 py-2.5">
                      <div className="text-[11px] text-[#64748B]">新公钥指纹</div>
                      <div className="mt-0.5 break-all font-mono font-semibold text-[#1D4ED8]">
                        {pendingE2ee.fingerprint}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerRecoveryDownload(
                          form.id,
                          form.title,
                          pendingE2ee.fingerprint,
                          pendingE2ee.privateKeyJwk
                        );
                        setPendingE2ee((prev) => (prev ? { ...prev, downloaded: true } : null));
                        toast.success('私钥备份文件已下载');
                      }}
                      className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium transition-colors sm:min-h-10 ${
                        pendingE2ee.downloaded
                          ? 'border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                          : 'tp-btn-ice'
                      }`}
                    >
                      {pendingE2ee.downloaded ? <Check className="size-4" /> : <Download className="size-4" />}
                      {pendingE2ee.downloaded ? '已下载私钥 (.json)' : '下载私钥 (.json)'}
                    </button>

                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#BFD3EE]/70 bg-white/80 p-3">
                      <input
                        type="checkbox"
                        checked={pendingE2ee.acknowledged}
                        onChange={(e) =>
                          setPendingE2ee((prev) => (prev ? { ...prev, acknowledged: e.target.checked } : null))
                        }
                        className="size-4 shrink-0 rounded border-[#94A3B8] accent-[#2563EB]"
                      />
                      <span className="text-[#334155]">
                        已离线备份 <code className="font-mono">.json</code> 私钥
                      </span>
                    </label>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPendingE2ee(null)}
                        className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={!pendingE2ee.downloaded || !pendingE2ee.acknowledged}
                        onClick={confirmApplyE2ee}
                        className="tp-btn-primary min-h-11 rounded-xl px-4 text-xs font-medium disabled:opacity-45 sm:min-h-9"
                      >
                        {pendingE2ee.mode === 'rotate' ? '确认轮换' : '确认启用'}
                      </button>
                    </div>
                  </div>
                )}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          {/* Disable E2EE Confirmation Dialog */}
          <Dialog.Root open={confirmDisableE2ee} onOpenChange={setConfirmDisableE2ee}>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F172A]/35 backdrop-blur-xs" />
              <Dialog.Content
                aria-describedby={undefined}
                className="tp-glass-heavy fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-2xl border border-[#BFD3EE]/85 p-5 text-[#121A2B] shadow-2xl focus:outline-none"
              >
                <Dialog.Title className="text-base font-semibold text-[#121A2B]">关闭端到端加密？</Dialog.Title>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDisableE2ee(false)}
                    className="min-h-11 rounded-xl border border-[#BFD3EE]/80 bg-white px-3.5 text-xs font-medium text-[#475569] transition-colors hover:text-[#121A2B] sm:min-h-9"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDisableE2ee}
                    className="min-h-11 rounded-xl bg-[#DC2626] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] sm:min-h-9"
                  >
                    确认关闭
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      )}
    </div>
  );
}

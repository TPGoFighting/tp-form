import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { CeramicCard, PillButton, SectionHeader } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import type { BotWebhookConfig, DeliveryLog, GoogleSheetsConfig, NotificationsConfig, OutboxEventRecord, SecurityConfig, WebhookConfig } from '@/shared/schema';
import { useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { useToastStore } from '@/stores/toastStore';
import { colors } from '@/theme/tokens';
import { Choices, Input, report, StudioScreen, Toggle, ui } from '@/components/StudioPrimitives';
import { useStudio } from './_layout';

const providers = [['wecom', '企业微信'], ['feishu', '飞书'], ['dingtalk', '钉钉']] as const;
const retention = [[30, '30 天'], [90, '90 天'], [180, '180 天'], [365, '365 天'], [0, '永久']] as const;

function DevLabel() {
  return (
    <View style={{ backgroundColor: colors.obsidian, padding: 4, borderRadius: 4, borderCurve: 'continuous', alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[ui.muted, { color: colors.surface, includeFontPadding: false }]}>DEV</Text>
    </View>
  );
}

function columnName(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + columnName(index % 26);
}

export default function IntegrationsScreen() {
  const { id } = useStudio();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const editor = useEditorStore();
  const schema = editor.schema?.id === id ? editor.schema : null;
  const devMode = useDevModeStore((s) => s.devMode);
  const [filter, setFilter] = useState<'all' | 'failed'>('all');
  const [logs, setLogs] = useState<{ queue: OutboxEventRecord[]; deliveries: DeliveryLog[] }>();
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState('');
  const refresh = useCallback(async () => {
    if (!useDevModeStore.getState().devMode) return;
    const [queue, deliveries] = await Promise.all([api.listOutbox(id), api.listDeliveries(id)]);
    if (useDevModeStore.getState().devMode && useEditorStore.getState().schema?.id === id) setLogs({ queue, deliveries });
  }, [id]);

  useEffect(() => {
    if (!devMode || !id || !schema) return;
    void refresh().catch(report);
  }, [devMode, id, refresh, Boolean(schema)]);

  if (!schema) return null;
  const { integrations, security } = schema;
  const notifications = integrations.notifications ?? {};
  const sheets = integrations.googleSheets;
  const stripe = integrations.stripe;
  const hook = integrations.webhooks[0] ?? { id: 'webhook-primary', name: 'Webhook', enabled: false, url: '', secret: '', headers: {} };
  const fields = schema.pages.flatMap((page) => page.fields).filter((field) => !['heading', 'paragraph', 'divider', 'hidden'].includes(field.type));
  const notify = (patch: NotificationsConfig) => editor.mutateSchema((draft) => {
    draft.integrations.notifications = { ...draft.integrations.notifications, ...patch };
  });
  const bot = (provider: BotWebhookConfig['provider'], name: string, patch: Partial<BotWebhookConfig>) => {
    const current = notifications.botWebhooks ?? [];
    notify({ botWebhooks: [...current.filter((item) => item.provider !== provider), { id: provider, name, provider, url: '', enabled: false, ...current.find((item) => item.provider === provider), ...patch }] });
  };
  const setSheets = (patch: Partial<GoogleSheetsConfig>) => editor.mutateSchema((draft) => {
    draft.integrations.googleSheets = { ...draft.integrations.googleSheets, ...patch };
  });
  const setHook = (patch: Partial<WebhookConfig>) => editor.mutateSchema((draft) => {
    draft.integrations.webhooks = [{ ...hook, ...patch }, ...draft.integrations.webhooks.slice(1)];
  });
  const setSecurity = (patch: Partial<SecurityConfig>) => editor.mutateSchema((draft) => { Object.assign(draft.security, patch); });
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try { await task(); } catch (error) { report(error); } finally { setBusy(false); }
  };
  const save = () => run(async () => {
    if (!await editor.saveNow()) throw new Error(useEditorStore.getState().saveError ?? '保存失败');
    useToastStore.getState().show('已保存', 'success');
  });

  const queue = <CeramicCard style={ui.card}>
    <SectionHeader title="投递队列与日志" action={<DevLabel />} />
    <View style={ui.wrap}><Choices value={filter} options={[[ 'all', '全部'], ['failed', '失败']]} onChange={setFilter} />
      <PillButton label="刷新" disabled={busy} onPress={() => void run(refresh)} /></View>
    {logs?.queue.filter((row) => filter === 'all' || row.status === 'dlq').map((row) =>
      <View key={row.id} style={ui.row}><View style={ui.fill}>
        <Text style={ui.body} numberOfLines={1}>{row.connector} · {({ pending: '等待', processing: '投递中', done: '完成', dlq: '失败' })[row.status]}</Text>
        <Text style={ui.muted} numberOfLines={1}>{row.target} · {row.attempts} 次</Text>
      </View>{row.status === 'dlq' && <PillButton label="重试" disabled={busy} onPress={() => void run(async () => { await api.retryOutbox(row.id); await refresh(); })} />}</View>)}
    {logs?.deliveries.filter((row) => filter === 'all' || !row.success).map((row) =>
      <View key={row.id} style={ui.row}><View style={ui.fill}><Text style={ui.body} numberOfLines={1}>{row.connector} · {row.statusCode}</Text>
        <Text style={ui.muted} numberOfLines={1}>{row.target} · {new Date(row.createdAt).toLocaleString()}</Text></View>
        <PillButton label="重放" disabled={busy} onPress={() => void run(async () => { const result = await api.replayDelivery(row.id); await refresh(); if (!result.success) throw new Error(`投递失败 · ${result.statusCode}`); })} />
      </View>)}
    {logs && !logs.queue.length && !logs.deliveries.length && <Text style={ui.muted}>暂无投递记录</Text>}
  </CeramicCard>;

  const privacy = <CeramicCard style={ui.card}>
    <SectionHeader title="端到端加密与隐私" action={<DevLabel />} />
    <Text style={ui.body}>{security.e2eeEnabled ? '端到端加密已启用' : '端到端加密未启用'}</Text>
    {security.keyFingerprint && <Text style={ui.muted}>{security.keyFingerprint}</Text>}
    <Text style={ui.body}>数据保留期</Text>
    <Choices options={retention} value={security.retentionDays}
      onChange={(retentionDays) => setSecurity({ retentionDays })} />
    <Toggle label="蜜罐反垃圾" value={security.honeypotEnabled} onChange={(honeypotEnabled) => setSecurity({ honeypotEnabled })} />
    <Input label="隐私政策版本" value={security.privacyPolicyVersion ?? fields.find((field) => field.type === 'consent')?.meta?.policyVersion ?? ''} onChangeText={(privacyPolicyVersion) =>
      editor.mutateSchema((draft) => {
        Object.assign(draft.security, { privacyPolicyVersion });
        for (const field of draft.pages.flatMap((page) => page.fields)) {
          if (field.type === 'consent') field.meta = { ...field.meta, policyVersion: privacyPolicyVersion };
        }
      })} />
  </CeramicCard>;

  return <StudioScreen title="集成通知" formId={id} action={<PillButton label={busy ? '处理中…' : '保存'} tone="primary" disabled={busy} onPress={() => void save()} />}>
    {devMode && view === 'outbox' && queue}
    {devMode && view === 'security' && privacy}
    <CeramicCard style={ui.card}><SectionHeader title="群机器人" />
      {providers.map(([provider, name]) => {
        const item = notifications.botWebhooks?.find((entry) => entry.provider === provider);
        return <View key={provider}><Toggle label={name} value={item?.enabled ?? false} onChange={(enabled) => bot(provider, name, { enabled })} />
          <Input accessibilityLabel={name + ' URL'} placeholder="https://" autoCapitalize="none" keyboardType="url" value={item?.url ?? ''} onChangeText={(url) => bot(provider, name, { url })} /></View>;
      })}
    </CeramicCard>
    <CeramicCard style={ui.card}><SectionHeader title="消息通知" />
      <Input label="提醒邮箱" keyboardType="email-address" autoCapitalize="none" value={notifications.adminEmails?.join(',') ?? ''} onChangeText={(text) => notify({ adminEmails: text.split(/[,，]/) })} />
      <Toggle label="自动回执邮件" value={notifications.autoReplyEmail ?? false} onChange={(autoReplyEmail) => notify({ autoReplyEmail })} />
    </CeramicCard>
    <CeramicCard style={ui.card}><SectionHeader title="Google Sheets" />
      <Toggle label="启用" value={sheets.enabled} onChange={(enabled) => setSheets({ enabled })} />
      <Input label="Spreadsheet ID" autoCapitalize="none" value={sheets.spreadsheetId} onChangeText={(spreadsheetId) => setSheets({ spreadsheetId })} />
      <View style={ui.wrap}>{fields.map((field, i) => (
        <View key={field.id} style={{ backgroundColor: '#F2F3F6', borderRadius: 9, borderCurve: 'continuous', paddingHorizontal: 9, paddingVertical: 6 }}>
          <Text style={[ui.muted, { includeFontPadding: false }]}>
            {sheets.columnMap?.[field.id] || columnName(i)} · {field.label}
          </Text>
        </View>
      ))}</View>
    </CeramicCard>
    {devMode && <>
      <CeramicCard style={ui.card}><SectionHeader title="Webhook (HMAC-SHA256)" action={<DevLabel />} />
        <Toggle label="启用" value={hook.enabled} onChange={(enabled) => setHook({ enabled })} />
        <Input label="端点 URL" autoCapitalize="none" keyboardType="url" value={hook.url} onChangeText={(url) => setHook({ url })} />
        <Input label="密钥" secureTextEntry value={hook.secret} onChangeText={(secret) => setHook({ secret })} />
        <View style={ui.row}><PillButton label="测试推送" disabled={!hook.url || busy} onPress={() => void run(async () => {
          const result = await api.testWebhook(id, { url: hook.url.trim(), secret: hook.secret, headers: hook.headers });
          setTest(`${result.success ? '成功' : '失败'} · ${result.statusCode} · ${result.latencyMs} ms`);
        })} />{test && <Text style={ui.muted}>{test}</Text>}</View>
      </CeramicCard>
      {view !== 'outbox' && queue}{view !== 'security' && privacy}
      <CeramicCard style={ui.card}><SectionHeader title="Stripe" action={<DevLabel />} />
        <Toggle label="模拟收款" value={stripe.enabled && stripe.mode === 'test'} onChange={(enabled) => editor.mutateSchema((draft) => {
          draft.integrations.stripe = { ...draft.integrations.stripe, enabled, mode: 'test' };
        })} />
      </CeramicCard>
    </>}
  </StudioScreen>;
}

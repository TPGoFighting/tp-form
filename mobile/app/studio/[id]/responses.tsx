import { Image } from 'expo-image';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Text, View } from 'react-native';
import { AppModalSheet, CeramicCard, PillButton, PressScale, StatusBadge } from '@/components/UiPrimitives';
import { SignaturePad } from '@/components/SignaturePad';
import { api, apiAssetUrl } from '@/lib/api';
import { brandImages } from '@/lib/assets';
import { formatFieldValueForPiping } from '@/shared/piping';
import { matchesSubmissionSearch } from '@/shared/submissionAnalytics';
import type { EncryptedEnvelope, SubmissionRecord, SubmissionStatus, UploadedFileRef } from '@/shared/schema';
import { useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { useToastStore } from '@/stores/toastStore';
import { colors } from '@/theme/tokens';
import { Choices, Input, report, StudioScreen, ui, useStudio } from './_layout';

const statuses = [['new', '新提交'], ['pending', '审核中'], ['approved', '已通过'], ['rejected', '已拒绝']] as const;
const filters = [['all', '全部'], ...statuses] as const;
const statusLabel = (status: SubmissionStatus = 'new') => statuses.find(([value]) => value === status)?.[1];
const statusTone = { new: 'draft', pending: 'paused', approved: 'published', rejected: 'danger' } as const;

async function decryptSubmissionPayload(envelope: EncryptedEnvelope, privateKey: JsonWebKey): Promise<Record<string, unknown>> {
  if (envelope.alg !== 'RSA-OAEP+AES-256-GCM') throw new Error('不支持的加密格式');
  const decode = (value: string) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  const subtle = globalThis.crypto.subtle;
  const rsa = await subtle.importKey('jwk', privateKey, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  const rawKey = await subtle.decrypt({ name: 'RSA-OAEP' }, rsa, decode(envelope.encryptedKey));
  const key = await subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
  const plaintext = await subtle.decrypt({ name: 'AES-GCM', iv: decode(envelope.iv) }, key, decode(envelope.ciphertext));
  return JSON.parse(new TextDecoder().decode(plaintext)) as Record<string, unknown>;
}

function csvCell(value: unknown) {
  const text = typeof value === 'object' ? JSON.stringify(value) ?? '' : String(value ?? '');
  return '"' + (/^[\s\u0000-\u0020]*[=+\-@]/.test(text) ? "'" : '') + text.replace(/"/g, '""') + '"';
}

async function saveExport(name: string, text: string, mimeType: string) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  try {
    if (!await Sharing.isAvailableAsync()) throw new Error('当前设备无法共享文件');
    await Sharing.shareAsync(file.uri, { mimeType });
  } finally { file.delete(); }
}

async function openAttachment(file: UploadedFileRef) {
  const inline = file.dataUrl?.match(/^data:[\w.+-]+\/[\w.+-]+;base64,([A-Za-z0-9+/=]+)$/);
  const uploadId = file.id ?? file.url?.match(/^\/api\/uploads\/([^/?#]+)$/)?.[1];
  const blob = uploadId ? await api.getSubmissionUpload(uploadId, true)
    : inline ? new Blob([Uint8Array.from(atob(inline[1]), (character) => character.charCodeAt(0))], { type: 'application/octet-stream' }) : null;
  if (!blob) throw new Error('附件不可用');
  const name = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+$/, '附件');
  if (Platform.OS === 'web') {
    const target = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = target;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(target), 1000);
    return;
  }
  const local = new File(Paths.cache, name);
  local.create({ overwrite: true });
  local.write(new Uint8Array(await blob.arrayBuffer()));
  try {
    if (!await Sharing.isAvailableAsync()) throw new Error('当前设备无法打开附件');
    await Sharing.shareAsync(local.uri, { mimeType: file.type || blob.type });
  } finally { local.delete(); }
}

export default function ResponsesScreen() {
  const { id } = useStudio();
  const schema = useEditorStore((s) => s.schema?.id === id ? s.schema : null);
  const devMode = useDevModeStore((s) => s.devMode);
  const [rows, setRows] = useState<SubmissionRecord[]>([]);
  const [archived, setArchived] = useState<NonNullable<typeof schema>['archivedFields']>();
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SubmissionStatus | 'all'>('all');
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [detail, setDetail] = useState<SubmissionRecord>();
  const [notes, setNotes] = useState('');
  const [confirm, setConfirm] = useState<string[]>();
  const [panel, setPanel] = useState<'dsar' | 'decrypt'>();
  const [email, setEmail] = useState('');
  const [eraseEmail, setEraseEmail] = useState<string>();
  const [privateKey, setPrivateKey] = useState('');
  const [decrypted, setDecrypted] = useState<Record<string, Record<string, unknown>>>({});
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(40);

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    const load = async () => {
      const pageSize = 200;
      const first = await api.listSubmissionsPaged(id, { pageSize });
      const results = [...first.items];
      for (let page = 2; active && results.length < first.total; page++) {
        const next = await api.listSubmissionsPaged(id, { page, pageSize });
        if (!next.items.length) break;
        results.push(...next.items);
      }
      if (active) {
        setRows([...new Map(results.map((row) => [row.id, row])).values()]);
        setArchived(first.archivedFields);
        setLoadState('ready');
      }
    };
    void load().catch((error) => { if (active) { setLoadState('error'); report(error); } });
    return () => { active = false; };
  }, [id, reload]);

  if (!schema) return null;
  const fields = schema.pages.flatMap((page) => page.fields).filter((field) => !['heading', 'paragraph', 'divider'].includes(field.type) && (devMode || field.type !== 'hidden'));
  const activeIds = new Set(schema.pages.flatMap((page) => page.fields.map((field) => field.id)));
  const allFields = [...fields, ...(archived ?? schema.archivedFields ?? []).filter((field) => !activeIds.has(field.id) && (devMode || field.type !== 'hidden'))];
  const encryptedCount = rows.filter((row) => row.isEncrypted).length;
  const dataFor = (row: SubmissionRecord) => row.isEncrypted ? decrypted[row.id] ?? null : row.data as Record<string, unknown>;
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (filter !== 'all' && (row.status ?? 'new') !== filter) return false;
    if (row.receiptCode?.toLowerCase().includes(needle) || row.notes?.toLowerCase().includes(needle)) return true;
    return matchesSubmissionSearch(devMode ? row : { ...row, id: '' }, dataFor(row), needle);
  });
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try { await task(); } catch (error) { report(error); } finally { setBusy(false); }
  };
  const update = (patch: { status?: SubmissionStatus; notes?: string }) => run(async () => {
    if (!detail) return;
    const next = await api.updateSubmission(id, detail.id, patch);
    setRows((items) => items.map((item) => item.id === next.id ? next : item));
    setDetail(next);
  });
  const remove = () => run(async () => {
    if (!confirm?.length) return;
    if (confirm.length === 1) await api.deleteSubmission(id, confirm[0]);
    else await api.bulkDeleteSubmissions(id, confirm);
    if (detail && confirm.includes(detail.id)) setDetail(undefined);
    setRows((items) => items.filter((item) => !confirm.includes(item.id)));
    setSelection(null);
    setConfirm(undefined);
    setReload((value) => value + 1);
  });
  const csv = () => run(async () => {
    const header = ['回执编号', '状态', '提交时间', ...(devMode ? ['答卷 ID'] : []), ...allFields.map((field) => field.label)];
    const entries = filtered.map((row) => [row.receiptCode, statusLabel(row.status), row.createdAt, ...(devMode ? [row.id] : []),
      ...allFields.map((field) => dataFor(row)?.[field.id])]);
    await saveExport('TP-Form-responses.csv', '\uFEFF' + [header, ...entries].map((line) => line.map(csvCell).join(',')).join('\r\n'), 'text/csv');
  });
  const decrypt = () => run(async () => {
    if (!globalThis.crypto?.subtle) throw new Error('请在浏览器版使用本地私钥解密');
    const key = JSON.parse(privateKey) as JsonWebKey;
    const entries = await Promise.allSettled(rows.filter((row) => row.isEncrypted).map(async (row) =>
      [row.id, await decryptSubmissionPayload(row.data as EncryptedEnvelope, key)] as const));
    const unlocked = entries.flatMap((entry) => entry.status === 'fulfilled' ? [entry.value] : []);
    if (!unlocked.length && encryptedCount) throw new Error('私钥与答卷不匹配');
    setDecrypted((previous) => ({ ...previous, ...Object.fromEntries(unlocked) }));
    setPrivateKey('');
    setPanel(undefined);
    useToastStore.getState().show(`已解密 ${unlocked.length} 份`, 'success');
  });
  const selectedData = detail ? dataFor(detail) : null;

  return <StudioScreen title="答卷明细" action={<PillButton label="导出 CSV" disabled={busy || !filtered.length} onPress={() => void csv()} />}>
    <Input accessibilityLabel="搜索答卷" placeholder="搜索答卷" value={query} onChangeText={(value) => { setQuery(value); setLimit(40); }} />
    <Choices options={filters} value={filter} onChange={(value) => { setFilter(value); setLimit(40); }} />
    <View style={ui.wrap}>
      <PillButton label={selection ? '取消选择' : '选择'} disabled={!selection && !filtered.length} onPress={() => setSelection(selection ? null : new Set())} />
      <PillButton label={selection?.size ? `批量删除 · ${selection.size}` : '批量删除'} tone="danger" disabled={!selection?.size || busy}
        onPress={() => setConfirm([...selection!])} />
      {devMode && <PillButton label="DSAR 合规" onPress={() => setPanel('dsar')} />}
      {(devMode || encryptedCount > 0) && <PillButton label={`本地私钥解密${encryptedCount ? ' · ' + encryptedCount : ''}`} tone="accent" onPress={() => setPanel('decrypt')} />}
    </View>
    {loadState === 'loading' && <ActivityIndicator color={colors.sapphire} />}
    {loadState === 'error' && <PillButton label="重新加载" onPress={() => setReload((value) => value + 1)} />}
    {loadState === 'ready' && !filtered.length && <CeramicCard style={[ui.card, { alignItems: 'center' }]}>
      {!rows.length && <Image source={brandImages.emptyResponses} contentFit="contain" style={{ width: '100%', height: 190 }} />}
      <Text style={ui.title}>{rows.length ? '未找到答卷' : '暂无答卷'}</Text>
    </CeramicCard>}
    {filtered.slice(0, limit).map((row) => {
      const data = dataFor(row);
      const nameField = fields.find((field) => /姓名|名字|^name$/i.test(field.label) && typeof data?.[field.id] === 'string');
      const first = fields.map((field) => data?.[field.id]).find((value) => typeof value === 'number' || (typeof value === 'string' && value.trim() && !value.startsWith('data:')));
      const email = fields.find((field) => field.type === 'email' && typeof data?.[field.id] === 'string');
      const title = String((nameField && data?.[nameField.id]) || row.respondentEmail || (email && data?.[email.id]) || first || (row.isEncrypted ? '加密答卷' : '匿名答卷'));
      const checked = selection?.has(row.id);
      return <PressScale key={row.id} accessibilityState={{ selected: checked }} onPress={() => {
        if (!selection) { setDetail(row); setNotes(row.notes ?? ''); return; }
        const next = new Set(selection);
        if (next.has(row.id)) next.delete(row.id);
        else next.add(row.id);
        setSelection(next);
      }}><CeramicCard style={[ui.card, { borderColor: checked ? colors.sapphire : colors.hairline }]}>
        <View style={ui.row}>{selection && <Text style={ui.body}>{checked ? '☑' : '□'}</Text>}
          <Text style={[ui.body, ui.fill, { fontWeight: '700' }]} numberOfLines={1}>{title}</Text>
          <StatusBadge status={statusTone[row.status ?? 'new']} label={statusLabel(row.status)} />
        </View>
        <View style={ui.wrap}><Text style={ui.muted}>{row.receiptCode ?? '—'}</Text><Text style={ui.muted}>{new Date(row.createdAt).toLocaleString()}</Text></View>
        {devMode && <Text selectable style={ui.muted}>{row.id}</Text>}
      </CeramicCard></PressScale>;
    })}
    {filtered.length > limit && <PillButton label="加载更多" onPress={() => setLimit((value) => value + 40)} />}
    <AppModalSheet visible={Boolean(detail) && !confirm && !panel} title={detail?.receiptCode ?? '答卷详情'} onClose={() => setDetail(undefined)}>
      {detail && <View style={{ gap: 14 }}>
        <Text style={ui.muted}>{new Date(detail.createdAt).toLocaleString()}</Text>
        {devMode && <Text selectable style={ui.muted}>{detail.id}</Text>}
        <Choices options={statuses} value={detail.status ?? 'new'} onChange={(status) => { if (!busy) void update({ status }); }} />
        <Input label="审核备注" multiline value={notes} onChangeText={setNotes} />
        <PillButton label="保存备注" disabled={busy || notes === (detail.notes ?? '')} onPress={() => void update({ notes })} />
        {selectedData ? allFields.map((field) => {
          const value = selectedData[field.id];
          const attachments = (Array.isArray(value) ? value : [value]).filter((item): item is UploadedFileRef => Boolean(item && typeof item === 'object' && typeof item.name === 'string'));
          return <CeramicCard key={field.id} style={ui.card}><Text style={ui.muted}>{field.label}</Text>
            {field.type === 'signature' && typeof value === 'string' && /^data:image\/svg\+xml;base64,/.test(value) ? <SignaturePad value={value} disabled height={110} />
              : field.type === 'signature' && typeof value === 'string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(value) ? <Image source={{ uri: value }} contentFit="contain" style={{ height: 120 }} />
              : field.type === 'file' && attachments.length ? attachments.map((file, i) => <PillButton key={i} label={file.name} onPress={() => void openAttachment(file).catch(report)} />)
              : <Text selectable style={ui.body}>{formatFieldValueForPiping(value) || '—'}</Text>}
          </CeramicCard>;
        }) : <PillButton label="本地私钥解密" onPress={() => setPanel('decrypt')} />}
        <PillButton label="删除答卷" tone="danger" disabled={busy} onPress={() => setConfirm([detail.id])} />
      </View>}
    </AppModalSheet>
    <AppModalSheet visible={Boolean(confirm)} title={`删除 ${confirm?.length ?? 0} 份答卷`} onClose={() => { if (!busy) setConfirm(undefined); }}>
      <PillButton label="确认删除" tone="danger" disabled={busy} onPress={() => void remove()} />
    </AppModalSheet>
    <AppModalSheet visible={panel === 'dsar' && devMode && !eraseEmail} title="DSAR 合规" onClose={() => { setPanel(undefined); setEmail(''); }}>
      <View style={{ gap: 12 }}>
        <Input label="邮箱" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <View style={ui.wrap}>
          <PillButton label="按邮箱导出" disabled={!email.includes('@') || busy} onPress={() => void run(async () => {
            const value = await api.dsarExport(id, email.trim());
            await saveExport('TP-Form-DSAR.json', JSON.stringify(value, null, 2), 'application/json');
          })} />
          <PillButton label="硬删除" tone="danger" disabled={!email.includes('@') || busy} onPress={() => setEraseEmail(email.trim())} />
        </View>
      </View>
    </AppModalSheet>
    <AppModalSheet visible={Boolean(eraseEmail) && devMode} title="确认硬删除" onClose={() => { if (!busy) setEraseEmail(undefined); }}>
      <Text style={ui.body}>{eraseEmail}</Text>
      <PillButton label="永久删除" tone="danger" disabled={busy} onPress={() => void run(async () => {
        if (!eraseEmail) return;
        const result = await api.dsarForget(id, eraseEmail);
        setEraseEmail(undefined);
        setPanel(undefined);
        setEmail('');
        setReload((value) => value + 1);
        useToastStore.getState().show(`已删除 ${result.deletedCount} 份`, 'success');
      })} />
    </AppModalSheet>
    <AppModalSheet visible={panel === 'decrypt' && (devMode || encryptedCount > 0)} title="本地私钥解密" onClose={() => { setPanel(undefined); setPrivateKey(''); }}>
      {globalThis.crypto?.subtle ? <View style={{ gap: 12 }}>
        <Input label="私钥 JWK" value={privateKey} onChangeText={setPrivateKey} multiline autoCapitalize="none" autoCorrect={false} />
        <PillButton label="解密答卷" tone="primary" disabled={busy || !privateKey.trim() || !encryptedCount} onPress={() => void decrypt()} />
      </View> : <PillButton label="打开浏览器版" tone="primary" onPress={() => {
        void Linking.openURL(apiAssetUrl('/studio/' + encodeURIComponent(id))).catch(report);
      }} />}
    </AppModalSheet>
  </StudioScreen>;
}

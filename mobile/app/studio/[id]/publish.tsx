import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { AppModalSheet, CeramicCard, PillButton, PressScale, SectionHeader, SegmentedControl, StatusBadge } from '@/components/UiPrimitives';
import { PosterPreview, type PosterPreviewHandle } from '@/components/PosterPreview';
import { WeChatCardPreview } from '@/components/WeChatCardPreview';
import { api, apiAssetUrl } from '@/lib/api';
import { shareCovers } from '@/lib/assets';
import { haptics } from '@/lib/haptics';
import { resolveShareCoverKey, SHARE_BADGE_PRESETS, SHARE_COVER_OPTIONS } from '@/shared/shareMeta';
import type { FormShareConfig, FormVersionSnapshot } from '@/shared/schema';
import { resolveApiBase, useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { useToastStore } from '@/stores/toastStore';
import { colors, hairlineWidth } from '@/theme/tokens';
import { Choices, Input, report, StudioScreen, ui } from '@/components/StudioPrimitives';
import { useStudio } from './_layout';

export default function PublishScreen() {
  const { id } = useStudio();
  const router = useRouter();
  const editor = useEditorStore();
  const schema = editor.schema?.id === id ? editor.schema : null;
  const devMode = useDevModeStore((s) => s.devMode);
  const [tab, setTab] = useState<'card' | 'poster' | 'links' | 'versions'>('card');
  const [variant, setVariant] = useState<'square' | 'wide'>('square');
  const [versions, setVersions] = useState<FormVersionSnapshot[]>();
  const [rollback, setRollback] = useState<FormVersionSnapshot>();
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useState({ source: '', medium: '', campaign: '' });
  const [sdk, setSdk] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const poster = useRef<PosterPreviewHandle>(null);
  const { width } = useWindowDimensions();
  const origin = resolveApiBase();
  const refresh = useCallback(() => api.listVersions(id).then(setVersions), [id]);

  useEffect(() => {
    if (tab === 'versions') void refresh().catch(report);
  }, [tab, refresh]);

  useEffect(() => {
    if (!devMode || tab !== 'links') return;
    let active = true;
    setSdk('loading');
    void fetch(apiAssetUrl('/api/wechat/jsconfig', origin))
      .then(async (response) => {
        if (!response.ok) throw new Error('检测失败');
        const value = await response.json() as { configured?: boolean };
        if (active) setSdk(value.configured ? 'ready' : 'missing');
      }).catch(() => { if (active) setSdk('error'); });
    return () => { active = false; };
  }, [devMode, origin, tab]);

  if (!schema) return null;
  const direct = apiAssetUrl('/f/' + encodeURIComponent(id), origin);
  const slug = schema.settings?.slug || schema.slug;
  const publicUrl = slug ? apiAssetUrl('/f/' + encodeURIComponent(slug), origin) : direct;
  const posterUrl = publicUrl + '?utm_source=poster';
  const share = schema.share ?? {};
  const activeCover = resolveShareCoverKey(schema);
  const publish = schema.status !== 'published' || schema.hasUnpublishedChanges;
  const update = (patch: Partial<FormShareConfig>) => editor.mutateSchema((draft) => { draft.share = { ...draft.share, ...patch }; });
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try { await task(); } catch (error) { report(error); } finally { setBusy(false); }
  };
  const copy = async (text: string) => {
    try { await Clipboard.setStringAsync(text); useToastStore.getState().show('已复制', 'success'); } catch (error) { report(error); }
  };
  const capture = async (shareImage: boolean) => {
    const uri = await poster.current?.capture();
    if (!uri) return;
    if (Platform.OS === 'web') {
      const anchor = document.createElement('a');
      anchor.href = uri;
      anchor.download = 'TP-Form-750x1200.png';
      anchor.click();
    } else if (shareImage) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: '分享海报' });
    } else {
      const access = await MediaLibrary.requestPermissionsAsync(true);
      if (!access.granted) throw new Error('请允许保存图片');
      await MediaLibrary.saveToLibraryAsync(uri);
    }
  };
  const sync = () => run(async () => {
    const ok = publish ? await editor.publishForm() : await editor.saveNow();
    if (!ok) throw new Error(useEditorStore.getState().saveError ?? '发布失败');
    useToastStore.getState().show(publish ? '已发布' : '卡片已同步', 'success');
    if (tab === 'versions') await refresh();
  });
  const trackedUrl = new URL(publicUrl);
  for (const [key, value] of Object.entries(params)) if (value.trim()) trackedUrl.searchParams.set('utm_' + key, value.trim());

  return <StudioScreen title="发布" formId={id} action={
    <PillButton label={busy || editor.publishing ? '处理中…' : publish ? `发布 v${Math.max(schema.version, (schema.publishedVersion ?? 0) + 1)}` : '同步'}
      tone="primary" disabled={busy || editor.publishing} onPress={() => void sync()} />
  }>
    <SegmentedControl value={tab} onChange={setTab} options={[[ 'card', '卡片'], ['poster', '海报'], ['links', '链接'], ['versions', '版本']]} />
    {tab === 'card' && (
      <CeramicCard style={ui.card}>
        <SegmentedControl size="compact" value={variant} onChange={setVariant} options={[[ 'square', '微信方图'], ['wide', '宽图']]} />
        <WeChatCardPreview schema={schema} variant={variant} origin={origin} />
        <Input label="卡片标题" value={share.title ?? ''} placeholder={schema.title} maxLength={80} onChangeText={(title) => update({ title })} />
        <Input label="角标" maxLength={12} value={share.badge ?? ''} onChangeText={(badge) => update({ badge })} />
        <Choices value={share.badge} options={SHARE_BADGE_PRESETS.map((badge) => [badge, badge])} onChange={(badge) => update({ badge })} />
        <Input label="卡片摘要" multiline maxLength={140} value={share.description ?? ''} placeholder={schema.description || '卡片摘要'} onChangeText={(description) => update({ description })} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.coverStrip}
          contentContainerStyle={[ui.row, { paddingHorizontal: 14 }]}>
          {SHARE_COVER_OPTIONS.map(({ key, label }) => <PressScale key={key} accessibilityLabel={label}
            accessibilityState={{ selected: activeCover === key }} onPress={() => { void haptics.selection(); update({ coverPreset: key }); }}
            style={{ borderWidth: activeCover === key ? 2 : hairlineWidth, padding: activeCover === key ? 2 : 4 - hairlineWidth,
              borderRadius: 12, borderCurve: 'continuous', borderColor: activeCover === key ? colors.sapphire : colors.iceBorder }}>
            <Image source={shareCovers[key].square} style={styles.coverThumb} contentFit="cover" />
          </PressScale>)}
        </ScrollView>
      </CeramicCard>
    )}
    {tab === 'poster' && (
      <CeramicCard style={[ui.card, { alignItems: 'center' }]}>
        <View style={styles.posterHeading}>
          <Text style={ui.title}>海报</Text>
          <View style={styles.sizeChip}>
            <Text style={styles.sizeChipText}>750×1200</Text>
          </View>
        </View>
        <PosterPreview ref={poster} schema={schema} origin={origin} shareUrl={posterUrl} width={Math.min(254, width - 96)} encrypted={devMode && schema.security.e2eeEnabled} />
        <View style={styles.posterActions}>
          <PillButton style={ui.fill} label="保存海报" disabled={busy} onPress={() => void run(() => capture(false))} />
          <PillButton style={ui.fill} label="原生分享" disabled={busy} tone="primary" onPress={() => void run(async () => {
            if (Platform.OS !== 'web' && await Sharing.isAvailableAsync()) await capture(true);
            else if (Platform.OS === 'web') {
              if (navigator.share) await navigator.share({ title: schema.title, url: publicUrl });
              else await copy(publicUrl);
            } else await Share.share({ message: publicUrl });
          })} />
        </View>
      </CeramicCard>
    )}
    {tab === 'links' && <>
      {([[ '短链接', slug ? publicUrl : null], ['直链', direct]] as const).map(([label, link]) =>
        <CeramicCard key={label} style={ui.card}><SectionHeader title={label} action={link ? <PillButton label="复制" onPress={() => void copy(link)} /> : undefined} />
          <Text selectable style={ui.body}>{link ?? '未设置'}</Text>
        </CeramicCard>)}
      <PillButton label="打开试填" tone="primary" onPress={() => router.push({ pathname: '/f/[id]', params: { id } })} />
      {devMode && <>
        <CeramicCard style={ui.card}><SectionHeader title="iframe 嵌入" action={<PillButton label="复制" onPress={() => void copy(`<iframe src="${publicUrl}" width="100%" height="680" style="border:0" title="TP Form"></iframe>`)} />} />
          <Text style={ui.muted}>{publicUrl}</Text></CeramicCard>
        <CeramicCard style={ui.card}><SectionHeader title="UTM 参数" />
          {(Object.keys(params) as Array<keyof typeof params>).map((key) => <Input key={key} label={'utm_' + key} autoCapitalize="none" value={params[key]}
            onChangeText={(value) => setParams({ ...params, [key]: value })} />)}
          <Text selectable style={ui.muted}>{trackedUrl.href}</Text><PillButton label="复制链接" onPress={() => void copy(trackedUrl.href)} /></CeramicCard>
        <CeramicCard style={ui.card}><SectionHeader title="JS-SDK" /><Text style={ui.body}>{({ loading: '检测中…', ready: '已配置', missing: '未配置', error: '检测失败' })[sdk]}</Text></CeramicCard>
      </>}
    </>}
    {tab === 'versions' && <>
      {!versions?.length && <CeramicCard style={ui.card}><Text style={ui.muted}>{versions ? '暂无版本' : '加载中…'}</Text></CeramicCard>}
      {versions?.map((entry) => <CeramicCard key={entry.id} style={ui.card}>
        <View style={ui.row}><Text style={[ui.body, { fontWeight: '700' }]}>v{entry.version}</Text>
          <Text style={[ui.body, ui.fill]} numberOfLines={1}>{entry.title}</Text>
          {entry.version === schema.publishedVersion && <StatusBadge status="published" label="当前线上" />}
          {(entry.version !== schema.publishedVersion || schema.hasUnpublishedChanges) && <PillButton label="回滚" onPress={() => setRollback(entry)} />}</View>
        <Text style={ui.muted}>{new Date(entry.createdAt).toLocaleString()}</Text>
      </CeramicCard>)}
    </>}
    <AppModalSheet visible={Boolean(rollback)} title={`回滚草稿至 v${rollback?.version ?? ''}`} onClose={() => { if (!busy) setRollback(undefined); }}>
      <PillButton label="确认回滚" tone="danger" disabled={busy} onPress={() => void run(async () => {
        if (!rollback || !await editor.saveNow()) throw new Error('请先保存草稿');
        await api.rollbackVersion(id, rollback.version);
        await editor.loadForm(id);
        setRollback(undefined);
        await refresh();
        useToastStore.getState().show('已恢复到草稿', 'success');
      })} />
    </AppModalSheet>
  </StudioScreen>;
}

const styles = StyleSheet.create({
  coverStrip: { marginHorizontal: -14, flexGrow: 0, flexShrink: 0 },
  coverThumb: { width: 52, height: 52, borderRadius: 7, borderCurve: 'continuous' },
  posterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', gap: 8 },
  sizeChip: {
    backgroundColor: colors.chipWash,
    borderRadius: 999,
    borderCurve: 'continuous',
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeChipText: {
    fontSize: 10.5,
    fontWeight: '500',
    color: colors.secondary,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  posterActions: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
});

import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CeramicCard, IconCircleButton, PillButton, PressScale, SegmentedControl } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import type { FormCover, FormSettings, ThemeConfig } from '@/shared/schema';
import { useDevModeStore } from '@/stores/devModeStore';
import { useEditorStore } from '@/stores/editorStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, hairlineWidth } from '@/theme/tokens';
import { Choices, coverPresets, coverSource, Input, report, StudioScreen, Toggle, ui } from '@/components/StudioPrimitives';
import { useStudio } from './_layout';

const accents = [['#2563EB', '蓝'], ['#152036', '黑'], ['#059669', '绿'], ['#7C3AED', '紫'], ['#D97706', '琥珀'], ['#E11D48', '玫瑰']] as const;
const scales = [['normal', '标准'], ['comfortable', '舒适'], ['compact', '紧凑']] as const;

export default function ThemeScreen() {
  const { id } = useStudio();
  const editor = useEditorStore();
  const schema = editor.schema?.id === id ? editor.schema : null;
  const [tab, setTab] = useState<'appearance' | 'collection'>('appearance');
  const [visible, setVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [count, setCount] = useState<number>();
  const cachedCount = useWorkspaceStore((s) => s.forms.find((form) => form.id === id)?.submissionCount);
  const devMode = useDevModeStore((s) => s.devMode);
  const setDevMode = useDevModeStore((s) => s.setDevMode);

  useEffect(() => {
    if (tab !== 'collection') return;
    let active = true;
    void api.listSubmissionsPaged(id, { pageSize: 1 }).then((page) => { if (active) setCount(page.total); }).catch(() => {});
    return () => { active = false; };
  }, [id, tab]);

  if (!schema) return null;
  const settings = schema.settings ?? { acceptingResponses: true };
  const theme = schema.theme;
  const update = (patch: Partial<FormSettings>) => editor.mutateSchema((draft) => {
    draft.settings = { acceptingResponses: true, ...draft.settings, ...patch };
  });
  const updateTheme = (patch: Partial<ThemeConfig>) => editor.mutateSchema((draft) => {
    draft.theme = { ...draft.theme, ...patch };
  });
  const setCover = (cover: FormCover) => editor.mutateSchema((draft) => { draft.cover = { ...draft.cover, ...cover }; });
  const upload = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (result.canceled) return;
      setUploading(true);
      const asset = result.assets[0];
      const uploaded = await api.uploadWorkspaceAsset(id, { uri: asset.uri, name: asset.fileName ?? 'cover.jpg', mimeType: asset.mimeType });
      if (uploaded.url && useEditorStore.getState().schema?.id === id) setCover({ style: 'custom', value: uploaded.url });
    } catch (error) { report(error); } finally { setUploading(false); }
  };
  const closed = settings.acceptingResponses === false;
  const surfaceUpper = theme.surfaceColor.toUpperCase();
  const dark = surfaceUpper === colors.obsidian || surfaceUpper === colors.legacyObsidian || surfaceUpper === colors.legacyObsidianPressed;
  const save = async () => {
    if (!await editor.saveNow()) report(new Error(useEditorStore.getState().saveError ?? '保存失败'));
  };

  return <StudioScreen title="外观与设置" formId={id} action={<PillButton label={editor.saving ? '保存中…' : '保存'} tone="primary" onPress={() => void save()} />}>
    <SegmentedControl value={tab} onChange={setTab} options={[[ 'appearance', '外观'], ['collection', '收集设置']]} />
    {tab === 'appearance' ? <>
      <View style={ui.row}>{([['classic', '经典分页'], ['card', '单题卡片']] as const).map(([mode, label]) =>
        <PressScale key={mode} accessibilityState={{ selected: schema.displayMode === mode }} style={ui.fill} onPress={() => { void haptics.selection(); editor.mutateSchema((draft) => { draft.displayMode = mode; }); }}>
          <CeramicCard style={[ui.card, schema.displayMode === mode && styles.modeCardActive]}>
            <View style={styles.wireframeStack}>{(mode === 'classic' ? [75, 100, 90] : [94]).map((width, i) =>
              <View key={i} style={[styles.wireframeBlock, { width: `${width}%`, height: mode === 'classic' ? 6 : 32 }]} />)}</View>
            <Text style={ui.body}>{label}</Text>
          </CeramicCard>
        </PressScale>)}</View>
      <CeramicCard style={ui.card}><Text style={ui.title}>强调色</Text><View style={ui.wrap}>{accents.map(([accentColor, name]) =>
        <PressScale key={accentColor} accessibilityLabel={name} accessibilityState={{ selected: theme.accentColor === accentColor }}
          style={[styles.swatchRing, { borderColor: theme.accentColor === accentColor ? colors.obsidian : 'transparent' }]}
          onPress={() => { void haptics.selection(); updateTheme({ accentColor }); }}><View style={[styles.swatchDot, { backgroundColor: accentColor }]} /></PressScale>)}</View></CeramicCard>
      <CeramicCard style={ui.card}><Text style={ui.title}>封面</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.coverScroll} contentContainerStyle={ui.row}>
          <PillButton label="无封面" selected={!schema.cover || schema.cover.style === 'none'} tone={!schema.cover || schema.cover.style === 'none' ? 'selected' : 'neutral'} onPress={() => { void haptics.selection(); setCover({ style: 'none', value: undefined }); }} />
          {coverPresets.map((style, i) => <PressScale key={style} accessibilityLabel={`封面 ${i + 1}`} accessibilityState={{ selected: schema.cover?.style === style }}
            style={[styles.coverRing, { borderColor: schema.cover?.style === style ? colors.sapphire : 'transparent' }]}
            onPress={() => { void haptics.selection(); setCover({ style, value: undefined }); }}>
            <Image source={coverSource({ style })} style={styles.coverThumb} contentFit="cover" />
          </PressScale>)}
          <PillButton label={uploading ? '上传中…' : '上传图片'} disabled={uploading} onPress={() => void upload()} />
        </ScrollView>
        {schema.cover?.style === 'custom' && <Image source={coverSource(schema.cover)} style={styles.customCover} contentFit="cover" />}
      </CeramicCard>
      <CeramicCard style={ui.card}><Text style={ui.title}>字体</Text><Choices options={scales} value={theme.fontScale ?? 'normal'} onChange={(fontScale) => updateTheme({ fontScale })} />
        <Toggle label="显示进度条" value={settings.showProgressBar !== false} onChange={(showProgressBar) => update({ showProgressBar })} />
        <Choices value={dark ? 'dark' : 'light'} options={[[ 'light', '浅色'], ['dark', '深色']]} onChange={(value) => updateTheme(value === 'dark'
          ? { backgroundColor: colors.obsidianPressed, surfaceColor: colors.obsidian, textColor: colors.surface }
          : { backgroundColor: colors.stage, surfaceColor: colors.surface, textColor: colors.ink })} />
      </CeramicCard>
    </> : <>
      <CeramicCard style={[ui.card, { backgroundColor: colors.obsidian }]}>
        <Toggle inverse label="开启收集" value={!closed} onChange={(acceptingResponses) => update({ acceptingResponses })} />
        <Text style={[ui.body, { color: colors.surface }]}>{count ?? cachedCount ?? '—'} / {settings.maxSubmissions || '不限'}</Text>
        {closed && <Input label="暂停文案" value={settings.closedMessage ?? ''} onChangeText={(closedMessage) => update({ closedMessage })} />}
      </CeramicCard>
      <CeramicCard style={ui.card}>
        <View style={ui.row}>
          <View style={ui.fill}><Input label="定时开放" placeholder="YYYY-MM-DD HH:mm" value={settings.openAt ?? ''} onChangeText={(openAt) => update({ openAt })} /></View>
          <View style={ui.fill}><Input label="定时截止" placeholder="YYYY-MM-DD HH:mm" value={settings.closeAt ?? ''} onChangeText={(closeAt) => update({ closeAt })} /></View>
        </View>
        <View style={ui.row}>
          <Text style={[ui.body, ui.fill]}>最大份数</Text>
          <PillButton label="−" onPress={() => update({ maxSubmissions: Math.max(0, (settings.maxSubmissions ?? 0) - 1) })} />
          <TextInputQuota value={settings.maxSubmissions} onChange={(maxSubmissions) => update({ maxSubmissions })} />
          <PillButton label="+" onPress={() => update({ maxSubmissions: (settings.maxSubmissions ?? 0) + 1 })} />
        </View>
        <Toggle label="允许再填一份" value={settings.allowResubmit !== false} onChange={(allowResubmit) => update({ allowResubmit })} />
        <Text style={ui.body}>重复提交限制</Text>
        <Choices value={settings.limitOnePerUser ?? 'none'} options={[[ 'none', '不限'], ['device', '设备'], ['email', '邮箱'], ['ip', 'IP']]}
          onChange={(limitOnePerUser) => update({ limitOnePerUser })} />
        <View style={ui.row}><View style={ui.fill}><Input label="访问密码" secureTextEntry={!visible} value={settings.accessPassword ?? ''} onChangeText={(accessPassword) => update({ accessPassword })} /></View>
          <IconCircleButton label={visible ? '隐藏密码' : '显示密码'} onPress={() => setVisible(!visible)}>
            {visible ? <EyeOff color={colors.ink} size={19} /> : <Eye color={colors.ink} size={19} />}
          </IconCircleButton></View>
        <Input label="自定义短链" placeholder="/f/slug" autoCapitalize="none" value={settings.slug ?? ''} onChangeText={(slug) => update({ slug })} />
        <Input label="文件夹" value={settings.folder ?? ''} onChangeText={(folder) => update({ folder })} />
        <Input label="提交后跳转 URL" autoCapitalize="none" keyboardType="url" value={settings.redirectUrl ?? ''} onChangeText={(redirectUrl) => update({ redirectUrl })} />
      </CeramicCard>
      <View style={styles.devRow}>
        <Toggle label="开发者模式" value={devMode} onChange={setDevMode} />
      </View>
    </>}
  </StudioScreen>;
}

function TextInputQuota({ value, onChange }: { value?: number; onChange: (value: number) => void }) {
  return <Input accessibilityLabel="最大份数" style={{ minWidth: 54, textAlign: 'center' }} placeholder="不限" keyboardType="number-pad"
    value={value ? String(value) : ''} onChangeText={(text) => { if (/^\d{0,8}$/.test(text)) onChange(Number(text)); }} />;
}

const styles = StyleSheet.create({
  modeCardActive: { borderWidth: 1.5, borderColor: colors.obsidian },
  wireframeStack: { gap: 5, height: 48, justifyContent: 'center' },
  wireframeBlock: { borderRadius: 5, backgroundColor: '#F1F2F5', borderColor: '#DDE0E6', borderWidth: 1 },
  swatchRing: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, padding: 3 },
  swatchDot: { flex: 1, borderRadius: 22 },
  coverScroll: { flexGrow: 0, flexShrink: 0 },
  coverRing: { padding: 2, borderWidth: 2, borderRadius: 12, borderCurve: 'continuous' },
  coverThumb: { width: 82, height: 52, borderRadius: 8, borderCurve: 'continuous' },
  customCover: { height: 100, borderRadius: 12, borderCurve: 'continuous' },
  devRow: {
    borderWidth: hairlineWidth,
    borderColor: 'rgba(17,19,24,0.10)',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
  },
});

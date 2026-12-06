import { useCallback, useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import {
  ArrowUpDown, ChartNoAxesColumn, Copy, Eye, FolderInput, LayoutTemplate, ListChecks, MoreHorizontal,
  Pause, Pencil, Play, Search, Settings, Share2, Trash2,
} from 'lucide-react-native';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiAssistantSheet } from '@/components/AiAssistantSheet';
import { WorkspaceOrbDock } from '@/components/FloatingOrbDock';
import { AppModalSheet, CeramicCard, IconCircleButton, PillButton, PressScale, StageBackground, StatusBadge } from '@/components/UiPrimitives';
import { api, brandAiCopy } from '@/lib/api';
import { brandImages, shareCovers } from '@/lib/assets';
import { haptics } from '@/lib/haptics';
import type { FormSummary } from '@/shared/schema';
import { countAnswerableFields, resolveShareCoverKey } from '@/shared/shareMeta';
import { useAiStore } from '@/stores/aiStore';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

const filters = [
  ['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['paused', '已暂停'],
] as const;
type FormFilter = (typeof filters)[number][0];

function formStatus(form: FormSummary) {
  if (form.status === 'published' && form.acceptingResponses === false) return 'paused';
  return form.status;
}

function FormTile({ form, onOpen, onActions }: { form: FormSummary; onOpen: () => void; onActions: () => void }) {
  const [details, setDetails] = useState<{ cover: number; questions: number } | null>(null);
  const { id, updatedAt } = form;

  useEffect(() => {
    let current = true;
    void api.getForm(id).then((schema) => {
      if (current) setDetails({
        cover: shareCovers[resolveShareCoverKey(schema)].wide,
        questions: countAnswerableFields(schema),
      });
    }).catch(() => undefined);
    return () => { current = false; };
  }, [id, updatedAt]);

  return (
    <CeramicCard style={styles.formCard}>
      <PressScale accessibilityLabel={brandAiCopy(form.title)} onPress={onOpen} style={styles.formTouch}>
        <View style={styles.cover}>
          <Image source={details?.cover ?? shareCovers.cube.wide} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={styles.badge}><StatusBadge status={formStatus(form)} /></View>
        </View>
        <View style={styles.formText}>
          <Text numberOfLines={2} style={styles.formTitle}>{brandAiCopy(form.title)}</Text>
          <Text style={styles.numbers}>
            {details?.questions != null ? `${form.submissionCount} 份 · ${details.questions} 题` : `${form.submissionCount} 份`}
          </Text>
        </View>
      </PressScale>
      <IconCircleButton label="表单操作" style={styles.more} hitSlop={8} onPress={onActions}><MoreHorizontal size={17} color={colors.ink} /></IconCircleButton>
    </CeramicCard>
  );
}

export default function Workspace() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const workspaceName = useAuthStore((state) => state.user?.workspaceName ?? '工作区');
  const { forms, loading, offline, offlineCache, error, fetchForms, createForm, duplicateForm, deleteForm, updateFormMeta } = useWorkspaceStore();
  const aiState = useAiStore((state) => state.streamingState);
  const [assistant, setAssistant] = useState(false);
  const [filter, setFilter] = useState<FormFilter>('all');
  const [sort, setSort] = useState<'latest' | 'responses'>('latest');
  const [today, setToday] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionPanel, setActionPanel] = useState<'actions' | 'folder' | 'trash'>('actions');
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const visited = useRef(false);
  const activeForm = forms.find((form) => form.id === selectedId);
  const folders = [...new Set(forms.flatMap((form) => form.folder ? [form.folder] : []))];

  useFocusEffect(useCallback(() => {
    if (visited.current && !useWorkspaceStore.getState().loading) void fetchForms();
    visited.current = true;
  }, [fetchForms]));

  useEffect(() => {
    let current = true;
    const withResponses = forms.filter((form) => form.submissionCount > 0);
    setToday(withResponses.length ? null : 0);
    if (!withResponses.length) return;
    const date = new Date().toISOString().slice(0, 10);
    void Promise.all(withResponses.map(async ({ id }) => {
      const analytics = await api.getAnalytics(id, '7d');
      return analytics.dailyTrend?.find((day) => day.date === date)?.completions ?? null;
    })).then((counts) => {
      if (current && counts.every((count) => count !== null)) {
        setToday(counts.reduce<number>((total, count) => total + (count ?? 0), 0));
      }
    }).catch(() => undefined);
    return () => { current = false; };
  }, [forms]);

  const rows = forms
    .filter((form) => filter === 'all' || formStatus(form) === filter)
    .sort((a, b) => (sort === 'responses' ? b.submissionCount - a.submissionCount : 0) || b.updatedAt.localeCompare(a.updatedAt));
  const stats = [
    ['今日', today ?? '—'],
    ['已发布', forms.filter((form) => formStatus(form) === 'published').length],
    ['总答卷', forms.reduce((total, form) => total + form.submissionCount, 0)],
  ] as const;
  const closeActions = () => setSelectedId(null);
  const openStudio = (id: string) => router.push({ pathname: '/studio/[id]', params: { id } });
  const openSettings = () => router.push('/(app)/settings');
  const openTemplates = () => router.push('/(app)/templates');

  async function run(task: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await task();
    } catch (cause) {
      useToastStore.getState().show(cause instanceof Error ? brandAiCopy(cause.message) : '操作失败', 'error');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function create(prompt?: string) {
    void run(async () => {
      const scope = useAuthStore.getState().token;
      const form = await createForm();
      if (useAuthStore.getState().token !== scope) return;
      if (prompt) router.push({ pathname: '/studio/[id]', params: { id: form.id, aiPrompt: prompt } });
      else openStudio(form.id);
    });
  }

  function openAction(href: Href) {
    closeActions();
    router.push(href);
  }

  function moveToFolder(form: FormSummary, value: string) {
    void run(async () => {
      await updateFormMeta(form.id, { settings: { acceptingResponses: form.acceptingResponses !== false, folder: value.trim() } });
      closeActions();
      void haptics.success();
    });
  }

  const actions = activeForm ? [
    { label: '编辑', icon: Pencil, onPress: () => openAction({ pathname: '/studio/[id]', params: { id: activeForm.id } }) },
    { label: '数据', icon: ChartNoAxesColumn, onPress: () => openAction({ pathname: '/studio/[id]/analytics', params: { id: activeForm.id } }) },
    { label: '答卷', icon: ListChecks, onPress: () => openAction({ pathname: '/studio/[id]/responses', params: { id: activeForm.id } }) },
    { label: '分享', icon: Share2, onPress: () => openAction({ pathname: '/studio/[id]/publish', params: { id: activeForm.id } }) },
    { label: '试填', icon: Eye, onPress: () => openAction({ pathname: '/f/[id]', params: { id: activeForm.id, preview: '1' } }) },
    { label: '复制', icon: Copy, onPress: () => void run(async () => {
      const scope = useAuthStore.getState().token;
      const copy = await duplicateForm(activeForm.id);
      if (useAuthStore.getState().token !== scope) return;
      closeActions();
      openStudio(copy.id);
    }) },
    { label: '移入文件夹', icon: FolderInput, onPress: () => { setFolder(activeForm.folder ?? ''); setActionPanel('folder'); } },
    { label: activeForm.acceptingResponses === false ? '恢复收集' : '暂停收集',
      icon: activeForm.acceptingResponses === false ? Play : Pause,
      onPress: () => void run(async () => {
        await updateFormMeta(activeForm.id, { settings: { acceptingResponses: activeForm.acceptingResponses === false } });
        closeActions();
        void haptics.success();
      }) },
    { label: '移入回收站', icon: Trash2, danger: true, onPress: () => setActionPanel('trash') },
  ] : [];

  return (
    <StageBackground>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.frame}>
            <View style={styles.header}>
              <View style={styles.heading}>
                <Text accessibilityRole="header" numberOfLines={1} style={[typography.title, styles.workspaceTitle]}>{brandAiCopy(workspaceName)}</Text>
                <View style={styles.count}><Text style={styles.countLabel}>{forms.length}</Text></View>
              </View>
              <View style={styles.headerActions}>
                <IconCircleButton glass label="搜索" onPress={() => router.push('/(app)/search')}><Search size={19} color={colors.ink} /></IconCircleButton>
                <IconCircleButton glass label="模板" onPress={openTemplates}><LayoutTemplate size={19} color={colors.ink} /></IconCircleButton>
                <IconCircleButton glass label="设置" onPress={openSettings}><Settings size={19} color={colors.ink} /></IconCircleButton>
              </View>
            </View>
            <FlatList
              data={rows} keyExtractor={(item) => item.id} numColumns={2} columnWrapperStyle={styles.columns}
              keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.content, { paddingBottom: Math.max(bottom, 8) + 94 }, !rows.length && styles.grow]}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void fetchForms()} tintColor={colors.sapphire} colors={[colors.sapphire]} />}
              ListHeaderComponent={forms.length ? (
                <View style={styles.deck}>
                  {offline && <Text style={styles.offline}>离线</Text>}
                  <View style={styles.filterRow}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                      {filters.map(([key, label]) => (
                        <PillButton key={key} label={label} selected={filter === key} tone={filter === key ? 'accent' : 'neutral'}
                          onPress={() => { setFilter(key); void haptics.selection(); }} />
                      ))}
                    </ScrollView>
                    <PillButton accessibilityLabel={sort === 'latest' ? '当前按最新排序，切换至按答卷排序' : '当前按答卷排序，切换至按最新排序'}
                      label={sort === 'latest' ? '最新' : '答卷'} icon={<ArrowUpDown size={13} color={colors.secondary} />}
                      onPress={() => { setSort(sort === 'latest' ? 'responses' : 'latest'); void haptics.selection(); }} />
                  </View>
                  <View style={styles.stats}>
                    {stats.map(([label, value]) => (
                      <CeramicCard key={label} style={styles.stat}>
                        <Text style={typography.secondary}>{label}</Text>
                        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.statValue}>{value}</Text>
                      </CeramicCard>
                    ))}
                  </View>
                </View>
              ) : null}
              ListEmptyComponent={forms.length ? (
                <Text style={styles.emptyText}>暂无匹配表单</Text>
              ) : loading ? (
                <ActivityIndicator accessibilityLabel="正在载入" color={colors.sapphire} style={styles.emptyText} />
              ) : offline && error && !offlineCache ? (
                <View style={styles.emptyCenter}>
                  <Text accessibilityRole="alert" style={typography.secondary}>{brandAiCopy(error)}</Text>
                  <PillButton label="重试" onPress={() => void fetchForms()} />
                </View>
              ) : (
                <View style={styles.emptyCenter}>
                  <CeramicCard style={styles.empty}>
                    <Image source={brandImages.emptyWorkspace} style={styles.emptyImage} contentFit="cover" />
                    <Text accessibilityRole="header" style={typography.title}>暂无表单</Text>
                    <View style={styles.pills}>
                      <PillButton label="新建空白" tone="primary" disabled={busy} onPress={() => create()} />
                      <PillButton label="模板库" onPress={openTemplates} />
                    </View>
                  </CeramicCard>
                </View>
              )}
              renderItem={({ item }) => (
                <View style={styles.cell}>
                  <FormTile form={item} onOpen={() => openStudio(item.id)} onActions={() => { setActionPanel('actions'); setSelectedId(item.id); }} />
                </View>
              )}
            />
          </View>
          <WorkspaceOrbDock state={aiState} disabled={busy} onOpenAssistant={() => setAssistant(true)}
            onSend={create} onCreate={() => create()} />
        </KeyboardAvoidingView>
      </SafeAreaView>
      <AiAssistantSheet visible={assistant} onClose={() => setAssistant(false)} onApplied={(id) => { setAssistant(false); openStudio(id); }} />
      <AppModalSheet visible={Boolean(activeForm)} onClose={closeActions}
        title={actionPanel === 'folder' ? '移入文件夹' : actionPanel === 'trash' ? '移入回收站' : brandAiCopy(activeForm?.title ?? '')}>
        {activeForm && actionPanel === 'actions' && (
          <View style={styles.actionGrid}>
            {actions.map(({ label, icon: Icon, onPress, danger }) => (
              <PressScale key={label} onPress={onPress} disabled={busy} style={[styles.action, danger && styles.dangerAction]}>
                <Icon size={17} color={danger ? colors.danger : colors.sapphire} />
                <Text style={[styles.actionLabel, danger && styles.dangerText]}>{label}</Text>
              </PressScale>
            ))}
          </View>
        )}
        {activeForm && actionPanel === 'folder' && (
          <>
            <View style={styles.pills}>
              {['', ...folders].map((name) => (
                <PillButton key={name} label={brandAiCopy(name || '未分组')} selected={folder === name} tone={folder === name ? 'accent' : 'neutral'} onPress={() => setFolder(name)} />
              ))}
            </View>
            <TextInput accessibilityLabel="文件夹名称" placeholder="文件夹名称" placeholderTextColor={colors.muted} value={folder} onChangeText={setFolder} style={styles.input} />
            <PillButton label="移动" tone="primary" disabled={busy} onPress={() => moveToFolder(activeForm, folder)} />
          </>
        )}
        {activeForm && actionPanel === 'trash' && (
          <>
            <Text style={typography.body}>{brandAiCopy(activeForm.title)}</Text>
            <View style={styles.pills}>
              <PillButton label="取消" disabled={busy} onPress={() => setActionPanel('actions')} />
              <PillButton label="移入回收站" tone="danger" disabled={busy} onPress={() => void run(async () => {
                await deleteForm(activeForm.id);
                closeActions();
                void haptics.success();
              })} />
            </View>
          </>
        )}
      </AppModalSheet>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  frame: { flex: 1, width: '100%', maxWidth: 780, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  heading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  workspaceTitle: { flexShrink: 1 },
  count: { backgroundColor: colors.sapphireWash, borderRadius: 999, borderCurve: 'continuous', paddingHorizontal: 7, paddingVertical: 3 },
  countLabel: { ...typography.numbers, fontSize: 12, fontWeight: '700', color: colors.sapphire, includeFontPadding: false },
  headerActions: { flexDirection: 'row', gap: 5 },
  content: { paddingHorizontal: 14, paddingTop: 4 },
  deck: { gap: 10, marginBottom: 13 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filters: { gap: 6, paddingVertical: 2 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0, padding: 11, gap: 3, borderRadius: 17 },
  statValue: { ...typography.numbers, color: colors.ink, fontSize: 27, fontWeight: '800', letterSpacing: -0.7, includeFontPadding: false },
  offline: { ...typography.secondary, alignSelf: 'flex-start', color: colors.paused },
  columns: { gap: 10, marginBottom: 11, alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0, maxWidth: '50%', alignSelf: 'stretch' },
  formCard: { flex: 1, alignSelf: 'stretch', padding: 0, borderRadius: 17 },
  formTouch: { flex: 1, alignSelf: 'stretch', alignItems: 'stretch', borderRadius: 17, borderCurve: 'continuous' },
  cover: { aspectRatio: 1.6, margin: 3, borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.sapphireWash },
  badge: { position: 'absolute', top: 6, left: 6 },
  more: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, minWidth: 30, minHeight: 30, borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.92)', borderColor: 'rgba(18,26,43,0.08)', boxShadow: '0px 2px 6px rgba(15,23,42,0.10)' },
  formText: { flex: 1, justifyContent: 'space-between', gap: 5, paddingHorizontal: 10, paddingTop: 5, paddingBottom: 10 },
  formTitle: { ...typography.body, fontWeight: '700', lineHeight: 20, minHeight: 40, includeFontPadding: false },
  numbers: { ...typography.secondary, ...typography.numbers },
  emptyCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  empty: { width: '100%', maxWidth: 360, padding: 12, alignItems: 'center', gap: 14 },
  emptyImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16 },
  emptyText: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { width: '48%', minHeight: 50, flexDirection: 'row', justifyContent: 'flex-start', gap: 8, backgroundColor: colors.surface, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 13, paddingHorizontal: 10 },
  actionLabel: { ...typography.body, flexShrink: 1, fontWeight: '600' },
  dangerAction: { backgroundColor: colors.dangerWash },
  dangerText: { color: colors.danger },
  input: { minHeight: 48, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.surface, borderWidth: hairlineWidth, borderColor: colors.hairline, ...typography.body },
});

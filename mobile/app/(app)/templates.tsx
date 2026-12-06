import { useRef, useState } from 'react';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiAssistantSheet } from '@/components/AiAssistantSheet';
import { WorkspaceOrbDock } from '@/components/FloatingOrbDock';
import { AppModalSheet, CeramicCard, IconCircleButton, PillButton, PressScale, StageBackground } from '@/components/UiPrimitives';
import { api, brandAiCopy } from '@/lib/api';
import { shareCovers } from '@/lib/assets';
import type { FormTemplate } from '@/shared/schema';
import { countAnswerableFields, resolveShareCoverKey } from '@/shared/shareMeta';
import { BUILTIN_TEMPLATES } from '@/shared/templates';
import { useAiStore } from '@/stores/aiStore';
import { getWorkspaceSession, isCurrentSession } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

export default function Templates() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { templates, forms, createForm, fetchForms, loading } = useWorkspaceStore();
  const aiState = useAiStore((state) => state.streamingState);
  const [assistant, setAssistant] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [preview, setPreview] = useState<FormTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const available = templates.length ? templates : BUILTIN_TEMPLATES;
  const categories = [...new Set(available.map((template) => template.category))];
  const rows = available.filter((template) => category === null || category === template.category);
  const openStudio = (id: string, aiPrompt?: string) => router.push({ pathname: '/studio/[id]', params: aiPrompt ? { id, aiPrompt } : { id } });

  async function run(operation: (session: NonNullable<ReturnType<typeof getWorkspaceSession>>) => Promise<void>) {
    const session = getWorkspaceSession();
    if (pending.current || !session) return;
    pending.current = true;
    setBusy(true);
    try {
      await operation(session);
    } catch (cause) {
      useToastStore.getState().show(cause instanceof Error ? brandAiCopy(cause.message) : '操作失败', 'error');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function create(prompt?: string) {
    void run(async (session) => {
      const form = await createForm();
      if (isCurrentSession(session)) openStudio(form.id, prompt);
    });
  }

  function useTemplate(template: FormTemplate) {
    void run(async (session) => {
      const { settings, ...schema } = template.schema;
      const form = await createForm({ ...schema, slug: null, settings: settings && { ...settings, slug: undefined } });
      if (!isCurrentSession(session)) return;
      setPreview(null);
      openStudio(form.id);
    });
  }

  function saveTemplate() {
    if (!sourceId || !name.trim()) return;
    void run(async (session) => {
      const schema = await api.getForm(sourceId, session);
      if (!isCurrentSession(session)) return;
      await api.saveTemplate({ name: name.trim(), schema, category: '个人模板', description: '' });
      if (!isCurrentSession(session)) return;
      await fetchForms();
      setCategory(null);
      setSaving(false);
      useToastStore.getState().show('已保存模板', 'success');
    });
  }

  function deleteTemplate(template: FormTemplate) {
    void run(async (session) => {
      await api.deleteTemplate(template.id);
      if (!isCurrentSession(session)) return;
      await fetchForms();
      setCategory(null);
      setPreview(null);
    });
  }

  return (
    <StageBackground>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.page}>
            <View style={styles.header}>
              <IconCircleButton label="返回" onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)')}>
                <ChevronLeft size={17} color={colors.ink} strokeWidth={1.8} />
              </IconCircleButton>
              <Text accessibilityRole="header" style={[typography.title, styles.title]}>模板库</Text>
              {forms.length > 0 && (
                <PillButton label="保存" icon={<Plus size={16} color={colors.ink} strokeWidth={1.7} />} onPress={() => { setSourceId(null); setName(''); setSaving(true); }} />
              )}
            </View>
            <FlatList data={rows} keyExtractor={(item) => item.id} numColumns={2} columnWrapperStyle={styles.columns}
              contentContainerStyle={[styles.list, { paddingBottom: Math.max(bottom, 8) + 94 }]}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void fetchForms()} tintColor={colors.ink} colors={[colors.ink]} />}
              ListHeaderComponent={
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                  {[null, ...categories].map((value) => (
                    <PillButton key={value ?? 'all-categories'} label={value === null ? '全部' : brandAiCopy(value)}
                      selected={category === value} tone={category === value ? 'primary' : 'neutral'} onPress={() => setCategory(value)} />
                  ))}
                </ScrollView>
              }
              ListEmptyComponent={loading ? <ActivityIndicator color={colors.ink} style={styles.empty} /> : <Text style={styles.empty}>暂无模板</Text>}
              renderItem={({ item }) => (
                <View style={styles.cell}>
                  <CeramicCard style={styles.card}>
                    <PressScale style={styles.template} onPress={() => { setDeleting(false); setPreview(item); }}>
                      <View style={styles.cover}>
                        <Image source={shareCovers[resolveShareCoverKey(item.schema)].wide} style={StyleSheet.absoluteFill} contentFit="cover" />
                        <View style={styles.categoryBadge}>
                          <Text numberOfLines={1} style={styles.category}>{brandAiCopy(item.category)}</Text>
                        </View>
                      </View>
                      <View style={styles.detail}>
                        <Text numberOfLines={2} style={styles.name}>{brandAiCopy(item.name)}</Text>
                        <Text style={styles.count}>{countAnswerableFields(item.schema)} 题</Text>
                      </View>
                    </PressScale>
                  </CeramicCard>
                </View>
              )}
            />
          </View>
          <WorkspaceOrbDock state={aiState} disabled={busy} onOpenAssistant={() => setAssistant(true)}
            onSend={create} onCreate={() => create()} />
        </KeyboardAvoidingView>
      </SafeAreaView>
      <AiAssistantSheet visible={assistant} onClose={() => setAssistant(false)} onApplied={(id) => { setAssistant(false); openStudio(id); }} />
      <AppModalSheet visible={Boolean(preview)} title={deleting ? '删除模板' : brandAiCopy(preview?.name ?? '')}
        onClose={() => setPreview(null)}
        headerAction={preview?.isCustom && !deleting ? (
          <IconCircleButton label="删除模板" disabled={busy} onPress={() => setDeleting(true)}><Trash2 size={18} color={colors.danger} /></IconCircleButton>
        ) : undefined}
        footer={preview && !deleting ? (
          <PillButton label="使用模板" tone="primary" disabled={busy} onPress={() => useTemplate(preview)} />
        ) : undefined}>
        {preview && (deleting ? (
          <>
            <Text style={typography.body}>{brandAiCopy(preview.name)}</Text>
            <View style={styles.pills}>
              <PillButton label="取消" disabled={busy} onPress={() => setDeleting(false)} />
              <PillButton label="删除模板" tone="danger" disabled={busy} onPress={() => deleteTemplate(preview)} />
            </View>
          </>
        ) : preview.schema.pages.map((page) => (
          <View style={styles.outline} key={page.id}>
            <Text style={styles.name}>{brandAiCopy(page.title)}</Text>
            <View style={styles.pills}>
              {page.fields.filter((field) => field.type !== 'hidden').map((field) => (
                <View key={field.id} style={styles.fieldBadge}>
                  <Text style={styles.field}>{brandAiCopy(field.label)}</Text>
                </View>
              ))}
            </View>
          </View>
        )))}
      </AppModalSheet>
      <AppModalSheet visible={saving} title="保存为模板" onClose={() => setSaving(false)}>
        {sourceId ? (
          <>
            <TextInput accessibilityLabel="模板名称" placeholder="模板名称" placeholderTextColor={colors.muted} value={name} onChangeText={setName} style={styles.input} />
            <View style={styles.pills}>
              <PillButton label="选择表单" disabled={busy} onPress={() => setSourceId(null)} />
              <PillButton label="保存" tone="primary" disabled={busy || !name.trim()} onPress={saveTemplate} />
            </View>
          </>
        ) : forms.map((form) => (
          <PressScale key={form.id} style={styles.source} onPress={() => { setSourceId(form.id); setName(form.title); }}>
            <Text style={styles.sourceName} numberOfLines={2}>{brandAiCopy(form.title)}</Text><ChevronRight size={17} color={colors.muted} strokeWidth={1.7} />
          </PressScale>
        ))}
      </AppModalSheet>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 780, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, paddingVertical: 8 },
  title: { flex: 1 },
  list: { paddingHorizontal: 15 },
  filters: { gap: 7, paddingTop: 3, paddingBottom: 12 },
  columns: { gap: 10, marginBottom: 11 },
  cell: { flex: 1, minWidth: 0, maxWidth: '50%' },
  card: { padding: 0, borderRadius: 18 },
  template: { alignItems: 'stretch', borderRadius: 18 },
  cover: { aspectRatio: 1.6, margin: 3, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.chipWash },
  categoryBadge: { position: 'absolute', maxWidth: '92%', left: 6, top: 6, backgroundColor: 'rgba(255,255,255,0.90)', borderRadius: 99, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center', justifyContent: 'center' },
  category: { ...typography.secondary, color: colors.ink, fontWeight: '700', includeFontPadding: false },
  detail: { paddingHorizontal: 10, paddingTop: 5, paddingBottom: 10, minHeight: 67, gap: 5 },
  name: { ...typography.body, fontWeight: '700' },
  count: { ...typography.secondary, ...typography.numbers },
  empty: { ...typography.secondary, textAlign: 'center', marginTop: 25 },
  outline: { gap: 6, paddingBottom: 5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fieldBadge: { backgroundColor: colors.chipWash, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  field: { ...typography.secondary, includeFontPadding: false },
  input: { minHeight: 48, paddingHorizontal: 12, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 14, backgroundColor: colors.surface, ...typography.body },
  source: { flexDirection: 'row', justifyContent: 'space-between', gap: 7, borderRadius: 14, padding: 10, backgroundColor: colors.surface },
  sourceName: { ...typography.body, flex: 1 },
});

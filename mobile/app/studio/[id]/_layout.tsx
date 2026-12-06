import { Stack, useGlobalSearchParams, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiAssistantSheet } from '@/components/AiAssistantSheet';
import { FieldPickerSheet, createField } from '@/components/FieldPickerSheet';
import { StudioOrbDock, type StudioDockView } from '@/components/FloatingOrbDock';
import { AppModalSheet, AppSwitch, IconCircleButton, PillButton, StageBackground } from '@/components/UiPrimitives';
import { apiAssetUrl, brandAiCopy } from '@/lib/api';
import { shareCovers } from '@/lib/assets';
import { useAuthStore } from '@/stores/authStore';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import { useToastStore } from '@/stores/toastStore';
import type { FormCover } from '@/shared/schema';
import { colors, typography } from '@/theme/tokens';

const Studio = createContext({ id: '', add: () => {}, assistant: () => {} });
export const useStudio = () => useContext(Studio);

export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  card: { padding: 16, gap: 12 },
  body: { ...typography.body, ...typography.numbers },
  muted: { ...typography.secondary, ...typography.numbers },
  title: typography.title,
  input: { minHeight: 44, borderRadius: 12, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.iceBorder, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, includeFontPadding: false },
  dropdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fill: { flex: 1 },
});

export function report(error: unknown) {
  useToastStore.getState().show(error instanceof Error ? brandAiCopy(error.message) : '操作失败', 'error');
}

export function studioId(prefix: string) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export const coverPresets = ['frosted-arcade', 'frosted-dawn', 'frosted-desk', 'frosted-atrium', 'frosted-gallery', 'frosted-mist', 'frosted-moon', 'frosted-library'] as const;

export function coverSource(cover?: FormCover) {
  if (cover?.style === 'custom' && cover.value) return { uri: apiAssetUrl(cover.value) };
  const key = cover?.style.slice(8) as keyof typeof shareCovers;
  if (cover?.style.startsWith('frosted-') && shareCovers[key]) return shareCovers[key].wide;
  if (cover?.style === 'tp-hero') return shareCovers.cube.wide;
  return undefined;
}

export function Input({ label, style, ...props }: TextInputProps & { label?: string }) {
  return <View style={{ gap: 5 }}>{label && <Text style={ui.muted}>{label}</Text>}
    <TextInput accessibilityLabel={label ?? props.accessibilityLabel} placeholderTextColor={colors.muted} style={[ui.input, style]} {...props} />
  </View>;
}

export function Toggle({ label, value, onChange, inverse }: { label: string; value: boolean; onChange: (value: boolean) => void; inverse?: boolean }) {
  return <View style={[ui.row, { minHeight: 44, justifyContent: 'space-between' }]}>
    <Text style={[ui.body, ui.fill, inverse && { color: colors.surface }]}>{label}</Text>
    <AppSwitch accessibilityLabel={label} hitSlop={8} value={value} onValueChange={onChange} />
  </View>;
}

export function Choices<T extends string>({ options, value, onChange }: { options: ReadonlyArray<readonly [T, string]>; value?: T; onChange: (value: T) => void }) {
  return <View style={ui.wrap}>{options.map(([key, label]) =>
    <PillButton key={key} label={label} selected={value === key} tone={value === key ? 'accent' : 'neutral'} onPress={() => onChange(key)} />)}</View>;
}

export function StudioScreen({ title, children, action, header, scrollRef }: {
  title: string; children?: ReactNode; action?: ReactNode; header?: ReactNode; scrollRef?: Ref<ScrollView>;
}) {
  const router = useRouter();
  const { id } = useStudio();
  return <StageBackground style={ui.fill}>
    <SafeAreaView edges={['top', 'left', 'right']} style={ui.fill}>
      <View style={[ui.row, { minHeight: 48, paddingHorizontal: 8 }]}>
        <IconCircleButton glass label="返回" onPress={() => router.replace(title === '编辑画布' ? '/(app)' : { pathname: '/studio/[id]', params: { id } })}>
          <ChevronLeft size={22} color={colors.ink} />
        </IconCircleButton>
        {header ?? <Text style={[ui.title, ui.fill, { minWidth: 0 }]} numberOfLines={1}>{title}</Text>}
        {action}
      </View>
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 158, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  </StageBackground>;
}

export default function StudioLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const path = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const schema = useEditorStore((s) => s.schema?.id === id ? s.schema : null);
  const hydrated = useAuthStore((s) => s.hydrated);
  const canLoad = useAuthStore((s) => Boolean(s.user && s.token));
  const editorEndpoint = useAuthStore((s) => s.endpoint);
  const error = useEditorStore((s) => s.saveError);
  const conflict = useEditorStore((s) => s.conflict);
  const version = useEditorStore((s) => s.version);
  const orb = useAiStore((s) => s.activeThreadId === id ? s.streamingState : 'idle');
  const [sheet, setSheet] = useState<'field' | 'ai' | null>(null);
  const [resolving, setResolving] = useState(false);

  const assistant = useCallback(() => setSheet('ai'), []);
  useEffect(() => {
    const editor = useEditorStore.getState();
    if (canLoad && id && editor.schema?.id !== id) void editor.loadForm(id);
  }, [canLoad, editorEndpoint, id]);

  const openPreview = (artifact?: '1') => {
    setSheet(null);
    router.push({ pathname: '/f/[id]', params: { id, preview: '1', artifact } });
  };
  const navigate = (view: StudioDockView) => {
    setSheet(null);
    switch (view) {
      case 'canvas': router.replace({ pathname: '/studio/[id]', params: { id } }); break;
      case 'logic-map':
      case 'logic': router.replace({ pathname: '/studio/[id]/logic', params: { id, view } }); break;
      case 'security':
      case 'outbox':
      case 'integrations': router.replace({ pathname: '/studio/[id]/integrations', params: { id, view } }); break;
      default: router.replace({ pathname: `/studio/[id]/${view}`, params: { id } });
    }
  };
  const conflictAction = async (overwrite: boolean) => {
    setResolving(true);
    const editor = useEditorStore.getState();
    const ok = await (overwrite ? editor.resolveConflictOverwrite() : editor.resolveConflictReload());
    setResolving(false);
    if (!ok) report(new Error(useEditorStore.getState().saveError ?? '保存失败'));
  };
  const segment = path.split('/')[3] as StudioDockView | undefined;
  const currentView: StudioDockView = segment === 'logic' && view === 'logic-map' ? view
    : segment === 'integrations' && (view === 'security' || view === 'outbox') ? view
    : segment ?? 'canvas';

  return <Studio.Provider value={{ id, add: () => setSheet('field'), assistant }}>
    <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
    {!schema && <StageBackground style={StyleSheet.absoluteFill}>
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        {hydrated && !canLoad ? <PillButton label="登录" tone="primary" onPress={() => router.replace('/(auth)/login')} /> : error ? <><Text style={ui.body}>{brandAiCopy(error)}</Text><PillButton label="重试" onPress={() => void useEditorStore.getState().loadForm(id)} /></> : <ActivityIndicator color={colors.sapphire} />}
        <PillButton label="返回" onPress={() => router.replace('/(app)')} />
      </SafeAreaView>
    </StageBackground>}
    {schema && <>
      <StudioOrbDock state={orb} currentView={currentView} onOpenAssistant={() => setSheet('ai')} onView={navigate}
        onAddField={() => setSheet('field')} onPreview={() => openPreview()} />
      <FieldPickerSheet visible={sheet === 'field'} onClose={() => setSheet(null)} onSelect={(type) => {
        const field = createField(type);
        const editor = useEditorStore.getState();
        editor.mutateSchema((draft) => { (draft.pages.find((page) => page.id === editor.activePageId) ?? draft.pages[0])?.fields.push(field); });
        editor.selectField(field.id);
        navigate('canvas');
      }} />
      <AiAssistantSheet visible={sheet === 'ai'} onClose={() => setSheet(null)} formId={id} currentSchema={schema}
        onPreview={() => openPreview('1')} onLogic={() => {
          setSheet(null);
          router.push({ pathname: '/studio/[id]/logic', params: { id, view: 'logic-map', artifact: '1' } });
        }} />
      <AppModalSheet visible={Boolean(conflict)} onClose={() => {}} title={`版本冲突 v${version}`}>
        <View style={ui.wrap}>
          <PillButton label="刷新最新" disabled={resolving} onPress={() => void conflictAction(false)} />
          <PillButton label="覆盖保存" tone="primary" disabled={resolving} onPress={() => void conflictAction(true)} />
        </View>
      </AppModalSheet>
    </>}
  </Studio.Provider>;
}

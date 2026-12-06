import { Redirect, Stack, useGlobalSearchParams, useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiAssistantSheet } from '@/components/AiAssistantSheet';
import { FieldPickerSheet, createField } from '@/components/FieldPickerSheet';
import { StudioOrbDock, type StudioDockView } from '@/components/FloatingOrbDock';
import { report, ui } from '@/components/StudioPrimitives';
import { AppModalSheet, PillButton, StageBackground } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import { colors } from '@/theme/tokens';

const Studio = createContext({ id: '', add: () => {}, assistant: () => {} });
export const useStudio = () => useContext(Studio);

export default function StudioLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const user = useAuthStore((s) => s.user);

  if (!hydrated) return <StageBackground />;
  if (!user) return <Redirect href="/(auth)/welcome" />;
  return <StudioSession />;
}

function StudioSession() {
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
  const reduced = useReducedMotion();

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
    <Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'fade', animationDuration: 140 }} />
    {!schema && <StageBackground style={StyleSheet.absoluteFill}>
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        {hydrated && !canLoad ? <PillButton label="登录" tone="primary" onPress={() => router.replace('/(auth)/login')} /> : error ? <><Text style={ui.body}>{brandAiCopy(error)}</Text><PillButton label="重试" onPress={() => void useEditorStore.getState().loadForm(id)} /></> : <ActivityIndicator color={colors.ink} />}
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

import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowUp, ChartNoAxesCombined, ChevronDown, Eye, GitFork, LayoutGrid, ListChecks, Network,
  Plug, Plus, Send, Shield, SlidersHorizontal, Workflow,
} from 'lucide-react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { useDevModeStore } from '../stores/devModeStore';
import { colors, hairlineWidth, radii, typography } from '../theme/tokens';
import { AiOrbAvatar, type AiOrbState } from './AiOrbAvatar';
import { GlassCard, IconCircleButton, PressScale } from './UiPrimitives';

const views = [
  ['canvas', '编辑画布', LayoutGrid, '视图'],
  ['theme', '外观与设置', SlidersHorizontal, '设置'],
  ['logic', '条件逻辑', GitFork, '逻辑'],
  ['logic-map', '逻辑图谱', Network, '逻辑'],
  ['integrations', '集成通知', Plug, '集成'],
  ['publish', '发布', Send, '发布'],
  ['analytics', '数据洞察', ChartNoAxesCombined, '数据'],
  ['responses', '答卷明细', ListChecks, '答卷'],
  ['security', '加密与隐私', Shield, '集成'],
  ['outbox', '投递队列', Workflow, '集成'],
] as const;

export type StudioDockView = (typeof views)[number][0];

type OrbProps = { state?: AiOrbState; onOpenAssistant: () => void };

function DockScrollEdge({ bottom }: { bottom: number }) {
  return <LinearGradient pointerEvents="none" colors={['rgba(238,243,250,0)', 'rgba(238,243,250,0.86)', '#EEF3FA']}
    locations={[0, 0.55, 1]} style={[styles.scrollEdge, { height: bottom + 104 }]} />;
}

export function WorkspaceOrbDock({ state, onOpenAssistant, onSend, onCreate, disabled }: OrbProps & {
  onSend: (prompt: string) => void;
  onCreate: () => void;
  disabled?: boolean;
}) {
  const { bottom } = useSafeAreaInsets();
  const [prompt, setPrompt] = useState('');
  const sendable = Boolean(prompt.trim());
  const send = () => {
    if (!sendable || disabled) return;
    onSend(prompt.trim());
    setPrompt('');
    void haptics.light();
  };
  const Action = sendable ? ArrowUp : Plus;

  return (
    <>
    <DockScrollEdge bottom={bottom} />
    <View pointerEvents="box-none" style={[styles.position, { bottom: Math.max(bottom, 8) + 8 }]}>
      <GlassCard radius={radii.dock} style={styles.workspace}>
        <TextInput
          value={prompt}
          onChangeText={setPrompt}
          accessibilityLabel="给 AI 助手的指令"
          placeholder="AI 助手"
          placeholderTextColor={colors.muted}
          editable={!disabled}
          returnKeyType="send"
          onSubmitEditing={send}
          style={styles.prompt}
        />
        <AiOrbAvatar diameter={46} state={state} onPress={onOpenAssistant} />
        <IconCircleButton filled label={sendable ? '发送' : '新建'} disabled={sendable && disabled} onPress={sendable ? send : onCreate}>
          <Action size={20} color={colors.surface} />
        </IconCircleButton>
      </GlassCard>
    </View>
    </>
  );
}

export function StudioOrbDock({ state, onOpenAssistant, currentView, onView, onAddField, onPreview }: OrbProps & {
  currentView: StudioDockView;
  onView: (view: StudioDockView) => void;
  onAddField: () => void;
  onPreview: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const devMode = useDevModeStore((store) => store.devMode);
  const reduced = useReducedMotion();
  const currentLabel = views.find(([id]) => id === currentView)?.[3];
  const isCanvas = currentView === 'canvas';
  useEffect(() => { setExpanded(false); }, [currentView]);

  return (
    <>
      <DockScrollEdge bottom={bottom} />
      {expanded && <PressScale accessibilityLabel="关闭视图菜单" style={styles.menuDismiss} onPress={() => setExpanded(false)} />}
      <View pointerEvents="box-none" style={[styles.position, { bottom: Math.max(bottom, 8) + 8 }]}>
        {expanded && (
          <Animated.View style={styles.menuPosition} entering={reduced ? undefined : FadeIn.duration(130)} exiting={reduced ? undefined : FadeOut.duration(100)}>
            <GlassCard style={styles.menu}>
              {views.slice(0, devMode ? views.length : 8).map(([id, label, Icon]) => (
                <PressScale
                  key={id}
                  accessibilityState={{ selected: currentView === id }}
                  style={[styles.menuButton, currentView === id && styles.current]}
                  onPress={() => { setExpanded(false); void haptics.selection(); onView(id); }}
                >
                  <Icon size={17} color={currentView === id ? colors.sapphire : colors.secondary} />
                  <Text style={[styles.menuText, currentView === id && styles.currentText]}>{label}</Text>
                </PressScale>
              ))}
            </GlassCard>
          </Animated.View>
        )}
        <GlassCard radius={radii.dock} style={styles.studio}>
          <View style={styles.studioSide}>
            <PressScale style={styles.studioButton} onPress={isCanvas ? onAddField : () => onView('canvas')}>
              {isCanvas && <Plus size={16} color={colors.ink} />}
              <Text numberOfLines={1} style={styles.dockText}>{isCanvas ? '题型' : '画布'}</Text>
            </PressScale>
            <PressScale style={[styles.studioButton, expanded && styles.current]} accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
              <Text numberOfLines={1} style={styles.dockText}>{currentLabel}</Text>
              <ChevronDown size={14} color={colors.secondary} />
            </PressScale>
          </View>
          <AiOrbAvatar diameter={46} state={state} onPress={onOpenAssistant} />
          <View style={styles.studioSide}>
            <PressScale accessibilityLabel="预览" style={styles.studioButton} onPress={onPreview}>
              <Eye size={16} color={colors.ink} />
              <Text numberOfLines={1} style={styles.dockText}>预览</Text>
            </PressScale>
            {currentView !== 'publish' && <PressScale accessibilityLabel="打开发布页" style={[styles.studioButton, styles.publish]} onPress={() => onView('publish')}>
              <Send size={14} color={colors.surface} />
              <Text numberOfLines={1} style={[styles.dockText, styles.publishText]}>发布</Text>
            </PressScale>}
          </View>
        </GlassCard>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  scrollEdge: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 9 },
  menuDismiss: { ...StyleSheet.absoluteFillObject, zIndex: 9 },
  position: { position: 'absolute', left: 10, right: 10, zIndex: 10, alignItems: 'center', gap: 8 },
  workspace: { maxWidth: 510, width: '100%', minHeight: 62, paddingVertical: 7, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  prompt: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 13, paddingVertical: 0, color: colors.ink, fontSize: 14, fontWeight: '500', includeFontPadding: false, borderRadius: 23, borderCurve: 'continuous', backgroundColor: colors.sapphireWash, borderWidth: hairlineWidth, borderColor: colors.iceBorder },
  studio: { maxWidth: 510, width: '100%', minHeight: 62, padding: 6, flexDirection: 'row', gap: 5, alignItems: 'center' },
  studioSide: { flex: 1, flexDirection: 'row', gap: 2, justifyContent: 'space-between' },
  studioButton: { flex: 1, minWidth: 0, minHeight: 42, alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
    flexWrap: 'nowrap', columnGap: 3, borderRadius: 24, borderCurve: 'continuous' },
  dockText: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: colors.ink, includeFontPadding: false, textAlignVertical: 'center', textAlign: 'center' },
  publish: { backgroundColor: colors.obsidian },
  publishText: { color: colors.surface },
  menuPosition: { width: '100%', maxWidth: 338 },
  menu: { padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  menuButton: { flexBasis: '48%', flexGrow: 1, paddingHorizontal: 9, gap: 8, borderRadius: 13, borderWidth: hairlineWidth, borderColor: 'transparent', flexDirection: 'row', justifyContent: 'flex-start' },
  menuText: { ...typography.body, fontSize: 13, fontWeight: '600', includeFontPadding: false, flexShrink: 1 },
  current: { backgroundColor: colors.sapphireWash },
  currentText: { color: colors.sapphire },
});

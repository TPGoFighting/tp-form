import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ArrowUp, ChartNoAxesCombined, ChevronDown, Eye, GitFork, LayoutGrid, ListChecks, Network,
  Plug, Plus, Send, Settings, Shield, SlidersHorizontal, Workflow,
} from 'lucide-react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { useDevModeStore } from '../stores/devModeStore';
import { colors, hairlineWidth, radii, typography } from '../theme/tokens';
import { AiOrbAvatar, type AiOrbState } from './AiOrbAvatar';
import { GlassCard, IconCircleButton, PressScale } from './UiPrimitives';

const views = [
  ['canvas', '编辑画布', LayoutGrid],
  ['theme', '外观与设置', SlidersHorizontal],
  ['logic', '条件逻辑', GitFork],
  ['logic-map', '逻辑图谱', Network],
  ['integrations', '集成通知', Plug],
  ['analytics', '数据洞察', ChartNoAxesCombined],
  ['responses', '答卷明细', ListChecks],
  ['security', '加密与隐私', Shield],
  ['outbox', '投递队列', Workflow],
] as const;

export type StudioDockView = (typeof views)[number][0];

type OrbProps = { state?: AiOrbState; onOpenAssistant: () => void };

export function WorkspaceOrbDock({ state, onOpenAssistant, onSend, onCreate, onSettings, disabled }: OrbProps & {
  onSend: (prompt: string) => void;
  onCreate: () => void;
  onSettings?: () => void;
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
        <View style={styles.workspaceActions}>
          {onSettings && <IconCircleButton label="设置" style={styles.setting} onPress={onSettings}><Settings size={18} color={colors.secondary} /></IconCircleButton>}
          <IconCircleButton
            filled label={sendable ? '发送' : '新建'} disabled={sendable && disabled}
            onPress={sendable ? send : onCreate}
          >
            <Action size={20} color={colors.surface} />
          </IconCircleButton>
        </View>
      </GlassCard>
    </View>
  );
}

export function StudioOrbDock({ state, onOpenAssistant, currentView = 'canvas', onView, onAddField, onPreview, onPublish }: OrbProps & {
  currentView?: StudioDockView;
  onView: (view: StudioDockView) => void;
  onAddField: () => void;
  onPreview: () => void;
  onPublish: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const devMode = useDevModeStore((store) => store.devMode);
  const reduced = useReducedMotion();
  useEffect(() => { setExpanded(false); }, [currentView]);

  return (
    <>
      {expanded && <PressScale accessibilityLabel="关闭视图菜单" style={StyleSheet.absoluteFill} onPress={() => setExpanded(false)} />}
      <View pointerEvents="box-none" style={[styles.position, { bottom: Math.max(bottom, 8) + 8 }]}>
        {expanded && (
          <Animated.View style={styles.menuPosition} entering={reduced ? undefined : FadeIn.duration(130)} exiting={reduced ? undefined : FadeOut.duration(100)}>
            <GlassCard style={styles.menu}>
              {views.slice(0, devMode ? views.length : 7).map(([id, label, Icon]) => (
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
            <PressScale style={styles.studioButton} onPress={onAddField}>
              <Plus size={16} color={colors.ink} />
              <Text style={styles.dockText}>题型</Text>
            </PressScale>
            <PressScale style={[styles.studioButton, expanded && styles.current]} accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
              <Text style={styles.dockText}>视图</Text>
              <ChevronDown size={14} color={colors.secondary} />
            </PressScale>
          </View>
          <AiOrbAvatar diameter={46} state={state} onPress={onOpenAssistant} />
          <View style={styles.studioSide}>
            <PressScale accessibilityLabel="预览" style={styles.studioButton} onPress={onPreview}>
              <Eye size={16} color={colors.ink} />
              <Text style={styles.dockText}>预览</Text>
            </PressScale>
            <PressScale accessibilityLabel="发布" style={[styles.studioButton, styles.publish]} onPress={onPublish}>
              <Send size={14} color={colors.surface} />
              <Text style={[styles.dockText, styles.publishText]}>发布</Text>
            </PressScale>
          </View>
        </GlassCard>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 10, right: 10, zIndex: 10, alignItems: 'center', gap: 8 },
  workspace: { maxWidth: 510, width: '100%', minHeight: 62, paddingVertical: 7, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  prompt: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 13, color: colors.ink, fontSize: 14, fontWeight: '500', borderRadius: 23, backgroundColor: colors.sapphireWash, borderWidth: hairlineWidth, borderColor: colors.iceBorder, zIndex: 1 },
  workspaceActions: { flex: 1, flexDirection: 'row', gap: 4, justifyContent: 'flex-end' },
  setting: { backgroundColor: 'transparent', borderWidth: 0 },
  studio: { maxWidth: 510, width: '100%', minHeight: 62, padding: 6, flexDirection: 'row', gap: 5, alignItems: 'center' },
  studioSide: { flex: 1, flexDirection: 'row', gap: 2, justifyContent: 'space-between' },
  studioButton: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 3, borderRadius: 24, paddingVertical: 5 },
  dockText: { fontSize: 12, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  publish: { backgroundColor: colors.obsidian },
  publishText: { color: colors.surface },
  menuPosition: { width: '100%', maxWidth: 338 },
  menu: { padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  menuButton: { flexBasis: '48%', flexGrow: 1, paddingHorizontal: 9, gap: 8, borderRadius: 13, borderWidth: hairlineWidth, borderColor: 'transparent', flexDirection: 'row', justifyContent: 'flex-start' },
  menuText: { ...typography.body, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  current: { backgroundColor: colors.sapphireWash },
  currentText: { color: colors.sapphire },
});

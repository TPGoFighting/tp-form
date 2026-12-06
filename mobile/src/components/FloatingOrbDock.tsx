import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowUp, ChartNoAxesCombined, ChevronDown, Eye, GitFork, LayoutGrid, ListChecks, Network,
  Plug, Plus, Send, Shield, SlidersHorizontal, Workflow,
} from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { useDevModeStore } from '../stores/devModeStore';
import { colors, hairlineWidth, motion, radii, typography } from '../theme/tokens';
import { AiOrbAvatar, type AiOrbState } from './AiOrbAvatar';
import { GlassCard, IconCircleButton, PressScale, useInputFocus } from './UiPrimitives';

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
  return <LinearGradient pointerEvents="none" colors={['rgba(245,246,248,0)', 'rgba(245,246,248,0.88)', colors.stage]}
    locations={[0, 0.55, 1]} style={[styles.scrollEdge, { height: bottom + 86 }]} />;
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
  const reduced = useReducedMotion();
  const actionProgress = useSharedValue(1);
  const actionMotion = useAnimatedStyle(() => ({
    transform: [{ scale: 0.82 + 0.18 * actionProgress.get() }, { rotate: `${-35 * (1 - actionProgress.get())}deg` }],
  }));
  const focus = useInputFocus(18, '#F2F3F6');
  const previousSendable = useRef(sendable);

  useEffect(() => {
    if (!reduced && previousSendable.current !== sendable) {
      actionProgress.set(0);
      actionProgress.set(withSpring(1, motion.pressOut));
    }
    previousSendable.current = sendable;
  }, [actionProgress, reduced, sendable]);

  return (
    <>
      <DockScrollEdge bottom={bottom} />
      <View pointerEvents="box-none" style={[styles.position, { bottom: Math.max(bottom, 8) + 8 }]}>
        <GlassCard radius={radii.dock} style={styles.workspace}>
          <View style={styles.promptField}>
            <TextInput
              value={prompt}
              onChangeText={setPrompt}
              accessibilityLabel="给 AI 助手的指令"
              placeholder="AI 助手"
              placeholderTextColor={colors.muted}
              editable={!disabled}
              returnKeyType="send"
              onSubmitEditing={send}
              onFocus={focus.onFocus}
              onBlur={focus.onBlur}
              style={[styles.prompt, focus.surface]}
            />
            {focus.ring}
          </View>
          <AiOrbAvatar diameter={35} state={state} onPress={onOpenAssistant} />
          <IconCircleButton filled label={sendable ? '发送' : '新建'} disabled={sendable && disabled} onPress={sendable ? send : onCreate}>
            <Animated.View style={actionMotion}>
              <Action size={16} color={sendable && disabled ? '#8E95A3' : colors.surface} />
            </Animated.View>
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
  const [menuMounted, setMenuMounted] = useState(false);
  const devMode = useDevModeStore((store) => store.devMode);
  const reduced = useReducedMotion();
  const currentLabel = views.find(([id]) => id === currentView)?.[3];
  const isCanvas = currentView === 'canvas';
  const isPublish = currentView === 'publish';
  const menuProgress = useSharedValue(0);
  const menuMotion = useAnimatedStyle(() => {
    const progress = menuProgress.get();
    return {
      opacity: Math.min(1, progress),
      transform: [{ translateY: 8 * (1 - progress) }, { scale: 0.95 + 0.05 * progress }],
    };
  });
  const chevronMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(1, menuProgress.get()) * 180}deg` }] }));
  useEffect(() => {
    if (expanded) {
      setMenuMounted(true);
      menuProgress.set(reduced ? 1 : withSpring(1, motion.popover));
    } else if (reduced) {
      menuProgress.set(0);
      setMenuMounted(false);
    } else {
      menuProgress.set(withTiming(0, { duration: motion.popoverExitMs, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(setMenuMounted, false);
      }));
    }
  }, [expanded, menuProgress, reduced]);
  useEffect(() => { setExpanded(false); }, [currentView]);

  return (
    <>
      <DockScrollEdge bottom={bottom} />
      {expanded && <PressScale accessibilityLabel="关闭视图菜单" style={styles.menuDismiss} onPress={() => setExpanded(false)} />}
      <View pointerEvents="box-none" style={[styles.position, { bottom: Math.max(bottom, 8) + 8 }]}>
        {menuMounted && (
          <Animated.View pointerEvents={expanded ? 'auto' : 'none'} aria-hidden={!expanded}
            importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'} style={[styles.menuPosition, menuMotion]}>
            <GlassCard style={styles.menu}>
              {views.slice(0, devMode ? views.length : 8).map(([id, label, Icon]) => (
                <PressScale
                  key={id}
                  accessibilityState={{ selected: currentView === id }}
                  style={[styles.menuButton, currentView === id && styles.current]}
                  onPress={() => { setExpanded(false); void haptics.selection(); onView(id); }}
                >
                  <Icon size={14} strokeWidth={1.7} color={currentView === id ? colors.obsidian : colors.ink} />
                  <Text style={[styles.menuText, currentView === id && styles.currentText]}>{label}</Text>
                  {currentView === id && <View style={styles.activeDot} />}
                </PressScale>
              ))}
            </GlassCard>
          </Animated.View>
        )}
        <GlassCard radius={radii.dock} style={styles.studio}>
          <View style={styles.studioSide}>
            <PressScale style={styles.studioButton} hitSlop={{ top: 5, bottom: 5 }} onPress={isCanvas ? onAddField : () => onView('canvas')}>
              {isCanvas && <Plus size={13.5} color={colors.ink} />}
              <Text numberOfLines={1} style={styles.dockText}>{isCanvas ? '题型' : '画布'}</Text>
            </PressScale>
            <PressScale style={[styles.studioButton, expanded && styles.current]} hitSlop={{ top: 5, bottom: 5 }} accessibilityState={{ expanded }} onPress={() => { setExpanded(!expanded); void haptics.selection(); }}>
              <Text numberOfLines={1} style={styles.dockText}>{currentLabel}</Text>
              <Animated.View style={chevronMotion}><ChevronDown size={12.5} strokeWidth={1.7} color={colors.ink} /></Animated.View>
            </PressScale>
          </View>
          <AiOrbAvatar diameter={35} state={state} onPress={onOpenAssistant} />
          <View style={styles.studioSide}>
            <PressScale accessibilityLabel="预览" hitSlop={{ top: 5, bottom: 5 }} style={styles.studioButton} onPress={onPreview}>
              <Eye size={13.5} color={colors.ink} />
              <Text numberOfLines={1} style={styles.dockText}>预览</Text>
            </PressScale>
            <PressScale accessibilityLabel={isPublish ? '发布' : '打开发布页'} hitSlop={{ top: 5, bottom: 5 }} disabled={isPublish} dimWhenDisabled={false}
              style={[styles.studioButton, isPublish ? styles.current : styles.publish]} onPress={() => onView('publish')}>
              <Send size={12} strokeWidth={1.7} color={isPublish ? colors.muted : colors.surface} />
              <Text numberOfLines={1} style={[styles.dockText, isPublish ? styles.publishMuted : styles.publishText]}>发布</Text>
            </PressScale>
          </View>
        </GlassCard>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  scrollEdge: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 9 },
  menuDismiss: { ...StyleSheet.absoluteFillObject, zIndex: 9 },
  position: { position: 'absolute', left: 20, right: 20, zIndex: 10, alignItems: 'center', gap: 8 },
  workspace: { maxWidth: 420, width: '100%', minHeight: 48, paddingVertical: 5, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  promptField: { flex: 1, minWidth: 0 },
  prompt: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 0, color: colors.ink, fontSize: 13, fontWeight: '400', includeFontPadding: false, borderRadius: 18, borderCurve: 'continuous', borderWidth: hairlineWidth, borderColor: 'rgba(17,19,24,0.06)' },
  studio: { maxWidth: 420, width: '100%', minHeight: 48, padding: 5, flexDirection: 'row', gap: 4, alignItems: 'center' },
  studioSide: { flex: 1, flexDirection: 'row', gap: 2, justifyContent: 'space-between' },
  studioButton: { flex: 1, minWidth: 0, minHeight: 34, alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
    flexWrap: 'nowrap', columnGap: 3, borderRadius: 17, borderCurve: 'continuous' },
  dockText: { flexShrink: 1, fontSize: 11.5, fontWeight: '500', color: colors.ink, includeFontPadding: false, textAlignVertical: 'center', textAlign: 'center' },
  publish: { backgroundColor: colors.obsidian },
  publishMuted: { color: colors.muted },
  publishText: { color: colors.surface, fontWeight: '600' },
  menuPosition: { width: '100%', maxWidth: 306 },
  menu: { padding: 6, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  menuButton: { flexBasis: '48%', flexGrow: 1, minHeight: 34, paddingHorizontal: 8, gap: 7, borderRadius: 10, borderWidth: hairlineWidth, borderColor: 'transparent', flexDirection: 'row', justifyContent: 'flex-start' },
  menuText: { ...typography.body, fontSize: 12, fontWeight: '500', includeFontPadding: false, flexShrink: 1 },
  current: { backgroundColor: colors.chipWash },
  currentText: { color: colors.obsidian },
  activeDot: { marginLeft: 'auto', width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.sapphire },
});

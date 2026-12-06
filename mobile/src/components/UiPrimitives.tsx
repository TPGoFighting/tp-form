import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View,
  useWindowDimensions, type PressableProps, type StyleProp, type SwitchProps, type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Check, CircleAlert, X } from 'lucide-react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, FadeIn, FadeOut, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue,
  withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useToastStore } from '../stores/toastStore';
import { colors, hairlineWidth, motion, radii, shadows, spacing, targetSize, typography } from '../theme/tokens';

type CardProps = { children?: ReactNode; style?: StyleProp<ViewStyle> };

export function StageBackground({ children, style }: CardProps) {
  const id = useId().replace(/\W/g, '');
  return (
    <View style={[styles.stage, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`wax${id}`} cx="16%" cy="8%" rx="90%" ry="62%">
              <Stop offset="0" stopColor={colors.surface} />
              <Stop offset="1" stopColor={colors.surface} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`ice${id}`} cx="98%" cy="48%" rx="85%" ry="58%">
              <Stop offset="0" stopColor="#CDE0FA" stopOpacity={0.72} />
              <Stop offset="1" stopColor="#CDE0FA" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#ice${id})`} />
          <Rect width="100%" height="100%" fill={`url(#wax${id})`} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

export function GlassCard({ children, style, radius = radii.lg }: CardProps & { radius?: number }) {
  return (
    <View style={[styles.glass, shadows.floating, { borderRadius: radius }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.blur, { borderRadius: radius }]}>
        <BlurView tint="light" intensity={28} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassRim, { borderRadius: radius }]} />
      {children}
    </View>
  );
}

export function CeramicCard({ children, style }: CardProps) {
  return <View style={[styles.ceramic, shadows.ceramic, style]}>{children}</View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type PressScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  dimWhenDisabled?: boolean;
};

export function PressScale({ children, style, onPressIn, onPressOut, disabled, dimWhenDisabled = true, accessibilityState, ...props }: PressScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      aria-expanded={accessibilityState?.expanded}
      aria-selected={accessibilityState?.selected}
      {...props}
      disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled: disabled ?? accessibilityState?.disabled }}
      onPressIn={(event) => {
        if (!reduceMotion) scale.set(withTiming(motion.pressScale, { duration: motion.pressDuration }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduceMotion) scale.set(withTiming(1, { duration: motion.pressDuration }));
        onPressOut?.(event);
      }}
      style={[styles.target, style, disabled && dimWhenDisabled && styles.disabled, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

type PillTone = 'neutral' | 'primary' | 'accent' | 'danger';
const pillColors: Record<PillTone, { background: string; ink: string; border: string }> = {
  neutral: { background: colors.surface, ink: colors.ink, border: colors.hairline },
  primary: { background: colors.obsidian, ink: colors.surface, border: colors.obsidian },
  accent: { background: colors.sapphireWash, ink: colors.sapphire, border: colors.iceBorder },
  danger: { background: colors.dangerWash, ink: colors.danger, border: colors.dangerWash },
};

export function PillButton({ label, icon, trailingIcon, tone = 'neutral', selected, style, disabled, ...props }: PressScaleProps & {
  label: string; icon?: ReactNode; trailingIcon?: ReactNode; tone?: PillTone; selected?: boolean;
}) {
  const disabledPrimary = Boolean(disabled && tone === 'primary');
  const palette = disabledPrimary ? { background: '#CBD5E1', ink: '#64748B', border: '#CBD5E1' } : pillColors[tone];
  return (
    <PressScale
      accessibilityState={selected === undefined ? undefined : { selected }}
      {...props}
      disabled={disabled}
      dimWhenDisabled={!disabledPrimary}
      style={[styles.pill, { backgroundColor: palette.background, borderColor: palette.border }, style,
        disabledPrimary && { backgroundColor: palette.background, borderColor: palette.border }]}
    >
      {icon}
      <Text style={[styles.pillLabel, { color: palette.ink }]}>{label}</Text>
      {trailingIcon}
    </PressScale>
  );
}

export function AppSwitch({ disabled, ...props }: Omit<SwitchProps, 'thumbColor' | 'trackColor' | 'ios_backgroundColor'>) {
  const thumb = disabled ? '#F1F5F9' : '#FFFFFF';
  const webProps = Platform.OS === 'web' ? ({ activeThumbColor: thumb } as Record<string, unknown>) : undefined;
  return <Switch {...props} {...webProps} disabled={disabled} thumbColor={thumb}
    ios_backgroundColor="#CBD5E1" trackColor={{ false: '#CBD5E1', true: '#2563EB' }} />;
}

export function SegmentedControl<T extends string>({ options, value, onChange, disabledValue, style }: {
  options: ReadonlyArray<readonly [T, string]>; value: T; onChange: (value: T) => void;
  disabledValue?: T; style?: StyleProp<ViewStyle>;
}) {
  return <View accessibilityRole="tablist" style={[styles.segmented, style]}>
    {options.map(([key, label]) => <PressScale key={key} accessibilityRole="tab"
      accessibilityState={{ selected: key === value }} disabled={key === disabledValue}
      style={[styles.segment, key === value && styles.activeSegment]} onPress={() => onChange(key)}>
      <Text numberOfLines={1} style={[styles.pillLabel, styles.segmentLabel, key === value && styles.activeSegmentLabel]}>{label}</Text>
    </PressScale>)}
  </View>;
}

const states = {
  published: { label: '已发布', color: colors.published, backgroundColor: colors.publishedWash },
  draft: { label: '草稿', color: colors.draft, backgroundColor: colors.draftWash },
  paused: { label: '已暂停', color: colors.paused, backgroundColor: colors.pausedWash },
  danger: { label: '冲突', color: colors.danger, backgroundColor: colors.dangerWash },
};

export function StatusBadge({ status, label }: { status: keyof typeof states; label?: string }) {
  const palette = states[status];
  return (
    <View style={[styles.badge, { backgroundColor: palette.backgroundColor }]}>
      <View style={[styles.dot, { backgroundColor: palette.color }]} />
      <Text style={[styles.badgeText, { color: palette.color }]}>{label ?? palette.label}</Text>
    </View>
  );
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={typography.title}>{title}</Text>
      {action}
    </View>
  );
}

export function IconCircleButton({ label, children, filled, glass, style, ...props }: PressScaleProps & {
  label: string; filled?: boolean; glass?: boolean;
}) {
  return (
    <PressScale
      accessibilityLabel={label}
      {...props}
      style={[styles.iconButton, glass && [styles.iconGlass, shadows.floating], filled && styles.iconFilled, style]}
    >
      {glass && <>
        <BlurView pointerEvents="none" tint="light" intensity={28} experimentalBlurMethod="dimezisBlurView" style={styles.circleBlur} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassRim, styles.circleRim]} />
      </>}
      {children}
    </PressScale>
  );
}

export function AppModalSheet({ visible, onClose, title, headerAction, children, scroll = true, footer }: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  headerAction?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const reduced = useReducedMotion();
  const travel = height;
  const y = useSharedValue(height);
  const startY = useSharedValue(0);
  const fade = useSharedValue(0);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (visible) {
      if (!mounted) {
        y.set(reduced ? 0 : travel);
        fade.set(0);
        setMounted(true);
        return;
      }
      y.set(reduced ? 0 : withSpring(0, motion.sheet));
      fade.set(withTiming(1, { duration: 180 }));
    } else if (mounted) {
      if (!reduced) y.set(withSpring(travel, motion.sheet));
      fade.set(withTiming(0, { duration: 190 }, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      }));
    }
  }, [visible, mounted, reduced, travel, y, fade]);

  const close = useMemo(() => () => closeRef.current(), []);
  const pan = useMemo(() => Gesture.Pan()
    .enabled(visible && !reduced)
    .activeOffsetY([-10, 10])
    .onStart(() => {
      cancelAnimation(y);
      startY.set(y.get());
    })
    .onUpdate(({ translationY }) => {
      const next = startY.get() + translationY;
      y.set(next >= 0 ? next : next * 0.2);
    })
    .onEnd(({ velocityY }) => {
      if (y.get() + Math.max(0, velocityY) * 0.16 > Math.min(150, travel * 0.25)) {
        scheduleOnRN(close);
      } else {
        y.set(withSpring(0, motion.sheet));
      }
    })
    .onFinalize((_event, success) => {
      if (!success) y.set(withSpring(0, motion.sheet));
    }), [close, reduced, startY, travel, visible, y]);

  const sheetMotion = useAnimatedStyle(() => ({
    opacity: reduced ? fade.get() : 1,
    transform: [{ translateY: y.get() }],
  }));
  const backdropMotion = useAnimatedStyle(() => ({
    opacity: fade.get() * interpolate(y.get(), [0, travel], [1, 0], 'clamp'),
  }));

  if (!mounted) return null;
  const bottomPadding = Math.max(insets.bottom, 14);
  const contentStyle = [styles.sheetContent, !footer && { paddingBottom: bottomPadding }];
  return (
    <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={styles.modalRoot}>
        <Animated.View style={[styles.backdrop, backdropMotion]}>
          <Pressable accessibilityLabel="关闭面板" onPress={close} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <KeyboardAvoidingView
          pointerEvents="box-none"
          style={[styles.sheetPosition, { paddingTop: insets.top + 12 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        >
          <Animated.View accessibilityViewIsModal style={[styles.sheetFrame, sheetMotion]}>
            <View style={styles.sheet}>
              <GestureDetector gesture={pan} touchAction="none">
                <View collapsable={false} style={styles.handleTarget}>
                  <View style={styles.handle} />
                </View>
              </GestureDetector>
              <View style={styles.sheetHeader}>
                {title ? <Text accessibilityRole="header" style={[typography.title, styles.sheetTitle]}>{title}</Text> : <View style={styles.sheetTitle} />}
                {headerAction}
                <IconCircleButton label="关闭" onPress={close}><X size={19} color={colors.secondary} /></IconCircleButton>
              </View>
              {scroll ? (
                <ScrollView style={styles.sheetScroll} contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled">
                  {children}
                </ScrollView>
              ) : <View style={contentStyle}>{children}</View>}
              {footer && <View style={[styles.sheetFooter, { paddingBottom: bottomPadding }]}>{footer}</View>}
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export function ToastHost() {
  const toast = useToastStore((state) => state.queue[0]);
  const dismiss = useToastStore((state) => state.dismiss);
  const { top } = useSafeAreaInsets();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => dismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [dismiss, toast]);

  if (!toast) return null;
  const Icon = toast.tone === 'error' ? CircleAlert : Check;
  return (
    <View pointerEvents="box-none" style={[styles.toastPosition, { top: top + spacing.md }]}>
      <Animated.View key={toast.id} entering={reduced ? undefined : FadeIn.duration(140)} exiting={reduced ? undefined : FadeOut.duration(120)}>
        <GlassCard radius={22} style={styles.toast}>
          <Icon size={18} color={toast.tone === 'error' ? colors.danger : toast.tone === 'success' ? colors.published : colors.sapphire} />
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[typography.body, styles.toastText]}>
            {toast.message}
          </Text>
          <IconCircleButton label="关闭提示" onPress={() => dismiss(toast.id)} style={styles.toastClose}>
            <X size={17} color={colors.secondary} />
          </IconCircleButton>
        </GlassCard>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: colors.stage },
  target: { minWidth: targetSize, minHeight: targetSize, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.42 },
  glass: { borderCurve: 'continuous', padding: spacing.lg },
  glassRim: { borderCurve: 'continuous', borderWidth: hairlineWidth, borderTopWidth: 1, borderColor: 'rgba(186,206,236,0.65)', borderTopColor: 'rgba(255,255,255,0.95)' },
  blur: { overflow: 'hidden', borderCurve: 'continuous' },
  ceramic: { borderWidth: hairlineWidth, borderColor: colors.hairline, padding: spacing.lg, borderRadius: radii.lg, borderCurve: 'continuous', backgroundColor: colors.surface },
  pill: { paddingHorizontal: 13, paddingVertical: 7, flexDirection: 'row', flexShrink: 1, gap: 6, borderRadius: radii.pill, borderCurve: 'continuous', borderWidth: hairlineWidth },
  pillLabel: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false, flexShrink: 1 },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: radii.pill, borderCurve: 'continuous', backgroundColor: 'rgba(118,118,128,0.12)' },
  segment: { flex: 1, minWidth: 0, paddingHorizontal: 5, borderRadius: radii.pill, borderCurve: 'continuous' },
  activeSegment: { backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  segmentLabel: { color: colors.secondary, textAlign: 'center' },
  activeSegmentLabel: { color: colors.ink },
  badge: { borderRadius: radii.pill, borderCurve: 'continuous', paddingHorizontal: 9, paddingVertical: 5, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '600', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  iconButton: { width: 44, height: 44, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.surface },
  iconFilled: { backgroundColor: colors.obsidian, borderColor: colors.obsidian },
  iconGlass: { backgroundColor: colors.glass, borderWidth: 0 },
  circleBlur: { ...StyleSheet.absoluteFillObject, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden' },
  circleRim: { borderRadius: 22, borderTopColor: 'rgba(255,255,255,0.88)' },
  modalRoot: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.backdrop },
  sheetPosition: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 0, paddingBottom: 0 },
  sheetFrame: { width: '100%', maxWidth: 620, flexShrink: 1 },
  sheet: { flexShrink: 1, backgroundColor: 'rgba(255,255,255,0.97)', borderTopLeftRadius: 34, borderTopRightRadius: 34,
    borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderCurve: 'continuous', borderTopWidth: 1, borderTopColor: '#FFFFFF' },
  handleTarget: { height: 24, paddingTop: 7, alignItems: 'center' },
  handle: { width: 36, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(142,142,147,0.38)' },
  sheetHeader: { paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { flex: 1 },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { flexShrink: 1, paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  sheetFooter: { borderTopWidth: hairlineWidth, borderColor: colors.hairline, paddingHorizontal: 16, paddingTop: 12 },
  toastPosition: { position: 'absolute', left: 16, right: 16, zIndex: 100, alignItems: 'center' },
  toast: { paddingLeft: 14, paddingRight: 4, paddingVertical: 2, gap: 9, flexDirection: 'row', alignItems: 'center', maxWidth: 430 },
  toastText: { flexShrink: 1 },
  toastClose: { borderWidth: 0, backgroundColor: 'transparent' },
});

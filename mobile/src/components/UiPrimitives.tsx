import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View,
  useWindowDimensions, type PressableProps, type StyleProp, type SwitchProps, type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Check, CircleAlert, X } from 'lucide-react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, FadeOut, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptics } from '../lib/haptics';
import { useToastStore } from '../stores/toastStore';
import { colors, hairlineWidth, motion, radii, shadows, spacing, typography } from '../theme/tokens';

type CardProps = { children?: ReactNode; style?: StyleProp<ViewStyle> };

export function StageBackground({ children, style }: CardProps) {
  const id = useId().replace(/\W/g, '');
  return (
    <View style={[styles.stage, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`wax${id}`} cx="16%" cy="8%" rx="90%" ry="62%">
              <Stop offset="0" stopColor={colors.surface} stopOpacity={0.92} />
              <Stop offset="1" stopColor={colors.surface} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={`ice${id}`} cx="98%" cy="48%" rx="85%" ry="58%">
              <Stop offset="0" stopColor="#DCE8F8" stopOpacity={0.14} />
              <Stop offset="1" stopColor="#DCE8F8" stopOpacity={0} />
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
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.blur, styles.glassDecoration, { borderRadius: radius }]}>
        <BlurView tint="light" intensity={32} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassRim, styles.glassDecoration, { borderRadius: radius }]} />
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
  activeScale?: number;
};

export function PressScale({ children, style, onPressIn, onPressOut, disabled, dimWhenDisabled = true, activeScale = motion.pressScale, accessibilityState, ...props }: PressScaleProps) {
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
        if (!reduceMotion) scale.set(withTiming(activeScale, { duration: motion.pressInMs, easing: Easing.out(Easing.cubic) }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reduceMotion) scale.set(withSpring(1, motion.pressOut));
        onPressOut?.(event);
      }}
      style={[styles.target, style, disabled && dimWhenDisabled && styles.disabled, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

type PillTone = 'neutral' | 'primary' | 'selected' | 'accent' | 'danger';
const pillColors: Record<PillTone, { background: string; ink: string; border: string }> = {
  neutral: { background: colors.surface, ink: colors.ink, border: colors.hairline },
  primary: { background: colors.obsidian, ink: colors.surface, border: colors.obsidian },
  selected: { background: colors.chipWash, ink: colors.obsidian, border: colors.ink },
  accent: { background: colors.surface, ink: colors.obsidian, border: colors.borderStrong },
  danger: { background: colors.dangerWash, ink: colors.danger, border: colors.dangerWash },
};

export function PillButton({ label, icon, trailingIcon, tone = 'neutral', selected, style, disabled, hitSlop, ...props }: PressScaleProps & {
  label: string; icon?: ReactNode; trailingIcon?: ReactNode; tone?: PillTone; selected?: boolean;
}) {
  const disabledPrimary = Boolean(disabled && tone === 'primary');
  const palette = disabledPrimary ? { background: '#E2E5EB', ink: '#8E95A3', border: '#E2E5EB' } : pillColors[tone];
  return (
    <PressScale
      accessibilityState={selected === undefined ? undefined : { selected }}
      hitSlop={hitSlop ?? { top: 6, bottom: 6, left: 2, right: 2 }}
      {...props}
      disabled={disabled}
      dimWhenDisabled={!disabledPrimary}
      style={[styles.pill, { backgroundColor: palette.background, borderColor: palette.border }, style,
        disabledPrimary && { backgroundColor: palette.background, borderColor: palette.border }]}
    >
      {icon}
      <Text style={[styles.pillLabel, tone === 'primary' && styles.pillLabelPrimary, { color: palette.ink }]}>{label}</Text>
      {trailingIcon}
    </PressScale>
  );
}

export function AppSwitch({ disabled, inverse, style, ...props }: Omit<SwitchProps, 'thumbColor' | 'trackColor' | 'ios_backgroundColor'> & { inverse?: boolean }) {
  const thumb = colors.surface;
  const webProps = Platform.OS === 'web' ? ({ activeThumbColor: thumb } as Record<string, unknown>) : undefined;
  const falseTrack = inverse ? 'rgba(255,255,255,0.24)' : '#D4D7DF';
  const trueTrack = inverse ? colors.sapphireLight : colors.obsidian;
  return <Switch {...props} {...webProps} disabled={disabled} thumbColor={thumb}
    style={[styles.switchScale, style]}
    ios_backgroundColor={falseTrack} trackColor={{ false: falseTrack, true: trueTrack }} />;
}

export function SegmentedControl<T extends string>({ options, value, onChange, disabledValue, size = 'default', style }: {
  options: ReadonlyArray<readonly [T, string]>; value: T; onChange: (value: T) => void;
  disabledValue?: T; size?: 'default' | 'compact'; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const lastSlotWidth = useRef(0);
  const slotWidth = options.length ? Math.max(0, trackWidth - 6) / options.length : 0;
  const activeIndex = options.findIndex(([key]) => key === value);
  const translateX = useSharedValue(0);
  const compact = size === 'compact';

  useEffect(() => {
    if (!slotWidth || activeIndex < 0) return;
    const targetX = activeIndex * slotWidth;
    translateX.set(reduced || lastSlotWidth.current !== slotWidth ? targetX : withSpring(targetX, motion.capsule));
    lastSlotWidth.current = slotWidth;
  }, [activeIndex, reduced, slotWidth, translateX]);

  const capsule = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.get() }] }));

  return <View accessibilityRole="tablist" style={[styles.segmented, compact && styles.compactTrack, style]}
    onLayout={({ nativeEvent }) => {
      if (!trackWidth && activeIndex >= 0 && options.length) {
        translateX.set(activeIndex * Math.max(0, nativeEvent.layout.width - 6) / options.length);
      }
      setTrackWidth(nativeEvent.layout.width);
    }}>
    {slotWidth > 0 && activeIndex >= 0 && (
      <Animated.View pointerEvents="none" style={[styles.activeSegment, { width: slotWidth }, capsule]} />
    )}
    {options.map(([key, label]) => <PressScale key={key} accessibilityRole="tab"
      accessibilityState={{ selected: key === value }} disabled={key === disabledValue}
      hitSlop={compact ? { top: 8, bottom: 8 } : { top: 6, bottom: 6 }}
      style={[styles.segment, compact && styles.compactSegment]} onPress={() => {
        if (key !== value) void haptics.selection();
        onChange(key);
      }}>
      <Text numberOfLines={1} style={[styles.pillLabel, styles.segmentLabel, compact && styles.compactLabel,
        key === value && styles.activeSegmentLabel]}>{label}</Text>
    </PressScale>)}
  </View>;
}

const states = {
  published: { label: '已发布', color: colors.published, backgroundColor: colors.publishedWash, overlayInk: '#065F46' },
  draft: { label: '草稿', color: colors.draft, backgroundColor: colors.draftWash, overlayInk: '#3F4552' },
  paused: { label: '已暂停', color: colors.paused, backgroundColor: colors.pausedWash, overlayInk: '#92400E' },
  danger: { label: '冲突', color: colors.danger, backgroundColor: colors.dangerWash, overlayInk: '#B91C1C' },
};

export function StatusBadge({ status, label, overlay }: { status: keyof typeof states; label?: string; overlay?: boolean }) {
  const palette = states[status];
  return (
    <View style={[styles.badge, overlay ? { backgroundColor: 'rgba(255,255,255,0.88)', borderWidth: hairlineWidth, borderColor: 'rgba(17,19,24,0.07)' } : { backgroundColor: palette.backgroundColor }]}>
      <View style={[styles.dot, { backgroundColor: palette.color }]} />
      <Text style={[styles.badgeText, { color: overlay ? palette.overlayInk : palette.color }]}>{label ?? palette.label}</Text>
    </View>
  );
}

export function FadeRise({ children, style, index = 0, delay }: { children?: ReactNode; index?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [mountDelay] = useState(() => delay ?? Math.min(index, motion.staggerCap) * motion.staggerMs);
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    progress.set(reduced ? 1 : withDelay(mountDelay, withTiming(1, {
      duration: 300, easing: Easing.bezier(0.22, 1, 0.36, 1),
    })));
    return () => cancelAnimation(progress);
  }, [mountDelay, progress, reduced]);
  const entrance = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: 10 * (1 - progress.get()) }],
  }));
  return <Animated.View style={[style, entrance]}>{children}</Animated.View>;
}

export function ScrollHairline({ scrollY, style }: { scrollY: SharedValue<number>; style?: StyleProp<ViewStyle> }) {
  const animated = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.get(), [0, 18], [0, 1], 'clamp') }));
  return <Animated.View pointerEvents="none" style={[{ height: hairlineWidth, backgroundColor: colors.hairline }, style, animated]} />;
}

export function ShimmerBlock({ style }: { style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(reduced ? 0.7 : 0.48);
  useEffect(() => {
    if (!reduced) opacity.set(withRepeat(withTiming(0.88, { duration: 1050, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.shimmer, style, animated]} />;
}

// The field surface changes immediately so the focus ring only animates opacity.
export function useInputFocus(radius: number, restingColor: string = colors.surfaceSubtle) {
  const [focused, setFocused] = useState(false);
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const focusRing = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const setFocus = (next: boolean) => {
    setFocused(next);
    progress.set(reduced ? Number(next) : withTiming(Number(next), { duration: 140 }));
  };
  return {
    surface: { backgroundColor: focused ? colors.surface : restingColor },
    ring: <Animated.View pointerEvents="none" style={[styles.focusRing, { borderRadius: radius }, focusRing]} />,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
  };
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={typography.title}>{title}</Text>
      {action}
    </View>
  );
}

export function IconCircleButton({ label, children, filled, glass, style, disabled, dimWhenDisabled, hitSlop, ...props }: PressScaleProps & {
  label: string; filled?: boolean; glass?: boolean;
}) {
  const disabledFilled = Boolean(filled && disabled);
  return (
    <PressScale
      accessibilityLabel={label}
      disabled={disabled}
      dimWhenDisabled={disabledFilled ? false : dimWhenDisabled}
      hitSlop={hitSlop ?? 5}
      {...props}
      style={[styles.iconButton, glass && [styles.iconGlass, shadows.floating], filled && styles.iconFilled, style, disabledFilled && styles.iconFilledDisabled]}
    >
      {glass && <>
        <BlurView pointerEvents="none" tint="light" intensity={32} experimentalBlurMethod="dimezisBlurView" style={styles.circleBlur} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassRim, styles.circleRim]} />
      </>}
      {glass ? <View pointerEvents="none" style={styles.iconContent}>{children}</View> : children}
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
  const y = useSharedValue(reduced ? 0 : height);
  const startY = useSharedValue(0);
  const fade = useSharedValue(reduced && visible ? 1 : 0);
  const dismissedByDrag = useRef(false);
  const dismissing = useSharedValue(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (visible) {
      if (!mounted) {
        y.set(reduced ? 0 : travel);
        fade.set(reduced ? 1 : 0);
        dismissing.set(false);
        setMounted(true);
        return;
      }
      y.set(reduced ? 0 : withSpring(0, motion.sheet));
      fade.set(reduced ? 1 : withTiming(1, { duration: 180 }));
    } else if (mounted) {
      if (reduced || dismissedByDrag.current) {
        dismissedByDrag.current = false;
        setMounted(false);
        return;
      }
      y.set(withSpring(travel, motion.sheetExit, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      }));
      fade.set(withTiming(0, { duration: 180 }));
    }
  }, [dismissing, visible, mounted, reduced, travel, y, fade]);

  const close = useMemo(() => () => closeRef.current(), []);
  const finishDrag = useMemo(() => () => {
    dismissedByDrag.current = true;
    close();
  }, [close]);
  const pan = useMemo(() => Gesture.Pan()
    .enabled(visible)
    .activeOffsetY([-10, 10])
    .onStart(() => {
      if (dismissing.get()) return;
      cancelAnimation(y);
      startY.set(y.get());
    })
    .onUpdate(({ translationY }) => {
      if (dismissing.get()) return;
      const next = startY.get() + translationY;
      y.set(next >= 0 ? next : -Math.log1p(Math.abs(next) / 48) * 14);
    })
    .onEnd(({ velocityY }) => {
      if (dismissing.get()) return;
      if (y.get() + Math.max(0, velocityY) * 0.16 > Math.min(150, travel * 0.25)) {
        dismissing.set(true);
        scheduleOnRN(haptics.light);
        if (reduced) {
          scheduleOnRN(finishDrag);
          return;
        }
        fade.set(withTiming(0, { duration: motion.sheetExit.duration }));
        y.set(withSpring(travel, { ...motion.sheetExit, velocity: Math.max(0, velocityY) }, (finished) => {
          if (finished) scheduleOnRN(finishDrag);
        }));
      } else {
        y.set(reduced ? 0 : withSpring(0, motion.sheet));
      }
    })
    .onFinalize((_event, success) => {
      if (!success && !dismissing.get()) y.set(reduced ? 0 : withSpring(0, motion.sheet));
    }), [dismissing, fade, finishDrag, reduced, startY, travel, visible, y]);

  const sheetMotion = useAnimatedStyle(() => ({
    opacity: reduced ? fade.get() : 1,
    transform: [{ translateY: reduced ? 0 : y.get() }],
  }));
  const backdropMotion = useAnimatedStyle(() => ({
    opacity: reduced ? fade.get() : fade.get() * interpolate(y.get(), [0, travel], [1, 0], 'clamp'),
  }));

  if (!mounted) return null;
  const bottomPadding = Math.max(insets.bottom, 20);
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
                <View collapsable={false}>
                  <View style={styles.handleTarget}><View style={styles.handle} /></View>
                  <View style={styles.sheetHeader}>
                    {title ? <Text accessibilityRole="header" style={[typography.title, styles.sheetTitle]}>{title}</Text> : <View style={styles.sheetTitle} />}
                    {headerAction}
                    <IconCircleButton label="关闭" onPress={close} style={styles.sheetClose} hitSlop={8}>
                      <X size={14} color={colors.secondary} />
                    </IconCircleButton>
                  </View>
                </View>
              </GestureDetector>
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
  return (
    <View pointerEvents="box-none" style={[styles.toastPosition, { top: top + spacing.md }]}>
      <ToastMessage key={toast.id} toast={toast} dismiss={dismiss} reduced={reduced} />
    </View>
  );
}

function ToastMessage({ toast, dismiss, reduced }: {
  toast: ReturnType<typeof useToastStore.getState>['queue'][number];
  dismiss: ReturnType<typeof useToastStore.getState>['dismiss'];
  reduced: boolean;
}) {
  const { id } = toast;
  const dragY = useSharedValue(0);
  const drag = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : dragY.get() }],
  }));
  const pan = useMemo(() => Gesture.Pan().activeOffsetY(-8)
    .onUpdate(({ translationY }) => { if (!reduced) dragY.set(Math.min(0, translationY)); })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY < -24 || velocityY < -400) scheduleOnRN(dismiss, id);
    })
    .onFinalize(() => { if (!reduced) dragY.set(withSpring(0, motion.toast)); }),
  [dismiss, dragY, id, reduced]);
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    progress.set(reduced ? 1 : withSpring(1, motion.toast));
    return () => cancelAnimation(progress);
  }, [progress, reduced]);
  const entrance = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get()),
    transform: [{ translateY: -12 * (1 - progress.get()) }, { scale: 0.96 + 0.04 * progress.get() }],
  }));
  const Icon = toast.tone === 'error' ? CircleAlert : Check;

  return (
    <Animated.View style={entrance} exiting={reduced ? undefined : FadeOut.duration(120)}>
      <GestureDetector gesture={pan} touchAction="none">
        <Animated.View style={drag}>
          <GlassCard radius={22} style={styles.toast}>
            <Icon size={18} color={toast.tone === 'error' ? colors.danger : toast.tone === 'success' ? colors.published : colors.ink} />
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[typography.body, styles.toastText]}>
              {toast.message}
            </Text>
            <IconCircleButton label="关闭提示" onPress={() => dismiss(id)} style={styles.toastClose}>
              <X size={17} color={colors.secondary} />
            </IconCircleButton>
          </GlassCard>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: colors.stage },
  target: { alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.42 },
  glass: { position: 'relative', zIndex: 0, borderCurve: 'continuous', padding: 14 },
  glassDecoration: Platform.OS === 'web' ? { zIndex: -1 } : {},
  glassRim: { borderCurve: 'continuous', borderWidth: hairlineWidth, borderTopWidth: 1, borderColor: 'rgba(17,19,24,0.08)', borderTopColor: 'rgba(255,255,255,0.96)' },
  blur: { overflow: 'hidden', borderCurve: 'continuous' },
  ceramic: { borderWidth: hairlineWidth, borderColor: colors.hairline, padding: 14, borderRadius: radii.lg, borderCurve: 'continuous', backgroundColor: colors.surface },
  pill: { minHeight: 31, paddingHorizontal: 11, paddingVertical: 5, flexDirection: 'row', flexShrink: 1, gap: 5, borderRadius: radii.pill, borderCurve: 'continuous', borderWidth: hairlineWidth },
  pillLabel: { fontSize: 12.5, fontWeight: '500', fontVariant: ['tabular-nums'], includeFontPadding: false, flexShrink: 1 },
  pillLabelPrimary: { fontWeight: '600' },
  switchScale: { transform: [{ scale: 0.85 }] },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: radii.pill, borderCurve: 'continuous', backgroundColor: 'rgba(17,19,24,0.055)' },
  segment: { flex: 1, minWidth: 0, minHeight: 28, zIndex: 1, paddingHorizontal: 5, borderRadius: radii.pill, borderCurve: 'continuous' },
  compactTrack: { backgroundColor: colors.chipWash },
  compactSegment: { minHeight: 25 },
  compactLabel: { fontSize: 11.5 },
  activeSegment: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: radii.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface, boxShadow: '0px 1px 4px rgba(17,19,24,0.08)' },
  shimmer: { backgroundColor: '#E9EBEF', borderRadius: radii.md, borderCurve: 'continuous' },
  focusRing: { ...StyleSheet.absoluteFillObject, borderWidth: 1.5, borderColor: colors.sapphire, borderCurve: 'continuous', zIndex: 1 },
  segmentLabel: { color: colors.secondary, textAlign: 'center', fontWeight: '500' },
  activeSegmentLabel: { color: colors.ink, fontWeight: '600' },
  badge: { borderRadius: radii.pill, borderCurve: 'continuous', paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { height: 5, width: 5, borderRadius: 2.5 },
  badgeText: { fontSize: 10.5, fontWeight: '600', includeFontPadding: false, fontVariant: ['tabular-nums'] },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  iconButton: { width: 34, height: 34, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 17, borderCurve: 'continuous', backgroundColor: colors.surface },
  iconFilled: { backgroundColor: colors.obsidian, borderColor: colors.obsidian },
  iconFilledDisabled: { backgroundColor: '#E2E5EB', borderColor: '#E2E5EB' },
  iconGlass: { backgroundColor: Platform.OS === 'web' ? 'rgba(255,255,255,0.88)' : colors.glass,
    borderWidth: Platform.OS === 'web' ? hairlineWidth : 0, borderColor: colors.hairline },
  iconContent: { position: 'relative', zIndex: 1, alignItems: 'center', justifyContent: 'center' },
  circleBlur: { zIndex: 0, ...StyleSheet.absoluteFillObject, borderRadius: 17, borderCurve: 'continuous', overflow: 'hidden' },
  circleRim: { zIndex: 0, borderRadius: 17, borderTopColor: 'rgba(255,255,255,0.88)' },
  modalRoot: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.backdrop },
  sheetPosition: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 0, paddingBottom: 0 },
  sheetFrame: { width: '100%', maxWidth: 620, flexShrink: 1 },
  sheet: { ...shadows.floating, flexShrink: 1, backgroundColor: colors.surface, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet,
    borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderCurve: 'continuous', borderTopWidth: 1, borderTopColor: 'rgba(17,19,24,0.06)' },
  handleTarget: { height: 20, paddingTop: 7, alignItems: 'center' },
  handle: { width: 32, height: 3.5, borderRadius: 2, backgroundColor: 'rgba(17,19,24,0.16)' },
  sheetHeader: { minHeight: 42, paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetClose: { width: 28, height: 28, borderRadius: 14, borderWidth: 0, backgroundColor: 'rgba(17,19,24,0.06)' },
  sheetTitle: { flex: 1 },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { flexShrink: 1, paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  sheetFooter: { borderTopWidth: hairlineWidth, borderColor: colors.hairline, paddingHorizontal: 20, paddingTop: 10 },
  toastPosition: { position: 'absolute', left: 20, right: 20, zIndex: 100, alignItems: 'center' },
  toast: { paddingLeft: 12, paddingRight: 4, paddingVertical: 4, gap: 8, flexDirection: 'row', alignItems: 'center', maxWidth: 380 },
  toastText: { flexShrink: 1 },
  toastClose: { borderWidth: 0, backgroundColor: 'transparent', width: 28, height: 28, borderRadius: 14 },
});

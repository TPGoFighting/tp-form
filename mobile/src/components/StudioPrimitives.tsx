import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import Animated, {
  Easing, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiAssetUrl, brandAiCopy } from '../lib/api';
import { shareCovers } from '../lib/assets';
import { haptics } from '../lib/haptics';
import type { FormCover } from '../shared/schema';
import { useToastStore } from '../stores/toastStore';
import { colors, typography } from '../theme/tokens';
import { AppSwitch, IconCircleButton, PillButton, ScrollHairline, StageBackground } from './UiPrimitives';

export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  card: { padding: 14, gap: 10 },
  body: { ...typography.body, ...typography.numbers },
  muted: { ...typography.secondary, ...typography.numbers },
  title: typography.title,
  input: {
    minHeight: 38,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.iceBorder,
    backgroundColor: colors.surfaceSubtle,
    color: colors.ink,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13.5,
    includeFontPadding: false,
  },
  dropdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fill: { flex: 1 },
});

const styles = StyleSheet.create({
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.secondary,
    paddingLeft: 2,
    includeFontPadding: false,
  },
  inputWrap: { position: 'relative' },
  focusRing: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1.5,
    borderColor: colors.sapphire,
    borderCurve: 'continuous',
  },
  header: { minHeight: 44, paddingHorizontal: 20, paddingVertical: 8, gap: 8 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 132,
    gap: 14,
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
  },
});

export function report(error: unknown) {
  useToastStore.getState().show(error instanceof Error ? brandAiCopy(error.message) : '操作失败', 'error');
}

export function makeId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const coverPresets = ['frosted-arcade', 'frosted-dawn', 'frosted-desk', 'frosted-atrium', 'frosted-gallery', 'frosted-mist', 'frosted-moon', 'frosted-library'] as const;

export function coverSource(cover?: FormCover) {
  if (cover?.style === 'custom' && cover.value) return { uri: apiAssetUrl(cover.value) };
  const key = cover?.style.slice(8) as keyof typeof shareCovers;
  if (cover?.style.startsWith('frosted-') && shareCovers[key]) return shareCovers[key].wide;
  if (cover?.style === 'tp-hero') return shareCovers.cube.wide;
  return undefined;
}

export function Input({ label, style, onFocus, onBlur, ...props }: TextInputProps & { label?: string }) {
  const [focused, setFocused] = useState(false);
  const reduced = useReducedMotion();
  const focusOpacity = useSharedValue(0);
  const flat = StyleSheet.flatten(style);
  const hasCustomBg = Boolean(flat?.backgroundColor);
  const radius = typeof flat?.borderRadius === 'number' ? flat.borderRadius : 10;

  const ringStyle = useAnimatedStyle(() => ({ opacity: focusOpacity.get() }));

  return (
    <View style={{ gap: 5 }}>
      {label && <Text style={styles.inputLabel}>{label}</Text>}
      <View style={styles.inputWrap}>
        <TextInput
          accessibilityLabel={label ?? props.accessibilityLabel}
          placeholderTextColor={colors.muted}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            focusOpacity.set(reduced ? 1 : withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) }));
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            focusOpacity.set(reduced ? 0 : withTiming(0, { duration: 140, easing: Easing.out(Easing.quad) }));
            onBlur?.(event);
          }}
          style={[ui.input, !hasCustomBg && focused && { backgroundColor: colors.surface }, style]}
        />
        <Animated.View pointerEvents="none" style={[styles.focusRing, { borderRadius: radius }, ringStyle]} />
      </View>
    </View>
  );
}

export function Toggle({ label, value, onChange, inverse }: {
  label: string; value: boolean; onChange: (value: boolean) => void; inverse?: boolean;
}) {
  return (
    <View style={[ui.row, { minHeight: 38, justifyContent: 'space-between' }]}>
      <Text style={[ui.body, ui.fill, inverse && { color: colors.surface }]}>{label}</Text>
      <AppSwitch
        accessibilityLabel={label}
        hitSlop={8}
        inverse={inverse}
        value={value}
        onValueChange={(next) => { void haptics.selection(); onChange(next); }}
      />
    </View>
  );
}

export function Choices<T extends string | number>({ label, options, value, onChange }: {
  label?: string; options: ReadonlyArray<readonly [T, string]>; value?: T; onChange: (value: T) => void;
}) {
  const pills = (
    <View style={ui.wrap}>
      {options.map(([key, text]) => (
        <PillButton
          key={key}
          label={text}
          selected={value === key}
          tone={value === key ? 'selected' : 'neutral'}
          onPress={() => { void haptics.selection(); onChange(key); }}
        />
      ))}
    </View>
  );
  if (!label) return pills;
  return (
    <View style={{ gap: 6 }}>
      <Text style={[typography.secondary, { fontWeight: '600', color: colors.ink }]}>{label}</Text>
      {pills}
    </View>
  );
}

export function StudioScreen({ title, isRoot, formId, children, action, header, scrollRef }: {
  title: string; isRoot?: boolean; formId?: string; children?: ReactNode; action?: ReactNode; header?: ReactNode;
  scrollRef?: Ref<ScrollView>;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const targetId = formId ?? params.id;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.set(event.contentOffset.y);
    },
  });

  return (
    <StageBackground style={ui.fill}>
      <SafeAreaView edges={['top', 'left', 'right']} style={ui.fill}>
        <View style={[ui.row, styles.header]}>
          <IconCircleButton glass label="返回" onPress={() => router.replace(isRoot || !targetId ? '/(app)' : { pathname: '/studio/[id]', params: { id: targetId } })}>
            <ChevronLeft size={17} strokeWidth={1.8} color={colors.ink} />
          </IconCircleButton>
          {header ?? <Text style={[ui.title, ui.fill, { minWidth: 0 }]} numberOfLines={1}>{title}</Text>}
          {action}
        </View>
        <ScrollHairline scrollY={scrollY} />
        <Animated.ScrollView
          ref={scrollRef as Ref<Animated.ScrollView>}
          onScroll={onScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {children}
        </Animated.ScrollView>
      </SafeAreaView>
    </StageBackground>
  );
}

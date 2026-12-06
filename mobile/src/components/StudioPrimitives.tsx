import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiAssetUrl, brandAiCopy } from '../lib/api';
import { shareCovers } from '../lib/assets';
import { haptics } from '../lib/haptics';
import type { FormCover } from '../shared/schema';
import { useToastStore } from '../stores/toastStore';
import { colors, typography } from '../theme/tokens';
import { AppSwitch, IconCircleButton, PillButton, StageBackground } from './UiPrimitives';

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

export function Input({ label, style, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 5 }}>
      {label && <Text style={ui.muted}>{label}</Text>}
      <TextInput accessibilityLabel={label ?? props.accessibilityLabel} placeholderTextColor={colors.muted} style={[ui.input, style]} {...props} />
    </View>
  );
}

export function Toggle({ label, value, onChange, inverse }: {
  label: string; value: boolean; onChange: (value: boolean) => void; inverse?: boolean;
}) {
  return (
    <View style={[ui.row, { minHeight: 44, justifyContent: 'space-between' }]}>
      <Text style={[ui.body, ui.fill, inverse && { color: colors.surface }]}>{label}</Text>
      <AppSwitch
        accessibilityLabel={label}
        hitSlop={8}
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
          tone={value === key ? 'accent' : 'neutral'}
          onPress={() => { void haptics.selection(); onChange(key); }}
        />
      ))}
    </View>
  );
  if (!label) return pills;
  return (
    <View style={{ gap: 7 }}>
      <Text style={[typography.body, { fontWeight: '600' }]}>{label}</Text>
      {pills}
    </View>
  );
}

export function StudioScreen({ title, isRoot, formId, children, action, header, scrollRef }: {
  title: string; isRoot?: boolean; formId?: string; children?: ReactNode; action?: ReactNode; header?: ReactNode; scrollRef?: Ref<ScrollView>;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const targetId = formId ?? params.id;
  return (
    <StageBackground style={ui.fill}>
      <SafeAreaView edges={['top', 'left', 'right']} style={ui.fill}>
        <View style={[ui.row, { minHeight: 48, paddingHorizontal: 8 }]}>
          <IconCircleButton glass label="返回" onPress={() => router.replace(isRoot || !targetId ? '/(app)' : { pathname: '/studio/[id]', params: { id: targetId } })}>
            <ChevronLeft size={22} color={colors.ink} />
          </IconCircleButton>
          {header ?? <Text style={[ui.title, ui.fill, { minWidth: 0 }]} numberOfLines={1}>{title}</Text>}
          {action}
        </View>
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 158, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
          {children}
        </ScrollView>
      </SafeAreaView>
    </StageBackground>
  );
}

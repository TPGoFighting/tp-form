import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { Input, report, ui } from '@/components/StudioPrimitives';
import { CeramicCard, PillButton, PressScale } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import { brandImages } from '@/lib/assets';
import { haptics } from '@/lib/haptics';
import type { FormSchema, SubmissionRecord } from '@/shared/schema';
import { useToastStore } from '@/stores/toastStore';
import { colors, hairlineWidth, radii } from '@/theme/tokens';

type BlockedCardProps = {
  surface: string;
  questionStyle: StyleProp<TextStyle>;
} & (
  | { kind: 'locked'; password: string; loadError: string; onPasswordChange: (value: string) => void; onUnlock: () => void }
  | { kind: 'closed'; message: string }
  | { kind: 'unavailable'; message: string; onRetry: () => void }
);

export function PublicBlockedCard(props: BlockedCardProps) {
  const cardStyle = [ui.card, { backgroundColor: props.surface }];
  if (props.kind === 'locked') {
    return <CeramicCard style={cardStyle}>
      <Text style={props.questionStyle}>访问密码</Text>
      <Input accessibilityLabel="访问密码" secureTextEntry value={props.password} onChangeText={props.onPasswordChange} onSubmitEditing={props.onUnlock} />
      {!!props.loadError && <Text style={styles.error}>{props.loadError}</Text>}
      <PillButton label="继续" tone="primary" disabled={!props.password} onPress={props.onUnlock} />
    </CeramicCard>;
  }
  if (props.kind === 'closed') {
    return <CeramicCard style={cardStyle}><Text style={props.questionStyle}>{props.message}</Text></CeramicCard>;
  }
  return <CeramicCard style={cardStyle}>
    <Text style={props.questionStyle}>{props.message}</Text>
    <PillButton label="重新加载" onPress={props.onRetry} />
  </CeramicCard>;
}

export function PublicReceiptCard({ schema, receipt, preview, surface, bodyStyle, questionStyle, pipe, onResubmit }: {
  schema: FormSchema;
  receipt: SubmissionRecord | 'preview';
  preview: boolean;
  surface: string;
  bodyStyle: StyleProp<TextStyle>;
  questionStyle: StyleProp<TextStyle>;
  pipe: (text: string) => string;
  onResubmit: () => Promise<void>;
}) {
  const [feedback, setFeedback] = useState(0);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const reduced = useReducedMotion();
  const heroScale = useSharedValue(reduced ? 1 : 0.88);
  const redirect = !preview && schema.settings?.redirectUrl && /^https?:\/\//i.test(schema.settings.redirectUrl)
    ? schema.settings.redirectUrl : undefined;

  useEffect(() => {
    void haptics.success();
    if (!reduced) {
      heroScale.set(withSpring(1, { damping: 16, stiffness: 220 }));
    }
  }, [heroScale, reduced]);

  useEffect(() => {
    if (!redirect) return;
    const timer = setTimeout(() => { void Linking.openURL(redirect).catch(report); }, 1800);
    return () => clearTimeout(timer);
  }, [redirect]);

  const sendFeedback = async (rating: number) => {
    if (preview || feedbackBusy || feedback) return;
    void haptics.selection();
    setFeedbackBusy(true);
    try { await api.sendFeedback({ formId: schema.id, rating, context: { source: 'receipt' } }); setFeedback(rating); }
    catch (error) { report(error); } finally { setFeedbackBusy(false); }
  };

  const heroMotion = useAnimatedStyle(() => ({
    transform: [{ scale: heroScale.get() }],
  }));

  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.duration(240)}>
      <CeramicCard style={[ui.card, { backgroundColor: surface }]}>
        <Animated.View style={heroMotion}>
          <Image source={brandImages.successCelebration} style={styles.celebration} contentFit="contain" />
        </Animated.View>
        <Text style={[questionStyle, styles.centered]}>{pipe(schema.thankYouTitle || '提交成功')}</Text>
        {!!schema.thankYouMessage && <Text style={[bodyStyle, styles.centered]}>{pipe(schema.thankYouMessage)}</Text>}
        {receipt !== 'preview' && receipt.receiptCode && <PillButton label={`${receipt.receiptCode} · 复制`} tone="neutral" onPress={() => {
          void haptics.selection();
          void Clipboard.setStringAsync(receipt.receiptCode!).then(() => useToastStore.getState().show('已复制', 'success')).catch(report);
        }} />}
        {schema.settings?.allowResubmit !== false && <PillButton label="再填一份" onPress={() => void onResubmit()} />}
        {redirect && <PillButton label="继续" tone="primary" onPress={() => void Linking.openURL(redirect).catch(report)} />}
        {!preview && (
          <View style={[ui.wrap, styles.feedbackRow]}>
            {[1, 2, 3, 4, 5].map((rating) => {
              const active = rating <= feedback;
              return (
                <PressScale
                  key={rating}
                  accessibilityLabel={`反馈 ${rating} 星`}
                  accessibilityState={{ selected: active }}
                  disabled={feedbackBusy || Boolean(feedback)}
                  onPress={() => void sendFeedback(rating)}
                  style={[styles.starButton, active && styles.starButtonActive]}
                >
                  <Text style={[styles.starGlyph, active && styles.starGlyphActive]}>{active ? '★' : '☆'}</Text>
                </PressScale>
              );
            })}
          </View>
        )}
      </CeramicCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  celebration: { width: '100%', height: 170 },
  centered: { textAlign: 'center' },
  feedbackRow: { justifyContent: 'center' },
  starButton: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    borderCurve: 'continuous',
    borderWidth: hairlineWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  starButtonActive: {
    backgroundColor: '#FFFBEB',
    borderColor: 'rgba(217,119,6,0.28)',
  },
  starGlyph: {
    fontSize: 18,
    color: colors.muted,
    includeFontPadding: false,
  },
  starGlyphActive: {
    color: '#D97706',
  },
  error: { color: colors.danger },
});

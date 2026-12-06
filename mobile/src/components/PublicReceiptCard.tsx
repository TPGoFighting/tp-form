import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Input, report, ui } from '@/components/StudioPrimitives';
import { CeramicCard, PillButton } from '@/components/UiPrimitives';
import { api } from '@/lib/api';
import { brandImages } from '@/lib/assets';
import type { FormSchema, SubmissionRecord } from '@/shared/schema';
import { useToastStore } from '@/stores/toastStore';
import { colors } from '@/theme/tokens';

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
  const redirect = !preview && schema.settings?.redirectUrl && /^https?:\/\//i.test(schema.settings.redirectUrl)
    ? schema.settings.redirectUrl : undefined;

  useEffect(() => {
    if (!redirect) return;
    const timer = setTimeout(() => { void Linking.openURL(redirect).catch(report); }, 1800);
    return () => clearTimeout(timer);
  }, [redirect]);

  const sendFeedback = async (rating: number) => {
    if (preview || feedbackBusy || feedback) return;
    setFeedbackBusy(true);
    try { await api.sendFeedback({ formId: schema.id, rating, context: { source: 'receipt' } }); setFeedback(rating); }
    catch (error) { report(error); } finally { setFeedbackBusy(false); }
  };

  return <CeramicCard style={[ui.card, { backgroundColor: surface }]}>
    <Image source={brandImages.successCelebration} style={styles.celebration} contentFit="contain" />
    <Text style={[questionStyle, styles.centered]}>{pipe(schema.thankYouTitle || '提交成功')}</Text>
    {!!schema.thankYouMessage && <Text style={[bodyStyle, styles.centered]}>{pipe(schema.thankYouMessage)}</Text>}
    {receipt !== 'preview' && receipt.receiptCode && <PillButton label={`${receipt.receiptCode} · 复制`} tone="accent" onPress={() => {
      void Clipboard.setStringAsync(receipt.receiptCode!).then(() => useToastStore.getState().show('已复制', 'success')).catch(report);
    }} />}
    {schema.settings?.allowResubmit !== false && <PillButton label="再填一份" onPress={() => void onResubmit()} />}
    {redirect && <PillButton label="继续" tone="primary" onPress={() => void Linking.openURL(redirect).catch(report)} />}
    {!preview && <View style={[ui.wrap, styles.feedbackRow]}>{[1, 2, 3, 4, 5].map((rating) =>
      <PillButton key={rating} accessibilityLabel={`反馈 ${rating} 星`} label={rating <= feedback ? '★' : '☆'} disabled={feedbackBusy || Boolean(feedback)} onPress={() => void sendFeedback(rating)} />)}</View>}
  </CeramicCard>;
}

const styles = StyleSheet.create({
  celebration: { width: '100%', height: 170 },
  centered: { textAlign: 'center' },
  feedbackRow: { justifyContent: 'center' },
  error: { color: colors.danger },
});

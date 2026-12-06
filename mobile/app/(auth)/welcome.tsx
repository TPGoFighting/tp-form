import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiOrbAvatar } from '@/components/AiOrbAvatar';
import { GlassCard, PillButton, StageBackground } from '@/components/UiPrimitives';
import { brandImages } from '@/lib/assets';
import { colors, typography } from '@/theme/tokens';

const samples = ['秋季招新 · 12 题', '峰会报名 · 10 题', 'NPS 调研 · 6 题', '周边预购 · 自动算价'];

export default function Welcome() {
  const router = useRouter();
  const login = () => router.push('/(auth)/login');

  return (
    <StageBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <View style={styles.bar}>
            <Text style={styles.wordmark}>TP Form</Text>
            <View style={styles.online}>
              <View style={styles.dot} />
              <Text style={styles.status}>在线</Text>
            </View>
          </View>
          <View style={styles.hero}>
            <Text accessibilityRole="header" style={styles.headline}>对话即表单</Text>
            <View style={styles.artwork}>
              <GlassCard radius={28} style={styles.primary}>
                <Image source={brandImages.welcomeHeroPrimary} style={styles.primaryImage} contentFit="cover" />
              </GlassCard>
              <GlassCard radius={23} style={styles.secondary}>
                <Image source={brandImages.welcomeHeroSecondary} style={styles.secondaryImage} contentFit="cover" />
              </GlassCard>
              <View style={styles.orb}><AiOrbAvatar size="lg" /></View>
            </View>
            <ScrollView horizontal style={styles.chipsScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {samples.map((sample) => <PillButton key={sample} label={sample} onPress={login} />)}
            </ScrollView>
          </View>
          <View style={styles.actions}>
            <PillButton label="立即登录" tone="primary" style={styles.cta} onPress={login} />
            <PillButton label="创建账号" style={styles.cta} onPress={() => router.push('/(auth)/register')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 560, paddingHorizontal: 22, paddingVertical: 16, gap: 26 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { ...typography.body, fontWeight: '800' },
  online: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.publishedWash, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.published },
  status: { color: colors.published, fontSize: 12, fontWeight: '700' },
  hero: { flexGrow: 1, justifyContent: 'center', gap: 22 },
  headline: { color: colors.ink, fontSize: 43, fontWeight: '900', letterSpacing: -0.8, includeFontPadding: false },
  artwork: { paddingBottom: 18 },
  primary: { width: '81%', padding: 4 },
  primaryImage: { aspectRatio: 1.04, borderRadius: 23 },
  secondary: { width: '37%', position: 'absolute', right: 0, bottom: 24, padding: 4 },
  secondaryImage: { aspectRatio: 0.76, borderRadius: 18 },
  orb: { position: 'absolute', bottom: 0, right: '24%' },
  chipsScroll: { flexGrow: 0, flexShrink: 0, marginHorizontal: -22 },
  chips: { gap: 8, paddingHorizontal: 22, paddingVertical: 2, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
  cta: { flex: 1, minHeight: 52 },
});

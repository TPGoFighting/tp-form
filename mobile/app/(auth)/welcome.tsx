import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiOrbAvatar } from '@/components/AiOrbAvatar';
import { FadeRise, GlassCard, PillButton, StageBackground } from '@/components/UiPrimitives';
import { brandImages } from '@/lib/assets';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

const samples = ['秋季招新 · 12 题', '峰会报名 · 10 题', 'NPS 调研 · 6 题', '周边预购 · 自动算价'];

export default function Welcome() {
  const router = useRouter();
  const login = () => router.push('/(auth)/login');

  return (
    <StageBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <FadeRise delay={0} style={styles.bar}>
            <Text style={styles.wordmark}>TP Form</Text>
            <View style={styles.online}>
              <View style={styles.dot} />
              <Text style={styles.status}>在线</Text>
            </View>
          </FadeRise>
          <View style={styles.hero}>
            <FadeRise delay={60}><Text accessibilityRole="header" style={styles.headline}>对话即表单</Text></FadeRise>
            <View style={styles.artwork}>
              <FadeRise delay={120} style={styles.primary}>
                <GlassCard radius={22} style={styles.imageFrame}>
                  <Image source={brandImages.welcomeHeroPrimary} style={styles.primaryImage} contentFit="cover" />
                </GlassCard>
              </FadeRise>
              <FadeRise delay={185} style={styles.secondary}>
                <GlassCard radius={18} style={styles.imageFrame}>
                  <Image source={brandImages.welcomeHeroSecondary} style={styles.secondaryImage} contentFit="cover" />
                </GlassCard>
              </FadeRise>
              <FadeRise delay={240} style={styles.orb}><AiOrbAvatar diameter={52} /></FadeRise>
            </View>
            <FadeRise delay={290} style={styles.chipsFrame}>
              <ScrollView horizontal style={styles.chipsScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {samples.map((sample) => <PillButton key={sample} label={sample} onPress={login} />)}
              </ScrollView>
              <LinearGradient pointerEvents="none" colors={['rgba(245,246,248,0)', colors.stage]}
                start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.chipsFade} />
            </FadeRise>
          </View>
          <FadeRise delay={290} style={styles.actions}>
            <PillButton label="立即登录" tone="primary" style={styles.cta} onPress={login} />
            <PillButton label="创建账号" style={styles.cta} onPress={() => router.push('/(auth)/register')} />
          </FadeRise>
        </ScrollView>
      </SafeAreaView>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 520, paddingHorizontal: 26, paddingVertical: 20, gap: 24 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { fontSize: 14, color: colors.ink, fontWeight: '700', letterSpacing: -0.2, includeFontPadding: false },
  online: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3.5, backgroundColor: 'rgba(255,255,255,0.84)', borderRadius: 999, borderCurve: 'continuous', borderWidth: hairlineWidth, borderColor: colors.hairline },
  dot: { width: 4.5, height: 4.5, borderRadius: 2.25, backgroundColor: colors.published },
  status: { color: colors.secondary, fontSize: 11, fontWeight: '500', includeFontPadding: false },
  hero: { flexGrow: 1, justifyContent: 'center', gap: 28 },
  headline: { color: colors.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.8, lineHeight: 37, includeFontPadding: false },
  artwork: { paddingBottom: 14, paddingHorizontal: 4 },
  primary: { width: '74%' },
  imageFrame: { padding: 3 },
  primaryImage: { aspectRatio: 1.06, borderRadius: 19 },
  secondary: { width: '34%', position: 'absolute', right: 4, bottom: 20 },
  secondaryImage: { aspectRatio: 0.78, borderRadius: 15 },
  orb: { position: 'absolute', bottom: 0, right: '25%' },
  chipsFrame: { marginHorizontal: -26 },
  chipsScroll: { flexGrow: 0, flexShrink: 0 },
  chipsFade: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 28 },
  chips: { gap: 7, paddingHorizontal: 26, paddingVertical: 2, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  cta: { flex: 1, minHeight: 42 },
});

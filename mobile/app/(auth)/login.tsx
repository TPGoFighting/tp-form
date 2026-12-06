import { useEffect, useState } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import { ChevronLeft, Eye, EyeOff, Fingerprint, ScanFace } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiOrbAvatar } from '@/components/AiOrbAvatar';
import { CeramicCard, IconCircleButton, PillButton, StageBackground, useInputFocus } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

export default function Login() {
  const router = useRouter();
  const { login, loading, biometricEnabled, biometricLocked, unlockBiometric } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const emailFocus = useInputFocus(16);
  const passwordFocus = useInputFocus(16);
  const [error, setError] = useState('');
  const [biometric, setBiometric] = useState<'face' | 'other' | null>(null);

  useEffect(() => {
    if (!biometricEnabled || !biometricLocked || Platform.OS === 'web') return;
    let active = true;
    void Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]).then(([hardware, enrolled, types]) => {
      if (active && hardware && enrolled) {
        setBiometric(types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'face' : 'other');
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [biometricEnabled, biometricLocked]);

  async function submit() {
    if (loading) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setError('请输入有效的邮箱和密码');
      return;
    }
    setError('');
    try {
      await login({ email: email.trim(), password });
    } catch (cause) {
      setError(cause instanceof Error ? brandAiCopy(cause.message) : '登录失败');
    }
  }

  async function unlock() {
    setError('');
    try {
      if (!await unlockBiometric() && !useAuthStore.getState().biometricLocked) setError('请使用邮箱重新登录');
    } catch {
      setError('无法使用生物识别登录');
    }
  }

  return (
    <StageBackground>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
            <View style={styles.row}>
              <IconCircleButton label="返回" onPress={() => router.canGoBack() ? router.back() : router.replace('/(auth)/welcome')}>
                <ChevronLeft size={21} color={colors.ink} strokeWidth={1.7} />
              </IconCircleButton>
              <Text accessibilityRole="header" style={typography.title}>登录</Text>
            </View>
            <CeramicCard style={styles.identity}>
              <Text style={styles.brand}>TP Form</Text>
              <AiOrbAvatar size="md" />
            </CeramicCard>
            <View style={styles.fields}>
              <Text style={styles.label}>邮箱</Text>
              <View>
                <TextInput accessibilityLabel="邮箱" value={email} onChangeText={setEmail} autoCapitalize="none"
                  autoCorrect={false} autoComplete="email" keyboardType="email-address" onFocus={emailFocus.onFocus} onBlur={emailFocus.onBlur} style={[styles.input, emailFocus.surface]} />
                {emailFocus.ring}
              </View>
              <Text style={styles.label}>密码</Text>
              <View style={[styles.password, passwordFocus.surface]}>
                <TextInput accessibilityLabel="密码" value={password} onChangeText={setPassword} autoCapitalize="none"
                  autoComplete="current-password" secureTextEntry={!visible} onSubmitEditing={() => void submit()} onFocus={passwordFocus.onFocus} onBlur={passwordFocus.onBlur} style={styles.passwordInput} />
                <IconCircleButton label={visible ? '隐藏密码' : '显示密码'} style={styles.eye} onPress={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={18} color={colors.secondary} strokeWidth={1.7} /> : <Eye size={18} color={colors.secondary} strokeWidth={1.7} />}
                </IconCircleButton>
                {passwordFocus.ring}
              </View>
            </View>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <View style={styles.row}>
              <PillButton label={loading ? '登录中…' : '登录'} tone="primary" style={styles.cta} disabled={loading} onPress={() => void submit()} />
              {biometric && biometricLocked && (
                <IconCircleButton label={biometric === 'face' && Platform.OS === 'ios' ? 'Face ID' : '生物识别'} disabled={loading} onPress={() => void unlock()}>
                  {biometric === 'face' ? <ScanFace size={22} color={colors.ink} strokeWidth={1.7} /> : <Fingerprint size={22} color={colors.ink} strokeWidth={1.7} />}
                </IconCircleButton>
              )}
            </View>
            <PillButton label="创建账号" style={styles.link} onPress={() => router.replace('/(auth)/register')} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { alignSelf: 'center', width: '100%', maxWidth: 450, paddingHorizontal: 22, flexGrow: 1, justifyContent: 'center', paddingTop: 28, paddingBottom: 16, gap: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identity: { minHeight: 96, borderRadius: 24, paddingHorizontal: 22, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.7, includeFontPadding: false },
  fields: { gap: 7 },
  label: { ...typography.secondary, fontSize: 12.5, fontWeight: '600', paddingLeft: 2, includeFontPadding: false, marginTop: 4 },
  input: { minHeight: 50, borderRadius: 16, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, paddingHorizontal: 13, ...typography.body },
  password: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, borderCurve: 'continuous' },
  passwordInput: { flex: 1, minHeight: 50, minWidth: 0, paddingHorizontal: 13, ...typography.body },
  eye: { borderWidth: 0, backgroundColor: 'transparent', marginRight: 3 },
  error: { ...typography.secondary, alignSelf: 'flex-start', backgroundColor: colors.dangerWash, color: colors.danger, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  cta: { flex: 1, minHeight: 52 },
  link: { alignSelf: 'center', backgroundColor: 'transparent', borderColor: 'transparent' },
});

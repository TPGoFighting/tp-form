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
  const emailFocus = useInputFocus(11);
  const passwordFocus = useInputFocus(11);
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
                <ChevronLeft size={17} color={colors.ink} strokeWidth={1.8} />
              </IconCircleButton>
              <Text accessibilityRole="header" style={typography.title}>登录</Text>
            </View>
            <CeramicCard style={styles.identity}>
              <Text style={styles.brand}>TP Form</Text>
              <AiOrbAvatar diameter={38} />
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
                  {visible ? <EyeOff size={15} color={colors.secondary} strokeWidth={1.7} /> : <Eye size={15} color={colors.secondary} strokeWidth={1.7} />}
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
  page: { alignSelf: 'center', width: '100%', maxWidth: 420, paddingHorizontal: 28, flexGrow: 1, justifyContent: 'center', paddingTop: 24, paddingBottom: 20, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identity: { minHeight: 68, borderRadius: 17, paddingHorizontal: 18, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: colors.ink, fontSize: 19, fontWeight: '700', letterSpacing: -0.5, includeFontPadding: false },
  fields: { gap: 6 },
  label: { ...typography.secondary, fontSize: 11.5, fontWeight: '500', paddingLeft: 2, includeFontPadding: false, marginTop: 6 },
  input: { minHeight: 40, borderRadius: 11, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, paddingHorizontal: 12, ...typography.body },
  password: { flexDirection: 'row', alignItems: 'center', borderRadius: 11, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, borderCurve: 'continuous' },
  passwordInput: { flex: 1, minHeight: 40, minWidth: 0, paddingHorizontal: 12, ...typography.body },
  eye: { borderWidth: 0, backgroundColor: 'transparent', marginRight: 2 },
  error: { ...typography.secondary, alignSelf: 'flex-start', backgroundColor: colors.dangerWash, color: colors.danger, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  cta: { flex: 1, minHeight: 42 },
  link: { alignSelf: 'center', backgroundColor: 'transparent', borderColor: 'transparent' },
});

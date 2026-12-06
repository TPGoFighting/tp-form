import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Check, ChevronLeft, Eye, EyeOff } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconCircleButton, PillButton, StageBackground, useInputFocus } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useAuthStore } from '@/stores/authStore';
import { colors, hairlineWidth, motion, typography } from '@/theme/tokens';

export default function Register() {
  const router = useRouter();
  const { register, loading } = useAuthStore();
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const nameFocus = useInputFocus(11);
  const workspaceFocus = useInputFocus(11);
  const emailFocus = useInputFocus(11);
  const passwordFocus = useInputFocus(11);
  const [error, setError] = useState('');
  const checks = [
    { label: '6+ 位', met: password.length >= 6 },
    { label: '字母数字', met: /[a-z]/i.test(password) && /\d/.test(password) },
    { label: '符号', met: /[^\p{L}\p{N}\s]/u.test(password) },
  ];
  const strength = password ? 1 + checks.filter(({ met }) => met).length : 0;

  async function submit() {
    if (loading) return;
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 6) {
      setError('请填写姓名、有效邮箱和至少 6 位密码');
      return;
    }
    setError('');
    try {
      await register({ name: name.trim(), workspaceName: workspaceName.trim() || undefined, email: email.trim(), password });
    } catch (cause) {
      setError(cause instanceof Error ? brandAiCopy(cause.message) : '创建账号失败');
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
              <Text accessibilityRole="header" style={typography.title}>创建账号</Text>
            </View>
            <View style={styles.row}>
              <View style={[styles.field, styles.column]}>
                <Text style={styles.label}>姓名</Text>
                <View>
                  <TextInput accessibilityLabel="姓名" autoComplete="name" value={name} onChangeText={setName} onFocus={nameFocus.onFocus} onBlur={nameFocus.onBlur} style={[styles.input, nameFocus.surface]} />
                  {nameFocus.ring}
                </View>
              </View>
              <View style={[styles.field, styles.column]}>
                <Text style={styles.label}>工作区</Text>
                <View>
                  <TextInput accessibilityLabel="工作区，可选" placeholder="可选" placeholderTextColor={colors.muted}
                    value={workspaceName} onChangeText={setWorkspaceName} onFocus={workspaceFocus.onFocus} onBlur={workspaceFocus.onBlur} style={[styles.input, workspaceFocus.surface]} />
                  {workspaceFocus.ring}
                </View>
              </View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>邮箱</Text>
              <View>
                <TextInput accessibilityLabel="邮箱" value={email} onChangeText={setEmail} autoComplete="email" autoCapitalize="none"
                  autoCorrect={false} keyboardType="email-address" onFocus={emailFocus.onFocus} onBlur={emailFocus.onBlur} style={[styles.input, emailFocus.surface]} />
                {emailFocus.ring}
              </View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>密码</Text>
              <View style={[styles.password, passwordFocus.surface]}>
                <TextInput accessibilityLabel="密码" value={password} onChangeText={setPassword} autoCapitalize="none"
                  autoComplete="new-password" secureTextEntry={!visible} onSubmitEditing={() => void submit()} onFocus={passwordFocus.onFocus} onBlur={passwordFocus.onBlur} style={styles.passwordInput} />
                <IconCircleButton label={visible ? '隐藏密码' : '显示密码'} style={styles.eye} onPress={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={15} color={colors.secondary} strokeWidth={1.7} /> : <Eye size={15} color={colors.secondary} strokeWidth={1.7} />}
                </IconCircleButton>
                {passwordFocus.ring}
              </View>
              <View style={styles.strength} accessibilityLabel={`密码强度 ${strength}/4`} accessible>
                {[1, 2, 3, 4].map((level) => <StrengthSegment key={level} filled={level <= strength} color={strengthColors[strength]} />)}
              </View>
              <View style={styles.checks}>
                {checks.map(({ label, met }) => (
                  <PasswordCheck key={label} label={label} met={met} />
                ))}
              </View>
            </View>
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            <PillButton label={loading ? '创建中…' : '创建账号'} tone="primary" style={styles.cta} disabled={loading} onPress={() => void submit()} />
            <PillButton label="已有账号？登录" style={styles.link} onPress={() => router.replace('/(auth)/login')} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </StageBackground>
  );
}

const strengthColors = ['transparent', colors.danger, '#D97706', colors.sapphire, colors.obsidian];

function StrengthSegment({ filled, color }: { filled: boolean; color: string }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(Number(filled));
  useEffect(() => {
    scale.set(reduced ? Number(filled) : withTiming(Number(filled), { duration: 180 }));
  }, [filled, reduced, scale]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: scale.get() }] }));

  return <View style={styles.segment}><Animated.View style={[styles.filled, { backgroundColor: color }, fill]} /></View>;
}

function PasswordCheck({ label, met }: { label: string; met: boolean }) {
  const previous = useRef(met);
  const reduced = useReducedMotion();
  const scale = useSharedValue(Number(met));
  useEffect(() => {
    if (met && !previous.current) {
      void haptics.selection();
      scale.set(reduced ? 1 : withSpring(1, motion.pressOut));
    } else if (!met) {
      scale.set(0);
    }
    previous.current = met;
  }, [met, reduced, scale]);

  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View style={[styles.check, met && styles.met]}>
      {met && <Animated.View style={pop}><Check size={10.5} color={colors.surface} /></Animated.View>}
      <Text style={[styles.checkLabel, met && styles.metLabel]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { alignSelf: 'center', width: '100%', maxWidth: 420, paddingHorizontal: 28, flexGrow: 1, justifyContent: 'center', paddingTop: 24, paddingBottom: 20, gap: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: { gap: 5 },
  column: { flex: 1, minWidth: 0 },
  label: { ...typography.secondary, fontSize: 11.5, fontWeight: '500', paddingLeft: 2, includeFontPadding: false },
  input: { minHeight: 40, borderRadius: 11, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, paddingHorizontal: 12, ...typography.body },
  password: { flexDirection: 'row', alignItems: 'center', borderRadius: 11, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surfaceSubtle, borderCurve: 'continuous' },
  passwordInput: { flex: 1, minHeight: 40, minWidth: 0, paddingHorizontal: 12, ...typography.body },
  eye: { borderWidth: 0, backgroundColor: 'transparent', marginRight: 2 },
  strength: { flexDirection: 'row', gap: 4, paddingVertical: 2 },
  segment: { flex: 1, height: 3, borderRadius: 1.5, backgroundColor: '#E4E6EC', overflow: 'hidden' },
  filled: { ...StyleSheet.absoluteFillObject, borderRadius: 1.5, transformOrigin: 'left center' },
  checks: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', alignItems: 'center' },
  check: { flexDirection: 'row', gap: 3.5, backgroundColor: colors.chipWash, borderColor: colors.hairline, borderWidth: hairlineWidth, borderRadius: 999, borderCurve: 'continuous',
    paddingHorizontal: 8, paddingVertical: 3.5, alignItems: 'center', justifyContent: 'center' },
  checkLabel: { fontSize: 11, color: colors.secondary, ...typography.numbers, includeFontPadding: false },
  met: { backgroundColor: colors.obsidian, borderColor: colors.obsidian },
  metLabel: { color: colors.surface },
  error: { ...typography.secondary, alignSelf: 'flex-start', backgroundColor: colors.dangerWash, color: colors.danger, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  cta: { minHeight: 42 },
  link: { alignSelf: 'center', backgroundColor: 'transparent', borderColor: 'transparent' },
});

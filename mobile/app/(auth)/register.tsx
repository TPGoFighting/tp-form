import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ChevronLeft, Eye, EyeOff } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconCircleButton, PillButton, StageBackground } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

export default function Register() {
  const router = useRouter();
  const { register, loading } = useAuthStore();
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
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
                <ChevronLeft size={21} color={colors.ink} />
              </IconCircleButton>
              <Text accessibilityRole="header" style={typography.title}>创建账号</Text>
            </View>
            <View style={styles.row}>
              <View style={[styles.field, styles.column]}>
                <Text style={styles.label}>姓名</Text>
                <TextInput accessibilityLabel="姓名" autoComplete="name" value={name} onChangeText={setName} style={styles.input} />
              </View>
              <View style={[styles.field, styles.column]}>
                <Text style={styles.label}>工作区</Text>
                <TextInput accessibilityLabel="工作区，可选" placeholder="可选" placeholderTextColor={colors.muted}
                  value={workspaceName} onChangeText={setWorkspaceName} style={styles.input} />
              </View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>邮箱</Text>
              <TextInput accessibilityLabel="邮箱" value={email} onChangeText={setEmail} autoComplete="email" autoCapitalize="none"
                autoCorrect={false} keyboardType="email-address" style={styles.input} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>密码</Text>
              <View style={styles.password}>
                <TextInput accessibilityLabel="密码" value={password} onChangeText={setPassword} autoCapitalize="none"
                  autoComplete="new-password" secureTextEntry={!visible} onSubmitEditing={() => void submit()} style={styles.passwordInput} />
                <IconCircleButton label={visible ? '隐藏密码' : '显示密码'} style={styles.eye} onPress={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={18} color={colors.secondary} /> : <Eye size={18} color={colors.secondary} />}
                </IconCircleButton>
              </View>
              <View style={styles.strength} accessibilityLabel={`密码强度 ${strength}/4`} accessible>
                {[1, 2, 3, 4].map((level) => <View key={level} style={[styles.segment, level <= strength && styles.filled]} />)}
              </View>
              <View style={styles.checks}>
                {checks.map(({ label, met }) => (
                  <View key={label} style={[styles.check, met && styles.met]}>
                    <Text style={[styles.checkLabel, met && styles.metLabel]}>{label}</Text>
                  </View>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { alignSelf: 'center', width: '100%', maxWidth: 450, paddingHorizontal: 22, paddingVertical: 16, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: { gap: 6 },
  column: { flex: 1, minWidth: 0 },
  label: { ...typography.secondary, fontWeight: '700' },
  input: { minHeight: 50, borderRadius: 16, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surface, paddingHorizontal: 13, ...typography.body },
  password: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surface },
  passwordInput: { flex: 1, minHeight: 50, minWidth: 0, paddingHorizontal: 13, ...typography.body },
  eye: { borderWidth: 0, backgroundColor: 'transparent', marginRight: 3 },
  strength: { flexDirection: 'row', gap: 4, paddingVertical: 3 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#D8E0EC' },
  filled: { backgroundColor: colors.sapphire },
  checks: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' },
  check: { backgroundColor: colors.surface, borderColor: '#CBD5E1', borderWidth: hairlineWidth, borderRadius: 999, borderCurve: 'continuous',
    paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  checkLabel: { ...typography.secondary, ...typography.numbers, includeFontPadding: false },
  met: { backgroundColor: colors.obsidian, borderColor: colors.obsidian },
  metLabel: { color: colors.surface },
  error: { ...typography.secondary, alignSelf: 'flex-start', backgroundColor: colors.dangerWash, color: colors.danger, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 },
  cta: { minHeight: 52 },
  link: { alignSelf: 'center', backgroundColor: 'transparent', borderColor: 'transparent' },
});

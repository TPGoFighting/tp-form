import { useEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Database, Fingerprint, LogOut, MessageSquare, RefreshCw, ScanFace, Star, Trash2 } from 'lucide-react-native';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, useAnimatedScrollHandler, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AiOrbAvatar } from '@/components/AiOrbAvatar';
import { AppModalSheet, AppSwitch, CeramicCard, IconCircleButton, PillButton, PressScale, ScrollHairline, StageBackground, StatusBadge } from '@/components/UiPrimitives';
import { api, brandAiCopy } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { getOtaInfo } from '@/lib/ota';
import { useAiStore } from '@/stores/aiStore';
import { useAuthStore } from '@/stores/authStore';
import { DEFAULT_API_URL, useDevModeStore } from '@/stores/devModeStore';
import { useOtaStore } from '@/stores/otaStore';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

const capabilities = ['E2EE', 'Webhook', 'Outbox', 'DSAR', '公式/正则'];

export default function Settings() {
  const router = useRouter();
  const { user, biometricEnabled, toggleBiometric, logout } = useAuthStore();
  const { devMode, customApiUrl, setDevMode, setCustomApiUrl } = useDevModeStore();
  const { online, models, fetchModels } = useAiStore();
  const { forms, trashForms, offlineCache, clearOfflineCache } = useWorkspaceStore();
  const { status: otaStatus, nativeVersion, releaseUrl, check: checkOta, apply: applyOta } = useOtaStore();
  const otaInfo = getOtaInfo();
  const showToast = useToastStore((state) => state.show);
  const reducedMotion = useReducedMotion();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => scrollY.set(event.contentOffset.y));
  const [deviceBiometric, setDeviceBiometric] = useState<'Face ID' | 'Touch ID' | '生物识别' | null>(null);
  const [checkingBiometric, setCheckingBiometric] = useState(false);
  const [endpointDraft, setEndpointDraft] = useState(customApiUrl);
  const [endpointError, setEndpointError] = useState('');
  const [sheet, setSheet] = useState<'feedback' | 'logout' | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [working, setWorking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const pending = useRef(false);

  useEffect(() => { void fetchModels(); }, [fetchModels]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]).then(([hardware, enrolled, types]) => {
      if (!active || !hardware || !enrolled) return;
      if (Platform.OS === 'ios') {
        setDeviceBiometric(types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'Touch ID');
      } else {
        setDeviceBiometric('生物识别');
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => { setEndpointDraft(customApiUrl); }, [customApiUrl]);

  const kilobytes = offlineCache ? JSON.stringify(offlineCache).length / 1024 : 0;
  const cacheSize = kilobytes >= 1024 ? `${(kilobytes / 1024).toFixed(1)} MB` : `${Math.ceil(kilobytes)} KB`;
  const initials = Array.from(user?.name.trim() || user?.email || 'TP').slice(0, 2).join('').toUpperCase();
  const BiometricIcon = deviceBiometric === 'Face ID' ? ScanFace : Fingerprint;

  async function changeBiometric(enabled: boolean) {
    setCheckingBiometric(true);
    try {
      if (await toggleBiometric(enabled)) void haptics.selection();
    } catch {
      showToast('无法更新生物识别设置', 'error');
    } finally {
      setCheckingBiometric(false);
    }
  }

  const otaBusy = otaStatus === 'checking' || otaStatus === 'downloading';
  const versionLabel = otaInfo.shortId ? `v${otaInfo.appVersion} · ${otaInfo.shortId}` : `v${otaInfo.appVersion}`;
  const otaBadgeLabel = otaStatus === 'checking'
    ? '检查中…'
    : otaStatus === 'downloading'
      ? '下载中…'
      : otaStatus === 'ready'
        ? '重启生效'
        : otaStatus === 'native' && nativeVersion
          ? `新版 v${nativeVersion}`
          : versionLabel;

  async function handleUpdatePress() {
    if (otaBusy) return;
    if (otaStatus === 'ready') {
      void haptics.selection();
      if (!(await applyOta())) showToast('重启应用失败', 'error');
      return;
    }
    if (otaStatus === 'native') {
      void haptics.selection();
      await Linking.openURL(releaseUrl).catch(() => showToast('无法打开下载页', 'error'));
      return;
    }
    const result = await checkOta({ silent: false });
    if (result === 'ready') {
      void haptics.success();
      showToast('更新已就绪，点击重启生效', 'success');
    } else if (result === 'native') {
      showToast('发现新版本安装包', 'info');
    } else if (result === 'error') {
      showToast('检查更新失败', 'error');
    } else {
      showToast('已是最新版本', 'success');
    }
  }

  async function clearCache() {
    setClearing(true);
    try {
      await clearOfflineCache();
      showToast('已清理缓存', 'success');
    } catch {
      showToast('无法清理缓存', 'error');
    } finally {
      setClearing(false);
    }
  }

  function saveEndpoint() {
    const candidate = endpointDraft.trim();
    try {
      if (candidate) {
        const url = new URL(candidate);
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
          throw new Error();
        }
      }
    } catch {
      setEndpointError('请输入有效的 HTTP 或 HTTPS 地址');
      return;
    }
    setEndpointError('');
    setEndpointDraft(candidate);
    setCustomApiUrl(candidate);
  }

  async function confirmSheet() {
    if (!sheet || pending.current || (sheet === 'feedback' && !rating)) return;
    pending.current = true;
    setWorking(true);
    try {
      if (sheet === 'feedback') {
        await api.sendFeedback({ rating, comment: comment.trim() || undefined, context: { screen: 'settings', platform: Platform.OS } });
        showToast('已提交反馈', 'success');
        void haptics.success();
      } else {
        await logout();
      }
      setSheet(null);
    } catch (cause) {
      showToast(cause instanceof Error ? brandAiCopy(cause.message) : '操作失败', 'error');
    } finally {
      pending.current = false;
      setWorking(false);
    }
  }

  return (
    <StageBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.page}>
          <View style={styles.header}>
            <IconCircleButton label="返回" onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)')}>
              <ChevronLeft size={21} color={colors.ink} strokeWidth={1.7} />
            </IconCircleButton>
            <Text accessibilityRole="header" style={typography.title}>设置</Text>
          </View>
          <ScrollHairline scrollY={scrollY} />
          <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <CeramicCard style={styles.profile}>
              <View style={styles.avatar}><Text style={styles.initials}>{initials}</Text></View>
              <View style={styles.identity}>
                <Text style={typography.title} numberOfLines={1}>{user?.name ?? ''}</Text>
                <Text style={typography.secondary} numberOfLines={1}>{user?.email ?? ''}</Text>
              </View>
              <View style={[styles.chip, { alignSelf: 'center' }]}><Text style={styles.role}>{user?.role.toUpperCase()}</Text></View>
            </CeramicCard>
            <CeramicCard style={styles.workspace}>
              <Text style={styles.workspaceName} numberOfLines={1}>{brandAiCopy(user?.workspaceName ?? '工作区')}</Text>
              <View style={styles.chip}><Text style={styles.count}>{forms.length} 表单</Text></View>
            </CeramicCard>
            <View style={styles.tiles}>
              <CeramicCard style={styles.tile}>
                <View style={styles.tileTop}>
                  <AiOrbAvatar size="sm" interactive={false} />
                  <Text style={styles.tileTitle}>AI 助手</Text>
                </View>
                <View style={styles.tileBottom}>
                  <StatusBadge status={online ? 'published' : 'draft'} label={online ? '在线' : '离线'} />
                  <Text style={styles.numeric}>{models.length} 模型</Text>
                </View>
              </CeramicCard>
              <CeramicCard style={styles.tile}>
                <View style={styles.tileTop}>
                  <Database size={19} color={colors.ink} strokeWidth={1.7} />
                  <Text style={styles.tileTitle}>离线缓存</Text>
                </View>
                <View style={styles.tileBottom}>
                  <Text style={styles.numeric}>{cacheSize}</Text>
                  <PillButton label="清理" disabled={!offlineCache || clearing} onPress={() => void clearCache()} style={styles.clear} hitSlop={6} dimWhenDisabled={false} />
                </View>
              </CeramicCard>
              <CeramicCard style={styles.tile}>
                <View style={styles.tileTop}>
                  <BiometricIcon size={20} color={colors.ink} strokeWidth={1.7} />
                  <Text style={styles.tileTitle}>生物识别</Text>
                </View>
                <View style={styles.tileBottom}>
                  <Text style={typography.secondary}>{deviceBiometric ?? '不可用'}</Text>
                  <View style={styles.switchTarget}>
                    <AppSwitch accessibilityLabel={deviceBiometric ?? '生物识别'} value={biometricEnabled}
                      disabled={checkingBiometric || (!deviceBiometric && !biometricEnabled)}
                      onValueChange={(enabled) => void changeBiometric(enabled)} />
                  </View>
                </View>
              </CeramicCard>
              <CeramicCard style={[styles.tile, styles.pressTile]}>
                <PressScale style={styles.trash} onPress={() => router.push('/(app)/trash')}>
                  <View style={styles.tileTop}>
                    <Trash2 size={20} color={colors.ink} strokeWidth={1.7} />
                    <Text style={styles.tileTitle}>回收站</Text>
                  </View>
                  <View style={styles.tileBottom}>
                    <View style={styles.chip}><Text style={styles.count}>{trashForms.length}</Text></View>
                    <ChevronRight size={18} color={colors.muted} strokeWidth={1.7} />
                  </View>
                </PressScale>
              </CeramicCard>
            </View>
            <CeramicCard style={styles.rowCard}>
              <PressScale style={styles.feedback} disabled={working} onPress={() => { setRating(0); setComment(''); setSheet('feedback'); }}>
                <View style={styles.rowIcon}><MessageSquare size={19} color={colors.ink} strokeWidth={1.7} /></View>
                <Text style={styles.rowTitle}>意见反馈</Text>
                <ChevronRight size={18} color={colors.muted} strokeWidth={1.7} />
              </PressScale>
              <View style={styles.rowDivider} />
              <PressScale style={styles.feedback} disabled={working || otaBusy} onPress={() => void handleUpdatePress()}>
                <View style={styles.rowIcon}><RefreshCw size={18} color={colors.ink} strokeWidth={1.7} /></View>
                <Text style={styles.rowTitle}>{otaStatus === 'ready' ? '应用更新' : '检查更新'}</Text>
                <View style={[styles.chip, styles.versionChip, otaStatus === 'ready' && styles.readyChip]}>
                  {otaStatus === 'native' && <View style={styles.nativeDot} />}
                  <Text style={[styles.versionText, otaStatus === 'ready' && styles.readyText]}>{otaBadgeLabel}</Text>
                </View>
                <ChevronRight size={18} color={colors.muted} strokeWidth={1.7} />
              </PressScale>
            </CeramicCard>
            <View style={styles.devRow}>
              <Text style={styles.devTitle}>开发者模式</Text>
              <View style={styles.switchTarget}>
                <AppSwitch accessibilityLabel="开发者模式" value={devMode}
                  onValueChange={(enabled) => { setDevMode(enabled); void haptics.selection(); }} />
              </View>
            </View>
            {devMode && (
              <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(190)}
                exiting={reducedMotion ? undefined : FadeOut.duration(120)} style={styles.devCard}>
                <Text style={styles.tileTitle}>服务器端点</Text>
                <TextInput accessibilityLabel="服务器端点" value={endpointDraft} onChangeText={(value) => { setEndpointDraft(value); setEndpointError(''); }}
                  autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder={DEFAULT_API_URL} placeholderTextColor={colors.muted} style={styles.input} />
                {endpointError ? <Text accessibilityRole="alert" style={styles.error}>{endpointError}</Text> : null}
                <View style={styles.pills}>
                  <PillButton label="应用" tone="primary" disabled={endpointDraft.trim() === customApiUrl} onPress={saveEndpoint} />
                  <PillButton label="恢复默认" disabled={!customApiUrl && !endpointDraft} onPress={() => { setEndpointError(''); setEndpointDraft(''); setCustomApiUrl(''); }} />
                </View>
                <View style={styles.pills}>
                  {capabilities.map((capability) => <View key={capability} style={styles.chip}>
                    <Text style={styles.capability}>{capability}</Text>
                  </View>)}
                  <View style={styles.chip}>
                    <Text style={styles.capability}>RT {otaInfo.runtimeVersion}</Text>
                  </View>
                  <View style={styles.chip}>
                    <Text style={styles.capability}>OTA {otaInfo.channel}</Text>
                  </View>
                </View>
              </Animated.View>
            )}
            <PillButton label="退出登录" tone="danger" style={styles.logout} disabled={working} icon={<LogOut size={17} color={colors.danger} strokeWidth={1.7} />} onPress={() => setSheet('logout')} />
          </Animated.ScrollView>
        </View>
      </SafeAreaView>
      <AppModalSheet visible={sheet !== null} title={sheet === 'logout' ? '退出登录？' : '意见反馈'}
        onClose={() => setSheet(null)}>
        {sheet === 'feedback' && (
          <>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((value) => (
                <IconCircleButton label={`${value} 星`} key={value} accessibilityState={{ selected: value === rating }}
                  disabled={working} onPress={() => { setRating(value); void haptics.selection(); }}>
                  <Star size={21} color={value <= rating ? '#D97706' : colors.muted} fill={value <= rating ? '#D97706' : 'none'} />
                </IconCircleButton>
              ))}
            </View>
            <TextInput accessibilityLabel="留言" value={comment} onChangeText={setComment} multiline maxLength={1000}
              placeholder="留言" placeholderTextColor={colors.muted} style={[styles.input, styles.comment]} />
            <PillButton label="提交反馈" tone="primary" disabled={!rating || working} onPress={() => void confirmSheet()} />
          </>
        )}
        {sheet === 'logout' && (
          <View style={styles.pills}>
            <PillButton label="取消" disabled={working} onPress={() => setSheet(null)} />
            <PillButton label="退出登录" tone="danger" disabled={working} onPress={() => void confirmSheet()} />
          </View>
        )}
      </AppModalSheet>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 590, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 10 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 20, gap: 10 },
  profile: { flexDirection: 'row', alignItems: 'center', padding: 13, gap: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.obsidian, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.surface, fontSize: 17, fontWeight: '800', includeFontPadding: false },
  identity: { flex: 1, minWidth: 0, gap: 3 },
  chip: { backgroundColor: colors.chipWash, borderRadius: 999, borderCurve: 'continuous', paddingHorizontal: 10, paddingVertical: 5,
    alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center' },
  role: { color: colors.secondary, fontSize: 10.5, letterSpacing: 0.6, fontWeight: '800', includeFontPadding: false },
  workspace: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 13 },
  workspaceName: { ...typography.body, flex: 1, fontWeight: '700' },
  count: { ...typography.numbers, color: colors.secondary, fontSize: 13, fontWeight: '700', includeFontPadding: false },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  tile: { flexBasis: '47%', flexGrow: 1, padding: 11, minHeight: 106, justifyContent: 'space-between', gap: 3, borderRadius: 18 },
  tileTop: { flexDirection: 'row', alignItems: 'center', minHeight: 32, gap: 6 },
  tileTitle: { ...typography.body, flexShrink: 1, fontWeight: '700' },
  tileBottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 4 },
  numeric: { ...typography.secondary, ...typography.numbers },
  clear: { minHeight: 32, paddingHorizontal: 9, borderWidth: 0, backgroundColor: colors.chipWash },
  logout: { minHeight: 50, borderColor: 'rgba(220,38,38,0.16)' },
  switchTarget: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  pressTile: { padding: 0 },
  trash: { flex: 1, alignItems: 'stretch', justifyContent: 'space-between', gap: 3, padding: 11, borderRadius: 18 },
  rowCard: { padding: 0, overflow: 'hidden' },
  rowDivider: { height: hairlineWidth, backgroundColor: colors.hairline, marginLeft: 47 },
  feedback: { flexDirection: 'row', minHeight: 53, alignItems: 'center', paddingHorizontal: 13, gap: 8 },
  rowIcon: { width: 26, alignItems: 'center' },
  rowTitle: { ...typography.body, flex: 1, fontWeight: '700' },
  versionChip: { alignSelf: 'center', paddingHorizontal: 9, paddingVertical: 4, flexDirection: 'row', gap: 5 },
  nativeDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.sapphire },
  readyChip: { backgroundColor: '#ECFDF5' },
  versionText: { ...typography.numbers, color: colors.secondary, fontSize: 12, fontWeight: '600', includeFontPadding: false },
  readyText: { color: '#059669' },
  devRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12,
    borderWidth: hairlineWidth, borderColor: 'rgba(17,19,24,0.09)', backgroundColor: 'rgba(255,255,255,0.68)', borderCurve: 'continuous', borderRadius: 17 },
  devTitle: { ...typography.secondary, fontWeight: '600' },
  devCard: { padding: 11, gap: 9, borderRadius: 17, borderColor: 'rgba(17,19,24,0.09)', backgroundColor: 'rgba(255,255,255,0.68)', borderWidth: hairlineWidth, borderCurve: 'continuous' },
  input: { minHeight: 48, paddingHorizontal: 10, borderRadius: 13, borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surface, ...typography.body },
  comment: { minHeight: 96, textAlignVertical: 'top', paddingVertical: 10 },
  capability: { ...typography.secondary, color: colors.secondary, includeFontPadding: false },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stars: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  error: { ...typography.secondary, color: colors.danger },
});

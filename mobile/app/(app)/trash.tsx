import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ChevronLeft, Trash2 } from 'lucide-react-native';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppModalSheet, CeramicCard, IconCircleButton, PillButton, StageBackground } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import type { FormSummary } from '@/shared/schema';
import { useToastStore } from '@/stores/toastStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, typography } from '@/theme/tokens';

export default function Trash() {
  const router = useRouter();
  const { trashForms, loading, offline, error, fetchForms, restoreForm, permanentDelete } = useWorkspaceStore();
  const [confirm, setConfirm] = useState<FormSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function apply(form: FormSummary, purge = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await (purge ? permanentDelete(form.id) : restoreForm(form.id));
      setConfirm(null);
      void haptics.success();
      useToastStore.getState().show(purge ? '已彻底删除' : '已恢复', 'success');
    } catch (cause) {
      useToastStore.getState().show(cause instanceof Error ? brandAiCopy(cause.message) : '操作失败', 'error');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <StageBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.page}>
          <View style={styles.header}>
            <IconCircleButton label="返回" onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)/settings')}>
              <ChevronLeft size={21} color={colors.ink} />
            </IconCircleButton>
            <Text accessibilityRole="header" style={typography.title}>回收站</Text>
            <View style={styles.countBadge}>
              <Text style={styles.count}>{trashForms.length}</Text>
            </View>
          </View>
          <FlatList data={trashForms} keyExtractor={(item) => item.id} contentContainerStyle={styles.rows}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void fetchForms()} tintColor={colors.sapphire} colors={[colors.sapphire]} />}
            ListEmptyComponent={loading ? <ActivityIndicator color={colors.sapphire} style={styles.empty} /> : (
              <CeramicCard style={styles.empty}>
                <Trash2 size={30} color={colors.sapphire} strokeWidth={1.5} />
                <Text style={typography.title}>{offline && error ? '无法读取回收站' : '回收站为空'}</Text>
              </CeramicCard>
            )}
            renderItem={({ item }) => (
              <CeramicCard style={styles.card}>
                <Text style={styles.name} numberOfLines={2}>{brandAiCopy(item.title)}</Text>
                <View style={styles.actions}>
                  <PillButton label="恢复" tone="accent" disabled={busy} onPress={() => void apply(item)} />
                  <PillButton label="彻底删除" tone="danger" disabled={busy} onPress={() => setConfirm(item)} />
                </View>
              </CeramicCard>
            )}
          />
        </View>
      </SafeAreaView>
      <AppModalSheet visible={Boolean(confirm)} title="彻底删除表单？" onClose={() => setConfirm(null)}>
        {confirm && (
          <>
            <Text style={typography.body}>{brandAiCopy(confirm.title)}</Text>
            <View style={styles.actions}>
              <PillButton label="取消" disabled={busy} onPress={() => setConfirm(null)} />
              <PillButton label="彻底删除" tone="danger" disabled={busy} onPress={() => void apply(confirm, true)} />
            </View>
          </>
        )}
      </AppModalSheet>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 13 },
  countBadge: { backgroundColor: colors.sapphireWash, borderRadius: 99, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center', justifyContent: 'center' },
  count: { ...typography.numbers, color: colors.sapphire, fontWeight: '700', includeFontPadding: false },
  rows: { gap: 8, paddingBottom: 18 },
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 10 },
  name: { ...typography.body, fontWeight: '700', flex: 1, minWidth: 105 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 32, marginTop: 10 },
});

import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ChevronRight, Search, X } from 'lucide-react-native';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CeramicCard, IconCircleButton, PillButton, PressScale, StageBackground, StatusBadge, useInputFocus } from '@/components/UiPrimitives';
import { brandAiCopy } from '@/lib/api';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { colors, hairlineWidth, typography } from '@/theme/tokens';

export default function SearchScreen() {
  const router = useRouter();
  const { forms, loading, offline, error } = useWorkspaceStore();
  const focus = useInputFocus(24);
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState<string | null>(null);
  const folders = [...new Set(forms.flatMap((form) => form.folder ? [form.folder] : []))];
  const q = query.trim().toLocaleLowerCase();
  const matches = forms.filter((form) =>
    (folder === null || (form.folder ?? '') === folder) &&
    [form.title, form.folder, form.slug].some((value) => value && brandAiCopy(value).toLocaleLowerCase().includes(q)),
  );

  return (
    <StageBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.page}>
          <View style={styles.header}>
            <View style={[styles.search, focus.surface]}>
              <Search size={15} strokeWidth={1.7} color={colors.muted} />
              <TextInput autoFocus accessibilityLabel="搜索表单" placeholder="搜索表单" placeholderTextColor={colors.muted}
                style={styles.input} onFocus={focus.onFocus} onBlur={focus.onBlur} value={query} onChangeText={setQuery} returnKeyType="search" />
              {query ? <IconCircleButton label="清空搜索" style={styles.clear} onPress={() => setQuery('')}><X size={14} color={colors.secondary} strokeWidth={1.7} /></IconCircleButton> : null}
              {focus.ring}
            </View>
            <PillButton label="取消" onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)')} />
          </View>
          <FlatList data={matches} keyExtractor={(item) => item.id} keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                {[null, ...folders, ''].map((name) => (
                  <PillButton key={name ?? 'all-folders'} label={name === null ? '全部' : brandAiCopy(name || '未分组')}
                    selected={folder === name} tone={folder === name ? 'primary' : 'neutral'} onPress={() => setFolder(name)} />
                ))}
              </ScrollView>
            }
            ListEmptyComponent={loading ? <ActivityIndicator color={colors.ink} style={styles.empty} /> : (
              <Text style={styles.empty}>{offline && error ? brandAiCopy(error) : '暂无匹配表单'}</Text>
            )}
            renderItem={({ item }) => (
              <CeramicCard style={styles.card}>
                <PressScale style={styles.result} onPress={() => router.push({ pathname: '/studio/[id]', params: { id: item.id } })}>
                  <View style={styles.name}>
                    <Text style={styles.title} numberOfLines={2}>{brandAiCopy(item.title)}</Text>
                    {item.folder ? <Text style={typography.secondary} numberOfLines={1}>{brandAiCopy(item.folder)}</Text> : null}
                  </View>
                  <StatusBadge status={item.status === 'published' && item.acceptingResponses === false ? 'paused' : item.status} />
                  <ChevronRight size={17} color={colors.muted} strokeWidth={1.7} />
                </PressScale>
              </CeramicCard>
            )}
          />
        </View>
      </SafeAreaView>
    </StageBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 660, paddingHorizontal: 16, paddingTop: 9 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  search: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8, paddingLeft: 13, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.surface, borderWidth: hairlineWidth, borderColor: colors.hairline },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingRight: 8, ...typography.body },
  clear: { borderWidth: 0, backgroundColor: 'transparent' },
  list: { gap: 8, paddingBottom: 15 },
  filters: { gap: 6, paddingVertical: 2, paddingBottom: 5 },
  card: { padding: 0 },
  result: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 66, gap: 8, paddingHorizontal: 13, paddingVertical: 9 },
  name: { flex: 1, gap: 3 },
  title: { ...typography.body, fontWeight: '700' },
  empty: { ...typography.secondary, marginTop: 32, textAlign: 'center' },
});

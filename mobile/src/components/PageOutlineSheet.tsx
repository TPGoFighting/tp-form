import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowDown, ArrowUp, Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { haptics } from '../lib/haptics';
import type { FormPage } from '../shared/schema';
import { colors, hairlineWidth, typography } from '../theme/tokens';
import { makeId } from './StudioPrimitives';
import { AppModalSheet, IconCircleButton, PillButton, PressScale } from './UiPrimitives';

function duplicatePage(page: FormPage): FormPage {
  const ids = new Map(page.fields.map((field) => [field.id, makeId('f')]));
  const replaceRefs = (text?: string) => text?.replace(/\{\{?\s*([^{}]+?)\s*\}\}?/g, (token, key: string) => {
    const ref = ids.get(key);
    return ref ? token.replace(key, ref) : token;
  });
  return {
    ...page,
    id: makeId('p'),
    title: `${page.title} 副本`,
    description: replaceRefs(page.description),
    fields: page.fields.map((field) => ({
      ...field,
      id: ids.get(field.id)!,
      label: replaceRefs(field.label)!,
      placeholder: replaceRefs(field.placeholder),
      meta: field.meta && {
        ...field.meta,
        amountFieldId: field.meta.amountFieldId && (ids.get(field.meta.amountFieldId) ?? field.meta.amountFieldId),
        calcFormula: replaceRefs(field.meta.calcFormula),
        description: replaceRefs(field.meta.description),
        subtitle: replaceRefs(field.meta.subtitle),
      },
    })),
  };
}

export function PageOutlineSheet({ visible, onClose, pages, activePageId, onChange, onJump }: {
  visible: boolean; onClose: () => void; pages: FormPage[]; activePageId: string | null;
  onChange: (pages: FormPage[]) => void; onJump: (pageId: string) => void;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) { setRenaming(null); setDeleting(null); }
  }, [visible]);

  const jump = (id: string) => {
    void haptics.selection();
    onJump(id);
    onClose();
  };

  function rename() {
    if (renaming && title.trim()) {
      onChange(pages.map((page) => page.id === renaming ? { ...page, title: title.trim() } : page));
    }
    setRenaming(null);
  }

  return (
    <AppModalSheet visible={visible} onClose={onClose} title="页面大纲" footer={
      <PillButton label="添加页面" tone="primary" icon={<Plus size={17} color={colors.surface} />} onPress={() => {
        const page = { id: makeId('p'), title: `第 ${pages.length + 1} 页`, fields: [] };
        onChange([...pages, page]);
        jump(page.id);
      }} />
    }>
      {pages.map((page, index) => {
        const name = page.title || `第 ${index + 1} 页`;
        const active = page.id === activePageId;
        const move = (offset: number) => {
          const updated = [...pages];
          [updated[index], updated[index + offset]] = [updated[index + offset], updated[index]];
          onChange(updated);
          void haptics.selection();
        };
        return (
          <View key={page.id} style={[styles.page, active && styles.active]}>
            {renaming === page.id ? (
              <View style={styles.top}>
                <TextInput accessibilityLabel="页面名称" autoFocus value={title} onChangeText={setTitle} onSubmitEditing={rename} style={styles.input} />
                <IconCircleButton label="保存名称" onPress={rename}><Check size={17} color={colors.ink} /></IconCircleButton>
              </View>
            ) : (
              <PressScale accessibilityState={{ selected: active }} onPress={() => jump(page.id)} style={styles.titleButton}>
                <View style={styles.titleRow}>
                  {active && <View style={styles.activeDot} />}
                  <Text numberOfLines={2} style={styles.pageTitle}>{name}</Text>
                </View>
                <Text style={[typography.secondary, typography.numbers, styles.countText]}>{page.fields.length} 题</Text>
              </PressScale>
            )}
            {deleting === page.id ? (
              <View style={styles.confirm}>
                <Text style={[typography.body, styles.confirmTitle]}>删除此页及其题目？</Text>
                <PillButton label="取消" onPress={() => setDeleting(null)} />
                <PillButton label="删除" tone="danger" onPress={() => {
                  const next = pages.filter((entry) => entry.id !== page.id);
                  if (!next.length) return;
                  onChange(next);
                  if (active) onJump(next[Math.min(index, next.length - 1)].id);
                  setDeleting(null);
                  void haptics.light();
                }} />
              </View>
            ) : (
              <View style={styles.tools}>
                <IconCircleButton label={`重命名：${name}`} onPress={() => { setTitle(page.title); setRenaming(page.id); }}>
                  <Pencil size={16} color={colors.secondary} />
                </IconCircleButton>
                <IconCircleButton label={`复制：${name}`} onPress={() => {
                  const copy = duplicatePage(page);
                  onChange([...pages.slice(0, index + 1), copy, ...pages.slice(index + 1)]);
                  void haptics.light();
                }}>
                  <Copy size={16} color={colors.secondary} />
                </IconCircleButton>
                <IconCircleButton label={`上移：${name}`} disabled={!index} onPress={() => move(-1)}>
                  <ArrowUp size={16} color={colors.secondary} />
                </IconCircleButton>
                <IconCircleButton label={`下移：${name}`} disabled={index === pages.length - 1} onPress={() => move(1)}>
                  <ArrowDown size={16} color={colors.secondary} />
                </IconCircleButton>
                <IconCircleButton label={`删除：${name}`} disabled={pages.length < 2} onPress={() => setDeleting(page.id)}>
                  <Trash2 size={16} color={colors.danger} />
                </IconCircleButton>
              </View>
            )}
          </View>
        );
      })}
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  page: { gap: 6, padding: 8, borderRadius: 15, borderCurve: 'continuous', borderWidth: hairlineWidth, borderColor: colors.hairline, backgroundColor: colors.surface },
  active: { backgroundColor: '#F6F7F9', borderWidth: 1.25, borderColor: colors.ink },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titleButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sapphire },
  pageTitle: { ...typography.body, fontWeight: '700', flex: 1 },
  countText: { includeFontPadding: false },
  tools: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, flexWrap: 'wrap' },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 10, color: colors.ink, borderRadius: 12, borderCurve: 'continuous', borderWidth: 1, borderColor: '#D5D9E2', backgroundColor: colors.surfaceSubtle, includeFontPadding: false },
  confirm: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  confirmTitle: { flexGrow: 1 },
});

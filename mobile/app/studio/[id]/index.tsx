import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { AlignLeft, CheckSquare, ChevronDown, CircleDot, ClipboardList, Hash, ListTree, PenLine, Redo2, Star, Type, Undo2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  cancelAnimation, FadeInDown, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { fieldTypeLabel } from '@/components/FieldPickerSheet';
import { InspectorSheet } from '@/components/InspectorSheet';
import { PageOutlineSheet } from '@/components/PageOutlineSheet';
import { coverSource, makeId, report, StudioScreen, ui } from '@/components/StudioPrimitives';
import { CeramicCard, IconCircleButton, PillButton, PressScale } from '@/components/UiPrimitives';
import { parseFormulaBlocks, evaluatePreview } from '@/lib/formulaBlocks';
import { haptics } from '@/lib/haptics';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import type { FormField } from '@/shared/schema';
import { colors } from '@/theme/tokens';
import { useStudio } from './_layout';

function FieldPreview({ field }: { field: FormField }) {
  const formula = parseFormulaBlocks(field.meta?.calcFormula);
  if (formula) return <Text style={[ui.muted, { color: colors.sapphire }]}>{'自动算价  ' + (evaluatePreview(formula)?.text ?? '')}</Text>;
  switch (field.type) {
    case 'select':
      return <View style={[ui.input, ui.dropdown, styles.previewInput]}>
        <Text style={styles.dropdownLabel} numberOfLines={1}>{field.placeholder || '选择选项'}</Text>
        <ChevronDown size={17} color={colors.muted} />
      </View>;
    case 'radio': case 'checkbox':
      return <View style={ui.wrap}>{(field.options ?? []).slice(0, 3).map((option, i) =>
        <Text key={i} style={ui.muted}>{field.type === 'checkbox' ? '□' : '○'} {option}</Text>)}</View>;
    case 'rating': return <Text style={[ui.body, { color: colors.muted }]}>☆ ☆ ☆ ☆ ☆</Text>;
    case 'nps': return <Text style={ui.muted}>0 ───────────────── 10</Text>;
    case 'signature': return <View style={[ui.input, styles.previewInput]}><Text style={styles.signatureGlyph}>〰</Text></View>;
    case 'divider': return <View style={styles.dividerLine} />;
    case 'heading': case 'paragraph': return null;
    default: return <View style={[ui.input, styles.previewInput]}><Text style={styles.placeholderText} numberOfLines={1}>{field.placeholder || fieldTypeLabel(field.type)}</Text></View>;
  }
}

function SaveStatusPill({ conflict, saving, dirty, version, onPress }: {
  conflict: boolean; saving: boolean; dirty: boolean; version: number; onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (saving && !reduced) {
      pulse.set(1);
      pulse.set(withRepeat(withTiming(0.35, { duration: 600 }), -1, true));
    } else {
      cancelAnimation(pulse);
      pulse.set(1);
    }
  }, [pulse, reduced, saving]);

  const dotAnimated = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  const dotColor = conflict ? colors.danger : saving ? colors.sapphire : dirty ? colors.paused : colors.published;
  const label = conflict ? '冲突' : saving ? '保存中' : dirty ? '未保存' : `v${version}`;

  return (
    <PillButton
      label={label}
      tone={conflict ? 'danger' : 'neutral'}
      style={styles.savePill}
      icon={<Animated.View style={[styles.saveDot, { backgroundColor: dotColor }, dotAnimated]} />}
      onPress={onPress}
    />
  );
}

const fieldIcons = { radio: CircleDot, checkbox: CheckSquare, select: ListTree, number: Hash, nps: Hash, rating: Star, signature: PenLine, long_text: AlignLeft };

export default function StudioCanvas() {
  const router = useRouter();
  const { id, add, assistant } = useStudio();
  const { aiPrompt } = useLocalSearchParams<{ aiPrompt?: string }>();
  const editor = useEditorStore();
  const schema = editor.schema?.id === id ? editor.schema : null;
  const [outline, setOutline] = useState(false);
  const [inspector, setInspector] = useState(false);
  const [titleHeight, setTitleHeight] = useState<number>();
  const [descHeight, setDescHeight] = useState<number>();
  const sentPrompt = useRef<string | null>(null);
  const titleInput = useRef<TextInput>(null);
  const scroll = useRef<ScrollView>(null);
  const reduced = useReducedMotion();
  const page = schema?.pages.find((item) => item.id === editor.activePageId) ?? schema?.pages[0];
  const fields = schema?.pages.flatMap((item) => item.fields) ?? [];
  const selected = fields.find((field) => field.id === editor.selectedFieldId);
  const cover = coverSource(schema?.cover);

  useEffect(() => {
    if (!schema || !aiPrompt?.trim() || sentPrompt.current === aiPrompt) return;
    sentPrompt.current = aiPrompt;
    assistant();
    router.setParams({ aiPrompt: undefined });
    void useAiStore.getState().sendPrompt({ threadId: id, prompt: aiPrompt, currentSchema: schema, mode: 'refine' });
  }, [aiPrompt, assistant, id, router, schema]);

  const save = async () => {
    if (!await editor.saveNow() && !editor.conflict) report(new Error(useEditorStore.getState().saveError ?? '保存失败'));
  };
  const addPage = () => {
    const pageId = makeId('p');
    editor.mutateSchema((draft) => { draft.pages.push({ id: pageId, title: `第 ${draft.pages.length + 1} 页`, fields: [] }); });
    editor.setActivePage(pageId);
    void haptics.selection();
  };
  const updateFields = (edit: (list: FormField[]) => void) => editor.mutateSchema((draft) => {
    const target = draft.pages.find((item) => item.id === page?.id);
    if (target) edit(target.fields);
  });
  const move = (index: number, step: number) => {
    void haptics.selection();
    updateFields((list) => {
      [list[index], list[index + step]] = [list[index + step], list[index]];
    });
  };

  if (!schema) return null;
  const itemLayout = reduced ? undefined : LinearTransition.duration(220);
  const actionEnter = reduced ? undefined : FadeInDown.duration(150);
  const webRows = Platform.OS === 'web' ? 1 : undefined;

  return <StudioScreen title="编辑画布" isRoot scrollRef={scroll} header={
    <PressScale accessibilityLabel={`编辑表单标题 · ${schema.title || '未命名表单'}`} style={styles.headerTitleButton}
      onPress={() => { scroll.current?.scrollTo({ y: 0, animated: false }); titleInput.current?.focus(); }}>
      <Text numberOfLines={1} ellipsizeMode="tail" style={styles.headerTitle}>{schema.title || '未命名表单'}</Text>
    </PressScale>}
    action={<>
      <SaveStatusPill conflict={Boolean(editor.conflict)} saving={editor.saving} dirty={editor.dirty} version={editor.version} onPress={() => void save()} />
      <IconCircleButton label="撤销" disabled={!editor.undoStack.length} onPress={editor.undo}><Undo2 size={14.5} color={colors.ink} /></IconCircleButton>
      <IconCircleButton label="重做" disabled={!editor.redoStack.length} onPress={editor.redo}><Redo2 size={14.5} color={colors.ink} /></IconCircleButton>
    </>}>
    <View style={ui.row}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pageStrip} contentContainerStyle={styles.pageStripContent}>
        {schema.pages.map((item, i) => <PillButton key={item.id} label={`P${i + 1}`} selected={item.id === page?.id} tone={item.id === page?.id ? 'primary' : 'neutral'} onPress={() => { void haptics.selection(); editor.setActivePage(item.id); }} />)}
        <PillButton label="+ 页" onPress={addPage} />
      </ScrollView>
      <IconCircleButton label="页面大纲" onPress={() => setOutline(true)}><ClipboardList size={15} color={colors.ink} /></IconCircleButton>
    </View>
    <CeramicCard style={ui.card}>
      {schema.cover && schema.cover.style !== 'none' && <PressScale accessibilityLabel="编辑封面" style={styles.coverPress} onPress={() => router.push({ pathname: '/studio/[id]/theme', params: { id } })}>
        {cover ? <Image source={cover} style={styles.coverImage} contentFit="cover" /> : <View style={[styles.coverImage, { backgroundColor: schema.theme.accentColor }]} />}
      </PressScale>}
      <View style={styles.titleGroup}>
        <TextInput ref={titleInput} accessibilityLabel="表单标题" multiline numberOfLines={webRows} value={schema.title} placeholder="未命名表单" placeholderTextColor={colors.muted}
          onContentSizeChange={Platform.OS === 'web' ? (e) => { setTitleHeight(Math.max(25, Math.ceil(e.nativeEvent.contentSize.height))); } : undefined}
          onChangeText={(title) => editor.mutateSchema((draft) => { draft.title = title; })}
          style={[ui.title, styles.canvasTitle, Platform.OS === 'web' && titleHeight ? { height: titleHeight } : undefined]} />
        <TextInput accessibilityLabel="表单描述" multiline numberOfLines={webRows} value={schema.description} placeholder="添加描述" placeholderTextColor={colors.muted}
          onContentSizeChange={Platform.OS === 'web' ? (e) => { setDescHeight(Math.max(18, Math.ceil(e.nativeEvent.contentSize.height))); } : undefined}
          onChangeText={(description) => editor.mutateSchema((draft) => { draft.description = description; })}
          style={[ui.muted, styles.description, Platform.OS === 'web' && descHeight ? { height: descHeight } : undefined]} />
      </View>
      {page?.fields.map((field, i) => {
        const active = selected?.id === field.id;
        const Icon = fieldIcons[field.type as keyof typeof fieldIcons] ?? Type;
        return <Animated.View key={field.id} layout={itemLayout} style={[styles.fieldModule, active && styles.fieldModuleActive]}>
          {active && <View pointerEvents="none" style={styles.fieldActiveRing} />}
          <PressScale style={styles.fieldPress} onPress={() => { void haptics.selection(); editor.selectField(field.id); setInspector(true); }}>
            <View style={styles.fieldHeaderRow}>
              <View style={styles.fieldLeadMeta}>
                <Icon size={13.5} color={active ? colors.sapphire : colors.muted} strokeWidth={1.7} />
                <Text style={styles.fieldIndex}>{i + 1}</Text>
              </View>
              <Text style={[ui.body, ui.fill, styles.fieldLabel]}>{field.label}{field.required && <Text style={styles.requiredMark}> *</Text>}</Text>
              <View style={styles.fieldBadge}><Text style={styles.badgeLabel}>{fieldTypeLabel(field.type)}</Text></View>
            </View>
            <FieldPreview field={field} />
          </PressScale>
          {active && <Animated.View entering={actionEnter} style={ui.wrap}>
            <PillButton label="上移" disabled={i === 0} onPress={() => move(i, -1)} />
            <PillButton label="下移" disabled={i === page.fields.length - 1} onPress={() => move(i, 1)} />
            <PillButton label="复制" onPress={() => {
              const fieldId = makeId('f');
              void haptics.light();
              updateFields((list) => { list.splice(i + 1, 0, { ...field, id: fieldId }); });
              editor.selectField(fieldId);
            }} />
            <PillButton label="编辑规则" onPress={() => router.push({ pathname: '/studio/[id]/logic', params: { id, fieldId: field.id } })} />
            <PillButton label="删除" tone="danger" onPress={() => { void haptics.light(); updateFields((list) => { list.splice(i, 1); }); }} />
          </Animated.View>}
        </Animated.View>;
      })}
      {!page?.fields.length && <View style={ui.wrap}><PillButton label="+ 添加题型" tone="primary" onPress={add} /><PillButton label="AI 助手生成" tone="neutral" onPress={assistant} /></View>}
    </CeramicCard>
    <InspectorSheet visible={inspector && Boolean(selected)} field={selected ?? null} allFields={fields} onClose={() => setInspector(false)}
      onChange={(next) => updateFields((list) => { const i = list.findIndex((field) => field.id === next.id); if (i >= 0) list[i] = next; })} />
    <PageOutlineSheet visible={outline} onClose={() => setOutline(false)} pages={schema.pages} activePageId={page?.id ?? null}
      onChange={(pages) => editor.mutateSchema((draft) => { draft.pages = pages; })} onJump={editor.setActivePage} />
  </StudioScreen>;
}

const styles = StyleSheet.create({
  headerTitleButton: { flex: 1, minWidth: 0, alignItems: 'stretch' },
  headerTitle: { ...ui.title, fontSize: 17 },
  savePill: { minHeight: 28, paddingHorizontal: 8, paddingVertical: 3, minWidth: 0 },
  saveDot: { width: 5, height: 5, borderRadius: 2.5 },
  pageStrip: { flex: 1, flexShrink: 1 },
  pageStripContent: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coverPress: { width: '100%', alignItems: 'stretch' },
  coverImage: { width: '100%', height: 112, borderRadius: 11, borderCurve: 'continuous' },
  titleGroup: { gap: 4, paddingVertical: 2 },
  canvasTitle: { fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.5, paddingTop: 0, paddingBottom: 0, includeFontPadding: false },
  description: { fontSize: 12.5, lineHeight: 18, paddingTop: 0, paddingBottom: 0, includeFontPadding: false },
  fieldModule: {
    position: 'relative',
    backgroundColor: '#F8F9FB',
    borderWidth: 1,
    borderColor: '#EAECEF',
    borderRadius: 12,
    borderCurve: 'continuous',
    padding: 11,
    gap: 7,
    boxShadow: 'none',
  },
  fieldModuleActive: {
    backgroundColor: '#FFFFFF',
    borderColor: 'transparent',
    boxShadow: '0px 2px 8px rgba(17,19,24,0.045)',
  },
  fieldActiveRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: 'rgba(37,99,235,0.62)',
  },
  fieldPress: { width: '100%', alignItems: 'stretch', gap: 7, minHeight: 34 },
  fieldHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  fieldLeadMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2.5 },
  fieldIndex: { fontSize: 11, color: colors.muted, fontWeight: '600', includeFontPadding: false },
  fieldLabel: { fontSize: 13, lineHeight: 18.5 },
  requiredMark: { color: 'rgba(220,38,38,0.6)' },
  fieldBadge: {
    marginTop: 1,
    backgroundColor: colors.chipWash,
    borderRadius: 999,
    borderCurve: 'continuous',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLabel: { fontSize: 10.5, fontWeight: '500', color: colors.secondary, includeFontPadding: false },
  previewInput: { minHeight: 34, paddingVertical: 6, backgroundColor: colors.surface, borderColor: '#E6E8EC', justifyContent: 'center' },
  placeholderText: { fontSize: 12.5, color: colors.muted, includeFontPadding: false },
  signatureGlyph: { color: colors.muted, fontSize: 20, includeFontPadding: false },
  dividerLine: { height: 1, backgroundColor: '#E6E8EC' },
  dropdownLabel: { ...ui.body, color: colors.muted, flexShrink: 1, includeFontPadding: false },
});

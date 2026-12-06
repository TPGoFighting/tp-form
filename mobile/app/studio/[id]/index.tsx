import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { AlignLeft, CheckSquare, ChevronDown, CircleDot, ClipboardList, Hash, ListTree, PenLine, Redo2, Star, Type, Undo2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { fieldTypeLabel } from '@/components/FieldPickerSheet';
import { InspectorSheet } from '@/components/InspectorSheet';
import { PageOutlineSheet } from '@/components/PageOutlineSheet';
import { coverSource, makeId, report, StudioScreen, ui } from '@/components/StudioPrimitives';
import { CeramicCard, IconCircleButton, PillButton, PressScale } from '@/components/UiPrimitives';
import { parseFormulaBlocks, evaluatePreview } from '@/lib/formulaBlocks';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import type { FormField } from '@/shared/schema';
import { colors } from '@/theme/tokens';
import { useStudio } from './_layout';

function FieldPreview({ field }: { field: FormField }) {
  const formula = parseFormulaBlocks(field.meta?.calcFormula);
  if (formula) return <Text style={[ui.muted, { color: colors.sapphire }]}>{'自动算价  ' + (evaluatePreview(formula)?.text ?? "")}</Text>;
  switch (field.type) {
    case 'select':
      return <View style={[ui.input, ui.dropdown]}>
        <Text style={styles.dropdownLabel} numberOfLines={1}>{field.placeholder || '选择选项'}</Text>
        <ChevronDown size={17} color={colors.muted} />
      </View>;
    case 'radio': case 'checkbox':
      return <View style={ui.wrap}>{(field.options ?? []).slice(0, 3).map((option, i) =>
        <Text key={i} style={ui.muted}>{field.type === 'checkbox' ? '□' : '○'} {option}</Text>)}</View>;
    case 'rating': return <Text style={[ui.body, { color: colors.sapphire }]}>☆ ☆ ☆ ☆ ☆</Text>;
    case 'nps': return <Text style={ui.muted}>0 ───────────────── 10</Text>;
    case 'signature': return <Text style={[ui.input, { color: colors.sapphire, fontSize: 22 }]}>〰</Text>;
    case 'divider': return <View style={{ height: 1, backgroundColor: colors.iceBorder }} />;
    case 'heading': case 'paragraph': return null;
    default: return <Text style={[ui.input, { color: colors.muted }]}>{field.placeholder || fieldTypeLabel(field.type)}</Text>;
  }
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
  const sentPrompt = useRef<string | null>(null);
  const titleInput = useRef<TextInput>(null);
  const scroll = useRef<ScrollView>(null);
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
  };
  const updateFields = (edit: (list: FormField[]) => void) => editor.mutateSchema((draft) => {
    const target = draft.pages.find((item) => item.id === page?.id);
    if (target) edit(target.fields);
  });
  const move = (index: number, step: number) => updateFields((list) => {
    [list[index], list[index + step]] = [list[index + step], list[index]];
  });

  if (!schema) return null;
  return <StudioScreen title="编辑画布" isRoot scrollRef={scroll} header={
    <PressScale accessibilityLabel={`编辑表单标题 · ${schema.title || '未命名表单'}`} style={styles.headerTitleButton}
      onPress={() => { scroll.current?.scrollTo({ y: 0, animated: false }); titleInput.current?.focus(); }}>
      <Text numberOfLines={1} ellipsizeMode="tail" style={styles.headerTitle}>{schema.title || '未命名表单'}</Text>
    </PressScale>}
    action={<>
      <PillButton label={editor.conflict ? '冲突!' : editor.saving ? '保存中…' : editor.dirty ? '未保存' : `已保存 v${editor.version}`}
        tone={editor.conflict ? 'danger' : 'accent'} onPress={() => void save()} />
      <IconCircleButton label="撤销" disabled={!editor.undoStack.length} onPress={editor.undo}><Undo2 size={18} color={colors.ink} /></IconCircleButton>
      <IconCircleButton label="重做" disabled={!editor.redoStack.length} onPress={editor.redo}><Redo2 size={18} color={colors.ink} /></IconCircleButton>
    </>}>
    <View style={ui.row}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.row}>
        {schema.pages.map((item, i) => <PillButton key={item.id} label={`P${i + 1}`} selected={item.id === page?.id} tone={item.id === page?.id ? 'primary' : 'neutral'} onPress={() => editor.setActivePage(item.id)} />)}
        <PillButton label="+ 页" onPress={addPage} />
      </ScrollView>
      <IconCircleButton label="页面大纲" onPress={() => setOutline(true)}><ClipboardList size={19} color={colors.ink} /></IconCircleButton>
    </View>
    <CeramicCard style={ui.card}>
      {schema.cover && schema.cover.style !== 'none' && <PressScale accessibilityLabel="编辑封面" style={{ width: '100%', alignItems: 'stretch' }} onPress={() => router.push({ pathname: '/studio/[id]/theme', params: { id } })}>
        {cover ? <Image source={cover} style={{ width: '100%', height: 118, borderRadius: 14 }} contentFit="cover" /> : <View style={{ width: '100%', height: 118, borderRadius: 14, backgroundColor: schema.theme.accentColor }} />}
      </PressScale>}
      <View style={styles.titleGroup}>
        <TextInput ref={titleInput} accessibilityLabel="表单标题" multiline value={schema.title} placeholder="未命名表单"
          onChangeText={(title) => editor.mutateSchema((draft) => { draft.title = title; })} style={[ui.title, styles.canvasTitle]} />
        <TextInput accessibilityLabel="表单描述" multiline value={schema.description} placeholder="添加描述"
          onChangeText={(description) => editor.mutateSchema((draft) => { draft.description = description; })} style={[ui.muted, styles.description]} />
      </View>
      {page?.fields.map((field, i) => {
        const active = selected?.id === field.id;
        const Icon = fieldIcons[field.type as keyof typeof fieldIcons] ?? Type;
        return <CeramicCard key={field.id} style={{ padding: 10, gap: 8, borderColor: active ? colors.sapphire : colors.hairline }}>
          <PressScale style={{ width: '100%', alignItems: 'stretch', gap: 8, minHeight: 44 }} onPress={() => { editor.selectField(field.id); setInspector(true); }}>
            <View style={ui.row}><Icon size={16} color={colors.sapphire} /><Text style={ui.muted}>{i + 1}</Text>
              <Text style={[ui.body, ui.fill]}>{field.label}{field.required && <Text style={{ color: colors.danger }}> *</Text>}</Text>
              <View style={styles.fieldBadge}><Text style={[ui.muted, styles.badgeLabel]}>{fieldTypeLabel(field.type)}</Text></View>
            </View>
            <FieldPreview field={field} />
          </PressScale>
          {active && <View style={ui.wrap}>
            <PillButton label="上移" disabled={i === 0} onPress={() => move(i, -1)} />
            <PillButton label="下移" disabled={i === page.fields.length - 1} onPress={() => move(i, 1)} />
            <PillButton label="复制" onPress={() => {
              const fieldId = makeId('f');
              updateFields((list) => { list.splice(i + 1, 0, { ...field, id: fieldId }); });
              editor.selectField(fieldId);
            }} />
            <PillButton label="编辑规则" onPress={() => router.push({ pathname: '/studio/[id]/logic', params: { id, fieldId: field.id } })} />
            <PillButton label="删除" tone="danger" onPress={() => updateFields((list) => { list.splice(i, 1); })} />
          </View>}
        </CeramicCard>;
      })}
      {!page?.fields.length && <View style={ui.wrap}><PillButton label="+ 添加题型" tone="primary" onPress={add} /><PillButton label="AI 助手生成" tone="accent" onPress={assistant} /></View>}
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
  titleGroup: { gap: 4 },
  canvasTitle: { fontSize: 25, lineHeight: 31, letterSpacing: -0.8, paddingVertical: 0, includeFontPadding: false },
  description: { lineHeight: 20, paddingVertical: 0, includeFontPadding: false },
  fieldBadge: { backgroundColor: colors.sapphireWash, borderRadius: 999, borderCurve: 'continuous', paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  badgeLabel: { includeFontPadding: false },
  dropdownLabel: { ...ui.body, color: colors.muted, flexShrink: 1, includeFontPadding: false },
});

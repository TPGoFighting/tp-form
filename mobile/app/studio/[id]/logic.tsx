import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Defs, G, Marker, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { AppModalSheet, CeramicCard, PillButton, PressScale, SegmentedControl } from '@/components/UiPrimitives';
import { detectLogicCycles } from '@/shared/logicEngine';
import { haptics } from '@/lib/haptics';
import type { FormSchema, LogicActionType, LogicOperator, LogicRule } from '@/shared/schema';
import { useAiStore } from '@/stores/aiStore';
import { useEditorStore } from '@/stores/editorStore';
import { colors } from '@/theme/tokens';
import { Choices, Input, makeId, StudioScreen, Toggle, ui } from '@/components/StudioPrimitives';
import { useStudio } from './_layout';

const operators: ReadonlyArray<readonly [LogicOperator, string]> = [
  ['equals', '等于'], ['not_equals', '不等于'], ['contains', '包含'], ['greater_than', '大于'],
  ['less_than', '小于'], ['is_empty', '为空'], ['is_not_empty', '非空'],
];
const actions: ReadonlyArray<readonly [LogicActionType, string]> = [
  ['show_field', '显示字段'], ['hide_field', '隐藏字段'], ['require_field', '设为必填'],
  ['jump_page', '跳转到页'], ['jump_submit', '直接提交'], ['set_value', '设置答案'],
];

export default function LogicScreen() {
  const { id } = useStudio();
  const { view, fieldId, artifact } = useLocalSearchParams<{ view?: string; fieldId?: string; artifact?: string }>();
  const candidate = useAiStore((s) => artifact === '1' ? s.threads[id]?.artifact?.result.schema : undefined);
  const editorSchema = useEditorStore((s) => s.schema?.id === id ? s.schema : null);
  const schema = candidate ?? editorSchema;
  const mutate = useEditorStore((s) => s.mutateSchema);
  const [tab, setTab] = useState<'rules' | 'map'>(view === 'logic-map' ? 'map' : 'rules');
  const [expanded, setExpanded] = useState<string>();
  const [draft, setDraft] = useState<LogicRule | null>(null);
  const [node, setNode] = useState<string>();
  useEffect(() => { setTab(view === 'logic-map' ? 'map' : 'rules'); }, [view]);
  if (!schema) return null;

  const fieldOptions = schema.pages.flatMap((page) => page.fields.filter((field) => !['heading', 'paragraph', 'divider'].includes(field.type)));
  const fieldChoices = fieldOptions.map((field) => [field.id, field.label] as const);
  const pageChoices = schema.pages.map((page, i) => [page.id, `P${i + 1} · ${page.title}`] as const);
  const cycle = detectLogicCycles(schema).hasCycle;
  const targetName = (key: string) => fieldChoices.find(([id]) => id === key)?.[1] ?? pageChoices.find(([id]) => id === key)?.[1] ?? '—';
  const summarize = (rule: LogicRule) => {
    const conditions = rule.conditions.map((part) => [targetName(part.fieldId), operators.find(([id]) => id === part.operator)?.[1], part.operator.startsWith('is_') ? '' : part.value].filter(Boolean).join(' '));
    const effects = rule.actions.map((part) => [actions.find(([id]) => id === part.type)?.[1], part.type === 'jump_submit' ? '' : targetName(part.targetId), part.type === 'set_value' ? part.value : ''].filter(Boolean).join(' '));
    return `如果 ${conditions.join(rule.combinator === 'AND' ? ' 且 ' : ' 或 ')} → ${effects.join('、')}`;
  };
  const addCondition = () => ({ id: makeId('cond'), fieldId: fieldId ?? fieldChoices[0]?.[0] ?? '', operator: 'equals' as const, value: '' });
  const addAction = () => ({ id: makeId('action'), type: 'show_field' as const, targetId: fieldChoices[0]?.[0] ?? '' });
  const newRule = () => setDraft({ id: makeId('rule'), enabled: true, name: `规则 ${schema.logicRules.length + 1}`, combinator: 'AND', conditions: [addCondition()], actions: [addAction()] });
  const canSave = draft && draft.conditions.every((part) => fieldChoices.some(([key]) => key === part.fieldId))
    && draft.actions.every((part) => part.type === 'jump_submit' || (part.type === 'jump_page' ? pageChoices : fieldChoices).some(([key]) => key === part.targetId));

  return <StudioScreen title="条件逻辑" formId={id}>
    <SegmentedControl value={tab} onChange={setTab} options={[[ 'rules', '规则列表'], ['map', '流转图谱']]} />
    {cycle && <View style={{ alignSelf: 'flex-start', padding: 8, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.pausedWash }}>
      <Text style={[ui.body, { color: colors.paused, includeFontPadding: false }]}>检测到跳页循环</Text>
    </View>}
    {tab === 'rules' ? <>
      {!candidate && <PillButton label="+ 新增规则" tone="primary" disabled={!fieldChoices.length} onPress={newRule} />}
      {schema.logicRules.map((rule) => <CeramicCard key={rule.id} style={ui.card}>
        <PressScale accessibilityState={{ expanded: expanded === rule.id }} style={{ minHeight: 44, justifyContent: 'center', gap: 5 }} onPress={() => setExpanded(expanded === rule.id ? undefined : rule.id)}>
          <Text style={ui.body}>{rule.name} {expanded === rule.id ? '⌃' : '⌄'}</Text>
          <Text style={ui.muted} numberOfLines={expanded === rule.id ? undefined : 2}>{summarize(rule)}</Text>
        </PressScale>
        {expanded === rule.id && !candidate && <>
          <Toggle label="启用" value={rule.enabled} onChange={(enabled) => mutate((form) => {
            const item = form.logicRules.find((entry) => entry.id === rule.id);
            if (item) item.enabled = enabled;
          })} />
          <View style={ui.wrap}><PillButton label="编辑" onPress={() => setDraft(rule)} /><PillButton label="删除" tone="danger" onPress={() => mutate((form) => { form.logicRules = form.logicRules.filter((item) => item.id !== rule.id); })} /></View>
        </>}
      </CeramicCard>)}
    </> : <CeramicCard style={ui.card}>
      <FlowMap schema={schema} cycle={cycle} selected={node} onSelect={setNode} />
      {node && <Text style={ui.body}>{node === '__SUBMIT__' ? '提交成功' : targetName(node)}</Text>}
      {schema.logicRules.filter((rule) => rule.enabled && schema.pages.find((page) => page.id === node)?.fields.some((field) => field.id === rule.conditions[0]?.fieldId)).map((rule) =>
        <Text key={rule.id} style={ui.muted}>{summarize(rule)}</Text>)}
    </CeramicCard>}
    <AppModalSheet visible={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.name}
      footer={<PillButton label="保存规则" tone="primary" disabled={!canSave} onPress={() => {
        if (!draft || !canSave) return;
        mutate((form) => {
          const index = form.logicRules.findIndex((rule) => rule.id === draft.id);
          if (index < 0) form.logicRules.push(draft);
          else form.logicRules[index] = draft;
        });
        setExpanded(draft.id);
        setDraft(null);
      }} />}>
      {draft && <View style={{ gap: 12 }}>
        <Choices value={draft.combinator} options={[[ 'AND', '同时满足 AND'], ['OR', '任一满足 OR']]} onChange={(combinator) => setDraft({ ...draft, combinator })} />
        {draft.conditions.map((part, index) => {
          const update = (patch: Partial<typeof part>) => setDraft({ ...draft, conditions: draft.conditions.map((item) => item.id === part.id ? { ...item, ...patch } : item) });
          const options = fieldOptions.find((field) => field.id === part.fieldId)?.options;
          return <CeramicCard key={part.id} style={ui.card}>
            <Text style={ui.body}>条件 {index + 1}</Text>
            <Choices value={part.fieldId} options={fieldChoices} onChange={(fieldId) => update({ fieldId, value: '' })} />
            <Choices value={part.operator} options={operators} onChange={(operator) => update({ operator })} />
            {!part.operator.startsWith('is_') && (options?.length
              ? <Choices value={part.value} options={options.map((item) => [item, item] as const)} onChange={(value) => update({ value })} />
              : <Input label="值" value={part.value ?? ''} onChangeText={(value) => update({ value })} />)}
            {draft.conditions.length > 1 && <PillButton label="移除条件" onPress={() => setDraft({ ...draft, conditions: draft.conditions.filter((item) => item.id !== part.id) })} />}
          </CeramicCard>;
        })}
        <PillButton label="+ 条件" onPress={() => setDraft({ ...draft, conditions: [...draft.conditions, addCondition()] })} />
        {draft.actions.map((part, index) => {
          const update = (patch: Partial<typeof part>) => setDraft({ ...draft, actions: draft.actions.map((item) => item.id === part.id ? { ...item, ...patch } : item) });
          return <CeramicCard key={part.id} style={ui.card}>
            <Text style={ui.body}>动作 {index + 1}</Text>
            <Choices value={part.type} options={actions} onChange={(type) => update({ type, targetId: type === 'jump_page' ? pageChoices[0]?.[0] ?? '' : type === 'jump_submit' ? '' : fieldChoices[0]?.[0] ?? '' })} />
            {part.type !== 'jump_submit' && <Choices value={part.targetId} options={part.type === 'jump_page' ? pageChoices : fieldChoices} onChange={(targetId) => update({ targetId })} />}
            {part.type === 'set_value' && <Input label="答案" value={part.value ?? ''} onChangeText={(value) => update({ value })} />}
            {draft.actions.length > 1 && <PillButton label="移除动作" onPress={() => setDraft({ ...draft, actions: draft.actions.filter((item) => item.id !== part.id) })} />}
          </CeramicCard>;
        })}
        <PillButton label="+ 动作" onPress={() => setDraft({ ...draft, actions: [...draft.actions, addAction()] })} />
      </View>}
    </AppModalSheet>
  </StudioScreen>;
}

function FlowMap({ schema, cycle, selected, onSelect }: { schema: FormSchema; cycle: boolean; selected?: string; onSelect: (id: string) => void }) {
  const nodes = [...schema.pages.map((page, i) => ({ id: page.id, label: `P${i + 1} · ${page.title.slice(0, 10)}` })), { id: '__SUBMIT__', label: '提交成功' }];
  const y = (index: number) => 34 + index * 82;
  const edges = schema.logicRules.filter((rule) => rule.enabled).flatMap((rule) => {
    const from = schema.pages.findIndex((page) => page.fields.some((field) => field.id === rule.conditions[0]?.fieldId));
    return rule.actions.flatMap((action) => {
      const to = action.type === 'jump_submit' ? nodes.length - 1 : action.type === 'jump_page' ? nodes.findIndex((node) => node.id === action.targetId) : -1;
      return from >= 0 && to >= 0 ? [{ key: rule.id + action.id, from, to }] : [];
    });
  });
  const accent = cycle ? colors.paused : colors.sapphire;
  return <Svg width="100%" height={nodes.length * 82} viewBox={`0 0 310 ${nodes.length * 82}`} accessibilityLabel="步骤流转">
    <Defs>
      <Marker id="normal-arrow" markerWidth={8} markerHeight={8} refX={7} refY={4} orient="auto"><Polygon points="0,0 8,4 0,8" fill="#D5D9E2" /></Marker>
      <Marker id="branch-arrow" markerWidth={8} markerHeight={8} refX={7} refY={4} orient="auto"><Polygon points="0,0 8,4 0,8" fill={accent} /></Marker>
    </Defs>
    {nodes.slice(1).map((node, index) => <Path key={node.id} d={`M125 ${y(index) + 26} V${y(index + 1) - 28}`} stroke="#D5D9E2" strokeWidth={2} markerEnd="url(#normal-arrow)" />)}
    {edges.map(({ key, from, to }, i) => {
      const gutter = 232 + (i % 4) * 20;
      return <Path key={key} d={`M205 ${y(from) - 8} C${gutter} ${y(from) - 36}, ${gutter} ${y(to) + 30}, 207 ${y(to) + 8}`}
        fill="none" stroke={accent} strokeWidth={2} markerEnd="url(#branch-arrow)" />;
    })}
    {nodes.map(({ id, label }, index) => <G key={id} onPress={() => { void haptics.selection(); onSelect(id); }} accessibilityLabel={label}>
      <Rect x={45} y={y(index) - 26} width={160} height={52} rx={12} fill={selected === id ? '#F5F7FB' : colors.surface} stroke={selected === id ? colors.sapphire : '#D5D9E2'} strokeWidth={selected === id ? 2 : 1.5} />
      <SvgText x={125} y={y(index) + 5} textAnchor="middle" fill={colors.ink} fontSize={13}>{label}</SvgText>
    </G>)}
  </Svg>;
}

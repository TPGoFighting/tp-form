import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowDown, ArrowUp, ChevronDown, Minus, Plus, Trash2 } from 'lucide-react-native';
import {
  buildFormulaBlocks, evaluatePreview, formulaSymbols, parseFormulaBlocks, type FormulaBlocks, type FormulaOperator,
} from '../lib/formulaBlocks';
import { haptics } from '../lib/haptics';
import type { FieldMeta, FieldValidation, FormField } from '../shared/schema';
import { useDevModeStore } from '../stores/devModeStore';
import { colors, hairlineWidth, typography } from '../theme/tokens';
import { AppModalSheet, IconCircleButton, PillButton, SegmentedControl } from './UiPrimitives';
import { Choices, Input, Toggle } from './StudioPrimitives';
import { fieldTypeLabel } from './FieldPickerSheet';

const formats = [
  ['不限', undefined],
  ['手机号', '^\\+?[0-9][0-9 ()-]{5,18}$'],
  ['邮箱', '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$'],
  ['网址', '^https?://[^\\s]+$'],
  ['纯数字', '^\\d+$'],
] as const;

const lengthPresets = [[20, '短 ≤20'], [100, '中 ≤100'], [500, '长 ≤500']] as const;
const fileGroups = [
  ['PDF', ['.pdf']], ['图片', ['image/*']], ['Word', ['.doc', '.docx']],
  ['表格', ['.xls', '.xlsx', '.csv']], ['压缩包', ['.zip', '.rar', '.7z']],
] as const;

const choice = new Set(['radio', 'checkbox', 'select']);
const textTypes = new Set(['short_text', 'long_text', 'email', 'phone', 'url']);
const contentTypes = new Set(['heading', 'paragraph', 'divider']);

type FieldPatch = (patch: Partial<FormField>) => void;
type MetaPatch = (patch: Partial<FieldMeta>) => void;

function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

function Stepper({ label, value, onChange, minimum = Number.NEGATIVE_INFINITY, maximum = Number.POSITIVE_INFINITY, step = 1, clearable }: {
  label: string; value?: number; onChange: (value: number | undefined) => void;
  minimum?: number; maximum?: number; step?: number; clearable?: boolean;
}) {
  const bump = (direction: number) => {
    const next = Math.min(maximum, Math.max(minimum, Math.round(((value ?? 0) + direction * step) * 100) / 100));
    onChange(next);
    void haptics.selection();
  };
  return (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <IconCircleButton label={`减少${label}`} onPress={() => bump(-1)} disabled={value !== undefined && value <= minimum}>
        <Minus size={17} color={colors.secondary} />
      </IconCircleButton>
      <Text style={styles.stepNumber}>{value ?? '—'}</Text>
      <IconCircleButton label={`增加${label}`} onPress={() => bump(1)} disabled={value !== undefined && value >= maximum}>
        <Plus size={17} color={colors.ink} />
      </IconCircleButton>
      {clearable && value !== undefined && (
        <IconCircleButton label={`清除${label}`} onPress={() => onChange(undefined)}>
          <Trash2 size={16} color={colors.muted} />
        </IconCircleButton>
      )}
    </View>
  );
}

function OptionRow({ option, index, last, quota, onRename, onReorder, onRemove, onQuota }: {
  option: string; index: number; last: boolean; quota?: number; onRename: (text: string) => boolean;
  onReorder: (offset: number) => void; onRemove: () => void; onQuota: (value?: number) => void;
}) {
  const [label, setLabel] = useState(option);
  useEffect(() => setLabel(option), [option]);
  const number = index + 1;
  return (
    <View style={styles.option}>
      <View style={styles.optionRow}>
        <TextInput
          accessibilityLabel={`选项 ${number}`}
          value={label}
          onChangeText={setLabel}
          onEndEditing={() => { if (!onRename(label.trim())) setLabel(option); }}
          style={[styles.input, styles.flex]}
        />
        <IconCircleButton label={`上移选项 ${number}`} disabled={!index} onPress={() => onReorder(-1)}>
          <ArrowUp size={16} color={colors.secondary} />
        </IconCircleButton>
        <IconCircleButton label={`下移选项 ${number}`} disabled={last} onPress={() => onReorder(1)}>
          <ArrowDown size={16} color={colors.secondary} />
        </IconCircleButton>
        <IconCircleButton label={`删除选项 ${number}`} onPress={onRemove}>
          <Trash2 size={16} color={colors.danger} />
        </IconCircleButton>
      </View>
      <Stepper label="选项配额" value={quota} minimum={1} clearable onChange={onQuota} />
    </View>
  );
}

function FieldBasics({ field, patch, updateMeta }: { field: FormField; patch: FieldPatch; updateMeta: MetaPatch }) {
  const options = field.options ?? [];

  function replaceOption(index: number, name?: string) {
    const old = options[index];
    if (name === old || (name !== undefined && (!name || options.includes(name)))) return false;
    const next = [...options];
    if (name === undefined) next.splice(index, 1);
    else next[index] = name;
    const moveKey = (source?: Record<string, number>) => {
      if (!source || !Object.hasOwn(source, old)) return source;
      const { [old]: value, ...rest } = source;
      return name === undefined ? rest : { ...rest, [name]: value };
    };
    patch({
      options: next,
      meta: { ...field.meta, optionQuotas: moveKey(field.meta?.optionQuotas), optionScores: moveKey(field.meta?.optionScores) },
    });
    return true;
  }

  return (
    <>
      <Input label="题目标题" value={field.label} onChangeText={(label) => patch({ label })} />
      {!contentTypes.has(field.type) && <>
        <Input label="占位提示" value={field.placeholder ?? ''} onChangeText={(placeholder) => patch({ placeholder })} />
        <Toggle label="必填" value={field.required} onChange={(required) => patch({ required })} />
      </>}
      <Choices label="宽度" options={[['full', '通栏'], ['half', '半宽']]} value={field.width} onChange={(width) => patch({ width })} />
      {choice.has(field.type) && <>
        <Label>选项</Label>
        {options.map((option, index) => (
          <OptionRow
            key={index}
            option={option}
            index={index}
            last={index === options.length - 1}
            quota={field.meta?.optionQuotas?.[option]}
            onRename={(value) => replaceOption(index, value)}
            onRemove={() => { replaceOption(index); }}
            onQuota={(value) => {
              const quotas = { ...field.meta?.optionQuotas };
              if (value === undefined) delete quotas[option];
              updateMeta({ optionQuotas: value === undefined ? quotas : { ...quotas, [option]: value } });
            }}
            onReorder={(offset) => {
              const next = [...options];
              [next[index], next[index + offset]] = [next[index + offset], next[index]];
              patch({ options: next });
            }}
          />
        ))}
        <PillButton label="添加选项" onPress={() => {
          let number = options.length + 1;
          while (options.includes(`选项 ${number}`)) number += 1;
          patch({ options: [...options, `选项 ${number}`] });
        }} />
        <Toggle label="允许其他" value={Boolean(field.meta?.allowOther)} onChange={(allowOther) => updateMeta({ allowOther })} />
      </>}
    </>
  );
}

function Calculation({ field, allFields, updateMeta }: { field: FormField; allFields: FormField[]; updateMeta: MetaPatch }) {
  const sources = allFields.filter((item) => item.id !== field.id && ['number', 'radio', 'select'].includes(item.type));
  const choices = sources.map((source) => [source.id, source.label] as const);
  const persisted = field.meta?.calcFormula;
  const parsed = parseFormulaBlocks(persisted);
  const [local, setLocal] = useState<FormulaBlocks | null>(null);
  const blocks = local ?? parsed;
  const base = (): FormulaBlocks => ({
    leftFieldId: sources[0]?.id ?? '', op: '*', rightType: 'constant', rightConstant: '1',
  });
  const update = (next: FormulaBlocks) => {
    setLocal(next);
    const formula = buildFormulaBlocks(next);
    if (formula && formula !== persisted) updateMeta({ calcFormula: formula });
  };
  useEffect(() => { setLocal(null); }, [persisted]);

  const preview = blocks && evaluatePreview(blocks);
  return (
    <View style={styles.calculation}>
      <Toggle label="自动计算" value={Boolean(persisted || local)} onChange={(enabled) => {
        if (enabled) {
          const defaults = base();
          setLocal(defaults);
          if (defaults.leftFieldId) update(defaults);
        } else {
          setLocal(null);
          updateMeta({ calcFormula: undefined });
        }
      }} />
      {(persisted || local) && !blocks && (
        <PillButton label="改用积木" disabled={!sources.length} onPress={() => update(base())} />
      )}
      {blocks && <>
        {choices.length ? <Choices label="来源字段" options={choices} value={blocks.leftFieldId} onChange={(leftFieldId) => update({ ...blocks, leftFieldId })} />
          : <Text style={typography.secondary}>添加数字题或单选题作为来源</Text>}
        <Choices label="运算" options={Object.entries(formulaSymbols) as [FormulaOperator, string][]}
          value={blocks.op} onChange={(op) => update({ ...blocks, op })} />
        <Choices label="运算对象" options={[['constant', '固定值'], ['field', '另一字段']]} value={blocks.rightType}
          onChange={(rightType) => update(rightType === 'constant'
            ? { leftFieldId: blocks.leftFieldId, op: blocks.op, rightType, rightConstant: '1' }
            : { leftFieldId: blocks.leftFieldId, op: blocks.op, rightType, rightFieldId: sources.find((source) => source.id !== blocks.leftFieldId)?.id ?? blocks.leftFieldId })} />
        {blocks.rightType === 'constant' ? (
          <Input label="固定值" value={blocks.rightConstant} inputMode="decimal" onChangeText={(rightConstant) => update({ ...blocks, rightConstant })} />
        ) : (
          <Choices label="选择字段" options={choices} value={blocks.rightFieldId} onChange={(rightFieldId) => update({ ...blocks, rightFieldId })} />
        )}
        {preview && <Text accessibilityLiveRegion="polite" style={styles.preview}>{preview.text}</Text>}
      </>}
    </View>
  );
}

function FieldRules({ field, allFields, updateMeta, updateValidation, devMode }: {
  field: FormField; allFields: FormField[]; updateMeta: MetaPatch;
  updateValidation: (patch: Partial<FieldValidation>) => void; devMode: boolean;
}) {
  const [advanced, setAdvanced] = useState(false);
  const [customLength, setCustomLength] = useState(false);
  const validation = field.validation ?? {};
  const meta = field.meta ?? {};
  const presetLength = lengthPresets.find(([max]) => validation.maxLength === max)?.[0];
  const lengthValue = customLength || validation.minLength !== undefined || (validation.maxLength !== undefined && !presetLength) ? 'custom' : presetLength;
  const types = new Set((meta.acceptedTypes ?? '').split(',').map((type) => type.trim()).filter(Boolean));

  return (
    <>
      {textTypes.has(field.type) && <>
        <Choices
          label="格式" options={formats.map(([name]) => [name, name] as const)}
          value={formats.find(([, pattern]) => pattern === validation.pattern)?.[0]}
          onChange={(label) => updateValidation({ pattern: formats.find(([name]) => name === label)?.[1] })}
        />
        <Choices<number | 'custom'>
          label="字数" options={[...lengthPresets, ['custom', '自定义']]} value={lengthValue}
          onChange={(max) => {
            setCustomLength(max === 'custom');
            if (max !== 'custom') updateValidation({ maxLength: max, minLength: Math.min(validation.minLength ?? 0, max) || undefined });
          }}
        />
        {lengthValue === 'custom' && <>
          <Stepper label="最少字数" value={validation.minLength} minimum={0} maximum={validation.maxLength} clearable onChange={(minLength) => updateValidation({ minLength })} />
          <Stepper label="最多字数" value={validation.maxLength} minimum={validation.minLength ?? 1} clearable onChange={(maxLength) => updateValidation({ maxLength })} />
        </>}
        <Input label="报错提示" value={validation.message ?? ''} onChangeText={(message) => updateValidation({ message })} />
      </>}
      {field.type === 'number' && <>
        <Stepper label="最小值" value={validation.min} maximum={validation.max} clearable onChange={(min) => updateValidation({ min })} />
        <Stepper label="最大值" value={validation.max} minimum={validation.min} clearable onChange={(max) => updateValidation({ max })} />
      </>}
      {(field.type === 'number' || field.type === 'payment' || Boolean(meta.calcFormula)) && (
        <Calculation field={field} allFields={allFields} updateMeta={updateMeta} />
      )}
      {field.type === 'checkbox' && <>
        <Stepper label="最少选择" value={validation.minSelected} minimum={0} maximum={validation.maxSelected ?? field.options?.length} clearable
          onChange={(minSelected) => updateValidation({ minSelected })} />
        <Stepper label="最多选择" value={validation.maxSelected} minimum={validation.minSelected ?? 1} maximum={field.options?.length || 1} clearable
          onChange={(maxSelected) => updateValidation({ maxSelected })} />
      </>}
      {field.type === 'file' && <>
        <Label>附件类型</Label>
        <View style={styles.row}>
          {fileGroups.map(([label, tokens]) => {
            const checked = tokens.every((token) => types.has(token));
            return <PillButton key={label} label={label} tone={checked ? 'selected' : 'neutral'}
              accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => {
                tokens.forEach((token) => { if (checked) types.delete(token); else types.add(token); });
                void haptics.selection();
                updateMeta({ acceptedTypes: [...types].join(',') || undefined });
              }} />;
          })}
        </View>
        <Choices label="文件大小" options={[[5, '5 MB'], [10, '10 MB']]} value={Math.min(meta.maxFileSizeMB ?? 5, 10)}
          onChange={(maxFileSizeMB) => updateMeta({ maxFileSizeMB })} />
        <Toggle label="允许多个附件" value={Boolean(meta.multiple)} onChange={(multiple) => updateMeta({ multiple })} />
      </>}
      {field.type === 'rating' && <Stepper label="最高分" value={meta.maxRating ?? 5} minimum={2} maximum={10}
        onChange={(maxRating) => updateMeta({ maxRating })} />}
      {field.type === 'nps' && <View style={styles.stepper}><Label>评分范围</Label><Text style={styles.rangeReadout}>0–10</Text></View>}
      {field.type === 'payment' && <>
        <Stepper label="价格" value={meta.price ?? 0} minimum={0} onChange={(price) => updateMeta({ price })} />
        <Choices label="货币" options={[['CNY', '人民币'], ['USD', '美元'], ['EUR', '欧元']]} value={meta.currency ?? 'CNY'}
          onChange={(currency) => updateMeta({ currency })} />
      </>}
      {field.type === 'consent' && <Input label="同意条款" multiline value={meta.consentText ?? ''}
        onChangeText={(consentText) => updateMeta({ consentText })} />}
      {devMode && <>
        <PillButton label="高级（开发者）" accessibilityState={{ expanded: advanced }} onPress={() => setAdvanced(!advanced)}
          icon={<ChevronDown size={16} color={colors.secondary} />} />
        {advanced && <>
          <Input label="公式" autoCapitalize="none" value={meta.calcFormula ?? ''} onChangeText={(calcFormula) => updateMeta({ calcFormula: calcFormula || undefined })} />
          <Input label="正则表达式" autoCapitalize="none" value={validation.pattern ?? ''} onChangeText={(pattern) => updateValidation({ pattern: pattern || undefined })} />
          <Input label="URL 预填键" autoCapitalize="none" value={meta.prefillKey ?? ''} onChangeText={(prefillKey) => updateMeta({ prefillKey: prefillKey || undefined })} />
        </>}
      </>}
    </>
  );
}

export function InspectorSheet({ visible, field, allFields, onClose, onChange }: {
  visible: boolean; field: FormField | null; allFields: FormField[]; onClose: () => void; onChange: (field: FormField) => void;
}) {
  const [tab, setTab] = useState<'basics' | 'rules'>('basics');
  const devMode = useDevModeStore((state) => state.devMode);
  useEffect(() => { if (visible) setTab('basics'); }, [visible, field?.id]);

  const patch: FieldPatch = (changes) => { if (field) onChange({ ...field, ...changes }); };
  const updateMeta: MetaPatch = (changes) => patch({ meta: { ...field?.meta, ...changes } });

  return (
    <AppModalSheet visible={visible && Boolean(field) && (devMode || field?.type !== 'hidden')} onClose={onClose} title={field ? fieldTypeLabel(field.type) : '题目属性'}>
      {field && <>
        <SegmentedControl value={tab} options={[[ 'basics', '基础'], ['rules', '规则']]}
          onChange={(key) => { setTab(key); void haptics.selection(); }} />
        {tab === 'basics'
          ? <FieldBasics key={field.id} field={field} patch={patch} updateMeta={updateMeta} />
          : <FieldRules key={field.id} field={field} allFields={allFields} updateMeta={updateMeta} devMode={devMode}
            updateValidation={(validation) => patch({ validation: { ...field.validation, ...validation } })} />}
      </>}
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { ...typography.body, fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  input: { minHeight: 44, paddingVertical: 9, paddingHorizontal: 12, color: colors.ink, fontSize: 15, backgroundColor: colors.surfaceSubtle, borderRadius: 12, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.iceBorder, includeFontPadding: false },
  option: { backgroundColor: '#F4F5F7', borderWidth: hairlineWidth, borderColor: 'rgba(17,19,24,0.06)', padding: 8, gap: 6, borderRadius: 15, borderCurve: 'continuous' },
  optionRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44 },
  stepLabel: { ...typography.body, flex: 1, flexShrink: 1 },
  stepNumber: { ...typography.body, ...typography.numbers, fontWeight: '600', minWidth: 30, textAlign: 'center', flexShrink: 1, includeFontPadding: false },
  calculation: { gap: 9, padding: 12, backgroundColor: '#F4F5F7', borderWidth: hairlineWidth, borderColor: 'rgba(17,19,24,0.06)', borderRadius: 16, borderCurve: 'continuous' },
  preview: { fontVariant: ['tabular-nums'], color: colors.sapphire, fontSize: 19, fontWeight: '700', padding: 6, textAlign: 'center', includeFontPadding: false },
  rangeReadout: { fontVariant: ['tabular-nums'], color: colors.ink, fontSize: 16, fontWeight: '700', paddingHorizontal: 6, includeFontPadding: false },
});

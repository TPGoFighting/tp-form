import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Check, ChevronDown } from 'lucide-react-native';
import type { Dispatch, SetStateAction } from 'react';
import { Linking, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { SignaturePad } from '@/components/SignaturePad';
import { Input, makeId, report, ui } from '@/components/StudioPrimitives';
import { AppModalSheet, PillButton, PressScale } from '@/components/UiPrimitives';
import { api, apiAssetUrl } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { formatFieldValueForPiping } from '@/shared/piping';
import type { FormField, FormSchema, PublicFormPayload, UploadedFileRef } from '@/shared/schema';
import { colors, motion } from '@/theme/tokens';

export type Answers = Record<string, unknown>;
export const STRUCTURE_TYPES = new Set(['heading', 'paragraph', 'divider']);

export function isRecord(value: unknown): value is Answers {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function validDate(text: string) {
  try { return /^\d{4}-\d{2}-\d{2}$/.test(text) && new Date(text).toISOString().slice(0, 10) === text; }
  catch { return false; }
}

export function validateField(field: FormField, value: unknown, required: boolean) {
  const rules = field.validation;
  const missing = value === undefined || value === null || (typeof value === 'string' && !value.trim())
    || (Array.isArray(value) && !value.length) || (field.type === 'consent' && isRecord(value) && value.accepted !== true);
  const invalid = (message: string) => rules?.message || `「${field.label}」${message}`;
  if (missing) return required || (field.type === 'checkbox' && (rules?.minSelected ?? 0) > 0) ? invalid('为必填项') : '';
  const text = typeof value === 'string' ? value : '';
  switch (field.type) {
    case 'date': return validDate(text) ? '' : invalid('请输入有效日期');
    case 'time': return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text) ? '' : invalid('请输入有效时间');
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? '' : invalid('请输入有效邮箱');
    case 'phone': return /^[\d+\- ]{7,20}$/.test(text) && /\d/.test(text) && (!/^1\d{10}$/.test(text) || /^1[3-9]\d{9}$/.test(text)) ? '' : invalid('请输入有效电话号码');
    case 'url':
      try { if (['http:', 'https:'].includes(new URL(text).protocol)) return ''; } catch {}
      return invalid('请输入有效链接');
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) && value >= (rules?.min ?? -Infinity) && value <= (rules?.max ?? Infinity) ? '' : invalid('请输入符合范围的数字');
    case 'short_text': case 'long_text':
      if (text.length < (rules?.minLength ?? 0) || text.length > (rules?.maxLength ?? Infinity)) return invalid('字数不符合要求');
      if (text && rules?.pattern && rules.pattern.length <= 200) {
        const syntax = rules.pattern.replace(/\\.|\[(?:\\.|[^\\\]])*\]/g, '_');
        if (!/([+*?]|\{\d+,\d*\})\)?(?:[+*?]|\{\d+,\d*\})/.test(syntax)) {
          try {
            if (!new RegExp(rules.pattern).test(text)) return invalid('格式不符合要求');
          } catch {}
        }
      }
      return '';
    case 'checkbox':
      return Array.isArray(value) && value.length >= (rules?.minSelected ?? 0) && value.length <= (rules?.maxSelected ?? Infinity)
        && value.every((item) => typeof item === 'string' && (field.meta?.allowOther || field.options?.includes(item))) ? '' : invalid('请选择符合要求的选项');
    case 'radio': case 'select':
      return text && (field.meta?.allowOther || field.options?.includes(text)) ? '' : invalid('请选择有效选项');
    case 'rating': case 'nps':
      return Number.isInteger(value) && Number(value) >= (field.type === 'nps' ? 0 : 1)
        && Number(value) <= (field.type === 'nps' ? 10 : field.meta?.maxRating ?? 5) ? '' : invalid('评分超出范围');
    case 'payment':
      return isRecord(value) && typeof value.intentId === 'string' ? '' : invalid('请完成支付步骤');
    default: return '';
  }
}

export function normalizedInputs(schema: FormSchema, answers: Answers) {
  const values = { ...answers };
  for (const page of schema.pages) {
    for (const field of page.fields) {
      const value = values[field.id];
      if (field.type === 'number' && typeof value === 'string' && value.trim()) {
        const number = Number(value.replace(',', '.'));
        if (Number.isFinite(number)) values[field.id] = number;
      }
    }
  }
  return values;
}

export function splitCards(fields: FormField[]) {
  const groups: FormField[][] = [];
  let pending: FormField[] = [];
  for (const field of fields) {
    pending.push(field);
    if (!STRUCTURE_TYPES.has(field.type)) {
      groups.push(pending);
      pending = [];
    }
  }
  if (pending.length) {
    if (groups.length) groups[groups.length - 1].push(...pending);
    else groups.push(pending);
  }
  return groups;
}

export function optionFull(payload: PublicFormPayload | undefined, field: FormField, option: string) {
  const quota = field.meta?.optionQuotas?.[option];
  return typeof quota === 'number' && quota > 0 && (payload?.optionCounts[field.id]?.[option] ?? 0) >= quota;
}

export interface PublicFieldTheme {
  surface: string;
  textColor: string;
  accent: string;
  borderRadius: number;
  bodyStyle: StyleProp<TextStyle>;
  questionStyle: StyleProp<TextStyle>;
}

function TactileOptionRow({
  label,
  kind,
  selected,
  disabled,
  isDark,
  accent,
  bodyStyle,
  onPress,
}: {
  label: string;
  kind: 'radio' | 'checkbox';
  selected: boolean;
  disabled?: boolean;
  isDark: boolean;
  accent: string;
  bodyStyle: StyleProp<TextStyle>;
  onPress: () => void;
}) {
  const fillColor = isDark ? accent : colors.obsidian;
  return (
    <PressScale
      activeScale={motion.cardPressScale}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected, selected, disabled }}
      disabled={disabled}
      onPress={() => {
        void haptics.selection();
        onPress();
      }}
      style={[
        styles.optionRow,
        isDark ? styles.optionRowDark : styles.optionRowLight,
        selected && (isDark ? styles.optionRowDarkSelected : styles.optionRowLightSelected),
      ]}
    >
      <View
        style={[
          kind === 'radio' ? styles.radioIndicator : styles.checkIndicator,
          selected
            ? { backgroundColor: fillColor, borderColor: fillColor }
            : { borderColor: isDark ? 'rgba(255,255,255,0.34)' : '#B8BFC9' },
        ]}
      >
        {selected && (kind === 'radio'
          ? <View style={styles.radioDot} />
          : <Check size={10.5} color={colors.surface} strokeWidth={2.6} />)}
      </View>
      <Text style={[bodyStyle, styles.optionText, selected && styles.optionTextSelected]}>{label}</Text>
    </PressScale>
  );
}

interface PublicFieldControlProps {
  field: FormField;
  formId: string;
  schema: FormSchema;
  payload: PublicFormPayload | undefined;
  answers: Answers;
  values: Answers;
  computedValue: unknown;
  preview: boolean;
  uploadingFieldId: string | undefined;
  onUploadingChange: (fieldId: string | undefined) => void;
  pickerFieldId: string | undefined;
  onOpenPicker: (field: FormField) => void;
  other: Record<string, string>;
  onOtherChange: Dispatch<SetStateAction<Record<string, string>>>;
  onWrite: (field: FormField, value: unknown) => void;
  pipe: (text: string) => string;
  theme: PublicFieldTheme;
}

const KEYBOARD_TYPES = {
  email: 'email-address',
  phone: 'phone-pad',
  url: 'url',
  number: 'decimal-pad',
  date: 'numbers-and-punctuation',
  time: 'numbers-and-punctuation',
} as const;

export function PublicFieldControl({
  field, formId, schema, payload, answers, values, computedValue, preview,
  uploadingFieldId, onUploadingChange, pickerFieldId, onOpenPicker,
  other, onOtherChange, onWrite, pipe, theme,
}: PublicFieldControlProps) {
  const value = values[field.id];
  const surfaceUpper = theme.surface.toUpperCase();
  const isDark = surfaceUpper === colors.obsidian || surfaceUpper === colors.legacyObsidian || surfaceUpper === colors.legacyObsidianPressed;
  const inputBoxStyle = isDark
    ? { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.16)', borderRadius: theme.borderRadius }
    : { borderRadius: theme.borderRadius };
  const inputStyle = { ...inputBoxStyle, color: theme.textColor };

  const upload = async (photos: boolean) => {
    if (uploadingFieldId) return;
    onUploadingChange(field.id);
    try {
      const types = field.meta?.acceptedTypes?.split(',').map((type) => type.trim()).filter(Boolean);
      const mimeTypes = types?.filter((type) => !type.startsWith('.')) ?? [];
      const result = photos
        ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: field.meta?.multiple === true })
        : await DocumentPicker.getDocumentAsync({ type: mimeTypes.length && mimeTypes.length === types?.length ? mimeTypes : '*/*', multiple: field.meta?.multiple === true, copyToCacheDirectory: true });
      if (result.canceled) return;
      const assets = result.assets.map((asset) => ({
        uri: asset.uri, name: ('name' in asset ? asset.name : asset.fileName) || '图片.jpg',
        size: ('fileSize' in asset ? asset.fileSize : 'size' in asset ? asset.size : 0) ?? 0,
        mimeType: asset.mimeType,
      }));
      const size = Math.min(field.meta?.maxFileSizeMB ?? 10, 10);
      for (const asset of assets) {
        if (asset.size > size * 1024 * 1024) throw new Error(`文件大小不能超过 ${size} MB`);
        if (types?.length && !types.some((type) => type === '*/*' || (type.startsWith('.') ? asset.name.toLowerCase().endsWith(type.toLowerCase())
          : type.endsWith('/*') ? asset.mimeType?.startsWith(type.slice(0, -1)) : type === asset.mimeType))) throw new Error('文件格式不符合要求');
      }
      const refs: UploadedFileRef[] = [];
      for (const asset of assets) {
        const local = { name: asset.name, size: asset.size, type: asset.mimeType ?? 'application/octet-stream' };
        if (preview) refs.push(local);
        else if (schema.security?.e2eeEnabled) {
          if (!globalThis.crypto?.subtle) throw new Error('请在浏览器版上传加密附件');
          const response = await fetch(asset.uri);
          if (!response.ok) throw new Error('无法读取文件');
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.length > 1_048_576) throw new Error('加密附件大小不能超过 1 MB');
          refs.push({ ...local, size: bytes.length, dataUrl: `data:${local.type};base64,${base64(bytes)}` });
        } else refs.push(await api.uploadFile(schema.id, asset));
      }
      const previous = values[field.id];
      onWrite(field, field.meta?.multiple ? [...(Array.isArray(previous) ? previous : previous ? [previous] : []), ...refs] : refs[0]);
    } catch (error) { report(error); } finally { onUploadingChange(undefined); }
  };

  if (field.meta?.calcFormula) {
    return <Text style={[ui.input, inputStyle, styles.tabular, { color: theme.accent }]}>{formatFieldValueForPiping(value) || '—'}</Text>;
  }

  switch (field.type) {
    case 'short_text': case 'long_text': case 'email': case 'phone': case 'url': case 'number': case 'date': case 'time': {
      const displayValue = computedValue ?? answers[field.id];
      return <Input style={inputStyle} accessibilityLabel={pipe(field.label)} value={typeof displayValue === 'string' || typeof displayValue === 'number' ? String(displayValue) : ''}
        placeholder={pipe(field.placeholder ?? (field.type === 'date' ? 'YYYY-MM-DD' : field.type === 'time' ? 'HH:mm' : ''))}
        multiline={field.type === 'long_text'} autoCapitalize={['email', 'url'].includes(field.type) ? 'none' : 'sentences'} maxLength={field.validation?.maxLength}
        keyboardType={KEYBOARD_TYPES[field.type as keyof typeof KEYBOARD_TYPES] ?? 'default'} onChangeText={(text) => onWrite(field, text)} />;
    }
    case 'select': {
      const selected = typeof value === 'string' && value.length > 0;
      const label = pipe(selected ? value : field.placeholder || '选择选项');
      const labelColor = selected ? theme.textColor : colors.muted;
      return <PressScale style={[ui.input, ui.dropdown, inputBoxStyle]} accessibilityLabel={`${pipe(field.label)} · ${label}`}
        accessibilityState={{ expanded: pickerFieldId === field.id }} onPress={() => { void haptics.selection(); onOpenPicker(field); }}>
        <Text numberOfLines={1} style={[theme.bodyStyle, styles.selectLabel, { color: labelColor }]}>{label}</Text>
        <ChevronDown size={17} color={labelColor} />
      </PressScale>;
    }
    case 'radio': case 'checkbox': {
      const options = field.options ?? [];
      const checkbox = field.type === 'checkbox';
      const selected = checkbox ? (Array.isArray(value) ? value : []) : typeof value === 'string' ? [value] : [];
      const customValue = selected.find((item) => typeof item === 'string' && !options.includes(item));
      const otherActive = Object.hasOwn(other, field.id) || typeof customValue === 'string';
      const changeOther = (text: string) => {
        onOtherChange((old) => ({ ...old, [field.id]: text }));
        onWrite(field, checkbox ? [...selected.filter((item) => options.includes(item)), ...(text.trim() ? [text] : [])] : text);
      };
      return <View style={styles.stack}>
        {options.map((option) => {
          const chosen = selected.includes(option);
          return (
            <TactileOptionRow
              key={option}
              label={pipe(option)}
              kind={checkbox ? 'checkbox' : 'radio'}
              selected={chosen}
              disabled={!chosen && optionFull(payload, field, option)}
              isDark={isDark}
              accent={theme.accent}
              bodyStyle={theme.bodyStyle}
              onPress={() => {
                if (checkbox) onWrite(field, chosen ? selected.filter((item) => item !== option) : [...selected, option]);
                else {
                  onOtherChange((current) => { const copy = { ...current }; delete copy[field.id]; return copy; });
                  onWrite(field, option);
                }
              }}
            />
          );
        })}
        {field.meta?.allowOther && <>
          <TactileOptionRow
            label="其他"
            kind={checkbox ? 'checkbox' : 'radio'}
            selected={otherActive}
            isDark={isDark}
            accent={theme.accent}
            bodyStyle={theme.bodyStyle}
            onPress={() => {
              if (otherActive) {
                onOtherChange((current) => { const copy = { ...current }; delete copy[field.id]; return copy; });
                onWrite(field, checkbox ? selected.filter((item) => options.includes(item)) : '');
              } else changeOther('');
            }}
          />
          {otherActive && <Input style={inputStyle} accessibilityLabel="其他选项" placeholder="其他" value={other[field.id] ?? customValue ?? ''} onChangeText={changeOther} />}
        </>}
      </View>;
    }
    case 'rating': case 'nps':
      return <View style={ui.wrap}>{Array.from({ length: field.type === 'nps' ? 11 : field.meta?.maxRating ?? 5 }, (_, i) => {
        const score = field.type === 'nps' ? i : i + 1;
        const active = score === Number(value);
        return <PillButton key={score} label={field.type === 'nps' ? String(score) : score <= Number(value) ? '★' : '☆'}
          accessibilityLabel={field.type === 'nps' ? `${score} 分` : `${score} 星`} selected={active} tone={active ? 'selected' : 'neutral'}
          onPress={() => { void haptics.selection(); onWrite(field, score); }} />;
      })}</View>;
    case 'file': {
      const files = (Array.isArray(value) ? value : value ? [value] : []) as UploadedFileRef[];
      const types = field.meta?.acceptedTypes ?? '';
      return <View style={styles.stack}>
        {files.map((file, i) => <View key={file.id ?? i} style={ui.row}><Text style={[theme.bodyStyle, ui.fill]} numberOfLines={1}>{file.name}</Text>
          <PillButton label="移除" onPress={() => onWrite(field, field.meta?.multiple ? files.filter((_, index) => index !== i) : undefined)} /></View>)}
        <View style={ui.wrap}>
          <PillButton label={uploadingFieldId === field.id ? '上传中…' : '选择文件'} disabled={Boolean(uploadingFieldId)} onPress={() => void upload(false)} />
          {(!types || /image\//i.test(types)) && <PillButton label="选择照片" disabled={Boolean(uploadingFieldId)} onPress={() => void upload(true)} />}
        </View>
      </View>;
    }
    case 'signature':
      return <SignaturePad value={typeof value === 'string' ? value : null} onChange={(signature) => onWrite(field, signature)} />;
    case 'consent': {
      const accepted = isRecord(value) && value.accepted === true;
      const label = pipe(field.meta?.consentText || '同意隐私政策');
      return (
        <TactileOptionRow
          label={label}
          kind="checkbox"
          selected={accepted}
          isDark={isDark}
          accent={theme.accent}
          bodyStyle={theme.bodyStyle}
          onPress={() => onWrite(field, { accepted: !accepted, timestamp: !accepted ? new Date().toISOString() : undefined, policyVersion: field.meta?.policyVersion })}
        />
      );
    }
    case 'payment': {
      const amount = Number((field.meta?.amountFieldId ? values[field.meta.amountFieldId] : field.meta?.price) ?? 0);
      const display = Number.isFinite(amount) ? Math.max(0, amount).toFixed(2) : '—';
      const currency = field.meta?.currency ?? schema.integrations?.stripe?.currency ?? 'CNY';
      const canTest = field.meta?.demoMode || (schema.integrations?.stripe?.enabled && schema.integrations.stripe.mode === 'test');
      const paid = isRecord(value) && value.amount === display && typeof value.intentId === 'string';
      return <View style={[styles.paymentBox, isDark && styles.paymentBoxDark]}>
        {!!field.meta?.productName && <Text style={theme.bodyStyle}>{pipe(field.meta.productName)}</Text>}
        <Text style={[theme.questionStyle, styles.tabular]}>{currency} {display}</Text>
        {canTest || preview
          ? <PillButton label={paid ? '已确认' : '确认金额'} tone="primary" disabled={paid || display === '—'} onPress={() => { void haptics.selection(); onWrite(field, { intentId: makeId('pi_demo'), amount: display, currency }); }} />
          : <PillButton label="打开付款页面" onPress={() => void Linking.openURL(apiAssetUrl('/f/' + encodeURIComponent(formId))).catch(report)} />}
      </View>;
    }
    default: return null;
  }
}

export function PublicSelectSheet({ picker, payload, value, pipe, onSelect, onClose }: {
  picker: FormField | undefined;
  payload: PublicFormPayload | undefined;
  value: unknown;
  pipe: (text: string) => string;
  onSelect: (field: FormField, option: string) => void;
  onClose: () => void;
}) {
  return <AppModalSheet visible={Boolean(picker)} title={picker && pipe(picker.label)} onClose={onClose}>
    {picker && <View style={styles.stack}>{(picker.options ?? []).map((option) => (
      <TactileOptionRow
        key={option}
        label={pipe(option)}
        kind="radio"
        selected={value === option}
        disabled={value !== option && optionFull(payload, picker, option)}
        isDark={false}
        accent={colors.obsidian}
        bodyStyle={ui.body}
        onPress={() => { onSelect(picker, option); onClose(); }}
      />
    ))}</View>}
  </AppModalSheet>;
}

const styles = StyleSheet.create({
  stack: { gap: 6 },
  tabular: { fontVariant: ['tabular-nums'] },
  selectLabel: { flexShrink: 1, includeFontPadding: false },
  optionRow: {
    width: '100%',
    minHeight: 38,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 9,
  },
  optionRowLight: {
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.iceBorder,
  },
  optionRowLightSelected: {
    backgroundColor: colors.surface,
    borderWidth: 1.25,
    borderColor: colors.obsidian,
  },
  optionRowDark: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  optionRowDarkSelected: {
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1.25,
    borderColor: colors.surface,
  },
  radioIndicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 2.75,
    backgroundColor: colors.surface,
  },
  checkIndicator: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderCurve: 'continuous',
    borderWidth: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionText: { flex: 1, flexShrink: 1 },
  optionTextSelected: { fontWeight: '600' },
  paymentBox: {
    padding: 14,
    borderRadius: 12,
    borderCurve: 'continuous',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  paymentBoxDark: {
    borderColor: 'rgba(255,255,255,0.16)',
  },
});

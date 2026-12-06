import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  AlignLeft, CalendarDays, CircleDot, ClipboardCheck, Clock3, CreditCard, EyeOff, Heading, Link2, List,
  ListChecks, Mail, Minus, Paperclip, PenLine, Phone, Star, TextCursorInput, TrendingUp, Type, Hash,
} from 'lucide-react-native';
import type { FieldType, FormField } from '../shared/schema';
import { haptics } from '../lib/haptics';
import { useDevModeStore } from '../stores/devModeStore';
import { colors, hairlineWidth, typography } from '../theme/tokens';
import { makeId } from './StudioPrimitives';
import { AppModalSheet, PressScale } from './UiPrimitives';

const items = {
  short_text: ['单行文本', TextCursorInput],
  long_text: ['多行文本', AlignLeft],
  email: ['邮箱', Mail],
  phone: ['手机号', Phone],
  url: ['网址', Link2],
  number: ['数字', Hash],
  radio: ['单选', CircleDot],
  checkbox: ['多选', ListChecks],
  select: ['下拉选择', List],
  rating: ['评分', Star],
  nps: ['NPS', TrendingUp],
  date: ['日期', CalendarDays],
  time: ['时间', Clock3],
  file: ['附件', Paperclip],
  signature: ['手写签名', PenLine],
  heading: ['标题', Heading],
  paragraph: ['段落', Type],
  divider: ['分隔线', Minus],
  payment: ['收款', CreditCard],
  consent: ['同意确认', ClipboardCheck],
  hidden: ['隐藏字段', EyeOff],
} as const;

const groups = [
  { label: '基础输入', fields: ['short_text', 'long_text', 'email', 'phone', 'url', 'number'] },
  { label: '选择评分', fields: ['radio', 'checkbox', 'select', 'rating', 'nps'] },
  { label: '日期媒体', fields: ['date', 'time', 'file', 'signature'] },
  { label: '文档结构', fields: ['heading', 'paragraph', 'divider'] },
  { label: '交易同意', fields: ['payment', 'consent'] },
] as const satisfies { label: string; fields: readonly FieldType[] }[];

export function fieldTypeLabel(type: FieldType) {
  return items[type][0];
}

export function createField(type: FieldType): FormField {
  const field: FormField = {
    id: makeId('f'),
    type,
    label: fieldTypeLabel(type),
    required: false,
    width: 'full',
  };
  if (type === 'radio' || type === 'checkbox' || type === 'select') field.options = ['选项 1', '选项 2'];
  if (type === 'rating') field.meta = { maxRating: 5 };
  if (type === 'file') field.meta = { maxFileSizeMB: 5 };
  if (type === 'payment') field.meta = { currency: 'CNY', demoMode: true };
  return field;
}

export function FieldPickerSheet({ visible, onClose, onSelect }: {
  visible: boolean; onClose: () => void; onSelect: (type: FieldType) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= 520 && fontScale <= 1.25 ? 3 : 2;
  const devMode = useDevModeStore((state) => state.devMode);
  const catalog = devMode ? [...groups, { label: '开发者', fields: ['hidden'] as const }] : groups;

  return (
    <AppModalSheet visible={visible} onClose={onClose} title="添加题型">
      {catalog.map(({ label, fields }) => (
        <View key={label} style={styles.group}>
          <Text accessibilityRole="header" style={styles.groupTitle}>{label}</Text>
          <View style={styles.grid}>
            {fields.map((type) => {
              const [name, Icon] = items[type];
              return (
                <View key={type} style={{ width: columns === 3 ? '33.33%' : '50%', padding: 3 }}>
                  <PressScale style={styles.cell} onPress={() => { void haptics.selection(); onSelect(type); onClose(); }}>
                    <View style={styles.symbol}><Icon size={14} color={colors.ink} strokeWidth={1.7} /></View>
                    <Text style={styles.label}>{name}</Text>
                  </PressScale>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </AppModalSheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: 4 },
  groupTitle: { fontSize: 11, fontWeight: '600', color: colors.muted, paddingLeft: 3, includeFontPadding: false },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: {
    flexDirection: 'row', justifyContent: 'flex-start', gap: 8, minHeight: 40, paddingHorizontal: 8,
    backgroundColor: colors.surface, borderWidth: hairlineWidth, borderColor: colors.hairline, borderRadius: 11, borderCurve: 'continuous',
  },
  symbol: { width: 24, height: 24, borderRadius: 7, borderCurve: 'continuous', backgroundColor: '#F2F3F6', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12.5, color: colors.ink, fontWeight: '500', flexShrink: 1, includeFontPadding: false },
});

import { isDarkHex } from '../../components/ui/motion.ts';
import { formatFieldValueForPiping } from '../../shared/piping.ts';
import type { FieldPlugin, RendererPluginProps } from '../registry.ts';

function ParagraphRendererView({ field, theme }: RendererPluginProps) {
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: theme.textColor, opacity: 0.85 }}>
      {field.label}
    </p>
  );
}

function Divider({ color = '#E4E4E7' }: { color?: string }) {
  return <hr className="my-2 border-0 border-t" style={{ borderColor: color }} />;
}

export const paragraphPlugin: FieldPlugin = {
  type: 'paragraph',
  label: '段落',
  category: 'basic',
  iconName: 'AlignJustify',
  defaultField: () => ({ type: 'paragraph', label: '在此输入段落正文', required: false, width: 'full' }),
  RendererView: ParagraphRendererView,
  validate: () => null,
  serializeForExport: () => '',
};

export const dividerPlugin: FieldPlugin = {
  type: 'divider',
  label: '分隔线',
  category: 'basic',
  iconName: 'Minus',
  defaultField: () => ({ type: 'divider', label: '分隔线', required: false, width: 'full' }),
  RendererView: ({ theme }) => <Divider color={isDarkHex(theme.surfaceColor) ? 'rgba(255,255,255,0.12)' : '#E4E4E7'} />,
  validate: () => null,
  serializeForExport: () => '',
};

export const hiddenPlugin: FieldPlugin = {
  type: 'hidden',
  label: '隐藏字段',
  category: 'advanced',
  iconName: 'EyeOff',
  defaultField: () => ({ type: 'hidden', label: '隐藏字段', required: false, width: 'full' }),
  RendererView: () => null,
  validate: () => null,
  serializeForExport: formatFieldValueForPiping,
};

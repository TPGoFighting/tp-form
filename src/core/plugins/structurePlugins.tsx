import { isDarkHex } from '../../components/ui/motion.ts';
import { formatFieldValueForPiping } from '../../shared/piping.ts';
import type { BuilderPluginProps, FieldPlugin, RendererPluginProps } from '../registry.ts';

function ParagraphBuilderView({ field, onUpdateField }: BuilderPluginProps) {
  return (
    <textarea
      aria-label="段落正文"
      rows={2}
      value={field.label}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onUpdateField({ label: e.target.value })}
      placeholder="在此输入段落正文..."
      className="w-full resize-y bg-transparent text-sm leading-relaxed text-[#27272A] placeholder:text-[#A1A1AA] focus:outline-none"
    />
  );
}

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

function HiddenBuilderView({ field }: BuilderPluginProps) {
  return (
    <span className="inline-flex max-w-full items-center rounded border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 font-mono text-xs text-[#3F3F46]">
      {field.meta?.prefillKey || field.label}
    </span>
  );
}

export const paragraphPlugin: FieldPlugin = {
  type: 'paragraph',
  label: '段落',
  category: 'basic',
  iconName: 'AlignJustify',
  defaultField: () => ({ type: 'paragraph', label: '在此输入段落正文', required: false, width: 'full' }),
  BuilderView: ParagraphBuilderView,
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
  BuilderView: () => <Divider />,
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
  BuilderView: HiddenBuilderView,
  RendererView: () => null,
  validate: () => null,
  serializeForExport: formatFieldValueForPiping,
};

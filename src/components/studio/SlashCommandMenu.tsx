import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Command } from 'cmdk';
import { motion } from 'framer-motion';
import { FlipVertical, Search, Sparkles } from 'lucide-react';
import { fieldRegistry } from '../../core/registry.ts';
import { useDevMode } from '../../core/stores/devModeStore.ts';
import type { FieldType } from '../../shared/schema.ts';
import { PluginIcon } from '../PluginIcon.tsx';
import { SPRING_SNAPPY } from '../ui/motion.ts';

export type SlashAction = FieldType | 'ai' | 'page-break';

export const fieldCommands = {
  short_text: { label: '单行文本', aliases: ['姓名', '昵称', '微信', '公司', 'text', 'name', 'xingming', 'danhang'] },
  long_text: { label: '多行文本', aliases: ['留言', '意见', '简介', 'textarea', 'long answer', 'duohang', 'liuyan'] },
  email: { label: '电子邮箱', aliases: ['邮箱', '邮件', 'email', 'mail', 'youxiang', 'youjian'] },
  phone: { label: '手机号', aliases: ['电话', '联系方式', 'phone', 'tel', 'mobile', 'shouji', 'dianhua'] },
  url: { label: '链接 / 网址', aliases: ['链接', '网址', '作品集', '主页', 'url', 'link', 'website', 'wangzhi', 'lianjie'] },
  number: { label: '数字 / 计算', aliases: ['数量', '金额', '数字', 'number', 'calculation', 'shuzi', 'jisuan'] },
  radio: { label: '单项选择', aliases: ['单选', '单选题', 'radio', 'single choice', 'danxuan'] },
  checkbox: { label: '多项选择', aliases: ['多选', '复选框', 'checkbox', 'multiple choice', 'duoxuan', 'fuxuan'] },
  select: { label: '下拉菜单', aliases: ['下拉', '下拉选项', 'select', 'dropdown', 'xiala'] },
  rating: { label: '星级评分', aliases: ['打分', '星级', '评分', 'rating', 'star', 'dafen', 'pingfen'] },
  nps: { label: 'NPS 推荐度', aliases: ['NPS', '0-10', '满意度', '推荐意愿', 'net promoter score', 'tuijian', 'manyidu'] },
  date: { label: '日期选择', aliases: ['日期', '生日', '日历', 'date', 'calendar', 'riqi', 'shengri'] },
  time: { label: '时间', aliases: ['时段', '预约', '钟点', 'time', 'hour', 'shijian', 'yuyue'] },
  file: { label: '附件上传', aliases: ['文件', '图片', '简历', 'PDF', 'file', 'upload', 'image', 'jianli', 'wenjian'] },
  signature: { label: '电子签名', aliases: ['签名', '签字', 'signature', 'sign', 'qianming', 'qianzi'] },
  consent: { label: 'GDPR 同意书', aliases: ['协议', '隐私', '同意', 'consent', 'privacy', 'tongyi', 'xieyi'] },
  payment: { label: '模拟收款', aliases: ['支付', '付款', '收款', '演示', 'payment', 'stripe', 'shoukuan', 'zhifu'] },
  heading: { label: '分组标题', aliases: ['标题', '章节', 'heading', 'section', 'biaoti', 'fenzu'] },
  paragraph: { label: '段落', aliases: ['说明', '正文', 'paragraph', 'rich text', 'duanluo', 'shuoming'] },
  divider: { label: '分隔线', aliases: ['分割线', '横线', 'divider', 'separator', 'fenge', 'hengxian'] },
  hidden: { label: '隐藏字段', aliases: ['隐藏', '预填', 'hidden field', 'prefill', 'yincang', 'yutian'] },
} satisfies Record<FieldType, { label: string; aliases: string[] }>;

const otherCommands = {
  ai: { label: '在此处用 AI 生成', aliases: ['生成', 'assistant', 'shengcheng'] },
  'page-break': { label: '分页符', aliases: ['分页', '新页', 'page break', 'fenye'] },
};

const groups: { title: string; entries: SlashAction[] }[] = [
  { title: 'AI 魔法', entries: ['ai'] },
  { title: '基础输入', entries: ['short_text', 'long_text', 'email', 'phone', 'url', 'number'] },
  { title: '选择与评分', entries: ['radio', 'checkbox', 'select', 'rating', 'nps'] },
  { title: '文档与结构', entries: ['paragraph', 'heading', 'divider', 'page-break', 'hidden'] },
  { title: '高级与收款', entries: ['date', 'time', 'file', 'signature', 'consent', 'payment'] },
];

export function SlashCommandMenu({ anchor, initialQuery, onClose, onDismissWithSlash, onSelect }: {
  anchor: HTMLElement;
  initialQuery: string;
  onClose: () => void;
  onDismissWithSlash?: () => void;
  onSelect: (action: SlashAction) => void;
}) {
  const devMode = useDevMode();
  const [query, setQuery] = useState(initialQuery);
  const root = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 0 });

  useLayoutEffect(() => {
    function place() {
      const rect = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const bottom = (viewport?.height ?? window.innerHeight) + (viewport?.offsetTop ?? 0);
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const width = Math.min(316, viewportWidth - 16);
      const roomBelow = bottom - rect.bottom - 14;
      const roomAbove = rect.top - top - 14;
      const above = roomBelow < 210 && roomAbove > roomBelow;
      const maxHeight = Math.max(100, Math.min(360, above ? roomAbove : roomBelow));
      const topEdge = above ? rect.top - Math.min(root.current?.offsetHeight || maxHeight, maxHeight) - 6 : rect.bottom + 6;
      setPosition({
        width, maxHeight,
        top: Math.max(top + 8, Math.min(topEdge, bottom - maxHeight - 8)),
        left: Math.max(left + 8, Math.min(rect.left, viewportWidth + left - width - 8)),
      });
    }

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) onClose();
    }

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    document.addEventListener('pointerdown', closeOutside);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('scroll', place);
      document.removeEventListener('pointerdown', closeOutside);
    };
  }, [anchor, onClose]);

  return createPortal(
    <motion.div
      ref={root}
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING_SNAPPY}
      className="tp-glass-heavy fixed z-40 overflow-hidden rounded-2xl border border-[#BFD3EE]/85 bg-white/95 text-[#121A2B] shadow-[0_20px_50px_-16px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-xl"
      style={{ top: position.top, left: position.left, width: position.width }}
    >
      <Command label="插入问题或区块" className="flex flex-col" style={{ maxHeight: position.maxHeight }}
        onKeyDownCapture={(event) => {
          if (event.nativeEvent.isComposing || (event.key !== 'Escape' && (event.key !== 'Backspace' || query !== ''))) return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
          if (event.key === 'Escape') onDismissWithSlash?.();
          anchor.focus({ preventScroll: true });
        }}>
        <div className="flex shrink-0 items-center gap-2 border-b border-[#BFD3EE]/60 px-3">
          <Search className="size-4 shrink-0 text-[#64748B]" />
          <Command.Input autoFocus value={query} onValueChange={setQuery} placeholder="搜索" aria-label="搜索问题或区块"
            className="h-11 w-full min-w-0 bg-transparent text-base text-[#121A2B] placeholder:text-[#64748B] outline-none focus-visible:outline-none sm:text-sm" />
        </div>
        <Command.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
          <Command.Empty className="p-3 text-sm text-[#64748B]">没有匹配的区块</Command.Empty>
          {groups.map(({ title, entries }) => {
            const visibleEntries = devMode ? entries : entries.filter((action) => action !== 'hidden');
            if (visibleEntries.length === 0) return null;
            return (
              <Command.Group key={title} heading={title}>
                {visibleEntries.map((action) => {
                  const isField = action !== 'page-break' && action !== 'ai';
                  const { label, aliases } = isField ? fieldCommands[action] : otherCommands[action];
                  const plugin = isField ? fieldRegistry.get(action) : undefined;
                  return (
                    <Command.Item key={action} value={action} keywords={[label, plugin?.label ?? '', title, ...aliases]}
                      onSelect={() => onSelect(action)}
                      className="group flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm text-[#121A2B] transition-colors select-none sm:min-h-8 pointer-coarse:min-h-11">
                      {action === 'ai' ? <Sparkles className="size-4 text-[#2563EB]" /> : action === 'page-break'
                        ? <FlipVertical className="size-4 text-[#475569]" /> : <PluginIcon name={plugin?.iconName ?? 'Type'} className="size-4 text-[#475569]" />}
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            );
          })}
        </Command.List>
      </Command>
    </motion.div>,
    document.body,
  );
}

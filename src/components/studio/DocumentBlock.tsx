import { useRef, type KeyboardEvent } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, Columns2, Copy, GripVertical, MoreHorizontal, Plus, Settings2, Square, Star, Trash2, X } from 'lucide-react';
import { fieldRegistry } from '../../core/registry.ts';
import { useDevMode } from '../../core/stores/devModeStore.ts';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import type { FormField } from '../../shared/schema.ts';
import { PluginIcon } from '../PluginIcon.tsx';
import { TpTooltip } from '../ui/Primitives.tsx';

const iconButton = 'grid size-11 shrink-0 place-items-center rounded-lg text-[var(--doc-muted)] transition-[transform,background-color,color] duration-150 hover:bg-[var(--doc-wash)] hover:text-[var(--doc-ink)] focus-visible:outline-[var(--doc-focus)] active:scale-[0.96] sm:size-7 pointer-coarse:size-11';
const textInput = 'min-h-11 w-full min-w-0 rounded bg-transparent px-1 text-base text-inherit outline-none placeholder:text-[var(--doc-muted)] focus-visible:outline-none sm:min-h-8 sm:text-sm pointer-coarse:min-h-11';

function ChoiceOptions({ field }: { field: FormField }) {
  const { updateField, reorderFieldOption } = useStudioStore.getState();
  const options = field.options?.length ? field.options : [''];
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  function focus(index: number) {
    requestAnimationFrame(() => inputs.current[index]?.focus());
  }

  function add(index: number) {
    const next = [...options];
    next.splice(index, 0, '');
    updateField(field.id, { options: next }, { merge: false });
    focus(index);
  }

  function remove(index: number) {
    if (options.length <= 1) return;
    updateField(field.id, { options: options.filter((_, position) => position !== index) }, { merge: false });
    focus(Math.max(0, index - 1));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      add(index + 1);
    } else if (event.key === 'Backspace' && !options[index] && options.length > 1) {
      event.preventDefault();
      remove(index);
    }
  }

  return (
    <div className="ml-1 space-y-1">
      {options.map((option, index) => (
        <div key={index} className="group/option flex min-w-0 items-center gap-1 text-[var(--doc-muted)] sm:gap-2">
          {field.type === 'select' ? (
            <span aria-hidden="true" className="w-4 shrink-0 text-right font-mono text-xs tabular-nums text-[var(--doc-muted)]">
              {index + 1}.
            </span>
          ) : (
            <span aria-hidden="true" className={'size-3.5 shrink-0 border border-current ' + (field.type === 'radio' ? 'rounded-full' : 'rounded-[3px]')} />
          )}
          <input ref={(node) => { inputs.current[index] = node; }} aria-label={`选项 ${index + 1}`} placeholder={`选项 ${index + 1}`}
            value={option} onChange={(event) => updateField(field.id, {
              options: options.map((item, position) => position === index ? event.target.value : item),
            }, { mergeKey: `field:${field.id}:option:${index}` })}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={textInput + ' max-w-[320px] border border-transparent !text-[var(--doc-ink)] hover:border-[var(--doc-line)] focus:border-[var(--doc-line)]'} />
          {options.length > 1 && (
            <div className="flex shrink-0 transition-opacity sm:[@media(hover:hover)]:opacity-0 group-hover/option:opacity-100 group-focus-within/option:opacity-100">
              <button type="button" className={iconButton + ' disabled:opacity-30'} aria-label={`上移选项 ${index + 1}`}
                disabled={index === 0} onClick={() => reorderFieldOption(field.id, index, index - 1)}><ArrowUp className="size-3.5" /></button>
              <button type="button" className={iconButton + ' disabled:opacity-30'} aria-label={`下移选项 ${index + 1}`}
                disabled={index === options.length - 1} onClick={() => reorderFieldOption(field.id, index, index + 1)}><ArrowDown className="size-3.5" /></button>
              <button type="button" className={iconButton} aria-label={`删除选项 ${index + 1}`}
                onClick={() => remove(index)}><X className="size-4" /></button>
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={() => add(options.length)} className="flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-xs font-medium text-[var(--doc-muted)] transition-[transform,background-color,color] duration-150 hover:bg-[var(--doc-wash)] hover:text-[var(--doc-ink)] active:scale-[0.98] sm:min-h-8 pointer-coarse:min-h-11">
        <Plus className="size-4" />添加选项
      </button>
    </div>
  );
}

export function DocumentBlock({ field, pageId, index, total, pageTargets, onInsert, onInsertText, onDeleteEmpty, onFocusAdjacent }: {
  field: FormField;
  pageId: string;
  index: number;
  total: number;
  pageTargets: { id: string; number: number }[];
  onInsert: (anchor: HTMLElement, index: number, dismissWithSlash?: () => void) => void;
  onInsertText: () => void;
  onDeleteEmpty: () => void;
  onFocusAdjacent: (direction: -1 | 1) => boolean;
}) {
  const devMode = useDevMode();
  const selected = useStudioStore((state) => state.selectedFieldId === field.id);
  const highlighted = useStudioStore((state) => state.highlightedFieldIds.includes(field.id));
  const { updateField, deleteField, duplicateField, moveField, moveFieldToPage, openInspector, setSelectedPageId, setSelectedFieldId } = useStudioStore.getState();
  const plugin = fieldRegistry.get(field.type);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });

  function select() {
    setSelectedPageId(pageId);
    setSelectedFieldId(field.id);
  }

  const update = (patch: Partial<FormField>) => updateField(field.id, patch);

  function openSlash(anchor: HTMLInputElement | HTMLTextAreaElement) {
    onInsert(anchor, index + 1, () => {
      update({ label: '/' });
      requestAnimationFrame(() => anchor.setSelectionRange(1, 1));
    });
  }

  function changeLabel(anchor: HTMLInputElement | HTMLTextAreaElement, composing: boolean) {
    if (!composing && !field.label && anchor.value === '/') openSlash(anchor);
    else update({ label: anchor.value });
  }

  function slashAtStart(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { selectionStart, value } = event.currentTarget;
    if (event.key !== '/' || event.nativeEvent.isComposing || selectionStart !== 0 || value !== '') return;
    event.preventDefault();
    openSlash(event.currentTarget);
  }

  function onTitleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const { selectionStart, selectionEnd, value } = event.currentTarget;
    if (event.key === 'Enter') {
      event.preventDefault();
      onInsertText();
    } else if (event.key === 'Backspace' && !value && !field.options?.length && !field.meta?.description?.trim() && !field.meta?.subtitle?.trim()) {
      event.preventDefault();
      onDeleteEmpty();
    } else if (selectionStart === selectionEnd) {
      if (event.key === 'ArrowUp' && selectionStart === 0 && onFocusAdjacent(-1)) event.preventDefault();
      if (event.key === 'ArrowDown' && selectionEnd === value.length && onFocusAdjacent(1)) event.preventDefault();
      slashAtStart(event);
    }
  }

  const widthLabel = field.width === 'half' ? '切换为全宽' : '切换为半宽';
  const isChoice = ['radio', 'checkbox', 'select'].includes(field.type);
  const labelClass = textInput + ' font-semibold';
  const placeholder = field.placeholder || (field.type === 'time' ? 'HH:mm' : plugin?.label);
  const menuItem = 'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm text-[#121A2B] outline-none transition-colors data-[highlighted]:bg-[#EFF6FF] data-[highlighted]:text-[#1D4ED8] data-[disabled]:opacity-35 sm:min-h-8 pointer-coarse:min-h-11';

  return (
    <div
      ref={setNodeRef} data-field-id={field.id} data-selected={selected} onFocus={select}
      style={{ transform: CSS.Transform.toString(transform), transition, borderRadius: 'var(--doc-control-radius)' }}
      className={'group/block relative min-w-0 scroll-m-20 px-1.5 py-2 sm:px-2 ' +
        (field.width === 'half' ? 'col-span-full @min-[570px]:col-span-1 ' : 'col-span-full ') +
        (selected ? 'bg-[var(--doc-wash)] ring-1 ring-[#3B82F6]/30 ' : isDragging ? 'bg-[var(--doc-wash)] ' : 'hover:bg-[var(--doc-wash)] ') +
        (highlighted ? 'tp-document-highlight z-10 bg-[var(--doc-highlight-bg)] ring-2 ring-[var(--doc-highlight-ring)] ' : '') +
        (isDragging ? 'z-30 opacity-85 shadow-lg ring-1 ring-[#3B82F6]/40 ' : '')}
    >
      <div className={'flex flex-wrap items-center justify-between gap-y-0.5 transition-opacity sm:gap-1 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:absolute [@media(hover:hover)]:inset-x-1.5 [@media(hover:hover)]:top-1 [@media(hover:hover)]:z-20 ' +
        (selected ? 'opacity-100 [@media(hover:hover)]:pointer-events-auto' : '[@media(hover:hover)]:opacity-0 group-hover/block:opacity-100 group-hover/block:[@media(hover:hover)]:pointer-events-auto group-focus-within/block:opacity-100 group-focus-within/block:[@media(hover:hover)]:pointer-events-auto')}>
        <div className={'flex items-center ' + (field.width === 'full' ? '@min-[570px]:absolute @min-[570px]:top-0.5 @min-[570px]:-left-14' : 'rounded-lg bg-white/90 shadow-xs backdrop-blur-sm')}>
          <TpTooltip content="插入">
            <button type="button" aria-label="在下方插入" className={iconButton} onClick={(event) => onInsert(event.currentTarget, index + 1)}>
              <Plus className="size-4" />
            </button>
          </TpTooltip>
          <TpTooltip content="排序">
            <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`排序 ${field.label || plugin?.label}`}
              className={iconButton + ' touch-none cursor-grab active:cursor-grabbing'}>
              <GripVertical className="size-4" />
            </button>
          </TpTooltip>
        </div>
        <div className="ml-auto flex flex-wrap items-center rounded-lg [@media(hover:hover)]:bg-white/90 [@media(hover:hover)]:px-0.5 [@media(hover:hover)]:shadow-xs [@media(hover:hover)]:backdrop-blur-sm">
          <TpTooltip content="设置">
            <button type="button" aria-label="设置字段" className={iconButton} onClick={() => openInspector(field.id)}><Settings2 className="size-4" /></button>
          </TpTooltip>
          <TpTooltip content={widthLabel}>
            <button type="button" aria-label={widthLabel} className={iconButton + ' hidden sm:grid'}
              onClick={() => update({ width: field.width === 'half' ? 'full' : 'half' })}>
              {field.width === 'half' ? <Square className="size-4" /> : <Columns2 className="size-4" />}
            </button>
          </TpTooltip>
          <TpTooltip content="复制">
            <button type="button" aria-label="复制字段" className={iconButton + ' hidden sm:grid'} onClick={() => duplicateField(field.id)}><Copy className="size-4" /></button>
          </TpTooltip>
          <TpTooltip content="删除">
            <button type="button" aria-label="删除字段" className={iconButton + ' hidden sm:grid'} onClick={() => deleteField(field.id)}><Trash2 className="size-4" /></button>
          </TpTooltip>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label="更多字段操作" className={iconButton}><MoreHorizontal className="size-4" /></DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={4} className="tp-glass-heavy z-40 min-w-[144px] rounded-xl border border-[#BFD3EE]/80 p-1 text-[#121A2B]">
                <DropdownMenu.Item disabled={index === 0} className={menuItem} onSelect={() => moveField(pageId, index, index - 1)}><ArrowUp className="size-4" />上移</DropdownMenu.Item>
                <DropdownMenu.Item disabled={index === total - 1} className={menuItem} onSelect={() => moveField(pageId, index, index + 1)}><ArrowDown className="size-4" />下移</DropdownMenu.Item>
                {pageTargets.map((page) => (
                  <DropdownMenu.Item key={page.id} className={menuItem} onSelect={() => moveFieldToPage(field.id, page.id)}>
                    移动到第 {page.number} 页
                  </DropdownMenu.Item>
                ))}
                <DropdownMenu.Item className={menuItem + ' sm:hidden'} onSelect={() => update({ width: field.width === 'half' ? 'full' : 'half' })}><Columns2 className="size-4" />{widthLabel}</DropdownMenu.Item>
                <DropdownMenu.Item className={menuItem + ' sm:hidden'} onSelect={() => duplicateField(field.id)}><Copy className="size-4" />复制</DropdownMenu.Item>
                <DropdownMenu.Item className={menuItem + ' text-[#BE123C] data-[highlighted]:bg-[#FFF1F2] data-[highlighted]:text-[#BE123C] sm:hidden'} onSelect={() => deleteField(field.id)}><Trash2 className="size-4" />删除</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
      {field.type === 'divider' ? (
        <div role="separator" className="my-3 border-t border-[var(--doc-line)]" />
      ) : field.type === 'paragraph' ? (
        <textarea data-field-label aria-label="段落" placeholder="段落" value={field.label}
          onChange={(event) => changeLabel(event.currentTarget, (event.nativeEvent as InputEvent).isComposing)} onKeyDown={slashAtStart}
          className={textInput + ' field-sizing-content resize-none py-2 leading-relaxed'} />
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-0.5">
            {field.type === 'hidden' && <PluginIcon name="EyeOff" className="ml-1 size-4 shrink-0 text-[var(--doc-muted)]" />}
            <input data-field-label aria-label="字段标题" placeholder={plugin?.label ?? '字段标题'} value={field.label}
              onChange={(event) => changeLabel(event.currentTarget, (event.nativeEvent as InputEvent).isComposing)} onKeyDown={onTitleKeyDown}
              className={labelClass.replace('w-full ', '') + ' field-sizing-content max-w-full' + (field.type === 'heading' ? ' !text-lg' : '')} />
            {field.required && <span aria-label="必填" className="shrink-0 pr-1 font-semibold text-[var(--doc-required,#DC2626)]">*</span>}
          </div>
          {field.meta?.description && <p className="mb-2 px-1 text-xs break-words text-[var(--doc-muted)]">{field.meta.description}</p>}
          {isChoice ? <ChoiceOptions field={field} /> : (
            field.type === 'heading' ? (
              field.meta?.subtitle && <p className="px-1 text-sm break-words text-[var(--doc-muted)]">{field.meta.subtitle}</p>
            ) : field.type === 'rating' ? (
              <div className="flex flex-wrap gap-1.5 px-1 py-2 text-[var(--doc-muted)]" aria-hidden="true">
                {Array.from({ length: Math.min(10, field.meta?.maxRating ?? 5) }, (_, star) => <Star key={star} className="size-4" />)}
              </div>
            ) : field.type === 'nps' ? (
              <div className="flex flex-wrap gap-1 px-1 py-2 text-xs text-[var(--doc-muted)]" aria-hidden="true">
                {Array.from({ length: 11 }, (_, score) => (
                  <span key={score} className="grid size-7 place-items-center rounded-md border border-[var(--doc-line)] bg-[var(--doc-wash)] tabular-nums">{score}</span>
                ))}
              </div>
            ) : field.type === 'hidden' ? (
              devMode && field.meta?.prefillKey && <p className="px-1 font-mono text-xs break-all text-[var(--doc-muted)]">{field.meta.prefillKey}</p>
            ) : (
              <div aria-hidden="true" style={{ borderRadius: 'var(--doc-control-radius)' }}
                className={'mx-1 flex min-h-10 items-center gap-2 border border-[var(--doc-line)] bg-[var(--doc-wash)] px-3 py-2 text-sm text-[var(--doc-muted)] ' + (field.type === 'long_text' || field.type === 'signature' ? 'min-h-16 items-start' : '')}>
                <PluginIcon name={plugin?.iconName ?? 'Type'} className="size-4 shrink-0" />
                <span className="min-w-0 truncate">
                  {field.type === 'payment' ? `${field.meta?.currency ?? 'CNY'} ${field.meta?.price ?? 99}` :
                    field.type === 'consent' ? field.meta?.consentText || placeholder :
                    field.type === 'number' && field.meta?.calcFormula ? field.meta.calcFormula : placeholder}
                </span>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}

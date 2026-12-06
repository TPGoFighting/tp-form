import { Fragment, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { closestCorners, DndContext, KeyboardSensor, PointerSensor, pointerWithin, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Image, Palette, Plus, Sparkles, SquareUser, Trash2 } from 'lucide-react';
import { useStudioStore } from '../../core/stores/studioStore.ts';
import type { FieldType, FormCover, FormPage, FormSchema, ThemeConfig } from '../../shared/schema.ts';
import { isDarkHex, prefersReducedMotion } from '../ui/motion.ts';
import { FormCoverStrip, FormLogoBadge } from '../ui/FormCover.tsx';
import { DocumentBlock } from './DocumentBlock.tsx';
import { SlashCommandMenu, type SlashAction } from './SlashCommandMenu.tsx';

const InlineAiPrompt = lazy(() => import('./InlineAiPrompt.tsx').then((m) => ({ default: m.InlineAiPrompt })));

type InsertPoint = { pageId: string; index: number };
type SlashPoint = InsertPoint & { anchor: HTMLElement; query: string; dismissWithSlash?: () => void };

const radii: Record<ThemeConfig['borderRadius'], string> = { none: '0px', sm: '4px', md: '8px', lg: '12px', full: '20px' };
const docInput = 'w-full min-w-0 rounded bg-transparent text-base text-inherit outline-none placeholder:text-[var(--doc-muted)] focus-visible:outline-none sm:text-sm';
const docButton = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-[var(--doc-muted)] transition-[transform,background-color,color] duration-150 hover:bg-[var(--doc-wash)] hover:text-[var(--doc-ink)] active:scale-[0.97] sm:min-h-8 pointer-coarse:min-h-11';
const scrollOptions = () => ({ behavior: prefersReducedMotion() ? 'instant' as const : 'smooth' as const, block: 'center' as const });

function getBlock(id: string) {
  return document.querySelector<HTMLElement>(`[data-field-id="${CSS.escape(id)}"]`);
}

function TypingPrompt({ page, onInsert, onText, onOpenAi }: {
  page: FormPage;
  onInsert: (anchor: HTMLElement, query?: string, dismissWithSlash?: () => void) => void;
  onText: (text: string) => void;
  onOpenAi: () => void;
}) {
  const [text, setText] = useState('');
  const { setNodeRef, isOver } = useDroppable({ id: `page:${page.id}`, data: { dropPageId: page.id } });
  return (
    <div ref={setNodeRef} data-page-prompt={page.id} data-drag-over={isOver}
      className="flex min-w-0 items-center gap-1 rounded-xl border border-dashed border-[var(--doc-line)] px-1 transition-colors focus-within:border-[#3B82F6] focus-within:bg-[var(--doc-wash)] data-[drag-over=true]:border-[#3B82F6] data-[drag-over=true]:bg-[var(--doc-wash)] sm:gap-2 sm:px-2">
      <button type="button" aria-label="插入问题或区块" className={docButton + ' min-w-11 shrink-0 sm:min-w-7 pointer-coarse:min-w-11'}
        onClick={(event) => onInsert(event.currentTarget)}><Plus className="size-4" /></button>
      <textarea rows={1} aria-label="输入问题或区块" value={text}
        onFocus={() => useStudioStore.getState().setSelectedPageId(page.id)}
        onChange={(event) => {
          const value = event.target.value;
          if (!text && value.startsWith('/') && !(event.nativeEvent as InputEvent).isComposing) {
            onInsert(event.currentTarget, value.slice(1), () => setText('/'));
          } else setText(value);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.key !== 'Enter' || event.shiftKey) return;
          event.preventDefault();
          if (text.trim()) { onText(text.trim()); setText(''); }
        }}
        placeholder="/ 插入区块"
        className={docInput + ' field-sizing-content max-h-28 min-h-11 flex-1 resize-none py-2.5 sm:min-h-10'} />
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#3B82F6]/25 bg-[#3B82F6]/10 px-2.5 text-xs font-medium text-[var(--doc-focus)] transition-[transform,background-color,border-color] duration-150 hover:border-[#3B82F6]/40 hover:bg-[#3B82F6]/16 active:scale-[0.96] sm:min-h-8 pointer-coarse:min-h-11"
        onClick={onOpenAi}
        aria-label="在此处用 AI 生成区块"
      >
        <Sparkles className="size-4" /> <span className="hidden sm:inline">AI</span>
      </button>
    </div>
  );
}

function DocumentHeader({ form }: { form: FormSchema }) {
  const { mutateForm, setThemeDrawerOpen } = useStudioStore.getState();
  const updateCover = (patch: Partial<FormCover>) => {
    mutateForm((prev) => ({ ...prev, cover: { style: 'none', ...prev.cover, ...patch } }));
  };

  const cover = form.cover;
  const currentCover = cover?.style ?? 'none';

  return (
    <div className="group/header mb-7 sm:mb-10">
      {currentCover !== 'none' && (
        <div className="-mx-3 -mt-3 mb-4 sm:-mx-8 sm:-mt-6 @min-[570px]:-mx-[76px]">
          <FormCoverStrip cover={cover} />
        </div>
      )}
      <div>
        <div className="mb-2 flex flex-wrap gap-x-1 transition-opacity @min-[570px]:[@media(hover:hover)]:opacity-0 @min-[570px]:group-hover/header:opacity-100 @min-[570px]:group-focus-within/header:opacity-100">
          <button type="button" className={docButton} onClick={() => setThemeDrawerOpen(true, 'theme')}><Image className="size-3.5" />{currentCover === 'none' ? '添加封面' : '更换封面'}</button>
          <button type="button" className={docButton} aria-pressed={cover?.logoVisible === true}
            onClick={() => updateCover({ logoVisible: !cover?.logoVisible })}><SquareUser className="size-3.5" />{cover?.logoVisible ? '隐藏图标' : '显示图标'}</button>
          <button type="button" className={docButton} onClick={() => setThemeDrawerOpen(true, 'theme')}><Palette className="size-3.5" />外观设置</button>
        </div>
        {cover?.logoVisible && <FormLogoBadge logoUrl={cover.logoUrl} />}
        <input aria-label="文档标题" value={form.title} placeholder="未命名表单"
          className={docInput + ' min-h-11 !text-2xl font-bold tracking-[-0.04em] sm:!text-3xl'}
          onChange={(event) => {
            const title = event.target.value;
            mutateForm((prev) => ({ ...prev, title }), { mergeKey: 'form:title' });
          }} />
        <textarea rows={1} aria-label="表单说明" value={form.description} placeholder="表单说明"
          className={docInput + ' field-sizing-content min-h-11 resize-none py-2 leading-relaxed text-[var(--doc-muted)]'}
          onChange={(event) => {
            const description = event.target.value;
            mutateForm((prev) => ({ ...prev, description }), { mergeKey: 'form:description' });
          }} />
      </div>
    </div>
  );
}

export function DocumentEditor() {
  const form = useStudioStore((state) => state.form);
  const saveConflict = useStudioStore((state) => state.saveConflict);
  const { reloadFromServer, forceOverwriteServer } = useStudioStore.getState();
  const canvas = useRef<HTMLElement>(null);
  const focusFieldId = useRef<string | null>(null);
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const locateFieldIds = useStudioStore((state) => state.locateFieldIds);
  const [slash, setSlash] = useState<SlashPoint | null>(null);
  const [inline, setInline] = useState<InsertPoint | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!locateFieldIds.length) return;
    const frame = requestAnimationFrame(() => {
      const target = locateFieldIds.map(getBlock).find(Boolean);
      target?.scrollIntoView(scrollOptions());
    });
    return () => cancelAnimationFrame(frame);
  }, [locateFieldIds]);

  useLayoutEffect(() => {
    if (!focusFieldId.current) return;
    const block = getBlock(focusFieldId.current);
    focusFieldId.current = null;
    (block?.querySelector<HTMLElement>('[data-field-label]') ?? block?.querySelector('button'))?.focus();
  }, [form]);

  if (!form) return null;
  const { addPage, deletePage, renamePage, moveFieldToPage, deleteField } = useStudioStore.getState();

  function finishDrag({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const { form } = useStudioStore.getState();
    const dropPageId = over.data.current?.dropPageId as string | undefined;
    if (dropPageId) {
      moveFieldToPage(String(active.id), dropPageId);
      return;
    }
    const page = form?.pages.find((item) => item.fields.some((field) => field.id === over.id));
    if (page) moveFieldToPage(String(active.id), page.id, page.fields.findIndex((field) => field.id === over.id));
  }

  function adjacentTitle(fieldId: string, direction: -1 | 1) {
    const titles = Array.from(canvas.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-field-label]') ?? []);
    const index = titles.findIndex((title) => title.closest('[data-field-id]')?.getAttribute('data-field-id') === fieldId);
    return index < 0 ? undefined : titles[index + direction];
  }

  function focusAdjacent(fieldId: string, direction: -1 | 1) {
    const title = adjacentTitle(fieldId, direction);
    if (!title) return false;
    title.focus();
    const caret = direction === -1 ? title.value.length : 0;
    title.setSelectionRange(caret, caret);
    return true;
  }

  function deleteAndFocus(fieldId: string, pageId: string) {
    if (!focusAdjacent(fieldId, -1) && !focusAdjacent(fieldId, 1)) {
      canvas.current?.querySelector<HTMLTextAreaElement>(`[data-page-prompt="${CSS.escape(pageId)}"] textarea`)?.focus();
    }
    deleteField(fieldId);
  }

  async function resolveConflict(action: () => Promise<void>) {
    setResolvingConflict(true);
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '处理版本冲突失败', { id: 'studio-conflict-action' });
    } finally {
      setResolvingConflict(false);
    }
  }

  function focusPage() {
    const { selectedPageId } = useStudioStore.getState();
    requestAnimationFrame(() => {
      const input = document.getElementById(`page-name-${selectedPageId}`);
      input?.scrollIntoView(scrollOptions());
      input?.focus({ preventScroll: true });
    });
  }

  function insert(type: FieldType, point: InsertPoint, label?: string) {
    const studio = useStudioStore.getState();
    studio.insertField(type, point.pageId, point.index, label);
    focusFieldId.current = useStudioStore.getState().selectedFieldId;
  }

  function choose(action: SlashAction) {
    if (!slash) return;
    setSlash(null);
    if (action === 'ai') {
      setInline({ pageId: slash.pageId, index: slash.index });
    } else if (action === 'page-break') {
      useStudioStore.getState().splitPage(slash.pageId, slash.index);
      focusPage();
    } else insert(action, slash);
  }

  const dark = isDarkHex(form.theme.surfaceColor);
  const frostedBackdrop = !dark && (form.theme.presetId === 'tp-frosted' || form.theme.presetId === 'glacial-mist');
  const mainStyle: CSSProperties = {
    backgroundColor: form.theme.backgroundColor,
    ...(frostedBackdrop
      ? {
          backgroundImage:
            'radial-gradient(62% 52% at 12% 0%, rgba(147, 197, 253, 0.28) 0%, rgba(147, 197, 253, 0) 68%), radial-gradient(50% 48% at 88% 8%, rgba(186, 230, 253, 0.24) 0%, rgba(186, 230, 253, 0) 66%), radial-gradient(46% 42% at 50% 100%, rgba(191, 219, 254, 0.18) 0%, rgba(191, 219, 254, 0) 70%)',
        }
      : {}),
  };
  const colors = {
    backgroundColor: form.theme.surfaceColor,
    color: form.theme.textColor,
    borderRadius: radii[form.theme.borderRadius],
    '--doc-control-radius': radii[form.theme.borderRadius],
    '--doc-ink': form.theme.textColor,
    '--doc-muted': dark ? '#94A3B8' : '#64748B',
    '--doc-line': dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(191, 211, 238, 0.72)',
    '--doc-wash': dark ? 'rgba(96, 165, 250, 0.08)' : 'rgba(229, 239, 251, 0.52)',
    '--doc-focus': dark ? '#60A5FA' : '#2563EB',
    '--doc-required': dark ? '#60A5FA' : '#2563EB',
    '--doc-highlight-ring': '#3B82F6',
    '--doc-highlight-bg': 'rgba(59, 130, 246, 0.08)',
    accentColor: form.theme.accentColor,
  } as CSSProperties;
  const font = form.theme.fontFamily === 'mono' ? 'font-mono' : form.theme.fontFamily === 'serif' ? 'font-serif' : '';

  function inlineAt(pageId: string, index: number) {
    return (
      <AnimatePresence>
        {inline?.pageId === pageId && inline.index === index && (
          <Suspense fallback={null}>
            <InlineAiPrompt key={`${pageId}:${index}`} pageId={pageId} index={index} onClose={() => setInline(null)} />
          </Suspense>
        )}
      </AnimatePresence>
    );
  }

  return (
    <main ref={canvas} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-8 lg:py-11"
      style={mainStyle} aria-label="文档编辑器">
      <article className={`paper-elevation @container mx-auto min-h-[480px] w-full max-w-[720px] overflow-hidden border ${dark ? 'border-white/10' : 'border-[#BFD3EE]/70'} ${font}`} style={colors}>
        <div
          className="h-[3px]"
          style={
            frostedBackdrop
              ? { background: `linear-gradient(90deg, ${form.theme.accentColor}, #60A5FA, ${form.theme.accentColor})` }
              : { backgroundColor: form.theme.accentColor }
          }
        />
        <div className="px-3 pt-3 pb-12 sm:px-8 sm:pt-6 @min-[570px]:px-[76px]">
          {saveConflict && (
            <div role="alert" className="tp-glass mb-4 flex flex-wrap items-center gap-x-2 rounded-xl border border-amber-300/70 bg-amber-50/90 px-3 text-sm text-amber-950">
              <span className="mr-auto py-2">版本冲突</span>
              <button type="button" disabled={resolvingConflict} className="min-h-11 rounded-lg px-2 font-medium hover:bg-amber-100 disabled:opacity-50 sm:min-h-8 pointer-coarse:min-h-11"
                onClick={() => void resolveConflict(reloadFromServer)}>刷新最新</button>
              <button type="button" disabled={resolvingConflict} className="min-h-11 rounded-lg px-2 font-medium hover:bg-amber-100 disabled:opacity-50 sm:min-h-8 pointer-coarse:min-h-11"
                onClick={() => void resolveConflict(forceOverwriteServer)}>覆盖保存</button>
            </div>
          )}
          <DocumentHeader form={form} />
          <DndContext sensors={sensors} collisionDetection={(args) => {
            const hits = pointerWithin(args);
            return hits.length ? hits : closestCorners(args);
          }} onDragEnd={finishDrag}>
            {form.pages.map((page, pageIndex) => (
              <section key={page.id} aria-label={page.title || `第 ${pageIndex + 1} 页`} className={pageIndex ? 'mt-10' : ''}>
                {(pageIndex > 0 || form.pages.length > 1) && (
                  <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-[var(--doc-line)] py-1">
                    <label className="flex min-w-[min(100%,180px)] flex-1 items-center gap-2 text-xs font-medium text-[var(--doc-muted)]">
                      <span className="shrink-0 tabular-nums">第 {String(pageIndex + 1).padStart(2, '0')} 页 ·</span>
                      <input id={`page-name-${page.id}`} value={page.title} aria-label={`第 ${pageIndex + 1} 页名称`}
                        onFocus={() => useStudioStore.getState().setSelectedPageId(page.id)}
                        onChange={(event) => renamePage(page.id, event.target.value)}
                        className={docInput + ' min-h-11 min-w-0 truncate px-1 hover:bg-[var(--doc-wash)] focus:bg-[var(--doc-wash)] sm:min-h-8 pointer-coarse:min-h-11'} />
                    </label>
                    <div className="ml-auto flex flex-wrap items-center">
                      <button type="button" className={docButton} onClick={() => { addPage(undefined, page.id); focusPage(); }}>
                        <Plus className="size-3.5" />添加页
                      </button>
                      <button type="button" className={docButton} aria-label={`删除第 ${pageIndex + 1} 页`}
                        onClick={() => {
                          if (!page.fields.length || window.confirm(`删除「${page.title}」及其中的 ${page.fields.length} 个区块？`)) deletePage(page.id);
                        }}><Trash2 className="size-3.5" />删除页</button>
                    </div>
                  </div>
                )}
                {page.description && <p className="mb-3 px-1 text-sm break-words text-[var(--doc-muted)]">{page.description}</p>}
                <SortableContext items={page.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
                  <div className="grid grid-cols-2 items-start gap-x-3 gap-y-1">
                    {inlineAt(page.id, 0)}
                    {page.fields.map((field, index) => (
                      <Fragment key={field.id}>
                        <DocumentBlock field={field} pageId={page.id} index={index} total={page.fields.length}
                          pageTargets={form.pages.flatMap((target, position) => target.id === page.id ? [] : [{ id: target.id, number: position + 1 }])}
                          onInsert={(anchor, insertIndex, dismissWithSlash) => setSlash({ anchor, pageId: page.id, index: insertIndex, query: '', dismissWithSlash })}
                          onInsertText={() => insert('short_text', { pageId: page.id, index: index + 1 }, '')}
                          onDeleteEmpty={() => deleteAndFocus(field.id, page.id)}
                          onFocusAdjacent={(direction) => focusAdjacent(field.id, direction)} />
                        {inlineAt(page.id, index + 1)}
                      </Fragment>
                    ))}
                  </div>
                </SortableContext>
                <div className={page.fields.length ? 'mt-4' : ''}>
                  <TypingPrompt page={page} onInsert={(anchor, query = '', dismissWithSlash) => setSlash({ anchor, pageId: page.id, index: page.fields.length, query, dismissWithSlash })}
                    onText={(label) => insert(label.includes('\n') ? 'paragraph' : 'short_text', { pageId: page.id, index: page.fields.length }, label)}
                    onOpenAi={() => setInline({ pageId: page.id, index: page.fields.length })} />
                </div>
              </section>
            ))}
          </DndContext>
          {form.pages.length === 1 && (
            <button type="button" className={docButton + ' mt-2'} onClick={() => { addPage(); focusPage(); }}>
              <Plus className="size-3.5" />添加页
            </button>
          )}
        </div>
      </article>
      {slash && <SlashCommandMenu anchor={slash.anchor} initialQuery={slash.query} onClose={() => setSlash(null)} onDismissWithSlash={slash.dismissWithSlash} onSelect={choose} />}
    </main>
  );
}

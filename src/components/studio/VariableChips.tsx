import { useMemo, useState } from 'react';
import { extractVariableTokens } from '../../shared/piping.ts';
import type { FieldType, FormSchema } from '../../shared/schema.ts';
import { studioButton } from './StudioSheet.tsx';

const STRUCTURE_TYPES = new Set<FieldType>(['heading', 'paragraph', 'divider']);
const FORMULA_TYPES = new Set<FieldType>(['number', 'rating', 'nps', 'radio', 'select', 'checkbox']);

export function insertAtCursor(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  current: string,
  token: string,
): string {
  if (!el) return current + token;
  const rawStart = el.selectionStart ?? current.length;
  const rawEnd = el.selectionEnd ?? rawStart;
  const start = Math.max(0, Math.min(rawStart, current.length));
  const end = Math.max(start, Math.min(rawEnd, current.length));
  const next = current.slice(0, start) + token + current.slice(end);
  const caret = start + token.length;

  const schedule =
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : (fn: () => void) => setTimeout(fn, 0);

  schedule(() => {
    if (el.isConnected === false) return;
    el.focus?.();
    try {
      el.setSelectionRange?.(caret, caret);
    } catch {
      // Ignore input types that do not support text selection ranges.
    }
  });

  return next;
}

export function VariableChips({
  form,
  excludeId,
  syntax = 'piping',
  onInsert,
}: {
  form: FormSchema;
  excludeId?: string;
  syntax?: 'piping' | 'formula';
  onInsert: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const options = useMemo(() => {
    const typeById = new Map<string, FieldType>();
    for (const page of form.pages) {
      for (const field of page.fields) {
        typeById.set(field.id, field.type);
      }
    }
    return extractVariableTokens(form).filter(({ fieldId }) => {
      if (fieldId === excludeId) return false;
      const type = typeById.get(fieldId);
      if (!type || STRUCTURE_TYPES.has(type)) return false;
      if (syntax === 'formula' && !FORMULA_TYPES.has(type)) return false;
      return true;
    });
  }, [form, excludeId, syntax]);

  if (!options.length) return null;

  const formatToken = (fieldId: string) => (syntax === 'formula' ? `{${fieldId}}` : `{{${fieldId}}}`);

  return (
    <div>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        className={
          studioButton +
          (open ? ' border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]' : '')
        }
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {syntax === 'formula' ? '＋插入字段' : '＠变量插入'}
      </button>
      {open && (
        <div
          className="mt-2 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#BFD3EE]/70 bg-[#F5F8FD]/80 p-2"
          aria-label={syntax === 'formula' ? '可引用字段' : '可插入变量'}
        >
          {options.map(({ fieldId, label }) => {
            const name = label.trim();
            const token = formatToken(fieldId);
            return (
              <button
                key={fieldId}
                title={token}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                className="inline-flex min-h-11 max-w-full items-center rounded-lg border border-[#BFD3EE]/70 bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#1D4ED8] transition-[transform,background-color,border-color] duration-150 hover:border-[#93C5FD] hover:bg-[#DBEAFE] active:scale-[0.98] sm:min-h-8"
                onClick={() => {
                  onInsert(token);
                  setOpen(false);
                }}
              >
                <span className="truncate">{name || fieldId}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useEffect, useId, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Drawer } from 'vaul';
import { TpSwitch } from '../ui/Primitives.tsx';
import { SPRING_SHEET, SPRING_SNAPPY } from '../ui/motion.ts';

export const studioInput =
  'min-h-11 w-full min-w-0 rounded-xl border border-[#BFD3EE]/80 bg-white/90 px-3 py-2 text-base text-[#121A2B] placeholder:text-[#64748B] outline-none transition-colors focus-visible:border-[#2563EB] focus-visible:ring-3 focus-visible:ring-[#3B82F6]/15 focus-visible:outline-none sm:min-h-9 sm:text-sm';
export const studioButton =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#BFD3EE]/80 bg-white/85 px-3 text-sm font-medium text-[#121A2B] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-[transform,background-color,border-color,color] duration-150 hover:border-[#93C5FD] hover:bg-[#EFF6FF]/90 active:scale-[0.98] disabled:opacity-40 sm:min-h-9';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(min-width: 768px)');
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function StudioSheet({ open, title, onClose, closeLabel = '关闭设置', onCloseAutoFocus, children }: {
  open: boolean;
  title: string;
  onClose: () => void;
  closeLabel?: string;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}) {
  const isDesktop = useIsDesktop();

  if (!isDesktop) {
    return (
      <Drawer.Root open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-[#0F172A]/24 backdrop-blur-[2px]" />
          <Drawer.Content
            aria-describedby={undefined}
            onCloseAutoFocus={onCloseAutoFocus}
            className="tp-glass-heavy fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] flex-col rounded-t-[24px] border-t border-[#BFD3EE]/80 text-[#121A2B] outline-none"
          >
            <div className="flex shrink-0 justify-center pt-2.5 pb-1">
              <Drawer.Handle
                style={{ width: 40, height: 5, backgroundColor: 'rgba(148, 163, 184, 0.58)' }}
              />
            </div>
            <header className="flex h-12 shrink-0 items-center justify-between border-b border-[#BFD3EE]/60 px-5">
              <Drawer.Title className="text-base font-semibold tracking-[-0.01em] text-[#121A2B]">{title}</Drawer.Title>
              <Drawer.Close
                aria-label={closeLabel}
                className="-mr-2 grid size-11 place-items-center rounded-xl text-[#475569] transition-[transform,background-color,color] duration-150 hover:bg-[#EFF6FF] hover:text-[#121A2B] active:scale-[0.96]"
              >
                <X className="size-4" />
              </Drawer.Close>
            </header>
            <div data-vaul-no-drag className="pb-safe min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-5">
              {children}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-40 bg-[#0F172A]/20 backdrop-blur-[2px]"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={SPRING_SHEET}
                className="tp-glass-heavy fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-[420px] flex-col border-l border-[#BFD3EE]/75 text-[#121A2B] outline-none"
              >
                <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#BFD3EE]/60 px-5">
                  <Dialog.Title className="text-base font-semibold tracking-[-0.01em] text-[#121A2B]">{title}</Dialog.Title>
                  <Dialog.Close
                    aria-label={closeLabel}
                    className="-mr-1.5 grid size-11 place-items-center rounded-xl text-[#475569] transition-[transform,background-color,color] duration-150 hover:bg-[#EFF6FF] hover:text-[#121A2B] active:scale-[0.96]"
                  >
                    <X className="size-4" />
                  </Dialog.Close>
                </header>
                <div className="pb-safe min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-5">
                  {children}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1.5 text-sm font-medium text-[#121A2B]">
      <span className="block">{label}</span>
      {children}
    </label>
  );
}

export function SwitchSetting({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[#BFD3EE]/70 bg-white/80 px-3 text-sm text-[#121A2B] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors hover:border-[#93C5FD]/80">
      <label htmlFor={id} className="flex min-h-11 flex-1 cursor-pointer items-center font-medium">{label}</label>
      <TpSwitch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
}) {
  const pillId = useId();

  return (
    <div
      role="group"
      aria-label={label}
      className="relative flex rounded-xl border border-[#BFD3EE]/65 bg-[#E5EFFB]/75 p-0.5 shadow-[inset_0_1px_2px_rgba(30,58,138,0.06)]"
    >
      {options.map(([id, name]) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={
              'relative z-0 min-h-11 flex-1 rounded-[10px] px-1.5 text-xs font-medium transition-colors sm:min-h-8 ' +
              (active ? 'text-[#121A2B]' : 'text-[#475569] hover:text-[#121A2B]')
            }
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${pillId}`}
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-[10px] border border-[#BFD3EE]/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08),0_2px_6px_rgba(37,99,235,0.08)]"
              />
            )}
            <span className="relative z-10">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

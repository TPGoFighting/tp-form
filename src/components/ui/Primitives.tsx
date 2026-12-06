import React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';

export function TpSwitch({
  checked,
  onCheckedChange,
  disabled = false,
  ariaLabel,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-[#CBD5E1] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:bg-[#2563EB]"
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] data-[state=checked]:translate-x-[18px]" />
    </SwitchPrimitive.Root>
  );
}

export const TooltipProvider = TooltipPrimitive.Provider;

export function TpTooltip({
  content,
  children,
  side = 'bottom',
}: {
  content: string;
  children: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="z-50 rounded-lg border border-white/15 bg-[#121A2B]/92 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg backdrop-blur-md select-none"
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-[#121A2B]/92" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function StudioSkeleton() {
  return (
    <div className="tp-stage-bg flex-1 overflow-hidden p-6 md:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="tp-shimmer h-9 w-56 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tp-shimmer h-24 rounded-2xl border border-[#BFD3EE]/60" />
          ))}
        </div>
        <div className="tp-shimmer h-72 rounded-2xl border border-[#BFD3EE]/60" />
      </div>
    </div>
  );
}

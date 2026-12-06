import React from 'react';
import { motion } from 'framer-motion';
import { prefersReducedMotion } from '../ui/motion.ts';

/**
 * Vercel AI Elements <Shimmer /> & prompt-kit TextShimmer primitive.
 * Renders a smooth crystalline ice-blue light sweep across active agent status text.
 */
export function TextShimmer({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={`tp-text-shimmer inline-block ${className}`}>{children}</span>;
}

/**
 * motion-primitives (ibelick) BorderTrail primitive.
 * Renders an orbiting luminous ice-blue refraction beam along the perimeter of active AI surfaces.
 * Automatically mounts only while `active` is true and respects prefers-reduced-motion.
 */
export function BorderTrail({
  active = true,
  size = 64,
  duration = 3.2,
  radius = '16px',
  className = '',
}: {
  active?: boolean;
  size?: number;
  duration?: number;
  radius?: string;
  className?: string;
}) {
  if (!active || prefersReducedMotion()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
    >
      <motion.div
        className={`absolute aspect-square ${className}`}
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${radius})`,
          background:
            'radial-gradient(circle, rgba(37,99,235,0.95) 0%, rgba(96,165,250,0.75) 45%, rgba(147,197,253,0) 75%)',
        }}
        animate={{ offsetDistance: ['0%', '100%'] }}
        transition={{ repeat: Infinity, duration, ease: 'linear' }}
      />
    </div>
  );
}

/**
 * prompt-kit Wave Loader primitive tailored to frosted crystalline bars.
 */
export function AgentWaveLoader({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex h-3.5 items-center gap-[2.5px] ${className}`}>
      {[0, 1, 2, 3].map((idx) => (
        <span
          key={idx}
          className="tp-agent-wave-bar block h-3 w-[2.5px] origin-center rounded-full bg-gradient-to-t from-[#2563EB] to-[#7DD3FC]"
          style={{ animationDelay: `${idx * 110}ms` }}
        />
      ))}
    </span>
  );
}

/**
 * Frosted pre-token thinking shimmer skeleton shown cleanly before Streamdown receives its first token.
 */
export function AgentThinkingSkeleton({ label = 'AI 助手正在构思表单结构…' }: { label?: string }) {
  return (
    <div className="space-y-2 py-1" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-xs font-medium">
        <AgentWaveLoader />
        <TextShimmer>{label}</TextShimmer>
      </div>
      <div className="space-y-1.5 pt-0.5">
        <div className="tp-shimmer h-2.5 w-[86%] rounded-full" />
        <div className="tp-shimmer h-2.5 w-[64%] rounded-full" />
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue } from 'framer-motion';
import NumberFlow, { type Format } from '@number-flow/react';
import Lenis from 'lenis';
import { prefersReducedMotion } from './motion.ts';

/**
 * Silky GPU-composited cursor specular light sheen for frosted glass & porcelain surfaces.
 * Uses Framer Motion values directly — zero React state updates during pointermove.
 */
export function SpecularSurface({
  children,
  className = '',
  glowColor = 'rgba(96, 165, 250, 0.16)',
  radius = 280,
}: {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
  radius?: number;
}) {
  const mouseX = useMotionValue(-1000);
  const mouseY = useMotionValue(-1000);
  const opacity = useMotionValue(0);

  const background = useMotionTemplate`radial-gradient(${radius}px circle at ${mouseX}px ${mouseY}px, ${glowColor}, transparent 72%)`;

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
    opacity.set(1);
  };

  const onPointerLeave = () => {
    opacity.set(0);
  };

  return (
    <div
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`relative overflow-hidden ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300"
        style={{ background, opacity }}
      />
      {children}
    </div>
  );
}

/**
 * Spring-animated rolling numeric display powered by @number-flow/react.
 * Gracefully degrades to instant tabular digits under prefers-reduced-motion.
 */
export function SmoothNumber({
  value,
  suffix,
  prefix,
  format,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  format?: Format;
  className?: string;
}) {
  const [reduced, setReduced] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return (
    <NumberFlow
      value={Number.isFinite(value) ? value : 0}
      suffix={suffix}
      prefix={prefix}
      format={format}
      animated={!reduced}
      className={`tabular-nums ${className ?? ''}`}
      transformTiming={{ duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
      spinTiming={{ duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
      opacityTiming={{ duration: 240, easing: 'ease-out' }}
    />
  );
}

/**
 * Inertial silky smooth scrolling via Lenis for desktop wheel/trackpad navigation.
 * Keeps native hardware touch momentum untouched on mobile and disables on reduced motion.
 */
export function useLenisScroll(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || prefersReducedMotion()) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const lenis = new Lenis({
      duration: 0.92,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.95,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [enabled]);
}

import { useEffect, useId, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
} from 'framer-motion';
import { SPRING_SNAPPY, prefersReducedMotion } from '../ui/motion.ts';

export type AgentOrbState = 'idle' | 'thinking' | 'streaming';
type DockSide = 'left' | 'right';
type DockState = { side: DockSide; yRatio: number };
type VelocitySample = { x: number; y: number; t: number };

const ORB_SIZE = 54;
const EDGE_MARGIN = 14;
const TOP_MARGIN = 72;
const BOTTOM_MARGIN = 20;
const INDICATOR_H = 44;
const DRAG_THRESHOLD = 6;
const STORAGE_KEY = 'tp-form-ai-orb-dock-v1';
const DEFAULT_DOCK: DockState = { side: 'right', yRatio: 0.46 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function rubberBand(value: number, min: number, max: number, factor = 0.22): number {
  if (value < min) return min - (min - value) * factor;
  if (value > max) return max + (value - max) * factor;
  return value;
}

function getViewportBounds() {
  if (typeof window === 'undefined') {
    return { minX: EDGE_MARGIN, maxX: 1440 - ORB_SIZE - EDGE_MARGIN, minY: TOP_MARGIN, maxY: 826 };
  }
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - ORB_SIZE - EDGE_MARGIN);
  const maxY = Math.max(TOP_MARGIN, window.innerHeight - ORB_SIZE - BOTTOM_MARGIN);
  return { minX: EDGE_MARGIN, maxX, minY: TOP_MARGIN, maxY };
}

function loadSavedDock(): DockState {
  if (typeof window === 'undefined') return DEFAULT_DOCK;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DOCK;
    const parsed = JSON.parse(raw) as Partial<DockState>;
    if ((parsed.side === 'left' || parsed.side === 'right') && typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)) {
      return { side: parsed.side, yRatio: clamp(parsed.yRatio, 0, 1) };
    }
  } catch {
    // Ignore storage read failures in restricted contexts.
  }
  return DEFAULT_DOCK;
}

function saveDock(dock: DockState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dock));
  } catch {
    // Ignore storage quota / privacy mode failures.
  }
}

function resolveDockPosition(dock: DockState) {
  const { minX, maxX, minY, maxY } = getViewportBounds();
  return {
    x: dock.side === 'left' ? minX : maxX,
    y: minY + (maxY - minY) * clamp(dock.yRatio, 0, 1),
  };
}

function computeReleaseVelocity(samples: VelocitySample[], now: number) {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  // If the user paused briefly before letting go, do not trigger a stale fling.
  if (now - last.t > 90) return { vx: 0, vy: 0 };
  const cutoff = last.t - 100;
  let first = samples[0];
  for (let i = samples.length - 2; i >= 0; i -= 1) {
    first = samples[i];
    if (first.t <= cutoff) break;
  }
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0.004) return { vx: 0, vy: 0 };
  return {
    vx: clamp((last.x - first.x) / dt, -2600, 2600),
    vy: clamp((last.y - first.y) / dt, -2600, 2600),
  };
}

export type OdysseyOrbColor =
  | 'blue'
  | 'orange'
  | 'red'
  | 'green'
  | 'purple'
  | 'yellow'
  | 'cyan'
  | 'pink'
  | 'indigo'
  | 'lime'
  | 'turquoise'
  | 'violet';

const ORB_BLINK_KEYFRAMES = `
@keyframes av-blink {
  0%, 88%, 100% { transform: scaleY(1); }
  93%            { transform: scaleY(0.07); }
  97%            { transform: scaleY(0.07); }
}
@keyframes av-blink-active {
  0%, 76%, 100% { transform: scaleY(1); }
  84%           { transform: scaleY(0.18); }
  91%           { transform: scaleY(1.08); }
}
`;

const ORB_PALETTES: Record<
  OdysseyOrbColor,
  { gradient: string; boxShadow: string; iris: string; shine: string }
> = {
  blue: {
    gradient: 'radial-gradient(circle at 50% 45%, #0d4d9a 0%, #3d7dd8 40%, #6fb3ff 68%, #e0eeff 100%)',
    boxShadow: '0 0 4px 0px rgba(20,102,216,.35), 0 0 16px 6px rgba(20,102,216,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #d4ecff 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  orange: {
    gradient: 'radial-gradient(circle at 50% 45%, #a63e10 0%, #e27a2a 40%, #ffb46a 68%, #ffe8cc 100%)',
    boxShadow: '0 0 4px 0px rgba(232,100,0,.35), 0 0 16px 6px rgba(232,100,0,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #ffd9b8 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  red: {
    gradient: 'radial-gradient(circle at 50% 45%, #a60033 0%, #e74668 40%, #ff8aaa 68%, #ffd6e8 100%)',
    boxShadow: '0 0 4px 0px rgba(223,24,92,.35), 0 0 16px 6px rgba(223,24,92,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #ffcde4 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  green: {
    gradient: 'radial-gradient(circle at 50% 45%, #0d6632 0%, #2a9d5f 40%, #6dd187 68%, #d1fadd 100%)',
    boxShadow: '0 0 4px 0px rgba(12,168,82,.35), 0 0 16px 6px rgba(12,168,82,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #c5f5d8 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  purple: {
    gradient: 'radial-gradient(circle at 50% 45%, #4a0080 0%, #8b3fd1 40%, #c896ff 68%, #e8d4ff 100%)',
    boxShadow: '0 0 4px 0px rgba(110,46,224,.35), 0 0 16px 6px rgba(110,46,224,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #e0c9ff 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  yellow: {
    gradient: 'radial-gradient(circle at 50% 45%, #8a5500 0%, #d4a000 40%, #ffc93a 68%, #fff5cc 100%)',
    boxShadow: '0 0 4px 0px rgba(214,142,0,.35), 0 0 16px 6px rgba(214,142,0,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #fff0a8 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  cyan: {
    gradient: 'radial-gradient(circle at 50% 45%, #003d66 0%, #0a8fb5 40%, #5dd4ff 68%, #cdf5ff 100%)',
    boxShadow: '0 0 4px 0px rgba(10,143,181,.35), 0 0 16px 6px rgba(10,143,181,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #d0f0ff 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  pink: {
    gradient: 'radial-gradient(circle at 50% 45%, #7a0055 0%, #d63384 40%, #ff6bb3 68%, #ffe5f5 100%)',
    boxShadow: '0 0 4px 0px rgba(214,51,132,.35), 0 0 16px 6px rgba(214,51,132,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #ffd6ed 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  indigo: {
    gradient: 'radial-gradient(circle at 50% 45%, #2d157a 0%, #4f46e5 40%, #8b7eff 68%, #ddd6ff 100%)',
    boxShadow: '0 0 4px 0px rgba(79,70,229,.35), 0 0 16px 6px rgba(79,70,229,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #e0d9ff 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  lime: {
    gradient: 'radial-gradient(circle at 50% 45%, #4a5910 0%, #84cc16 40%, #bef264 68%, #ecfccf 100%)',
    boxShadow: '0 0 4px 0px rgba(132,204,22,.35), 0 0 16px 6px rgba(132,204,22,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #f7fee8 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  turquoise: {
    gradient: 'radial-gradient(circle at 50% 45%, #1a5555 0%, #0d9488 40%, #2dd4bf 68%, #ccfbf1 100%)',
    boxShadow: '0 0 4px 0px rgba(13,148,136,.35), 0 0 16px 6px rgba(13,148,136,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #c0fdf5 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
  violet: {
    gradient: 'radial-gradient(circle at 50% 45%, #4a2a7a 0%, #a855f7 40%, #d8b4fe 68%, #f3e8ff 100%)',
    boxShadow: '0 0 4px 0px rgba(168,85,247,.35), 0 0 16px 6px rgba(168,85,247,.18), inset 0 0 0 1px rgba(255,255,255,.05)',
    iris: 'linear-gradient(135deg, #ffffff 0%, #ede9fe 100%)',
    shine: 'radial-gradient(ellipse at 30% 24%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.1) 50%, transparent 70%)',
  },
};

const ORB_SIZES = {
  sm: { orb: 'size-8', eye: 'w-1 h-1.5', eyeGap: 'gap-1.5', eyeY: '-translate-y-0.5' },
  md: { orb: 'size-12', eye: 'w-1.5 h-2.5', eyeGap: 'gap-2.5', eyeY: '-translate-y-0.5' },
  lg: { orb: 'size-16', eye: 'w-2 h-3', eyeGap: 'gap-3.5', eyeY: '-translate-y-1' },
} as const;

const ORB_SHAPES = {
  circle: 'rounded-full',
  square: 'rounded-[0%]',
  squircle: 'rounded-[40%]',
} as const;

let orbStyleInjected = false;
function ensureOrbStyles() {
  if (orbStyleInjected || typeof document === 'undefined') return;
  orbStyleInjected = true;
  const style = document.createElement('style');
  style.setAttribute('data-odyssey-orb', '');
  style.textContent = ORB_BLINK_KEYFRAMES;
  document.head.appendChild(style);
}

/**
 * 21st.dev @odysseyui/components-primitives-avatar (AI Orb Avatar).
 */
export function OdysseyAiOrbAvatar({
  blinking = true,
  color = 'blue',
  size = 'md',
  shape = 'circle',
  state = 'idle',
  interactive = true,
  className = '',
}: {
  blinking?: boolean;
  color?: OdysseyOrbColor;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'circle' | 'square' | 'squircle';
  state?: AgentOrbState;
  interactive?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/\W/g, '');
  const palette = ORB_PALETTES[color] ?? ORB_PALETTES.blue;
  const spec = ORB_SIZES[size] ?? ORB_SIZES.md;
  const reduced = prefersReducedMotion();
  const active = state !== 'idle';

  useEffect(() => {
    ensureOrbStyles();
  }, []);

  const eyeAnim = (delayMs: number) =>
    blinking && !reduced
      ? {
          animation: active
            ? `av-blink-active 1.6s ease-in-out ${delayMs}ms infinite`
            : `av-blink 3.6s ease-in-out ${delayMs}ms infinite`,
        }
      : undefined;

  return (
    <motion.div
      aria-hidden="true"
      whileTap={interactive && !reduced ? { scaleX: 1.15, scaleY: 1.3 } : undefined}
      transition={{ type: 'tween', duration: 0.8, ease: [0.34, 1.56, 0.64, 1] }}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${spec.orb} ${ORB_SHAPES[shape]} ${className}`}
      style={{ background: palette.gradient, boxShadow: palette.boxShadow }}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.2] mix-blend-overlay"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id={`av-n-${uid}`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        <rect width="100%" height="100%" filter={`url(#av-n-${uid})`} />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.2] mix-blend-overlay"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id={`av-g-${uid}`} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="3.2" numOctaves="1" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        <rect width="100%" height="100%" filter={`url(#av-g-${uid})`} />
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: palette.shine }} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 blur-[2px]"
        style={{ background: 'radial-gradient(circle at 62% 68%, rgba(0,0,0,0.18) 0%, transparent 55%)' }}
      />
      <motion.div
        animate={
          active && !reduced
            ? { x: state === 'thinking' ? [-1.5, 1.5, -1.5] : [0, 0.8, 0, -0.8, 0] }
            : { x: 0 }
        }
        transition={active ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
        className={`relative z-10 flex items-center ${spec.eyeGap} ${spec.eyeY}`}
      >
        <div className={`rounded-full ${spec.eye}`} style={{ background: palette.iris, ...eyeAnim(0) }} />
        <div className={`rounded-full ${spec.eye}`} style={{ background: palette.iris, ...eyeAnim(60) }} />
      </motion.div>
    </motion.div>
  );
}

/**
 * Compact header companion Orb powered by @odysseyui/components-primitives-avatar.
 */
export function AgentOrb({ state }: { state: AgentOrbState }) {
  const active = state !== 'idle';

  return (
    <div aria-hidden="true" className="relative flex size-8 shrink-0 items-center justify-center rounded-full">
      {active && !prefersReducedMotion() && (
        <motion.span
          animate={{ scale: [1, 1.24, 1], opacity: [0.35, 0.72, 0.35] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -inset-1 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(59,130,246,0.45) 0%, rgba(147,197,253,0) 72%)',
          }}
        />
      )}
      <OdysseyAiOrbAvatar size="sm" color="blue" state={state} />
    </div>
  );
}

/**
 * Draggable, magnetic edge-docking blinking Orb companion button that opens the AI Studio drawer.
 * Tracks pointer 1:1 via MotionValues (no per-frame React re-renders) and snaps to the nearest
 * left/right viewport edge on release with velocity-seeded spring physics and localStorage memory.
 */
export function FloatingAiOrbButton({
  open,
  onOpen,
  state = 'idle',
}: {
  open: boolean;
  onOpen: () => void;
  state?: AgentOrbState;
}) {
  const [dock, setDock] = useState<DockState>(() => loadSavedDock());
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewSide, setPreviewSide] = useState<DockSide>(dock.side);

  const initialPosRef = useRef<{ x: number; y: number } | null>(null);
  if (!initialPosRef.current) {
    initialPosRef.current = resolveDockPosition(dock);
  }
  const x = useMotionValue(initialPosRef.current.x);
  const y = useMotionValue(initialPosRef.current.y);
  const indicatorY = useTransform(y, (val) => {
    const { minY, maxY } = getViewportBounds();
    return clamp(val, minY, maxY) + (ORB_SIZE - INDICATOR_H) / 2;
  });

  const dockRef = useRef<DockState>(dock);
  const previewSideRef = useRef<DockSide>(dock.side);
  const draggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const xAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const yAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startOrbX: number;
    startOrbY: number;
    moved: boolean;
    samples: VelocitySample[];
  } | null>(null);

  useEffect(() => {
    const handleResize = () => {
      if (draggingRef.current) return;
      xAnimRef.current?.stop();
      yAnimRef.current?.stop();
      const next = resolveDockPosition(dockRef.current);
      x.set(next.x);
      y.set(next.y);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      xAnimRef.current?.stop();
      yAnimRef.current?.stop();
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, [x, y]);

  useEffect(() => {
    if (open) {
      setHovered(false);
      setPressed(false);
      setDragging(false);
      draggingRef.current = false;
      gestureRef.current = null;
    }
  }, [open]);

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Allow catching the orb mid-flight during a spring snap with zero jump.
    xAnimRef.current?.stop();
    yAnimRef.current?.stop();
    e.currentTarget.setPointerCapture(e.pointerId);
    setPressed(true);
    const startOrbX = x.get();
    const startOrbY = y.get();
    gestureRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOrbX,
      startOrbY,
      moved: false,
      samples: [{ x: startOrbX, y: startOrbY, t: performance.now() }],
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startClientX;
    const dy = e.clientY - g.startClientY;

    if (!g.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      g.moved = true;
      draggingRef.current = true;
      setPressed(false);
      setDragging(true);
      setHovered(false);
    }

    const { minX, maxX, minY, maxY } = getViewportBounds();
    const nextX = rubberBand(g.startOrbX + dx, minX, maxX);
    const nextY = rubberBand(g.startOrbY + dy, minY, maxY);
    x.set(nextX);
    y.set(nextY);

    const now = performance.now();
    g.samples.push({ x: nextX, y: nextY, t: now });
    if (g.samples.length > 6) g.samples.shift();

    const candidateSide: DockSide = nextX + ORB_SIZE / 2 < window.innerWidth / 2 ? 'left' : 'right';
    if (candidateSide !== previewSideRef.current) {
      previewSideRef.current = candidateSide;
      setPreviewSide(candidateSide);
    }
  }

  function finishGesture(e: React.PointerEvent<HTMLButtonElement>) {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setPressed(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!g.moved) return;

    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 120);

    draggingRef.current = false;
    setDragging(false);

    const { vx, vy } = computeReleaseVelocity(g.samples, performance.now());
    const { minX, maxX, minY, maxY } = getViewportBounds();
    const projectedCenterX = x.get() + ORB_SIZE / 2 + vx * 0.14;
    const targetSide: DockSide = projectedCenterX < window.innerWidth / 2 ? 'left' : 'right';
    const targetX = targetSide === 'left' ? minX : maxX;
    const targetY = clamp(y.get() + vy * 0.08, minY, maxY);
    const yRatio = maxY > minY ? (targetY - minY) / (maxY - minY) : DEFAULT_DOCK.yRatio;

    const nextDock: DockState = { side: targetSide, yRatio };
    dockRef.current = nextDock;
    previewSideRef.current = targetSide;
    setDock(nextDock);
    setPreviewSide(targetSide);
    saveDock(nextDock);

    if (prefersReducedMotion()) {
      const reduced = { duration: 0.16, ease: [0.23, 1, 0.32, 1] as const };
      xAnimRef.current = animate(x, targetX, reduced);
      yAnimRef.current = animate(y, targetY, reduced);
    } else {
      xAnimRef.current = animate(x, targetX, {
        type: 'spring',
        duration: 0.46,
        bounce: 0.22,
        velocity: vx,
      });
      yAnimRef.current = animate(y, targetY, {
        type: 'spring',
        duration: 0.44,
        bounce: 0.16,
        velocity: vy,
      });
    }
  }

  function handleClick() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onOpen();
  }

  const reduced = prefersReducedMotion();
  const isLeft = dock.side === 'left';
  const enterOffsetX = isLeft ? -18 : 18;

  return (
    <>
      {/* Subtle magnetic edge-dock target indicator shown only while dragging */}
      <AnimatePresence>
        {!open && dragging && (
          <motion.span
            key={previewSide}
            aria-hidden="true"
            initial={{ opacity: 0, scaleY: 0.6 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0.6 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            style={{ y: indicatorY }}
            className={`pointer-events-none fixed top-0 z-20 hidden h-[44px] w-1 rounded-full bg-[#3B82F6]/45 shadow-[0_0_14px_rgba(59,130,246,0.55)] md:block ${
              previewSide === 'left' ? 'left-1' : 'right-1'
            }`}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!open && (
          <motion.div
            style={{ x, y }}
            className="fixed top-0 left-0 z-30 hidden size-[54px] md:block"
          >
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: enterOffsetX, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: enterOffsetX, scale: 0.9 }}
              transition={SPRING_SNAPPY}
              className="relative size-full"
            >
              {/* Hover-only frosted label auto-flipped away from the docked edge */}
              <AnimatePresence>
                {hovered && !dragging && (
                  <motion.div
                    initial={reduced ? { opacity: 0 } : { opacity: 0, x: isLeft ? -8 : 8, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: isLeft ? -6 : 6, scale: 0.96 }}
                    transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                    className={`tp-glass-heavy pointer-events-none absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#BFD3EE]/85 px-3 py-1.5 text-xs font-semibold text-[#121A2B] ${
                      isLeft ? 'left-full ml-2.5' : 'right-full mr-2.5'
                    }`}
                  >
                    <span>AI 助手</span>
                    <kbd className="rounded bg-[#EBF2FC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#475569]">
                      ⌘J
                    </kbd>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                data-dock-side={dock.side}
                onClick={handleClick}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishGesture}
                onPointerCancel={finishGesture}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch' && !draggingRef.current) setHovered(true);
                }}
                onPointerLeave={() => setHovered(false)}
                onFocus={() => {
                  if (!draggingRef.current) setHovered(true);
                }}
                onBlur={() => setHovered(false)}
                animate={
                  reduced
                    ? undefined
                    : {
                        scale: dragging ? 1.08 : pressed ? 0.93 : hovered ? 1.06 : 1,
                        y: !dragging && !pressed && hovered ? -1 : 0,
                      }
                }
                transition={SPRING_SNAPPY}
                aria-label="展开 AI 建表助手 (⌘J)，可拖动至屏幕左右边缘"
                className={`group relative flex size-[54px] select-none touch-none items-center justify-center rounded-full border bg-white/90 p-[4px] backdrop-blur-xl transition-[border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                  dragging
                    ? 'cursor-grabbing border-[#3B82F6] shadow-[0_24px_48px_-10px_rgba(37,99,235,0.48),0_4px_14px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,1)]'
                    : 'cursor-grab border-[#BFD3EE]/85 shadow-[0_14px_34px_-10px_rgba(37,99,235,0.34),0_2px_8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] hover:border-[#60A5FA] hover:shadow-[0_18px_40px_-8px_rgba(37,99,235,0.46),0_2px_10px_rgba(15,23,42,0.08)]'
                }`}
              >
                {/* Subtle ambient ice-blue halo breathing beneath the porcelain bezel */}
                {!reduced && (
                  <motion.span
                    aria-hidden="true"
                    animate={{
                      scale: dragging || hovered ? [1.06, 1.18, 1.06] : [0.98, 1.08, 0.98],
                      opacity: dragging ? [0.6, 0.85, 0.6] : hovered ? [0.5, 0.8, 0.5] : [0.22, 0.42, 0.22],
                    }}
                    transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute -inset-2 -z-10 rounded-full"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(96,165,250,0.48) 0%, rgba(147,197,253,0) 70%)',
                    }}
                  />
                )}

                {/* Inner glowing @odysseyui AI Orb Avatar */}
                <span className="pointer-events-none relative flex size-full items-center justify-center rounded-full">
                  <OdysseyAiOrbAvatar
                    size="md"
                    color="blue"
                    state={state}
                    interactive={false}
                    className="!size-full"
                  />
                </span>

                {/* Active task pulse dot only when AI runs in the background while collapsed */}
                {state !== 'idle' && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0.5 bottom-0.5 flex size-3 items-center justify-center rounded-full bg-white shadow-xs"
                  >
                    <span className="size-1.5 animate-pulse rounded-full bg-[#38BDF8]" />
                  </span>
                )}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

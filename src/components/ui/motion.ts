import confetti from 'canvas-confetti';

/* Critically damped & Apple HIG physical springs (zero sluggish overshoot) */
export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 38,
  mass: 0.78,
};

export const SPRING_FLUID = {
  type: 'spring' as const,
  visualDuration: 0.34,
  bounce: 0,
};

export const SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 620,
  damping: 34,
  mass: 0.6,
};

export const SPRING_SMOOTH = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 34,
  mass: 0.88,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 36,
  mass: 0.85,
};

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_APPLE_SHEET = [0.32, 0.72, 0, 1] as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isDarkHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  let clean = hex.slice(1).trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.42;
}

export function fireGlacialConfetti(): void {
  if (prefersReducedMotion()) return;
  try {
    void confetti({
      particleCount: 58,
      spread: 72,
      origin: { y: 0.62 },
      colors: ['#2563EB', '#60A5FA', '#93C5FD', '#BAE6FD', '#FFFFFF', '#1E293B'],
      disableForReducedMotion: true,
    });
  } catch {
    // ignore in headless / non-canvas environments
  }
}

export const fireMonochromeConfetti = fireGlacialConfetti;

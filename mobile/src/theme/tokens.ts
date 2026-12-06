import { Platform, StyleSheet } from 'react-native';

export const colors = {
  stage: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceSubtle: '#F8F9FB',
  chipWash: '#F1F2F5',
  glass: 'rgba(255,255,255,0.82)',
  obsidian: '#111318',
  obsidianPressed: '#090B0E',
  sapphire: '#2563EB',
  sapphireLight: '#3B82F6',
  sapphireWash: '#EFF6FF',
  iceBorder: '#E2E5EB',
  borderStrong: '#CFD4DE',
  hairline: 'rgba(17,19,24,0.08)',
  ink: '#141820',
  secondary: '#525866',
  muted: '#7C8391',
  published: '#059669',
  publishedWash: '#ECFDF5',
  draft: '#525866',
  draftWash: '#F1F2F5',
  paused: '#B45309',
  pausedWash: '#FFFBEB',
  danger: '#DC2626',
  dangerWash: '#FEF2F2',
  backdrop: 'rgba(17,19,24,0.32)',
  legacyStage: '#EEF3FA',
  legacyObsidian: '#152036',
  legacyObsidianPressed: '#0F172A',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 } as const;
export const radii = { sm: 8, md: 12, lg: 16, card: 15, dock: 25, sheet: 24, pill: 999 } as const;

export const motion = {
  pressScale: 0.97,
  cardPressScale: 0.985,
  pressDuration: 85,
  pressInMs: 85,
  pressOut: { duration: 240, dampingRatio: 0.78 },
  capsule: { duration: 280, dampingRatio: 0.86 },
  popover: { duration: 240, dampingRatio: 0.84 },
  popoverExitMs: 130,
  sheet: { duration: 310, dampingRatio: 0.86 },
  sheetExit: { duration: 230, dampingRatio: 1.0 },
  toast: { duration: 260, dampingRatio: 0.84 },
  progress: { duration: 360, dampingRatio: 0.90 },
  barGrowMs: 460,
  orbTap: { damping: 13, stiffness: 190, mass: 0.7 },
  orbPress: { duration: 160, dampingRatio: 0.72 },
  orbRelease: { duration: 360, dampingRatio: 0.62 },
  orbBreathMs: 3800,
  staggerMs: 40,
  staggerCap: 6,
} as const;

export const typography = StyleSheet.create({
  body: { color: colors.ink, fontSize: 13.5, lineHeight: 19 },
  title: { color: colors.ink, fontSize: 16.5, fontWeight: '600', letterSpacing: -0.35, includeFontPadding: false },
  secondary: { color: colors.secondary, fontSize: 12, lineHeight: 17 },
  numbers: { fontVariant: ['tabular-nums'] },
});

export const shadows = StyleSheet.create({
  ceramic: { boxShadow: '0px 2px 10px rgba(17,19,24,0.035), 0px 1px 2px rgba(17,19,24,0.025)' },
  floating: { boxShadow: '0px 8px 22px rgba(17,19,24,0.07), 0px 2px 5px rgba(17,19,24,0.035)' },
});

export const targetSize = 44;
export const hairlineWidth = Platform.OS === 'web' ? 1 : StyleSheet.hairlineWidth;

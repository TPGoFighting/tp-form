import { Platform, StyleSheet } from 'react-native';

export const colors = {
  stage: '#EEF3FA',
  surface: '#FFFFFF',
  glass: 'rgba(255,255,255,0.84)',
  obsidian: '#152036',
  obsidianPressed: '#0F172A',
  sapphire: '#2563EB',
  sapphireLight: '#3B82F6',
  sapphireWash: '#EFF6FF',
  iceBorder: '#BFD3EE',
  hairline: 'rgba(186,206,236,0.58)',
  ink: '#121A2B',
  secondary: '#475569',
  muted: '#64748B',
  published: '#059669',
  publishedWash: '#ECFDF5',
  draft: '#475569',
  draftWash: '#F1F5F9',
  paused: '#B45309',
  pausedWash: '#FFFBEB',
  danger: '#DC2626',
  dangerWash: '#FEF2F2',
  backdrop: 'rgba(18,26,43,0.42)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 10, md: 16, lg: 22, dock: 32, pill: 999 } as const;
export const motion = {
  pressScale: 0.97,
  pressDuration: 110,
  sheet: { duration: 300, dampingRatio: 0.85 },
  orbTap: { damping: 13, stiffness: 190, mass: 0.7 },
} as const;

export const typography = StyleSheet.create({
  body: { color: colors.ink, fontSize: 15 },
  title: { color: colors.ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.6, includeFontPadding: false },
  secondary: { color: colors.secondary, fontSize: 13 },
  numbers: { fontVariant: ['tabular-nums'] },
});

export const shadows = StyleSheet.create({
  ceramic: { boxShadow: '0px 7px 19px rgba(43,86,151,0.10)' },
  floating: { boxShadow: '0px 9px 26px rgba(15,23,42,0.10)' },
});

export const targetSize = 44;
export const hairlineWidth = Platform.OS === 'web' ? 1 : StyleSheet.hairlineWidth;

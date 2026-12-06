import type { ResolvedShareCoverKey } from '../shared/shareMeta';

export const shareCovers: Record<ResolvedShareCoverKey, { square: number; wide: number }> = {
  cube: { square: require('../../assets/share/sq-cube.jpg'), wide: require('../../assets/share/og-cube.jpg') },
  arcade: { square: require('../../assets/share/sq-arcade.jpg'), wide: require('../../assets/share/og-arcade.jpg') },
  gallery: { square: require('../../assets/share/sq-gallery.jpg'), wide: require('../../assets/share/og-gallery.jpg') },
  checklist: { square: require('../../assets/share/sq-checklist.jpg'), wide: require('../../assets/share/og-checklist.jpg') },
  dawn: { square: require('../../assets/share/sq-dawn.jpg'), wide: require('../../assets/share/og-dawn.jpg') },
  desk: { square: require('../../assets/share/sq-desk.jpg'), wide: require('../../assets/share/og-desk.jpg') },
  atrium: { square: require('../../assets/share/sq-atrium.jpg'), wide: require('../../assets/share/og-atrium.jpg') },
  mist: { square: require('../../assets/share/sq-mist.jpg'), wide: require('../../assets/share/og-mist.jpg') },
  orb: { square: require('../../assets/share/sq-orb.jpg'), wide: require('../../assets/share/og-orb.jpg') },
  library: { square: require('../../assets/share/sq-library.jpg'), wide: require('../../assets/share/og-library.jpg') },
  moon: { square: require('../../assets/share/sq-moon.jpg'), wide: require('../../assets/share/og-moon.jpg') },
};

export const brandImages = {
  welcomeHeroPrimary: require('../../assets/images/welcome-hero-primary.png') as number,
  welcomeHeroSecondary: require('../../assets/images/welcome-hero-secondary.png') as number,
  emptyWorkspace: require('../../assets/images/empty-workspace.png') as number,
  emptyResponses: require('../../assets/images/empty-responses.png') as number,
  successCelebration: require('../../assets/images/success-celebration.png') as number,
  appIcon: require('../../assets/images/app-icon.png') as number,
  adaptiveIcon: require('../../assets/images/adaptive-icon.png') as number,
  splashMark: require('../../assets/images/splash-mark.png') as number,
};

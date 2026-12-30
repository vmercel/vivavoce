import type { DifficultyLevel, RankGrade } from '@vivavo/shared';

export type ThemeMode = 'dark' | 'light';

export const FONTS = {
  display: 'PlusJakartaSans_800ExtraBold',
  heading: 'PlusJakartaSans_700Bold',
  semiBold: 'PlusJakartaSans_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const AURORA_GRADIENTS = {
  heroBg: ['#0A1428', '#060913', '#0D0B1E'] as const,
  proGold: ['#F59E0B', '#F97316'] as const,
  primaryCta: ['#06E5C3', '#0EA5E9', '#6366F1'] as const,
  surfaceSheen: [
    'rgba(255, 255, 255, 0.06)',
    'rgba(148, 163, 184, 0.015)',
    'rgba(6, 229, 195, 0.03)',
  ] as const,
  auroraCyanViolet: [
    'rgba(6, 229, 195, 0.22)',
    'rgba(14, 165, 233, 0.14)',
    'rgba(139, 92, 246, 0.20)',
  ] as const,
  dangerAlert: ['#F43F5E', '#E11D48'] as const,
} as const;

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryGlow: string;
  onPrimary: string;
  accent: string;
  accentGlow: string;
  danger: string;
  dangerGlow: string;
  warning: string;
  warningGlow: string;
  success: string;
  successGlow: string;
  codeBg: string;
  codeBorder: string;
  overlay: string;
  cardSpecular: string;
}

/**
 * Midnight Aurora Obsidian — deep midnight sapphire-obsidian surfaces,
 * luminous hairline glass borders, electric aurora cyan & violet accents.
 */
export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bg: '#060913',
  surface: '#0E1424',
  surfaceElevated: '#151F36',
  surfaceMuted: '#0A101E',
  border: 'rgba(148, 163, 184, 0.16)',
  borderSubtle: 'rgba(148, 163, 184, 0.09)',
  text: '#F8FAFC',
  textSecondary: '#A5B4CF',
  textMuted: '#64748B',
  primary: '#06E5C3',
  primaryGlow: 'rgba(6, 229, 195, 0.24)',
  onPrimary: '#031215',
  accent: '#8B5CF6',
  accentGlow: 'rgba(139, 92, 246, 0.26)',
  danger: '#F43F5E',
  dangerGlow: 'rgba(244, 63, 94, 0.24)',
  warning: '#F59E0B',
  warningGlow: 'rgba(245, 158, 11, 0.24)',
  success: '#10B981',
  successGlow: 'rgba(16, 185, 129, 0.24)',
  codeBg: '#050811',
  codeBorder: 'rgba(148, 163, 184, 0.16)',
  overlay: 'rgba(3, 6, 14, 0.88)',
  cardSpecular: 'rgba(255, 255, 255, 0.09)',
};

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bg: '#F3F6FB',
  surface: '#FFFFFF',
  surfaceElevated: '#EEF3FA',
  surfaceMuted: '#E6EDF7',
  border: '#D4DFEE',
  borderSubtle: 'rgba(15, 23, 42, 0.08)',
  text: '#0B1220',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#00A88F',
  primaryGlow: 'rgba(0, 168, 143, 0.18)',
  onPrimary: '#FFFFFF',
  accent: '#7C3AED',
  accentGlow: 'rgba(124, 58, 237, 0.16)',
  danger: '#E11D48',
  dangerGlow: 'rgba(225, 29, 72, 0.14)',
  warning: '#D97706',
  warningGlow: 'rgba(217, 119, 6, 0.14)',
  success: '#059669',
  successGlow: 'rgba(5, 150, 105, 0.14)',
  codeBg: '#060913',
  codeBorder: 'rgba(148, 163, 184, 0.18)',
  overlay: 'rgba(11, 18, 32, 0.64)',
  cardSpecular: 'rgba(255, 255, 255, 0.82)',
};

export interface RankColorToken {
  bg: string;
  border: string;
  text: string;
  glow: string;
  label: string;
}

export const RANK_COLORS: Record<RankGrade, RankColorToken> = {
  S: {
    bg: 'rgba(251, 191, 36, 0.16)',
    border: '#FBBF24',
    text: '#FCD34D',
    glow: 'rgba(251, 191, 36, 0.42)',
    label: 'Principal Bar',
  },
  A: {
    bg: 'rgba(6, 229, 195, 0.15)',
    border: '#06E5C3',
    text: '#2DD4BF',
    glow: 'rgba(6, 229, 195, 0.36)',
    label: 'Strong Hire',
  },
  B: {
    bg: 'rgba(56, 189, 248, 0.15)',
    border: '#38BDF8',
    text: '#7DD3FC',
    glow: 'rgba(56, 189, 248, 0.32)',
    label: 'Solid Bar',
  },
  C: {
    bg: 'rgba(245, 158, 11, 0.15)',
    border: '#F59E0B',
    text: '#FBBF24',
    glow: 'rgba(245, 158, 11, 0.30)',
    label: 'Borderline',
  },
  D: {
    bg: 'rgba(251, 113, 133, 0.15)',
    border: '#FB7185',
    text: '#FDA4AF',
    glow: 'rgba(251, 113, 133, 0.30)',
    label: 'Gaps Found',
  },
  F: {
    bg: 'rgba(244, 63, 94, 0.18)',
    border: '#F43F5E',
    text: '#FB7185',
    glow: 'rgba(244, 63, 94, 0.38)',
    label: 'Bar Not Met',
  },
};

export interface DomainColorToken {
  primary: string;
  secondary: string;
  bg: string;
  border: string;
  glow: string;
  label: string;
  shortLabel: string;
}

export const DOMAIN_COLORS: Record<string, DomainColorToken> = {
  python: {
    primary: '#38BDF8',
    secondary: '#2563EB',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
    glow: 'rgba(56, 189, 248, 0.28)',
    label: 'Python Engineering',
    shortLabel: 'Python',
  },
  ml: {
    primary: '#10B981',
    secondary: '#059669',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.45)',
    glow: 'rgba(16, 185, 129, 0.28)',
    label: 'Machine Learning',
    shortLabel: 'ML',
  },
  'data-science': {
    primary: '#A78BFA',
    secondary: '#7C3AED',
    bg: 'rgba(167, 139, 250, 0.14)',
    border: 'rgba(167, 139, 250, 0.45)',
    glow: 'rgba(167, 139, 250, 0.28)',
    label: 'Data Science',
    shortLabel: 'Data Sci',
  },
  mlops: {
    primary: '#F59E0B',
    secondary: '#EA580C',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
    glow: 'rgba(245, 158, 11, 0.28)',
    label: 'MLOps & Systems',
    shortLabel: 'MLOps',
  },
  ai: {
    primary: '#FB7185',
    secondary: '#E11D48',
    bg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.45)',
    glow: 'rgba(251, 113, 133, 0.28)',
    label: 'AI & Deep Learning',
    shortLabel: 'AI / DL',
  },
  genai: {
    primary: '#06E5C3',
    secondary: '#D946EF',
    bg: 'rgba(6, 229, 195, 0.14)',
    border: 'rgba(6, 229, 195, 0.45)',
    glow: 'rgba(6, 229, 195, 0.30)',
    label: 'GenAI & LLMs',
    shortLabel: 'GenAI',
  },
  'agentic-ai': {
    primary: '#F97316',
    secondary: '#EC4899',
    bg: 'rgba(249, 115, 22, 0.14)',
    border: 'rgba(249, 115, 22, 0.45)',
    glow: 'rgba(249, 115, 22, 0.30)',
    label: 'Agentic AI',
    shortLabel: 'Agentic',
  },
};

export function getDomainColor(slug: string): DomainColorToken {
  const normalized = slug.toLowerCase();
  if (DOMAIN_COLORS[normalized]) {
    return DOMAIN_COLORS[normalized];
  }
  return {
    primary: '#06E5C3',
    secondary: '#8B5CF6',
    bg: 'rgba(6, 229, 195, 0.14)',
    border: 'rgba(6, 229, 195, 0.45)',
    glow: 'rgba(6, 229, 195, 0.24)',
    label: slug,
    shortLabel: slug,
  };
}

export interface LevelColorToken {
  bg: string;
  border: string;
  text: string;
  dot: string;
  shortLabel: string;
  name: string;
}

export const LEVEL_COLORS: Record<DifficultyLevel, LevelColorToken> = {
  1: {
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.42)',
    text: '#34D399',
    dot: '#10B981',
    shortLabel: 'L1 Cloze',
    name: 'Apprentice',
  },
  2: {
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.42)',
    text: '#38BDF8',
    dot: '#0EA5E9',
    shortLabel: 'L2 Bug Hunt',
    name: 'Practitioner',
  },
  3: {
    bg: 'rgba(139, 92, 246, 0.15)',
    border: 'rgba(139, 92, 246, 0.45)',
    text: '#A78BFA',
    dot: '#8B5CF6',
    shortLabel: 'L3 Trade-Offs',
    name: 'Engineer',
  },
  4: {
    bg: 'rgba(245, 158, 11, 0.15)',
    border: 'rgba(245, 158, 11, 0.45)',
    text: '#FBBF24',
    dot: '#F59E0B',
    shortLabel: 'L4 Critique',
    name: 'Senior',
  },
  5: {
    bg: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(244, 63, 94, 0.48)',
    text: '#FB7185',
    dot: '#F43F5E',
    shortLabel: 'L5 Scenario',
    name: 'Principal',
  },
};

export const SPACING = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const MONO_FONT = FONTS.mono;

export const TYPOGRAPHY = {
  display: {
    fontFamily: FONTS.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.9,
  },
  hero: {
    fontFamily: FONTS.display,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
  },
  h1: {
    fontFamily: FONTS.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: FONTS.heading,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
  },
  h3: {
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.15,
  },
  body: {
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyMedium: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
  },
  caption: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
  },
  micro: {
    fontFamily: FONTS.heading,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.6,
  },
  mono: {
    fontFamily: FONTS.mono,
    fontSize: 12,
    lineHeight: 18,
  },
} as const;

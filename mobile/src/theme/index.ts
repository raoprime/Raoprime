import { Platform, StyleSheet, type TextStyle } from 'react-native';

/**
 * Raoprime Studio Design System v3.0.0
 * Architectural obsidian surfaces, crisp 0.5px hairlines, tonal hierarchy,
 * refined symbol discipline, and hardware-native contrast.
 */
export const Colors = {
  background: '#08080A',
  surface: '#111115',
  surfaceElevated: '#18181E',
  surfaceHighest: '#22222A',
  surfaceInteractive: '#1C1C23',
  surfacePressed: 'rgba(255, 255, 255, 0.06)',
  surfaceTint: 'rgba(255, 255, 255, 0.045)',
  surfaceGlass: 'rgba(10, 10, 13, 0.94)',
  tabBarGlass: '#0A0A0D',
  hairline: 'rgba(255, 255, 255, 0.08)',
  hairlineStrong: 'rgba(255, 255, 255, 0.14)',
  tabBarRim: 'rgba(255, 255, 255, 0.08)',
  chipSurface: 'rgba(255, 255, 255, 0.06)',
  tabBarBg: '#0A0A0D',

  textPrimary: '#F4F4F6',
  textSecondary: '#9A9AA6',
  textMuted: '#646470',
  textInverse: '#08080A',

  accentWhite: '#FFFFFF',
  accentBlue: '#60A5FA',
  accentBlueMuted: 'rgba(96, 165, 250, 0.14)',
  accentGreen: '#34D399',
  accentGreenSoft: 'rgba(52, 211, 153, 0.13)',
  accentRed: '#F87171',
  accentRedSoft: 'rgba(248, 113, 113, 0.14)',
  ytRed: '#E11D48',
  ytRedSoft: 'rgba(225, 29, 72, 0.14)',
  accentAmber: '#FBBF24',

  borderSubtle: 'rgba(255, 255, 255, 0.07)',
  borderLight: 'rgba(255, 255, 255, 0.13)',
  borderFocus: 'rgba(255, 255, 255, 0.36)',

  bubbleOutbound: '#2563EB',
  bubbleInbound: '#15151B',
  bubbleOutboundText: '#FFFFFF',
  bubbleInboundText: '#F4F4F6',
} as const;

export const HairlineWidth = StyleSheet.hairlineWidth;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radii = {
  sm: 8,
  md: 10,
  lg: 14,
  xl: 18,
  xxl: 22,
  pill: 9999,
} as const;

export const Motion = {
  fast: 110,
  base: 200,
  slow: 300,
  spring: {
    damping: 20,
    stiffness: 240,
    mass: 0.85,
  },
} as const;

export const Fonts = {
  displayMedium: 'PlusJakartaSans_500Medium',
  displaySemiBold: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const Typography = {
  heroTitle: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.45,
    color: Colors.textPrimary,
  },
  sectionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.25,
    color: Colors.textPrimary,
  },
  cardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14.5,
    lineHeight: 19,
    color: Colors.textPrimary,
  },
  body: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textPrimary,
  },
  subhead: {
    fontFamily: Fonts.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  caption: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11.5,
    lineHeight: 16,
    color: Colors.textSecondary,
  },
  metric: {
    fontFamily: Fonts.displaySemiBold,
    fontSize: 18,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
    color: Colors.textPrimary,
  },
} as const satisfies Record<string, TextStyle>;

export const WebInputReset: TextStyle = Platform.select({
  web: {
    outlineStyle: 'none',
    outlineWidth: 0,
    boxShadow: 'none',
  } as unknown as TextStyle,
  default: {},
});

export const DefaultServerConfig = {
  productionUrl: 'https://raoprime.onrender.com',
  localUrl: 'http://localhost:4000',
} as const;

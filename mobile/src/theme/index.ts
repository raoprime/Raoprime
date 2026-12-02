import { Platform, StyleSheet, type TextStyle } from 'react-native';

/**
 * Raoprime Studio Design System v3.1.1
 * Grounded #0A0A0A dark canvas, #141414 / #1A1A1A elevated surfaces, #D71920
 * Raoprime Brand Red active accents, and crisp hairline contrast.
 */
export const Colors = {
  background: '#0A0A0A',
  surface: '#141414',
  surfaceElevated: '#1A1A1A',
  surfaceHighest: '#242429',
  surfaceInteractive: '#1E1E22',
  surfacePressed: 'rgba(255, 255, 255, 0.06)',
  surfaceTint: 'rgba(255, 255, 255, 0.045)',
  surfaceGlass: 'rgba(10, 10, 10, 0.94)',
  tabBarGlass: '#0A0A0A',
  hairline: 'rgba(255, 255, 255, 0.08)',
  hairlineStrong: 'rgba(255, 255, 255, 0.14)',
  tabBarRim: 'rgba(255, 255, 255, 0.08)',
  chipSurface: 'rgba(255, 255, 255, 0.06)',
  tabBarBg: '#0A0A0A',

  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  textInverse: '#0A0A0A',

  accentWhite: '#FFFFFF',
  brandRed: '#D71920',
  brandRedSoft: 'rgba(215, 25, 32, 0.16)',
  brandRedBorder: 'rgba(215, 25, 32, 0.42)',
  accentBlue: '#60A5FA',
  accentBlueMuted: 'rgba(96, 165, 250, 0.14)',
  accentGreen: '#34D399',
  accentGreenSoft: 'rgba(52, 211, 153, 0.13)',
  accentRed: '#F87171',
  accentRedSoft: 'rgba(248, 113, 113, 0.14)',
  ytRed: '#D71920',
  ytRedSoft: 'rgba(215, 25, 32, 0.16)',
  accentAmber: '#FBBF24',

  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.14)',
  borderFocus: 'rgba(215, 25, 32, 0.65)',

  bubbleOutbound: '#1E1E24',
  bubbleInbound: '#141414',
  bubbleOutboundText: '#FFFFFF',
  bubbleInboundText: '#FFFFFF',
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

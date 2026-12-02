import { Platform, type TextStyle } from 'react-native';

/**
 * Single Obsidian Design System for Raoprime Mobile (2026 flagship dark craft).
 * Every visual token originates here so screens share exact elevation, rhythm, and contrast.
 */
export const Colors = {
  background: '#0F0F11',
  surface: '#17171A',
  surfaceElevated: '#1F2024',
  surfaceHighest: '#28292E',
  surfaceInteractive: '#27272A',
  surfacePressed: 'rgba(255, 255, 255, 0.08)',
  surfaceGlass: 'rgba(15, 15, 17, 0.94)',
  tabBarBg: 'rgba(15, 15, 17, 0.96)',

  textPrimary: '#F1F1F1',
  textSecondary: '#AAAAAA',
  textMuted: '#71717A',
  textInverse: '#0F0F0F',

  accentWhite: '#FFFFFF',
  accentBlue: '#3EA6FF',
  accentBlueMuted: 'rgba(62, 166, 255, 0.14)',
  accentGreen: '#2BA640',
  accentGreenSoft: 'rgba(43, 166, 64, 0.16)',
  accentRed: '#FF0033',
  accentRedSoft: 'rgba(255, 0, 51, 0.14)',
  accentAmber: '#F59E0B',

  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  borderLight: 'rgba(255, 255, 255, 0.10)',
  borderFocus: '#3EA6FF',

  bubbleOutbound: '#1A2536',
  bubbleInbound: '#18191D',
  bubbleOutboundText: '#F3F6FA',
  bubbleInboundText: '#ECEEF2',
} as const;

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
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 9999,
} as const;

export const Shadows = {
  card: '0 2px 10px rgba(0, 0, 0, 0.35)',
  raised: '0 8px 24px rgba(0, 0, 0, 0.45)',
  floating: '0 12px 32px rgba(0, 0, 0, 0.65)',
} as const;

export const Motion = {
  fast: 120,
  base: 220,
  slow: 320,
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
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  sectionTitle: {
    fontFamily: Fonts.displayMedium,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.35,
    color: Colors.textPrimary,
  },
  cardTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 20,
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
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  caption: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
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

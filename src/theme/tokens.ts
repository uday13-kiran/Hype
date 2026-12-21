import { Platform } from 'react-native';

export const colors = {
  background: '#F7F3EC',
  surface: '#FFFFFF',
  surfaceAlt: '#FBF9F5',
  surfaceMuted: '#EFEAE0',
  primary: '#144B36',
  primaryPressed: '#0D3526',
  primaryLight: '#E6EFEA',
  primaryMuted: '#2B6A52',
  accentCoral: '#E5484D',
  accentCoralLight: '#FDECEC',
  accentAmber: '#C87D20',
  accentAmberLight: '#FDF4E7',
  textPrimary: '#1A241F',
  textSecondary: '#5B665F',
  textMuted: '#8B948E',
  textOnPrimary: '#FFFFFF',
  border: '#E9E2D6',
  borderStrong: '#D7CEC0',
  divider: '#EFE9DE',
  overlay: 'rgba(18, 30, 24, 0.45)',
  success: '#1D7A4F',
  successLight: '#E7F5EE',
  error: '#C93B42',
  errorLight: '#FCECEE',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  card: 20,
  pill: 999,
} as const;

export const typography = {
  heroTitle: {
    fontSize: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
    color: colors.textPrimary,
  },
  screenTitle: {
    fontSize: 21,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    color: colors.textPrimary,
  },
  cardAuthor: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: colors.textPrimary,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 21,
    color: colors.textPrimary,
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '500' as const,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    color: colors.textSecondary,
  },
  micro: {
    fontSize: 12,
    fontWeight: '500' as const,
    color: colors.textMuted,
  },
} as const;

export const shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#2B2418',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),
  floating: Platform.select({
    ios: {
      shadowColor: '#144B36',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.22,
      shadowRadius: 12,
    },
    android: {
      elevation: 6,
    },
    default: {},
  }),
  tabBar: Platform.select({
    ios: {
      shadowColor: '#2B2418',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
    },
    android: {
      elevation: 10,
    },
    default: {},
  }),
} as const;

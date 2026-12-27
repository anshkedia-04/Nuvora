export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  textLight: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primaryBorder: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  pastelPurple: string;
  pastelGreen: string;
  pastelAmber: string;
  black: string;
  white: string;
  overlay: string;
  cardRoleOwnerBg: string;
  cardRoleOwnerText: string;
  cardRoleEditorBg: string;
  cardRoleEditorText: string;
  cardRoleViewerBg: string;
  cardRoleViewerText: string;
  sharedPillBg: string;
  isDark: boolean;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textLight: '#94A3B8',
  primary: '#4F46E5',
  primaryDark: '#4338CA',
  primaryLight: '#EEF2FF',
  primaryBorder: '#C7D2FE',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  pastelPurple: '#EDE9FE',
  pastelGreen: '#E5F5EA',
  pastelAmber: '#FBF3DC',
  black: '#000000',
  white: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.45)',
  cardRoleOwnerBg: '#EEF2FF',
  cardRoleOwnerText: '#4338CA',
  cardRoleEditorBg: '#DCFCE7',
  cardRoleEditorText: '#15803D',
  cardRoleViewerBg: '#FEF3C7',
  cardRoleViewerText: '#B45309',
  sharedPillBg: 'rgba(255,255,255,0.75)',
  isDark: false,
};

export const DARK_COLORS: ThemeColors = {
  background: '#0B1120',
  surface: '#111827',
  surfaceAlt: '#1E293B',
  border: '#1F2937',
  borderStrong: '#334155',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textLight: '#64748B',
  primary: '#6366F1',
  primaryDark: '#818CF8',
  primaryLight: '#1E1B4B',
  primaryBorder: '#3730A3',
  success: '#22C55E',
  successLight: '#052E16',
  warning: '#F59E0B',
  warningLight: '#451A03',
  danger: '#F87171',
  dangerLight: '#450A0A',
  pastelPurple: '#1E1B4B',
  pastelGreen: '#0F291E',
  pastelAmber: '#2D220F',
  black: '#000000',
  white: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.65)',
  cardRoleOwnerBg: 'rgba(99, 102, 241, 0.25)',
  cardRoleOwnerText: '#C7D2FE',
  cardRoleEditorBg: 'rgba(34, 197, 94, 0.22)',
  cardRoleEditorText: '#86EFAC',
  cardRoleViewerBg: 'rgba(245, 158, 11, 0.22)',
  cardRoleViewerText: '#FCD34D',
  sharedPillBg: 'rgba(15, 23, 42, 0.55)',
  isDark: true,
};

// Backwards-compatible default export for static references
export const COLORS = LIGHT_COLORS;

export const PASTEL_CARDS = [
  LIGHT_COLORS.pastelPurple,
  LIGHT_COLORS.pastelGreen,
  LIGHT_COLORS.pastelAmber,
] as const;

export function getPastelCards(colors: ThemeColors): readonly string[] {
  return [colors.pastelPurple, colors.pastelGreen, colors.pastelAmber];
}

export const SHADOWS = {
  sm: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
} as const;

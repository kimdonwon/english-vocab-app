import { useColorScheme } from 'react-native';

export interface ColorPalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  starActive: string;
  starInactive: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  shadow: string;
}

export const lightColors: ColorPalette = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EDF1F7',
  border: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#94A3B8',
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  primaryText: '#FFFFFF',
  accent: '#0EA5E9',
  starActive: '#F59E0B',
  starInactive: '#CBD5E1',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  success: '#16A34A',
  successSoft: '#F0FDF4',
  shadow: '#0F172A',
};

export const darkColors: ColorPalette = {
  background: '#0B1120',
  surface: '#151E32',
  surfaceElevated: '#1C2740',
  surfaceMuted: '#1E293B',
  border: '#2A3750',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textTertiary: '#64748B',
  primary: '#3B82F6',
  primarySoft: '#172554',
  primaryText: '#FFFFFF',
  accent: '#38BDF8',
  starActive: '#FBBF24',
  starInactive: '#475569',
  danger: '#EF4444',
  dangerSoft: '#450A0A',
  success: '#22C55E',
  successSoft: '#052E16',
  shadow: '#000000',
};

export function useThemeColors(): ColorPalette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkColors : lightColors;
}

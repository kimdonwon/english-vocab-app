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
  /** Primary Carbon Ink CTA */
  primary: string;
  primarySoft: string;
  primaryText: string;
  /** Signal Cobalt (Audio / Progress) */
  accent: string;
  accentSoft: string;
  /** Importance Star (Amber Ochre) */
  starActive: string;
  starInactive: string;
  /** Signal Vermilion (Again / Leech / Alert / Orb) */
  danger: string;
  dangerSoft: string;
  /** Signal Emerald (Memorized / Goal Reached) */
  success: string;
  successSoft: string;
  /** Floating Capsule Dock */
  dockBg: string;
  dockBorder: string;
  dockActivePill: string;
  dockActiveText: string;
  dockInactiveText: string;
  shadow: string;
}

/** Light Mode — Archival Paper & Carbon Ink */
export const lightColors: ColorPalette = {
  background: '#F4F1EA',
  surface: '#FFFDF9',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EAE5DA',
  border: '#E2DCD0',
  textPrimary: '#141413',
  textSecondary: '#5C584F',
  textTertiary: '#9A9488',
  primary: '#141413',
  primarySoft: '#EAE5DA',
  primaryText: '#FFFDF9',
  accent: '#2E5BFF',
  accentSoft: '#EDF1FF',
  starActive: '#E89B17',
  starInactive: '#D5CEC0',
  danger: '#FF4D2D',
  dangerSoft: '#FFF0EC',
  success: '#0F9D6B',
  successSoft: '#E8F8F1',
  dockBg: '#141413',
  dockBorder: '#262522',
  dockActivePill: '#FFFDF9',
  dockActiveText: '#141413',
  dockInactiveText: '#9A9488',
  shadow: '#141413',
};

/** Dark Mode — Obsidian Studio */
export const darkColors: ColorPalette = {
  background: '#0B0B0D',
  surface: '#161619',
  surfaceElevated: '#1F1F24',
  surfaceMuted: '#222228',
  border: '#2A2A32',
  textPrimary: '#F5F2EB',
  textSecondary: '#A19E95',
  textTertiary: '#63615B',
  primary: '#F5F2EB',
  primarySoft: '#25252C',
  primaryText: '#0B0B0D',
  accent: '#5B82FF',
  accentSoft: '#141D3D',
  starActive: '#FBBF24',
  starInactive: '#3A3A44',
  danger: '#FF5E40',
  dangerSoft: '#2D1612',
  success: '#22D399',
  successSoft: '#0F2920',
  dockBg: '#1C1C21',
  dockBorder: '#2F2F38',
  dockActivePill: '#F5F2EB',
  dockActiveText: '#0B0B0D',
  dockInactiveText: '#8E8A82',
  shadow: '#000000',
};

export function useThemeColors(): ColorPalette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkColors : lightColors;
}

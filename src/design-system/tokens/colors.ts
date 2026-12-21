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

/** Light Mode — Washi Paper & Sumi Ink (먹 · 인주 · 송록) */
export const lightColors: ColorPalette = {
  background: '#F9F7F2',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#F0EDE6',
  border: '#E6E2D8',
  textPrimary: '#141311',
  textSecondary: '#635F58',
  textTertiary: '#A19C93',
  primary: '#141311',
  primarySoft: '#F0EDE6',
  primaryText: '#F9F7F2',
  accent: '#D94E28',
  accentSoft: '#FCF0EC',
  starActive: '#141311',
  starInactive: '#D8D3C9',
  danger: '#D94E28',
  dangerSoft: '#FCF0EC',
  success: '#2E6F52',
  successSoft: '#EBF4EF',
  dockBg: '#F9F7F2',
  dockBorder: '#E6E2D8',
  dockActivePill: '#141311',
  dockActiveText: '#141311',
  dockInactiveText: '#A19C93',
  shadow: '#141311',
};

/** Dark Mode — Sumi Obsidian (먹 · 인주 · 송록) */
export const darkColors: ColorPalette = {
  background: '#0B0B0C',
  surface: '#151517',
  surfaceElevated: '#1E1E22',
  surfaceMuted: '#1E1E22',
  border: '#25252B',
  textPrimary: '#F3F1EC',
  textSecondary: '#9A968E',
  textTertiary: '#5E5B55',
  primary: '#F3F1EC',
  primarySoft: '#1E1E22',
  primaryText: '#0B0B0C',
  accent: '#F0643E',
  accentSoft: '#2B1812',
  starActive: '#F3F1EC',
  starInactive: '#36363D',
  danger: '#F0643E',
  dangerSoft: '#2B1812',
  success: '#48A87E',
  successSoft: '#12261D',
  dockBg: '#0B0B0C',
  dockBorder: '#25252B',
  dockActivePill: '#F3F1EC',
  dockActiveText: '#F3F1EC',
  dockInactiveText: '#5E5B55',
  shadow: '#000000',
};

export function useThemeColors(): ColorPalette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? darkColors : lightColors;
}

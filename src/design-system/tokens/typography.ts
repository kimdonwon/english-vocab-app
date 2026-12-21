import { Platform } from 'react-native';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
});

export const SERIF_FONT = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: "Georgia, 'Times New Roman', serif",
});

export const typography = {
  serifDisplay: {
    fontFamily: SERIF_FONT,
    fontSize: 40,
    fontWeight: '700' as const,
    lineHeight: 46,
    letterSpacing: -0.8,
  },
  serifTitle: {
    fontFamily: SERIF_FONT,
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 32,
    letterSpacing: -0.4,
  },
  heroNumber: {
    fontSize: 40,
    fontWeight: '800' as const,
    lineHeight: 46,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums' as const],
  },
  display: {
    fontSize: 34,
    fontWeight: '800' as const,
    lineHeight: 40,
    letterSpacing: -0.8,
  },
  titleLarge: {
    fontSize: 24,
    fontWeight: '800' as const,
    lineHeight: 30,
    letterSpacing: -0.5,
  },
  titleMedium: {
    fontSize: 19,
    fontWeight: '700' as const,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  titleSmall: {
    fontSize: 16,
    fontWeight: '700' as const,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  bodyLarge: {
    fontSize: 17,
    fontWeight: '400' as const,
    lineHeight: 26,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  label: {
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
    lineHeight: 16,
  },
  monoMeta: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700' as const,
    lineHeight: 15,
    letterSpacing: 0.8,
  },
  monoNumber: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700' as const,
    lineHeight: 18,
    fontVariant: ['tabular-nums' as const],
  },
};

/**
 * 단어 길이에 따른 동적 폰트 스케일링 (긴 단어·숙어 가로/세로 짤림 방어)
 */
export function getDynamicWordFontSize(word: string): {
  fontSize: number;
  lineHeight: number;
} {
  const len = word.trim().length;
  if (len <= 10) {
    return { fontSize: 44, lineHeight: 50 };
  }
  if (len <= 16) {
    return { fontSize: 34, lineHeight: 40 };
  }
  return { fontSize: 26, lineHeight: 32 };
}

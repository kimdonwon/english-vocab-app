import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '../tokens/colors';
import { cardShadow, radius, spacing } from '../tokens/spacing';
import { getDynamicWordFontSize, typography } from '../tokens/typography';
import { AudioPulseButton } from './AudioPulseButton';
import { MemorySignalBars } from './MemorySignalBars';

export interface FlashcardViewProps {
  wordText: string;
  meaningText: string;
  exampleEn?: string;
  exampleKo?: string;
  isMeaningFirst: boolean;
  clozeSentence?: string | null;
  isFlipped: boolean;
  onFlip: () => void;
  onSpeakWord?: () => void;
  onSpeakExample?: () => void;
  badgeText?: string;
  cardNumber?: number;
  reviewCount?: number;
  lapseCount?: number;
  interactive?: boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedExample(
  sentence: string,
  targetWord: string,
  highlightColor: string
): React.ReactNode {
  const cleaned = targetWord.trim();
  if (!cleaned || cleaned.length < 2) {
    return sentence;
  }
  const regex = new RegExp(`(${escapeRegExp(cleaned)}[a-zA-Z]*)`, 'gi');
  const parts = sentence.split(regex);
  if (parts.length <= 1) {
    return sentence;
  }
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <Text
        key={idx}
        style={{
          color: highlightColor,
          fontWeight: '700',
          textDecorationLine: 'underline',
        }}
      >
        {part}
      </Text>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export function FlashcardView({
  wordText,
  meaningText,
  exampleEn = '',
  exampleKo = '',
  isMeaningFirst,
  clozeSentence = null,
  isFlipped,
  onFlip,
  onSpeakWord,
  onSpeakExample,
  badgeText,
  cardNumber,
  reviewCount = 0,
  lapseCount = 0,
  interactive = true,
}: FlashcardViewProps) {
  const colors = useThemeColors();
  const revealProgress = useSharedValue(isFlipped ? 1 : 0);

  useEffect(() => {
    revealProgress.value = isFlipped
      ? withSpring(1, { damping: 20, stiffness: 250 })
      : withTiming(0, { duration: 140 });
  }, [isFlipped, revealProgress]);

  const answerStyle = useAnimatedStyle(() => ({
    opacity: revealProgress.value,
    transform: [
      { translateY: (1 - revealProgress.value) * 14 },
      { scale: 0.98 + revealProgress.value * 0.02 },
    ],
  }));

  const hasExample = exampleEn.trim().length > 0;
  const isClozeActive = Boolean(clozeSentence && clozeSentence.trim().length > 0);
  const modeLabel = isClozeActive
    ? 'CLOZE'
    : isMeaningFirst
    ? '한 → 영'
    : '영 → 한';

  const numberLabel = cardNumber
    ? `NO.${String(cardNumber).padStart(3, '0')}`
    : badgeText ?? 'CARD';

  const dynamicWordFont = getDynamicWordFontSize(wordText);

  return (
    <Pressable
      onPress={interactive ? onFlip : undefined}
      disabled={!interactive}
      style={[
        styles.card,
        cardShadow,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      {/* 상단 색인 카드 메타 헤더 */}
      <View style={[styles.topRow, { borderBottomColor: colors.border }]}>
        <View style={styles.topLeft}>
          <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
            {numberLabel}
          </Text>
          <View style={[styles.modeBadge, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10 }]}>
              {modeLabel}
            </Text>
          </View>
        </View>
        <MemorySignalBars reviewCount={reviewCount} lapseCount={lapseCount} />
      </View>

      {/* 앞면 영역 */}
      <View style={[styles.frontSection, isFlipped && styles.frontSectionCompact]}>
        {isClozeActive ? (
          <Text
            style={[
              isFlipped ? typography.bodyLarge : typography.titleMedium,
              styles.centeredText,
              { color: colors.textPrimary },
            ]}
          >
            {clozeSentence}
          </Text>
        ) : isMeaningFirst ? (
          <Text
            style={[
              isFlipped ? typography.titleSmall : typography.titleLarge,
              styles.centeredText,
              { color: colors.textPrimary },
            ]}
          >
            {meaningText}
          </Text>
        ) : (
          <>
            <Text
              adjustsFontSizeToFit
              minimumFontScale={0.65}
              numberOfLines={3}
              style={[
                styles.heroWord,
                styles.centeredText,
                isFlipped
                  ? {
                      fontSize: Math.min(dynamicWordFont.fontSize, 26),
                      lineHeight: Math.min(dynamicWordFont.lineHeight, 32),
                    }
                  : dynamicWordFont,
                { color: colors.textPrimary },
              ]}
            >
              {wordText}
            </Text>
            {onSpeakWord ? (
              <AudioPulseButton label="발음 듣기" onPress={onSpeakWord} />
            ) : null}
          </>
        )}
      </View>

      {/* 뒷면 (점선 절취선 아래 정답 & 예문 전개) */}
      {isFlipped ? (
        <Animated.View style={[styles.backContainer, answerStyle]}>
          <View style={[styles.perforatedDivider, { borderColor: colors.border }]} />
          <ScrollView
            style={styles.backScroll}
            contentContainerStyle={styles.backScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {isMeaningFirst || isClozeActive ? (
              <View style={styles.reverseWordBlock}>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                  style={[
                    styles.heroWord,
                    styles.centeredText,
                    {
                      fontSize: Math.min(dynamicWordFont.fontSize, 32),
                      lineHeight: Math.min(dynamicWordFont.lineHeight, 38),
                      color: colors.textPrimary,
                    },
                  ]}
                >
                  {wordText}
                </Text>
                {onSpeakWord ? (
                  <AudioPulseButton label="발음 듣기" onPress={onSpeakWord} />
                ) : null}
                {isClozeActive ? (
                  <View style={[styles.meaningBlock, { width: '100%', marginTop: spacing.xs }]}>
                    <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                      MEANING
                    </Text>
                    <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                      {meaningText}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.meaningBlock}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>MEANING</Text>
                <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                  {meaningText}
                </Text>
              </View>
            )}

            {hasExample ? (
              <View
                style={[
                  styles.exampleBox,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <View style={styles.exampleHeader}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>CONTEXT</Text>
                  {onSpeakExample ? (
                    <AudioPulseButton label="예문" compact onPress={onSpeakExample} />
                  ) : null}
                </View>
                <Text style={[typography.bodyLarge, { color: colors.textPrimary }]}>
                  {renderHighlightedExample(exampleEn, wordText, colors.accent)}
                </Text>
                {exampleKo.trim().length > 0 ? (
                  <Text
                    style={[
                      typography.body,
                      { color: colors.textSecondary, marginTop: spacing.xs },
                    ]}
                  >
                    {exampleKo}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      ) : (
        <View style={styles.hintFooter}>
          <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
            TAP TO REVEAL · SWIPE LEFT / RIGHT
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    width: '100%',
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  frontSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  frontSectionCompact: {
    flex: 0,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  centeredText: {
    textAlign: 'center',
  },
  heroWord: {
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  backContainer: {
    flex: 1,
    marginTop: spacing.xs,
  },
  perforatedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    width: '100%',
    marginBottom: spacing.md,
  },
  backScroll: {
    flex: 1,
  },
  backScrollContent: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
  reverseWordBlock: {
    alignItems: 'center',
    gap: spacing.md,
  },
  meaningBlock: {
    gap: 6,
  },
  exampleBox: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  exampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  hintFooter: {
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
});

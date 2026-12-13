import { Ionicons } from '@expo/vector-icons';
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
import { typography } from '../tokens/typography';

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
  interactive?: boolean;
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
  interactive = true,
}: FlashcardViewProps) {
  const colors = useThemeColors();
  const revealProgress = useSharedValue(isFlipped ? 1 : 0);

  useEffect(() => {
    revealProgress.value = isFlipped
      ? withSpring(1, { damping: 18, stiffness: 220 })
      : withTiming(0, { duration: 150 });
  }, [isFlipped, revealProgress]);

  const answerStyle = useAnimatedStyle(() => ({
    opacity: revealProgress.value,
    transform: [
      { translateY: (1 - revealProgress.value) * 16 },
      { scale: 0.97 + revealProgress.value * 0.03 },
    ],
  }));

  const hasExample = exampleEn.trim().length > 0;
  const isClozeActive = Boolean(clozeSentence && clozeSentence.trim().length > 0);
  const modeLabel = isClozeActive
    ? '예문 빈칸 (Cloze)'
    : isMeaningFirst
    ? '뜻 먼저 보기 (한 → 영)'
    : '영 → 한';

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
      {/* 상단 배지 */}
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {modeLabel}
          </Text>
        </View>
        {badgeText ? (
          <Text style={[typography.caption, { color: colors.textTertiary }]}>{badgeText}</Text>
        ) : null}
      </View>

      {/* 앞면 영역 */}
      <View style={[styles.frontSection, isFlipped && styles.frontSectionCompact]}>
        {isClozeActive ? (
          <Text
            style={[
              isFlipped ? typography.bodyLarge : typography.titleLarge,
              styles.centeredText,
              { color: colors.textPrimary },
            ]}
          >
            {clozeSentence}
          </Text>
        ) : isMeaningFirst ? (
          <Text
            style={[
              isFlipped ? typography.titleMedium : typography.titleLarge,
              styles.centeredText,
              { color: colors.textPrimary },
            ]}
          >
            {meaningText}
          </Text>
        ) : (
          <>
            <Text
              style={[
                isFlipped ? typography.titleLarge : styles.heroWord,
                styles.centeredText,
                { color: colors.textPrimary },
              ]}
            >
              {wordText}
            </Text>
            {onSpeakWord ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onSpeakWord();
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.audioPill,
                  {
                    backgroundColor: colors.primarySoft,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
                <Text style={[typography.label, { color: colors.primary }]}>발음 듣기</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      {/* 뒷면 (정답 및 예문 영역) */}
      {isFlipped ? (
        <Animated.View style={[styles.backContainer, answerStyle]}>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <ScrollView
            style={styles.backScroll}
            contentContainerStyle={styles.backScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {isMeaningFirst || isClozeActive ? (
              <View style={styles.reverseWordBlock}>
                <Text
                  style={[
                    typography.display,
                    styles.centeredText,
                    { color: colors.primary },
                  ]}
                >
                  {wordText}
                </Text>
                {onSpeakWord ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onSpeakWord();
                    }}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.audioPill,
                      {
                        backgroundColor: colors.primarySoft,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
                    <Text style={[typography.label, { color: colors.primary }]}>발음 듣기</Text>
                  </Pressable>
                ) : null}
                {isClozeActive ? (
                  <View style={[styles.meaningBlock, { width: '100%', marginTop: spacing.sm }]}>
                    <Text style={[typography.caption, { color: colors.textTertiary, marginBottom: 4 }]}>
                      한국어 뜻
                    </Text>
                    <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                      {meaningText}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.meaningBlock}>
                <Text style={[typography.caption, { color: colors.textTertiary, marginBottom: 4 }]}>
                  한국어 뜻
                </Text>
                <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                  {meaningText}
                </Text>
              </View>
            )}

            {hasExample ? (
              <View style={[styles.exampleBox, { backgroundColor: colors.surfaceMuted }]}>
                <View style={styles.exampleHeader}>
                  <Text style={[typography.caption, { color: colors.textTertiary }]}>예문</Text>
                  {onSpeakExample ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        onSpeakExample();
                      }}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.inlineAudioBtn,
                        { opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <Ionicons name="volume-high-outline" size={15} color={colors.primary} />
                      <Text style={[typography.caption, { color: colors.primary }]}>
                        예문 듣기
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={[typography.bodyLarge, { color: colors.textPrimary }]}>
                  {exampleEn}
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
          <Text style={[typography.caption, { color: colors.textTertiary }]}>
            탭하여 정답 확인 · 좌우 스와이프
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
    padding: spacing.xxl,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  frontSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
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
    fontSize: 38,
    fontWeight: '700',
    lineHeight: 46,
    letterSpacing: -0.6,
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  inlineAudioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backContainer: {
    flex: 1,
    marginTop: spacing.sm,
  },
  divider: {
    height: 1,
    width: '100%',
    marginBottom: spacing.lg,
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
    gap: spacing.xs,
  },
  exampleBox: {
    padding: spacing.lg,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  exampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  hintFooter: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
});

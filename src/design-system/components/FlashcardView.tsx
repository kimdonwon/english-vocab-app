import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '../tokens/colors';
import { cardShadow, radius, spacing } from '../tokens/spacing';
import { getDynamicWordFontSize, SERIF_FONT, typography } from '../tokens/typography';
import { AudioPulseButton } from './AudioPulseButton';

export interface FlashcardViewProps {
  wordText: string;
  meaningText: string;
  exampleEn?: string;
  exampleKo?: string;
  contextExampleEn?: string;
  contextExampleKo?: string;
  isMeaningFirst: boolean;
  clozeSentence?: string | null;
  isFlipped: boolean;
  onFlip?: () => void;
  onRevealStart?: () => void;
  onRevealEnd?: () => void;
  onSpeakWord?: () => void;
  onSpeakExample?: () => void;
  badgeText?: string;
  metaTag?: string;
  cardNumber?: number;
  reviewCount?: number;
  lapseCount?: number;
  fsrsStability?: number;
  star?: 1 | 2 | 3;
  interactive?: boolean;
}

function formatLetterHint(word: string): string {
  return word
    .trim()
    .split(/\s+/)
    .map((token) => {
      if (token.length <= 1) return token;
      const first = token[0];
      const blanks = Array.from({ length: Math.min(token.length - 1, 9) }, () => '_').join(' ');
      return `${first} ${blanks}`;
    })
    .join('  /  ');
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
  contextExampleEn = '',
  contextExampleKo = '',
  isMeaningFirst,
  clozeSentence = null,
  isFlipped,
  onFlip,
  onRevealStart,
  onRevealEnd,
  onSpeakWord,
  onSpeakExample,
  badgeText,
  metaTag,
  cardNumber,
  reviewCount = 0,
  lapseCount = 0,
  fsrsStability,
  star = 1,
  interactive = true,
}: FlashcardViewProps) {
  const colors = useThemeColors();
  const revealProgress = useSharedValue(isFlipped ? 1 : 0);
  const [clozeHintLevel, setClozeHintLevel] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setClozeHintLevel(0);
  }, [wordText, clozeSentence]);

  useEffect(() => {
    revealProgress.value = withTiming(isFlipped ? 1 : 0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [isFlipped, revealProgress]);

  // 앞면 레이어: 부드러운 페이드 아웃 (겹침 0%)
  const frontLayerStyle = useAnimatedStyle(() => ({
    opacity: 1 - revealProgress.value,
    transform: [{ scale: 1 - revealProgress.value * 0.02 }],
  }));

  // 뒷면(뜻·예문) 레이어: 눈이 편안한 부드러운 페이드 인
  const backLayerStyle = useAnimatedStyle(() => ({
    opacity: revealProgress.value,
    transform: [
      { translateY: (1 - revealProgress.value) * 8 },
      { scale: 0.985 + revealProgress.value * 0.015 },
    ],
  }));

  const hasContextExample = contextExampleEn.trim().length > 0;
  const hasExample =
    exampleEn.trim().length > 0 &&
    exampleEn.trim() !== contextExampleEn.trim();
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
  const useHoldInteraction = Boolean(onRevealStart || onRevealEnd);
  const showSpeechNudge = (star === 3 || lapseCount >= 3) && !isMeaningFirst;

  // 기억의 농도 (Ink Saturation): FSRS 안정성/복습 횟수로 하단 1.5px 엣지선 길이 결정
  const isUrgentInk = star === 3 || lapseCount >= 3;
  const stabilityRatio =
    fsrsStability && fsrsStability > 0
      ? Math.min(1, fsrsStability / 21)
      : reviewCount > 0
      ? Math.min(1, reviewCount / 5)
      : 0;
  const isMasteredInk = stabilityRatio >= 1;

  const displayedCloze =
    isClozeActive && clozeSentence
      ? clozeHintLevel >= 1
        ? clozeSentence.replace(/\[ ____ \]/g, `[ ${formatLetterHint(wordText)} ]`)
        : clozeSentence
      : '';

  return (
    <View
      style={[
        styles.card,
        cardShadow,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
        Platform.OS === 'web'
          ? ({
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            } as object)
          : null,
      ]}
    >
      {/* 취약/★3 단어 좌측 2.5px 주홍 인주선 */}
      {isUrgentInk ? (
        <View style={[styles.urgentLeftBar, { backgroundColor: colors.accent }]} />
      ) : null}

      {/* 초슬림 상단 메타 (복습 날짜 / 모드일 때만 조용히 표시) */}
      {(metaTag || isClozeActive || isMeaningFirst) ? (
        <View style={styles.topRow}>
          <View style={styles.topLeft}>
            {metaTag ? (
              <Text style={[typography.caption, { color: colors.textTertiary }]}>
                {metaTag}
              </Text>
            ) : null}
            {isClozeActive || isMeaningFirst ? (
              <Text style={[typography.caption, { color: colors.textTertiary }]}>
                {modeLabel}
              </Text>
            ) : null}
          </View>
          {interactive && !isMeaningFirst && !isClozeActive ? (
            <Text style={[typography.caption, { color: colors.textTertiary, opacity: 0.65 }]}>
              {numberLabel}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* 카드 본문: 앞면/뒷면을 독립 absolute 레이어로 분리해 겹침 원천 차단 */}
      <View style={styles.cardBody}>
        {/* 1. 앞면 레이어 */}
        <Animated.View
          pointerEvents={isFlipped ? 'none' : 'auto'}
          style={[styles.layerAbsolute, styles.frontLayer, frontLayerStyle]}
        >
          <View style={styles.frontCenter}>
            {isClozeActive ? (
              <View style={styles.clozeWrap}>
                <Text style={[typography.titleMedium, styles.centeredText, { color: colors.textPrimary }]}>
                  {displayedCloze}
                </Text>
                {clozeHintLevel >= 2 ? (
                  <View style={[styles.clozeMeaningPill, { backgroundColor: colors.surfaceMuted }]}>
                    <Text
                      numberOfLines={2}
                      style={[typography.caption, styles.centeredText, { color: colors.textSecondary }]}
                    >
                      {meaningText}
                    </Text>
                  </View>
                ) : null}
                {interactive && clozeHintLevel < 2 ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      setClozeHintLevel((prev) => (prev === 0 ? 1 : 2));
                    }}
                    hitSlop={8}
                    style={[
                      styles.hintBtn,
                      { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                    ]}
                  >
                    <Ionicons name="bulb-outline" size={14} color={colors.accent} />
                    <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                      {clozeHintLevel === 0 ? '첫 글자 힌트 (1/2)' : '뜻 힌트 보기 (2/2)'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : isMeaningFirst ? (
              <Text style={[typography.titleLarge, styles.centeredText, { color: colors.textPrimary }]}>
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
                    dynamicWordFont,
                    { color: isMasteredInk ? colors.textSecondary : colors.textPrimary },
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

          <View style={styles.hintFooter}>
            {showSpeechNudge ? (
              <View style={[styles.nudgePill, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="mic-outline" size={12} color={colors.danger} />
                <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
                  소리 내어 1회 읽기 추천
                </Text>
              </View>
            ) : null}
            <Text style={[typography.caption, { color: colors.textTertiary }]}>
              {useHoldInteraction
                ? '꾹 누르는 동안 뜻·예문 보기 · 좌우 스와이프'
                : '탭하여 정답 확인 · 좌우 스와이프'}
            </Text>
          </View>
        </Animated.View>

        {/* 2. 뒷면 레이어 (뜻 · 예문) */}
        <Animated.View
          pointerEvents={isFlipped ? 'auto' : 'none'}
          style={[styles.layerAbsolute, backLayerStyle]}
        >
          <ScrollView
            style={styles.backScroll}
            contentContainerStyle={styles.backScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 뒷면 상단 표제어 요약 (단독 블록으로 줄과 겹침 없음) */}
            <View style={[styles.backWordHeader, { borderBottomColor: colors.border }]}>
              <Text
                numberOfLines={2}
                style={[
                  styles.backWordText,
                  { color: isMeaningFirst || isClozeActive ? colors.accent : colors.textPrimary },
                ]}
              >
                {wordText}
              </Text>
              {onSpeakWord ? (
                <AudioPulseButton label="발음" compact onPress={onSpeakWord} />
              ) : null}
            </View>

            {/* 한국어 뜻 */}
            <View style={styles.meaningBlock}>
              <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                MEANING
              </Text>
              <Text style={[typography.titleMedium, styles.meaningText, { color: colors.textPrimary }]}>
                {meaningText}
              </Text>
            </View>

            {/* 아티클 문맥 예문 (읽기 글에서 학습 진입 시 우선 표시) */}
            {hasContextExample ? (
              <View style={[styles.exampleBox, { backgroundColor: colors.accentSoft }]}>
                <View style={styles.exampleHeader}>
                  <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>
                    IN THIS ARTICLE
                  </Text>
                  {onSpeakExample ? (
                    <AudioPulseButton label="예문" compact onPress={onSpeakExample} />
                  ) : null}
                </View>
                <Text style={[typography.bodyLarge, { color: colors.textPrimary, lineHeight: 25 }]}>
                  {renderHighlightedExample(contextExampleEn, wordText, colors.accent)}
                </Text>
                {contextExampleKo.trim().length > 0 ? (
                  <Text
                    style={[
                      typography.body,
                      { color: colors.textSecondary, marginTop: spacing.xs, lineHeight: 22 },
                    ]}
                  >
                    {contextExampleKo}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* 예문 박스 (눈이 편안한 소프트 배경) */}
            {hasExample ? (
              <View style={[styles.exampleBox, { backgroundColor: colors.surfaceMuted }]}>
                <View style={styles.exampleHeader}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    EXAMPLE
                  </Text>
                  {onSpeakExample && !hasContextExample ? (
                    <AudioPulseButton label="예문" compact onPress={onSpeakExample} />
                  ) : null}
                </View>
                <Text style={[typography.bodyLarge, { color: colors.textPrimary, lineHeight: 25 }]}>
                  {renderHighlightedExample(exampleEn, wordText, colors.accent)}
                </Text>
                {exampleKo.trim().length > 0 ? (
                  <Text
                    style={[
                      typography.body,
                      { color: colors.textSecondary, marginTop: spacing.xs, lineHeight: 22 },
                    ]}
                  >
                    {exampleKo}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </View>

      {/* 하단 2px 기억 엣지선 (새 단어=점선 · 학습 중=잉크 채움 · 장기기억=송록 완충) */}
      <View
        style={[
          styles.memoryEdgeTrack,
          {
            backgroundColor: stabilityRatio > 0 ? colors.border : 'transparent',
            borderTopWidth: stabilityRatio === 0 ? 1 : 0,
            borderStyle: stabilityRatio === 0 ? 'dashed' : 'solid',
            borderTopColor: colors.border,
          },
        ]}
      >
        {stabilityRatio > 0 ? (
          <View
            style={[
              styles.memoryEdgeFill,
              {
                width: `${Math.max(8, Math.round(stabilityRatio * 100))}%`,
                backgroundColor: isMasteredInk
                  ? colors.success
                  : isUrgentInk
                  ? colors.accent
                  : colors.primary,
              },
            ]}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  urgentLeftBar: {
    position: 'absolute',
    left: 0,
    top: spacing.xxl,
    bottom: spacing.xxl,
    width: 3,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  memoryEdgeTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
  },
  memoryEdgeFill: {
    height: '100%',
  },
  topRow: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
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
  cardBody: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  layerAbsolute: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  frontLayer: {
    justifyContent: 'space-between',
  },
  frontCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.md,
  },
  centeredText: {
    textAlign: 'center',
  },
  heroWord: {
    fontFamily: SERIF_FONT,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  hintFooter: {
    alignItems: 'center',
    gap: 6,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  nudgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  clozeWrap: {
    alignItems: 'center',
    gap: spacing.md,
  },
  clozeMeaningPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
  },
  hintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  backScroll: {
    flex: 1,
  },
  backScrollContent: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  backWordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  backWordText: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  meaningBlock: {
    gap: 6,
  },
  meaningText: {
    lineHeight: 27,
  },
  exampleBox: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.xs,
  },
  exampleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
});

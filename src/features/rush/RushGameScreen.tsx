import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/EmptyState';
import { SwipeableDeck } from '../../design-system/components/SwipeableDeck';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { getDynamicWordFontSize, typography } from '../../design-system/tokens/typography';
import { StudyFilter } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { INITIAL_LIVES } from '../../domain/services/RushGameEngine';
import { useRushGame } from './useRushGame';

export interface RushGameScreenProps {
  wordRepository: WordRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  folderId?: string;
  folderName?: string;
  onClose: () => void;
}

const TIMER_SEGMENTS = 20;

export function RushGameScreen({
  wordRepository,
  ttsService,
  settingsService,
  filter,
  folderId,
  folderName,
  onClose,
}: RushGameScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);

  const {
    loading,
    phase,
    round,
    lives,
    score,
    bestScore,
    isNewRecord,
    combo,
    maxCombo,
    correctCount,
    totalAnswered,
    tier,
    currentQuestion,
    limitMs,
    remainingMs,
    feedback,
    missedWords,
    promotedIds,
    submitAnswer,
    skipFeedback,
    restart,
    promoteWordToStar3,
    promoteAllMissedToStar3,
  } = useRushGame({
    wordRepository,
    settingsService,
    filter,
    folderId,
  });

  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (phase === 'FEEDBACK' && feedback && !feedback.correct) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 45 }),
        withTiming(10, { duration: 45 }),
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 45 }),
        withTiming(0, { duration: 45 })
      );
    }
  }, [phase, feedback, shakeX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (phase !== 'GAME_OVER' && !currentQuestion) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <EmptyState
          title="게임을 시작할 단어가 부족합니다"
          description="TRUE / FAKE RUSH는 최소 2개 이상의 단어가 필요합니다. 단어를 추가하거나 다른 필터를 선택해 보세요."
          actionLabel="돌아가기"
          onAction={onClose}
        />
      </SafeAreaView>
    );
  }

  // 결과 리포트 화면
  if (phase === 'GAME_OVER') {
    const accuracy =
      totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
    const unpromotedMissedCount = missedWords.filter(
      (w) => w.star !== 3 && !promotedIds.has(w.id)
    ).length;

    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.inner}>
          <View style={styles.resultTopBar}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
              RUSH RESULT {folderName ? `· ${folderName.toUpperCase()}` : ''}
            </Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.resultScroll,
              { paddingBottom: bottomOffset + 24 },
            ]}
          >
            {/* 점수 히어로 카드 */}
            <View
              style={[
                styles.scoreCard,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: isNewRecord ? colors.success : colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={styles.scoreCardTop}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                  FINAL SCORE
                </Text>
                {isNewRecord ? (
                  <View style={[styles.newRecordBadge, { backgroundColor: colors.successSoft }]}>
                    <Text style={[typography.monoMeta, { color: colors.success }]}>NEW RECORD</Text>
                  </View>
                ) : (
                  <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                    BEST {bestScore.toLocaleString()}
                  </Text>
                )}
              </View>

              <Text style={[typography.heroNumber, styles.finalScoreText, { color: colors.textPrimary }]}>
                {score.toLocaleString()}
              </Text>

              <View style={[styles.resultDash, { borderColor: colors.border }]} />

              <View style={styles.statGrid}>
                <View style={styles.statCell}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    MAX COMBO
                  </Text>
                  <Text style={[typography.titleMedium, { color: colors.danger }]}>
                    {maxCombo}
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    ACCURACY
                  </Text>
                  <Text style={[typography.titleMedium, { color: colors.success }]}>
                    {accuracy}%
                  </Text>
                </View>
                <View style={styles.statCell}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    CLEARED
                  </Text>
                  <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                    {correctCount}
                  </Text>
                </View>
              </View>
            </View>

            {/* 오답 노트 + 원탭 ★3 지정 */}
            <View style={styles.missedSection}>
              <View style={styles.missedHeader}>
                <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                  MISSED WORDS ({missedWords.length})
                </Text>
                {unpromotedMissedCount > 0 ? (
                  <Pressable
                    onPress={() => void promoteAllMissedToStar3()}
                    style={[styles.promoteAllBtn, { backgroundColor: colors.dangerSoft }]}
                  >
                    <Ionicons name="star" size={12} color={colors.danger} />
                    <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
                      오답 모두 ★3 지정
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {missedWords.length === 0 ? (
                <View
                  style={[
                    styles.perfectBox,
                    { backgroundColor: colors.successSoft, borderColor: colors.success },
                  ]}
                >
                  <Text style={[typography.body, { color: colors.success, fontWeight: '700' }]}>
                    오답이 없습니다!
                  </Text>
                </View>
              ) : (
                missedWords.map((item) => {
                  const isStar3 = item.star === 3 || promotedIds.has(item.id);
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.missedRow,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <View style={styles.flexOne}>
                        <View style={styles.missedWordTop}>
                          <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                            {item.word}
                          </Text>
                          <Pressable
                            onPress={() => ttsService.speak(item.word)}
                            hitSlop={8}
                            style={[styles.miniTts, { backgroundColor: colors.accentSoft }]}
                          >
                            <Ionicons name="volume-high-outline" size={13} color={colors.accent} />
                          </Pressable>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[typography.caption, { color: colors.textSecondary, marginTop: 3 }]}
                        >
                          {item.meaning}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => void promoteWordToStar3(item.id)}
                        disabled={isStar3}
                        style={[
                          styles.star3Btn,
                          {
                            backgroundColor: isStar3 ? colors.surfaceMuted : colors.dangerSoft,
                            borderColor: isStar3 ? colors.border : colors.danger,
                          },
                        ]}
                      >
                        <Ionicons
                          name="star"
                          size={12}
                          color={isStar3 ? colors.starActive : colors.danger}
                        />
                        <Text
                          style={[
                            typography.caption,
                            {
                              color: isStar3 ? colors.textSecondary : colors.danger,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {isStar3 ? '★3 완료' : '★3 등록'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </View>

            <View style={styles.resultActions}>
              <Button
                label="다시 도전"
                leftIcon={<Ionicons name="refresh" size={17} color={colors.primaryText} />}
                onPress={restart}
                fullWidth
              />
              <Button label="홈으로 돌아가기" variant="outline" onPress={onClose} fullWidth />
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    );
  }

  // 플레이 화면
  const timerRatio = limitMs > 0 ? Math.max(0, Math.min(1, remainingMs / limitMs)) : 0;
  const filledSegments = Math.ceil(timerRatio * TIMER_SEGMENTS);
  const isDangerTime = timerRatio < 0.32;
  const wordFont = getDynamicWordFontSize(currentQuestion!.word.word);

  const comboColor = tier.isFever
    ? colors.danger
    : tier.multiplier >= 3
    ? colors.starActive
    : tier.multiplier >= 2
    ? colors.accent
    : colors.textTertiary;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 HUD: 닫기 + 3-Dot 라이프 + 점수 */}
        <View style={styles.hudTop}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={[
              styles.closeBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.lifeGroup}>
            {Array.from({ length: INITIAL_LIVES }, (_, i) => {
              const alive = i < lives;
              return (
                <View
                  key={i}
                  style={[
                    styles.lifeDot,
                    {
                      backgroundColor: alive ? colors.danger : colors.surfaceMuted,
                      borderColor: alive ? colors.danger : colors.border,
                    },
                  ]}
                />
              );
            })}
            <Text style={[typography.monoMeta, { color: colors.textTertiary, marginLeft: 4 }]}>
              LIFE
            </Text>
          </View>

          <View style={styles.scoreBox}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 9 }]}>
              SCORE
            </Text>
            <Text style={[typography.monoNumber, { color: colors.textPrimary, fontSize: 16 }]}>
              {String(score).padStart(5, '0')}
            </Text>
          </View>
        </View>

        {/* LED 퓨즈 타이머 + 콤보 배지 */}
        <View style={styles.timerSection}>
          <View style={styles.timerMetaRow}>
            <Text
              style={[
                typography.monoNumber,
                { color: isDangerTime ? colors.danger : colors.textSecondary },
              ]}
            >
              {(remainingMs / 1000).toFixed(1)}s
            </Text>
            <View
              style={[
                styles.comboBadge,
                {
                  backgroundColor: tier.isFever
                    ? colors.dangerSoft
                    : combo >= 5
                    ? colors.accentSoft
                    : colors.surfaceMuted,
                },
              ]}
            >
              <Text style={[typography.monoMeta, { color: comboColor }]}>
                {combo > 0 ? `${combo} COMBO · ${tier.label}` : 'READY'}
              </Text>
            </View>
          </View>

          <View style={styles.fuseRow}>
            {Array.from({ length: TIMER_SEGMENTS }, (_, idx) => {
              const lit = idx < filledSegments;
              return (
                <View
                  key={idx}
                  style={[
                    styles.fuseSegment,
                    {
                      backgroundColor: lit
                        ? isDangerTime
                          ? colors.danger
                          : tier.isFever
                          ? colors.danger
                          : colors.primary
                        : colors.surfaceMuted,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* 중앙 진위 카드 덱 */}
        <Animated.View style={[styles.deckWrap, shakeStyle]}>
          <SwipeableDeck
            cardKey={currentQuestion!.id}
            disabled={phase !== 'PLAYING'}
            leftLabel="FAKE"
            rightLabel="TRUE"
            onSwipeComplete={(dir) => submitAnswer(dir === 'right')}
            currentCard={
              <Pressable
                onPress={phase === 'FEEDBACK' ? skipFeedback : undefined}
                style={[
                  styles.rushCard,
                  cardShadow,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      phase === 'FEEDBACK' && feedback && !feedback.correct
                        ? colors.danger
                        : tier.isFever
                        ? colors.danger
                        : colors.border,
                    borderWidth: phase === 'FEEDBACK' || tier.isFever ? 2 : 1,
                    shadowColor: colors.shadow,
                  },
                ]}
              >
                <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                    ROUND {String(round).padStart(2, '0')} · IS THIS TRUE?
                  </Text>
                  <Pressable
                    onPress={() => ttsService.speak(currentQuestion!.word.word)}
                    hitSlop={8}
                    style={[styles.miniTts, { backgroundColor: colors.accentSoft }]}
                  >
                    <Ionicons name="volume-high-outline" size={14} color={colors.accent} />
                  </Pressable>
                </View>

                <View style={styles.wordZone}>
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    numberOfLines={2}
                    style={[
                      styles.rushWord,
                      wordFont,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {currentQuestion!.word.word}
                  </Text>
                </View>

                <View style={[styles.perforated, { borderColor: colors.border }]} />

                <View style={styles.meaningZone}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    MEANING CANDIDATE
                  </Text>
                  <Text
                    numberOfLines={3}
                    ellipsizeMode="tail"
                    style={[styles.rushMeaning, { color: colors.textPrimary }]}
                  >
                    {currentQuestion!.displayedMeaning}
                  </Text>
                </View>

                {/* 오답/타임아웃 시 1.2초 실제 정답 노출 배너 (탭 시 스킵) */}
                {phase === 'FEEDBACK' && feedback && !feedback.correct ? (
                  <View style={[styles.wrongBanner, { backgroundColor: colors.dangerSoft }]}>
                    <Text style={[typography.monoMeta, { color: colors.danger }]}>
                      {feedback.reason === 'timeout' ? 'TIME OUT' : 'WRONG'} · 실제 정답 (탭하여 계속)
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[
                        typography.label,
                        { color: colors.textPrimary, textAlign: 'center', marginTop: 4 },
                      ]}
                    >
                      {feedback.actualMeaning}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            }
          />
        </Animated.View>

        {/* 하단 스와이프 + 원탭 겸용 2버튼 */}
        <View style={[styles.actionRow, { paddingBottom: bottomOffset }]}>
          <Pressable
            onPress={() => submitAnswer(false)}
            disabled={phase !== 'PLAYING'}
            style={({ pressed }) => [
              styles.choiceBtn,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
                opacity: phase !== 'PLAYING' ? 0.5 : pressed ? 0.78 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Ionicons name="close-circle-outline" size={20} color={colors.danger} />
            <Text style={[typography.monoNumber, { color: colors.danger, fontSize: 15 }]}>
              FAKE
            </Text>
          </Pressable>

          <Pressable
            onPress={() => submitAnswer(true)}
            disabled={phase !== 'PLAYING'}
            style={({ pressed }) => [
              styles.choiceBtn,
              {
                backgroundColor: colors.successSoft,
                borderColor: colors.success,
                opacity: phase !== 'PLAYING' ? 0.5 : pressed ? 0.78 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Text style={[typography.monoNumber, { color: colors.success, fontSize: 15 }]}>
              TRUE
            </Text>
            <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  flexOne: {
    flex: 1,
  },
  hudTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lifeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lifeDot: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  scoreBox: {
    alignItems: 'flex-end',
  },
  timerSection: {
    paddingHorizontal: spacing.lg,
    gap: spacing.xs + 2,
    marginBottom: spacing.sm,
  },
  timerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  comboBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  fuseRow: {
    flexDirection: 'row',
    gap: 3,
  },
  fuseSegment: {
    flex: 1,
    height: 6,
    borderRadius: 2,
  },
  deckWrap: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  rushCard: {
    flex: 1,
    borderRadius: radius.xl,
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  miniTts: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  rushWord: {
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  perforated: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  meaningZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  rushMeaning: {
    fontSize: 21,
    fontWeight: '700',
    lineHeight: 29,
    textAlign: 'center',
  },
  wrongBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  choiceBtn: {
    flex: 1,
    height: 58,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  // Result View styles
  resultTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  resultScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
  },
  scoreCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  scoreCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  newRecordBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  finalScoreText: {
    fontSize: 48,
    lineHeight: 54,
  },
  resultDash: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  statGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCell: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  missedSection: {
    gap: spacing.sm,
  },
  missedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  promoteAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  perfectBox: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  missedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  missedWordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  star3Btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  resultActions: {
    gap: spacing.sm,
  },
});

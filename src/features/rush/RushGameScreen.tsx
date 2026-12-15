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
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AudioPulseButton } from '../../design-system/components/AudioPulseButton';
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
import { INITIAL_LIVES, WRONG_FEEDBACK_MS } from '../../domain/services/RushGameEngine';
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
    fluencyOnly,
    reviewedPoolCount,
    fluencyNotice,
    round,
    lives,
    score,
    bestScore,
    isNewRecord,
    combo,
    maxCombo,
    correctCount,
    totalAnswered,
    avgReactionMs,
    tier,
    currentQuestion,
    limitMs,
    remainingMs,
    feedback,
    hitEvent,
    fakeToast,
    missedWords,
    promotedIds,
    submitAnswer,
    skipFeedback,
    toggleFluencyMode,
    restart,
    promoteWordToStar3,
    promoteAllMissedToStar3,
  } = useRushGame({
    wordRepository,
    settingsService,
    filter,
    folderId,
  });

  // 애니메이션 공유 값: 셰이크(오답), 콤보 팝업/플래시/HUD 바운스(정답), 오답 진행 바
  const shakeX = useSharedValue(0);
  const hudScale = useSharedValue(1);
  const flashOpacity = useSharedValue(0);
  const popupOpacity = useSharedValue(0);
  const popupY = useSharedValue(10);
  const popupScale = useSharedValue(0.7);
  const feedbackBarProgress = useSharedValue(1);

  useEffect(() => {
    if (phase === 'FEEDBACK' && feedback && !feedback.correct) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 45 }),
        withTiming(10, { duration: 45 }),
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 45 }),
        withTiming(0, { duration: 45 })
      );
      feedbackBarProgress.value = 1;
      feedbackBarProgress.value = withTiming(0, {
        duration: WRONG_FEEDBACK_MS,
        easing: Easing.linear,
      });
    }
  }, [phase, feedback, shakeX, feedbackBarProgress]);

  useEffect(() => {
    if (!hitEvent) return;
    hudScale.value = withSequence(
      withTiming(1.24, { duration: 110, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 160 })
    );
    flashOpacity.value = withSequence(
      withTiming(0.85, { duration: 70 }),
      withTiming(0, { duration: 280 })
    );
    popupOpacity.value = withSequence(
      withTiming(1, { duration: 90 }),
      withTiming(1, { duration: 280 }),
      withTiming(0, { duration: 260 })
    );
    popupY.value = 10;
    popupY.value = withTiming(-36, { duration: 630, easing: Easing.out(Easing.cubic) });
    popupScale.value = withSequence(
      withTiming(1.18, { duration: 120, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 160 })
    );
  }, [hitEvent, hudScale, flashOpacity, popupOpacity, popupY, popupScale]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const hudPunchStyle = useAnimatedStyle(() => ({
    transform: [{ scale: hudScale.value }],
  }));

  const flashRingStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const popupStyle = useAnimatedStyle(() => ({
    opacity: popupOpacity.value,
    transform: [{ translateY: popupY.value }, { scale: popupScale.value }],
  }));

  const feedbackBarStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.round(feedbackBarProgress.value * 100))}%`,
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
    const avgSpeedText = avgReactionMs > 0 ? `${(avgReactionMs / 1000).toFixed(2)}s` : '--';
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
                    AVG SPEED
                  </Text>
                  <Text style={[typography.titleMedium, { color: colors.accent }]}>
                    {avgSpeedText}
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

  const wrongReasonLabel =
    feedback?.reason === 'timeout'
      ? 'TIME OUT · 시간 초과'
      : feedback?.wasTrue
      ? '실제는 TRUE (맞는 뜻)'
      : '방금 뜻은 가짜 FAKE';

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 HUD: 닫기 + 유창성 필터 + 라이프 + 점수 */}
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

          <View style={styles.hudCenterGroup}>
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
            </View>

            {/* 1탭 유창성 필터 (전체 vs 복습한 단어만) */}
            <View style={[styles.poolSwitch, { backgroundColor: colors.surfaceMuted }]}>
              <Pressable
                onPress={() => fluencyOnly && toggleFluencyMode(false)}
                style={[
                  styles.poolChip,
                  !fluencyOnly && { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text
                  style={[
                    typography.monoMeta,
                    { color: !fluencyOnly ? colors.textPrimary : colors.textTertiary, fontSize: 10 },
                  ]}
                >
                  전체
                </Text>
              </Pressable>
              <Pressable
                onPress={() => !fluencyOnly && toggleFluencyMode(true)}
                style={[
                  styles.poolChip,
                  fluencyOnly && { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text
                  style={[
                    typography.monoMeta,
                    { color: fluencyOnly ? colors.accent : colors.textTertiary, fontSize: 10 },
                  ]}
                >
                  복습({reviewedPoolCount})
                </Text>
              </Pressable>
            </View>
          </View>

          <Animated.View style={[styles.scoreBox, hudPunchStyle]}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 9 }]}>
              SCORE
            </Text>
            <Text style={[typography.monoNumber, { color: colors.textPrimary, fontSize: 16 }]}>
              {String(score).padStart(5, '0')}
            </Text>
          </Animated.View>
        </View>

        {fluencyNotice ? (
          <View style={[styles.noticeToast, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{fluencyNotice}</Text>
          </View>
        ) : null}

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
            <Animated.View
              style={[
                styles.comboBadge,
                hudPunchStyle,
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
            </Animated.View>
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

        {/* 중앙 진위 카드 덱 + 논블로킹 연출 오버레이 */}
        <Animated.View style={[styles.deckWrap, shakeStyle]}>
          <SwipeableDeck
            cardKey={currentQuestion!.id}
            disabled={phase !== 'PLAYING'}
            leftLabel="FAKE"
            rightLabel="TRUE"
            onSwipeComplete={(dir) => submitAnswer(dir === 'right')}
            currentCard={
              <View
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
                    style={[styles.rushWord, wordFont, { color: colors.textPrimary }]}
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

                {/* 오답 / 타임아웃 시 전용 정답 비교 오버레이 (2.4초, 1탭 스킵) */}
                {phase === 'FEEDBACK' && feedback && !feedback.correct ? (
                  <Pressable
                    onPress={skipFeedback}
                    style={[
                      styles.wrongOverlay,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <View style={[styles.wrongReasonPill, { backgroundColor: colors.dangerSoft }]}>
                      <Ionicons name="alert-circle" size={14} color={colors.danger} />
                      <Text style={[typography.monoMeta, { color: colors.danger }]}>
                        {wrongReasonLabel}
                      </Text>
                    </View>

                    <View style={styles.wrongWordRow}>
                      <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>
                        {feedback.word}
                      </Text>
                      <AudioPulseButton
                        label="발음"
                        compact
                        onPress={() => ttsService.speak(feedback.word)}
                      />
                    </View>

                    <View style={[styles.wrongMeaningBox, { backgroundColor: colors.surfaceMuted }]}>
                      <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                        REAL MEANING
                      </Text>
                      <Text
                        numberOfLines={3}
                        style={[typography.titleMedium, styles.centeredText, { color: colors.textPrimary }]}
                      >
                        {feedback.actualMeaning}
                      </Text>
                    </View>

                    <Text style={[typography.caption, { color: colors.textTertiary }]}>
                      화면을 탭하면 바로 다음 라운드로 이동합니다
                    </Text>

                    <View style={[styles.feedbackTrack, { backgroundColor: colors.surfaceMuted }]}>
                      <Animated.View
                        style={[
                          styles.feedbackFill,
                          { backgroundColor: colors.danger },
                          feedbackBarStyle,
                        ]}
                      />
                    </View>
                  </Pressable>
                ) : null}
              </View>
            }
          />

          {/* 정답 순간 카드 외곽 플래시 링 */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.flashRing,
              {
                borderColor: hitEvent?.isFever ? colors.danger : colors.success,
              },
              flashRingStyle,
            ]}
          />

          {/* 플로팅 점수 & 콤보 팝업 (다음 라운드 전환에도 끊김 없음) */}
          {hitEvent ? (
            <Animated.View pointerEvents="none" style={[styles.comboPopupWrap, popupStyle]}>
              <View
                style={[
                  styles.comboPopupPill,
                  {
                    backgroundColor: hitEvent.isFever ? colors.danger : colors.success,
                  },
                ]}
              >
                <Text style={[typography.monoNumber, { color: '#FFFDF9', fontSize: 15 }]}>
                  +{hitEvent.deltaScore}
                </Text>
                {hitEvent.combo >= 2 ? (
                  <Text style={[typography.monoMeta, { color: '#FFFDF9', fontSize: 11 }]}>
                    {hitEvent.tierUp
                      ? `SPEED UP · ${hitEvent.tierLabel}!`
                      : `${hitEvent.combo} COMBO`}
                  </Text>
                ) : null}
              </View>
            </Animated.View>
          ) : null}

          {/* FAKE 적중 시 원래 뜻 논블로킹 리마인드 토스트 */}
          {fakeToast && phase === 'PLAYING' ? (
            <View
              pointerEvents="none"
              style={[
                styles.fakeToast,
                cardShadow,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.success },
              ]}
            >
              <Ionicons name="checkmark-circle" size={14} color={colors.success} />
              <Text numberOfLines={1} style={[typography.caption, styles.flexOne, { color: colors.textPrimary }]}>
                <Text style={{ fontWeight: '700' }}>{fakeToast.word}</Text> = {fakeToast.actualMeaning}
              </Text>
            </View>
          ) : null}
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
  centeredText: {
    textAlign: 'center',
  },
  hudTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudCenterGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  lifeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lifeDot: {
    width: 11,
    height: 11,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  poolSwitch: {
    flexDirection: 'row',
    padding: 2.5,
    borderRadius: radius.full,
    gap: 2,
  },
  poolChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  scoreBox: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  noticeToast: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    alignItems: 'center',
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
    position: 'relative',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  rushCard: {
    flex: 1,
    borderRadius: radius.xl,
    padding: spacing.xl,
    justifyContent: 'space-between',
    overflow: 'hidden',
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
  wrongOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  wrongReasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  wrongWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  wrongMeaningBox: {
    width: '100%',
    padding: spacing.lg,
    borderRadius: radius.lg,
    alignItems: 'center',
    gap: 6,
  },
  feedbackTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  feedbackFill: {
    height: '100%',
  },
  flashRing: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.lg,
    bottom: spacing.sm,
    left: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 3,
  },
  comboPopupWrap: {
    position: 'absolute',
    top: '36%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  comboPopupPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    alignItems: 'center',
    gap: 2,
  },
  fakeToast: {
    position: 'absolute',
    top: spacing.md + 46,
    left: spacing.xl,
    right: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
    zIndex: 25,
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

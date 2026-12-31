import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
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
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { INITIAL_LIVES } from '../../domain/services/RushGameEngine';
import { useRushGame } from './useRushGame';

export interface RushGameScreenProps {
  wordRepository: WordRepository;
  articleRepository?: ArticleRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  folderId?: string;
  folderName?: string;
  articleId?: string;
  onClose: () => void;
}

const TIMER_SEGMENTS = 20;

interface LifeDotProps {
  alive: boolean;
  activeColor: string;
  inactiveColor: string;
  inactiveBorder: string;
}

function LifeDot({ alive, activeColor, inactiveColor, inactiveBorder }: LifeDotProps) {
  const scale = useSharedValue(1);
  const wasAliveRef = React.useRef(alive);

  useEffect(() => {
    if (wasAliveRef.current && !alive) {
      scale.value = withSequence(
        withTiming(1.38, { duration: 90, easing: Easing.out(Easing.cubic) }),
        withTiming(0.82, { duration: 120, easing: Easing.inOut(Easing.cubic) }),
        withSpring(1, { damping: 14, stiffness: 260 })
      );
    } else if (!wasAliveRef.current && alive) {
      scale.value = withSequence(
        withTiming(0.6, { duration: 0 }),
        withSpring(1, { damping: 12, stiffness: 240 })
      );
    }
    wasAliveRef.current = alive;
  }, [alive, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.lifeDot,
        animatedStyle,
        {
          backgroundColor: alive ? activeColor : inactiveColor,
          borderColor: alive ? activeColor : inactiveBorder,
          opacity: alive ? 1 : 0.65,
        },
      ]}
    />
  );
}

interface RushTimerTextProps {
  roundStartAt: number;
  limitMs: number;
  paused: boolean;
  color: string;
}

/**
 * 7.0s 카운트다운 숫자만 독립적으로 갱신하는 초소형 컴포넌트.
 * RushGameScreen 본체(1,185줄)가 50ms마다 리렌더되는 병목을 차단한다.
 */
const RushTimerText = React.memo(function RushTimerText({
  roundStartAt,
  limitMs,
  paused,
  color,
}: RushTimerTextProps) {
  const [displayMs, setDisplayMs] = useState(limitMs);

  useEffect(() => {
    const computeRemaining = () => Math.max(0, limitMs - (Date.now() - roundStartAt));
    setDisplayMs(computeRemaining());
    if (paused) {
      return;
    }
    const id = setInterval(() => {
      const next = computeRemaining();
      setDisplayMs(next);
      if (next <= 0) {
        clearInterval(id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [roundStartAt, limitMs, paused]);

  return (
    <Text style={[typography.monoNumber, { color }]}>
      {(displayMs / 1000).toFixed(1)}s
    </Text>
  );
});

export function RushGameScreen({
  wordRepository,
  articleRepository,
  ttsService,
  settingsService,
  filter,
  folderId,
  folderName,
  articleId,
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
    roundStartAt,
    isDangerTime,
    feedback,
    hitEvent,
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
    articleRepository,
    settingsService,
    filter,
    folderId,
    articleId,
  });

  const shakeX = useSharedValue(0);
  const hudScale = useSharedValue(1);
  const flashOpacity = useSharedValue(0);
  const flashScale = useSharedValue(1);
  const popupOpacity = useSharedValue(0);
  const popupY = useSharedValue(8);
  const cardEnterScale = useSharedValue(1);
  const cardEnterOpacity = useSharedValue(1);
  const fuseProgress = useSharedValue(1);
  const fuseTrackWidth = useSharedValue(0);
  const fusePulseOpacity = useSharedValue(1);

  useEffect(() => {
    if (phase === 'FEEDBACK' && feedback && !feedback.correct) {
      shakeX.value = withSequence(
        withTiming(-9, { duration: 40, easing: Easing.out(Easing.cubic) }),
        withTiming(9, { duration: 42, easing: Easing.inOut(Easing.cubic) }),
        withTiming(-6, { duration: 40, easing: Easing.inOut(Easing.cubic) }),
        withTiming(4, { duration: 38, easing: Easing.inOut(Easing.cubic) }),
        withSpring(0, { damping: 16, stiffness: 320 })
      );
    }
  }, [phase, feedback, shakeX]);

  // 새 라운드 카드 쫀득한 등장 모션 (scale + opacity)
  useEffect(() => {
    if (phase !== 'PLAYING' || !currentQuestion?.id) return;
    cardEnterScale.value = 0.965;
    cardEnterOpacity.value = 0.65;
    cardEnterScale.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) });
    cardEnterOpacity.value = withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) });
  }, [currentQuestion?.id, phase, cardEnterScale, cardEnterOpacity]);

  // 60fps 매끄러운 퓨즈 타이머 애니메이션
  useEffect(() => {
    if (phase === 'PLAYING' && currentQuestion?.id) {
      cancelAnimation(fuseProgress);
      fuseProgress.value = 1;
      fuseProgress.value = withTiming(0, { duration: limitMs, easing: Easing.linear });
    } else {
      cancelAnimation(fuseProgress);
    }
  }, [currentQuestion?.id, phase, limitMs, fuseProgress]);

  // 남은 시간 부족(약 2.2초 이하) 시 미세한 인주색 맥동
  useEffect(() => {
    if (phase === 'PLAYING' && isDangerTime) {
      fusePulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.5, { duration: 300, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 300, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(fusePulseOpacity);
      fusePulseOpacity.value = withTiming(1, { duration: 120 });
    }
  }, [phase, isDangerTime, fusePulseOpacity]);

  useEffect(() => {
    if (!hitEvent) return;
    hudScale.value = withSequence(
      withTiming(1.16, { duration: 95, easing: Easing.out(Easing.cubic) }),
      withSpring(1, { damping: 14, stiffness: 280 })
    );
    flashScale.value = 1;
    flashScale.value = withTiming(1.045, { duration: 340, easing: Easing.out(Easing.cubic) });
    flashOpacity.value = withSequence(
      withTiming(0.85, { duration: 55 }),
      withTiming(0, { duration: 285, easing: Easing.out(Easing.cubic) })
    );
    popupY.value = 8;
    popupY.value = withTiming(-10, { duration: 560, easing: Easing.out(Easing.cubic) });
    popupOpacity.value = withSequence(
      withTiming(1, { duration: 75 }),
      withTiming(1, { duration: 260 }),
      withTiming(0, { duration: 225 })
    );
  }, [hitEvent, hudScale, flashOpacity, flashScale, popupOpacity, popupY]);

  const deckMotionStyle = useAnimatedStyle(() => ({
    opacity: cardEnterOpacity.value,
    transform: [{ translateX: shakeX.value }, { scale: cardEnterScale.value }],
  }));

  const hudPunchStyle = useAnimatedStyle(() => ({
    transform: [{ scale: hudScale.value }],
  }));

  const flashRingStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
    transform: [{ scale: flashScale.value }],
  }));

  const popupStyle = useAnimatedStyle(() => ({
    opacity: popupOpacity.value,
    transform: [{ translateY: popupY.value }],
  }));

  const fuseBarStyle = useAnimatedStyle(() => ({
    opacity: fusePulseOpacity.value,
    transform: [{ translateX: -(1 - fuseProgress.value) * fuseTrackWidth.value }],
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
          description="WORD RUSH는 최소 2개 이상의 단어가 필요합니다. 단어를 추가하거나 다른 필터를 선택해 보세요."
          actionLabel="돌아가기"
          onAction={onClose}
        />
      </SafeAreaView>
    );
  }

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
              {Array.from({ length: INITIAL_LIVES }, (_, i) => (
                <LifeDot
                  key={i}
                  alive={i < lives}
                  activeColor={colors.danger}
                  inactiveColor={colors.surfaceMuted}
                  inactiveBorder={colors.border}
                />
              ))}
            </View>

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

          <View style={styles.scoreWrap}>
            <Animated.View style={[styles.scoreBox, hudPunchStyle]}>
              <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 9 }]}>
                SCORE
              </Text>
              <Text style={[typography.monoNumber, { color: colors.textPrimary, fontSize: 16 }]}>
                {String(score).padStart(5, '0')}
              </Text>
            </Animated.View>
            {hitEvent ? (
              <Animated.View pointerEvents="none" style={[styles.scoreDeltaWrap, popupStyle]}>
                <Text
                  style={[
                    typography.monoNumber,
                    {
                      color: hitEvent.isFever ? colors.danger : colors.success,
                      fontSize: 12,
                    },
                  ]}
                >
                  +{hitEvent.deltaScore}
                  {hitEvent.speedShift
                    ? ' 5.0s!'
                    : hitEvent.isReverse
                    ? ' REV!'
                    : hitEvent.tierUp
                    ? ` ${hitEvent.tierLabel}!`
                    : ''}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        </View>

        {fluencyNotice ? (
          <View style={[styles.noticeToast, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{fluencyNotice}</Text>
          </View>
        ) : null}

        {/* LED 퓨즈 타이머 + 콤보 배지 */}
        <View style={styles.timerSection}>
          <View style={styles.timerMetaRow}>
            <RushTimerText
              roundStartAt={roundStartAt}
              limitMs={limitMs}
              paused={phase !== 'PLAYING'}
              color={isDangerTime ? colors.danger : colors.textSecondary}
            />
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

          {/* 단일 3px 인주 퓨즈 라인 (60fps GPU translateX) */}
          <View
            style={[styles.fuseTrack, { backgroundColor: colors.border }]}
            onLayout={(e) => {
              fuseTrackWidth.value = e.nativeEvent.layout.width;
            }}
          >
            <Animated.View
              style={[
                styles.fuseFill,
                fuseBarStyle,
                {
                  backgroundColor: isDangerTime
                    ? colors.danger
                    : tier.isFever
                    ? colors.accent
                    : colors.primary,
                },
              ]}
            />
          </View>
        </View>

        {/* 중앙 영단어/뜻 카드 + 하단 2지선다 보기(스와이프/탭 겸용) */}
        <Animated.View style={[styles.deckWrap, deckMotionStyle]}>
          <SwipeableDeck
            cardKey={currentQuestion!.id}
            disabled={phase !== 'PLAYING'}
            neutralMode
            leftLabel={currentQuestion!.mode === 'REVERSE' ? '← 왼쪽 단어' : '← 왼쪽 뜻'}
            rightLabel={currentQuestion!.mode === 'REVERSE' ? '오른쪽 단어 →' : '오른쪽 뜻 →'}
            onSwipeComplete={(dir) => submitAnswer(dir)}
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
                        : currentQuestion!.mode === 'REVERSE'
                        ? colors.accent
                        : tier.isFever
                        ? colors.danger
                        : colors.border,
                    borderWidth:
                      phase === 'FEEDBACK' ||
                      tier.isFever ||
                      currentQuestion!.mode === 'REVERSE'
                        ? 2
                        : 1,
                    shadowColor: colors.shadow,
                  },
                ]}
              >
                <View style={[styles.cardHeader, { borderBottomColor: colors.border }]}>
                  <Text
                    style={[
                      typography.monoMeta,
                      {
                        color:
                          currentQuestion!.mode === 'REVERSE'
                            ? colors.accent
                            : colors.textTertiary,
                      },
                    ]}
                  >
                    ROUND {String(round).padStart(2, '0')} ·{' '}
                    {currentQuestion!.mode === 'REVERSE'
                      ? 'REVERSE 한→영 (+100)'
                      : 'PICK MEANING'}
                  </Text>
                  {currentQuestion!.mode !== 'REVERSE' ? (
                    <Pressable
                      onPress={() => ttsService.speak(currentQuestion!.word.word)}
                      hitSlop={8}
                      style={[styles.miniTts, { backgroundColor: colors.accentSoft }]}
                    >
                      <Ionicons name="volume-high-outline" size={14} color={colors.accent} />
                    </Pressable>
                  ) : (
                    <View
                      style={[styles.reverseBadge, { backgroundColor: colors.accentSoft }]}
                    >
                      <Ionicons name="swap-horizontal" size={13} color={colors.accent} />
                    </View>
                  )}
                </View>

                <View style={styles.wordZone}>
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    numberOfLines={currentQuestion!.mode === 'REVERSE' ? 3 : 2}
                    style={[
                      styles.rushWord,
                      currentQuestion!.mode === 'REVERSE'
                        ? styles.reversePromptText
                        : wordFont,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {currentQuestion!.promptText}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textTertiary, marginTop: 8 }]}>
                    {currentQuestion!.mode === 'REVERSE'
                      ? '뜻에 맞는 영어 단어를 고르거나 스와이프하세요'
                      : '맞는 뜻을 고르거나 좌·우로 스와이프하세요'}
                  </Text>
                </View>

                <View style={[styles.perforated, { borderColor: colors.border }]} />

                {/* 2지선다: 맞는 뜻 1개 vs 틀린 뜻 1개 */}
                <View style={styles.dualChoiceRow}>
                  <Pressable
                    onPress={() => submitAnswer('left')}
                    disabled={phase !== 'PLAYING'}
                    style={({ pressed }) => [
                      styles.choiceCard,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        opacity: pressed ? 0.78 : 1,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    <View style={styles.choiceDirRow}>
                      <Ionicons name="arrow-back" size={13} color={colors.textTertiary} />
                      <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                        LEFT
                      </Text>
                    </View>
                    <Text
                      numberOfLines={4}
                      style={[styles.choiceText, { color: colors.textPrimary }]}
                    >
                      {currentQuestion!.leftMeaning}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => submitAnswer('right')}
                    disabled={phase !== 'PLAYING'}
                    style={({ pressed }) => [
                      styles.choiceCard,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        opacity: pressed ? 0.78 : 1,
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    <View style={[styles.choiceDirRow, { justifyContent: 'flex-end' }]}>
                      <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                        RIGHT
                      </Text>
                      <Ionicons name="arrow-forward" size={13} color={colors.textTertiary} />
                    </View>
                    <Text
                      numberOfLines={4}
                      style={[styles.choiceText, { color: colors.textPrimary }]}
                    >
                      {currentQuestion!.rightMeaning}
                    </Text>
                  </Pressable>
                </View>

                {/* 오답 / 타임아웃 시 전용 비교 오버레이 (직접 탭할 때까지 유지) */}
                {phase === 'FEEDBACK' && feedback && !feedback.correct ? (
                  <Pressable
                    onPress={skipFeedback}
                    style={[styles.wrongOverlay, { backgroundColor: colors.surface }]}
                  >
                    <View style={[styles.wrongReasonPill, { backgroundColor: colors.dangerSoft }]}>
                      <Ionicons name="alert-circle" size={14} color={colors.danger} />
                      <Text style={[typography.monoMeta, { color: colors.danger }]}>
                        {feedback.reason === 'timeout' ? 'TIME OUT · 시간 초과' : 'WRONG · 오답'}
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

                    {feedback.chosenMeaning ? (
                      <View
                        style={[
                          styles.compareBox,
                          { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                        ]}
                      >
                        <Text style={[typography.monoMeta, { color: colors.danger, fontSize: 10 }]}>
                          선택한 틀린 뜻 ({feedback.decoyWord})
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={[typography.body, styles.centeredText, { color: colors.textPrimary }]}
                        >
                          {feedback.chosenMeaning}
                        </Text>
                      </View>
                    ) : null}

                    <View
                      style={[
                        styles.compareBox,
                        { backgroundColor: colors.successSoft, borderColor: colors.success },
                      ]}
                    >
                      <Text style={[typography.monoMeta, { color: colors.success, fontSize: 10 }]}>
                        REAL MEANING (정답)
                      </Text>
                      <Text
                        numberOfLines={3}
                        style={[typography.titleSmall, styles.centeredText, { color: colors.textPrimary }]}
                      >
                        {feedback.actualMeaning}
                      </Text>
                    </View>

                    <View style={[styles.continuePill, { backgroundColor: colors.primary }]}>
                      <Text style={[typography.label, { color: colors.primaryText }]}>
                        {lives <= 0 ? '결과 보기' : '다음 라운드 계속'}
                      </Text>
                      <Ionicons name="arrow-forward" size={15} color={colors.primaryText} />
                    </View>
                  </Pressable>
                ) : null}
              </View>
            }
          />

          {/* 정답 순간 카드 외곽 임팩트 링 (Ripple) */}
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
        </Animated.View>

        <View style={[styles.bottomSpacer, { height: bottomOffset }]} />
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
  scoreWrap: {
    position: 'relative',
    alignItems: 'flex-end',
    minWidth: 68,
  },
  scoreBox: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  scoreDeltaWrap: {
    position: 'absolute',
    right: 0,
    bottom: -16,
    zIndex: 20,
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
  fuseTrack: {
    width: '100%',
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fuseFill: {
    width: '100%',
    height: '100%',
    borderRadius: 2,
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
    padding: spacing.lg,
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
  reverseBadge: {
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
  reversePromptText: {
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.3,
  },
  perforated: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginBottom: spacing.md,
  },
  dualChoiceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 148,
  },
  choiceCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  choiceDirRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  choiceText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    textAlign: 'center',
  },
  wrongOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm + 2,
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
  compareBox: {
    width: '100%',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  continuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 3,
    borderRadius: radius.full,
    marginTop: spacing.xs,
  },
  flashRing: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.lg,
    bottom: spacing.sm,
    left: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 2,
  },
  bottomSpacer: {
    width: '100%',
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

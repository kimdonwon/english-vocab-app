import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { DotMatrixProgress } from '../../design-system/components/DotMatrixProgress';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import {
  cardShadow,
  DOCK_CLEARANCE,
  radius,
  spacing,
} from '../../design-system/tokens/spacing';
import { getDynamicWordFontSize, typography } from '../../design-system/tokens/typography';
import { ReviewScope, StudyFilter, StudyMode, StudyOrder } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { ReviewSheet } from './ReviewSheet';
import { useHomeStats } from './useHomeStats';

export interface HomeScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  settingsService: SettingsService;
  onStartStudy: (
    filter: StudyFilter,
    mode: StudyMode,
    order: StudyOrder,
    initialWordId?: string
  ) => void;
  onStartReview: (scope: ReviewScope, mode: StudyMode) => void;
  onStartRush: (filter: StudyFilter) => void;
  onAddWord: () => void;
}

const MODE_CYCLE: readonly StudyMode[] = ['NORMAL', 'MEANING_FIRST', 'CLOZE'];

const MODE_LABELS: Record<StudyMode, string> = {
  NORMAL: '영 → 한',
  MEANING_FIRST: '한 → 영',
  CLOZE: '예문 빈칸',
};

const MONTH_SHORT = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

function formatEditorialDate(): string {
  const now = new Date();
  const mon = MONTH_SHORT[now.getMonth()] ?? 'DAY';
  const day = String(now.getDate()).padStart(2, '0');
  return `${mon} ${day}`;
}

export function HomeScreen({
  wordRepository,
  folderRepository,
  settingsService,
  onStartStudy,
  onStartReview,
  onStartRush,
  onAddWord,
}: HomeScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);
  const {
    stats,
    dueCount,
    longTermCount,
    reviewCounts,
    previewWords,
    bestRushScore,
    dailyProgress,
    studyOrder,
    setStudyOrder,
  } = useHomeStats(wordRepository, folderRepository, settingsService);

  const [selectedFilter, setSelectedFilter] = useState<StudyFilter>('ALL_RANDOM');
  const [selectedMode, setSelectedMode] = useState<StudyMode>('NORMAL');
  const [reviewSheetOpen, setReviewSheetOpen] = useState(false);
  const dateTag = useMemo(() => formatEditorialDate(), []);

  const progressRatio = Math.min(
    1,
    dailyProgress.dailyGoal > 0 ? dailyProgress.todayReviewed / dailyProgress.dailyGoal : 0
  );
  const progressPercent = Math.round(progressRatio * 100);
  const goalReached = dailyProgress.todayReviewed >= dailyProgress.dailyGoal;

  const filterItems: { filter: StudyFilter; label: string; count: number; accentColor: string }[] =
    [
      { filter: 'ALL_RANDOM', label: '전체', count: stats.total, accentColor: colors.primary },
      { filter: 'STAR_1', label: '★1', count: stats.star1, accentColor: colors.accent },
      { filter: 'STAR_2', label: '★2', count: stats.star2, accentColor: colors.starActive },
      { filter: 'STAR_3', label: '★3', count: stats.star3, accentColor: colors.danger },
    ];

  const activeItem =
    filterItems.find((item) => item.filter === selectedFilter) ?? filterItems[0];
  const activeCount = activeItem.count;
  const previewWord = previewWords[selectedFilter];

  const cycleMode = () => {
    const idx = MODE_CYCLE.indexOf(selectedMode);
    setSelectedMode(MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]);
  };

  const toggleOrder = () => {
    setStudyOrder(studyOrder === 'WEIGHTED_RANDOM' ? 'LATEST' : 'WEIGHTED_RANDOM');
  };

  const previewWordFont = previewWord
    ? getDynamicWordFontSize(previewWord.word)
    : { fontSize: 30, lineHeight: 36 };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: DOCK_CLEARANCE + bottomOffset },
        ]}
      >
        <View style={styles.inner}>
          {/* 상단 에디토리얼 헤더 */}
          <View style={styles.header}>
            <View style={styles.brandGroup}>
              <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>VOCA.</Text>
              <View style={[styles.dateChip, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                  {dateTag}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onAddWord}
              hitSlop={8}
              style={({ pressed }) => [
                styles.totalBadge,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                {stats.total.toLocaleString()} WORDS
              </Text>
              <Ionicons name="add-circle-outline" size={14} color={colors.textPrimary} />
            </Pressable>
          </View>

          {/* 오늘의 목표 20-Dot Matrix 카드 */}
          <View
            style={[
              styles.pulseCard,
              cardShadow,
              {
                backgroundColor: colors.surface,
                borderColor: goalReached ? colors.success : colors.border,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <View style={styles.pulseTop}>
              <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                TODAY&apos;S PULSE
              </Text>

              {goalReached ? (
                <Pressable
                  onPress={() => setReviewSheetOpen(true)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.statusChip,
                    { backgroundColor: colors.successSoft, opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={13} color={colors.success} />
                  <Text style={[typography.monoMeta, { color: colors.success }]}>
                    GOAL CLEAR · 복습
                  </Text>
                </Pressable>
              ) : dueCount > 0 ? (
                <Pressable
                  onPress={() => setReviewSheetOpen(true)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.statusChip,
                    { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <View style={[styles.pulseDot, { backgroundColor: colors.danger }]} />
                  <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
                    망각 임박 {dueCount}
                  </Text>
                  <Ionicons name="chevron-forward" size={12} color={colors.danger} />
                </Pressable>
              ) : (
                <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                  {progressPercent}%
                </Text>
              )}
            </View>

            <View style={styles.pulseCountRow}>
              <View style={styles.pulseNumbers}>
                <Text
                  style={[
                    typography.heroNumber,
                    { color: goalReached ? colors.success : colors.textPrimary },
                  ]}
                >
                  {String(dailyProgress.todayReviewed).padStart(2, '0')}
                </Text>
                <Text style={[typography.titleMedium, { color: colors.textTertiary }]}>
                  / {dailyProgress.dailyGoal}
                </Text>
              </View>
              <Text style={[typography.monoNumber, { color: colors.textSecondary }]}>
                {progressPercent}%
              </Text>
            </View>

            <DotMatrixProgress
              current={dailyProgress.todayReviewed}
              goal={dailyProgress.dailyGoal}
              goalReached={goalReached}
            />

            <View style={[styles.pulseMetaFooter, { borderTopColor: colors.border }]}>
              <View style={styles.longTermGroup}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  LONG-TERM (21D+)
                </Text>
                <Text style={[typography.monoNumber, { color: colors.success, fontSize: 12 }]}>
                  {longTermCount.toLocaleString()} / {stats.total.toLocaleString()}
                </Text>
              </View>

              <Pressable
                onPress={() => setReviewSheetOpen(true)}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.reviewPillBtn,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accent,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Ionicons name="repeat" size={12} color={colors.accent} />
                <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                  복습 전용
                </Text>
              </Pressable>
            </View>
          </View>

          {/* 색인 폴더 탭 + 라이브 프리뷰 티켓 */}
          <View style={styles.ticketSection}>
            {/* 2줄 컴팩트 색인 폴더 탭 (360px 폭에서도 짤림 0%) */}
            <View style={styles.indexTabRow}>
              {filterItems.map((item) => {
                const active = selectedFilter === item.filter;
                return (
                  <Pressable
                    key={item.filter}
                    onPress={() => setSelectedFilter(item.filter)}
                    style={[
                      styles.indexTab,
                      {
                        backgroundColor: active ? colors.surface : colors.surfaceMuted,
                        borderColor: active ? colors.border : 'transparent',
                        borderBottomColor: active ? colors.surface : colors.border,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        typography.caption,
                        {
                          color: active ? colors.textPrimary : colors.textSecondary,
                          fontWeight: active ? '700' : '600',
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        typography.monoMeta,
                        {
                          color: active ? item.accentColor : colors.textTertiary,
                          fontSize: 10,
                        },
                      ]}
                    >
                      {item.count.toLocaleString()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 라이브 프리뷰 인덱스 티켓 */}
            <View
              style={[
                styles.ticketCard,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <Pressable
                onPress={() => {
                  if (activeCount > 0) {
                    onStartStudy(selectedFilter, selectedMode, studyOrder, previewWord?.id);
                  }
                }}
                disabled={activeCount === 0}
                style={({ pressed }) => [
                  styles.ticketPreviewArea,
                  { opacity: pressed && activeCount > 0 ? 0.78 : 1 },
                ]}
              >
                <View style={styles.ticketMetaRow}>
                  <View style={styles.ticketMetaLeft}>
                    <View
                      style={[styles.accentBar, { backgroundColor: activeItem.accentColor }]}
                    />
                    <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
                      NEXT UP · {activeItem.label}
                    </Text>
                  </View>
                  <Ionicons name="arrow-up-outline" size={16} color={colors.textTertiary} style={styles.diagonalArrow} />
                </View>

                {previewWord ? (
                  <View style={styles.previewWordWrap}>
                    <Text
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      style={[
                        styles.previewWordText,
                        {
                          fontSize: Math.min(previewWordFont.fontSize, 34),
                          lineHeight: Math.min(previewWordFont.lineHeight, 40),
                          color: colors.textPrimary,
                        },
                      ]}
                    >
                      {previewWord.word}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[typography.caption, { color: colors.textTertiary, marginTop: 6 }]}
                    >
                      {activeCount.toLocaleString()}개 대기 ·{' '}
                      {studyOrder === 'LATEST' ? '최신 등록순' : '망각곡선 랜덤'} · 탭하여 시작
                    </Text>
                  </View>
                ) : (
                  <View style={styles.previewWordWrap}>
                    <Text style={[typography.titleSmall, { color: colors.textSecondary }]}>
                      해당 조건의 단어가 없습니다
                    </Text>
                    <Text style={[typography.caption, { color: colors.textTertiary, marginTop: 4 }]}>
                      하단 + 버튼으로 새 단어를 추가해 보세요
                    </Text>
                  </View>
                )}
              </Pressable>

              {/* 점선 절취선 */}
              <View style={[styles.perforatedLine, { borderColor: colors.border }]} />

              {/* Full-Width 카본 잉크 메인 CTA */}
              <View style={styles.ticketFooter}>
                <Button
                  label="학습 시작하기"
                  rightText={`${activeCount.toLocaleString()} WORDS`}
                  leftIcon={<Ionicons name="play" size={16} color={colors.primaryText} />}
                  onPress={() =>
                    onStartStudy(selectedFilter, selectedMode, studyOrder, previewWord?.id)
                  }
                  disabled={activeCount === 0}
                  fullWidth
                  style={styles.ctaButton}
                />
              </View>
            </View>
          </View>

          {/* 전용 게임 챌린지 슬림 배너 (TRUE / FAKE RUSH) */}
          <Pressable
            onPress={() => onStartRush(selectedFilter)}
            disabled={activeCount < 2}
            style={({ pressed }) => [
              styles.rushBanner,
              cardShadow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadow,
                opacity: activeCount < 2 ? 0.45 : pressed ? 0.8 : 1,
                transform: [{ scale: pressed && activeCount >= 2 ? 0.99 : 1 }],
              },
            ]}
          >
            <View style={[styles.rushIconBox, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="flash" size={20} color={colors.danger} />
            </View>
            <View style={styles.rushTextWrap}>
              <View style={styles.rushTitleRow}>
                <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                  WORD RUSH
                </Text>
                <View style={[styles.gameTag, { backgroundColor: colors.dangerSoft }]}>
                  <Text style={[typography.monoMeta, { color: colors.danger, fontSize: 9 }]}>
                    GAME
                  </Text>
                </View>
              </View>
              <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                7초 2지선다 스와이프 · 맞는 뜻 고르기
              </Text>
            </View>
            <View style={styles.rushRight}>
              {bestRushScore > 0 ? (
                <Text style={[typography.monoMeta, { color: colors.danger }]}>
                  BEST {bestRushScore.toLocaleString()}
                </Text>
              ) : (
                <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>PLAY</Text>
              )}
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </View>
          </Pressable>

          {/* 하단 택타일 옵션 스위치 2종 */}
          <View style={styles.optionRow}>
            <Pressable
              onPress={cycleMode}
              style={({ pressed }) => [
                styles.optionPill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <View style={styles.optionTextWrap}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  MODE
                </Text>
                <Text
                  numberOfLines={1}
                  style={[typography.label, { color: colors.textPrimary, marginTop: 2 }]}
                >
                  {MODE_LABELS[selectedMode]}
                </Text>
              </View>
              <Ionicons name="sync-outline" size={15} color={colors.textTertiary} />
            </Pressable>

            <Pressable
              onPress={toggleOrder}
              style={({ pressed }) => [
                styles.optionPill,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <View style={styles.optionTextWrap}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  ORDER
                </Text>
                <Text
                  numberOfLines={1}
                  style={[typography.label, { color: colors.textPrimary, marginTop: 2 }]}
                >
                  {studyOrder === 'LATEST' ? '최신 등록순' : '망각곡선'}
                </Text>
              </View>
              <Ionicons
                name={studyOrder === 'LATEST' ? 'time-outline' : 'shuffle'}
                size={15}
                color={colors.textTertiary}
              />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <ReviewSheet
        visible={reviewSheetOpen}
        counts={reviewCounts}
        initialMode={selectedMode}
        onClose={() => setReviewSheetOpen(false)}
        onStartReview={onStartReview}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dateChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  totalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pulseCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  pulseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  pulseCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  pulseNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  pulseMetaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginTop: 2,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  longTermGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  reviewPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  ticketSection: {
    gap: 0,
  },
  indexTabRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.sm,
    zIndex: 2,
    marginBottom: -1,
  },
  indexTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    borderWidth: 1,
    gap: 1,
  },
  ticketCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ticketPreviewArea: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  ticketMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  accentBar: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  diagonalArrow: {
    transform: [{ rotate: '45deg' }],
  },
  previewWordWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    minHeight: 74,
  },
  previewWordText: {
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  perforatedLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginHorizontal: spacing.lg,
  },
  ticketFooter: {
    padding: spacing.lg,
  },
  ctaButton: {
    minHeight: 52,
  },
  rushBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  rushIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rushTextWrap: {
    flex: 1,
    gap: 2,
  },
  rushTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gameTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  rushRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  optionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  optionTextWrap: {
    flex: 1,
  },
});

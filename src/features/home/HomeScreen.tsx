import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { DOCK_CLEARANCE, radius, spacing } from '../../design-system/tokens/spacing';
import { getDynamicWordFontSize, SERIF_FONT, typography } from '../../design-system/tokens/typography';
import { ReviewScope, StudyFilter, StudyMode, StudyOrder } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { ReviewSheet } from './ReviewSheet';
import { StudyOptionsSheet } from './StudyOptionsSheet';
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

const FILTER_LABELS: Record<StudyFilter, string> = {
  ALL_RANDOM: '전체',
  STAR_1: '★1',
  STAR_2: '★2',
  STAR_3: '★3',
};

const MODE_LABELS: Record<StudyMode, string> = {
  NORMAL: '영→한',
  MEANING_FIRST: '한→영',
  CLOZE: '예문 빈칸',
};

/**
 * SUMI // Ink Memory 홈 화면
 * - 여백 한가운데 "오늘의 영단어 1장"이 주인공 (탭 = 즉시 학습 시작)
 * - 3색 시맨틱(먹 · 인주 · 송록) + 1px 헤어라인 + Zero-Box 캔버스
 * - ★3 취약 집중은 1탭 유지, 나머지 옵션은 StudyOptionsSheet로 깔끔하게 정리
 */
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
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);

  const progressRatio = Math.min(
    1,
    dailyProgress.dailyGoal > 0 ? dailyProgress.todayReviewed / dailyProgress.dailyGoal : 0
  );
  const goalReached = dailyProgress.todayReviewed >= dailyProgress.dailyGoal;

  const activeCount =
    selectedFilter === 'ALL_RANDOM'
      ? stats.total
      : selectedFilter === 'STAR_1'
      ? stats.star1
      : selectedFilter === 'STAR_2'
      ? stats.star2
      : stats.star3;

  const previewWord = previewWords[selectedFilter];
  const isStar3Selected = selectedFilter === 'STAR_3';
  const isPreviewUrgent =
    Boolean(previewWord) &&
    (previewWord!.star === 3 ||
      previewWord!.lapseCount >= 3 ||
      (previewWord!.nextReviewAt !== null && previewWord!.nextReviewAt <= Date.now()));

  const previewFont = previewWord
    ? getDynamicWordFontSize(previewWord.word)
    : { fontSize: 32, lineHeight: 38 };

  const toggleStar3 = () => {
    setSelectedFilter((prev) => (prev === 'STAR_3' ? 'ALL_RANDOM' : 'STAR_3'));
  };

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
          {/* 상단 조용한 1줄 진행 바 + 우측 1탭 단어 추가 */}
          <View style={styles.topRow}>
            <View style={styles.progressBlock}>
              <View style={styles.progressNumbers}>
                <Text
                  style={[
                    styles.counterPrimary,
                    { color: goalReached ? colors.success : colors.textPrimary },
                  ]}
                >
                  {String(dailyProgress.todayReviewed).padStart(2, '0')}
                </Text>
                <Text style={[styles.counterGoal, { color: colors.textTertiary }]}>
                  / {dailyProgress.dailyGoal}
                </Text>
                <View style={[styles.slimTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.slimFill,
                      {
                        width: `${Math.max(progressRatio > 0 ? 4 : 0, Math.round(progressRatio * 100))}%`,
                        backgroundColor: goalReached ? colors.success : colors.primary,
                      },
                    ]}
                  />
                </View>
              </View>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>
                장기 기억 {longTermCount.toLocaleString()} · 전체 {stats.total.toLocaleString()}
              </Text>
            </View>

            <Pressable
              onPress={onAddWord}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="새 단어 추가"
              style={({ pressed }) => [
                styles.addButton,
                {
                  borderColor: colors.border,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Ionicons name="add" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          {/* 중앙 주인공: 오늘의 영단어 1장 (Text-as-Interface) */}
          <Pressable
            onPress={() => {
              if (activeCount > 0) {
                onStartStudy(selectedFilter, selectedMode, studyOrder, previewWord?.id);
              }
            }}
            disabled={activeCount === 0}
            style={({ pressed }) => [
              styles.heroWordSection,
              {
                opacity: activeCount === 0 ? 0.5 : pressed ? 0.7 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.heroInkBar,
                {
                  backgroundColor: isPreviewUrgent ? colors.accent : colors.textPrimary,
                },
              ]}
            />
            <View style={styles.heroWordTextWrap}>
              {previewWord ? (
                <>
                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    style={[
                      styles.heroWord,
                      {
                        fontSize: previewFont.fontSize,
                        lineHeight: previewFont.lineHeight,
                        color: colors.textPrimary,
                      },
                    ]}
                  >
                    {previewWord.word}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[typography.caption, { color: colors.textTertiary, marginTop: 8 }]}
                  >
                    {FILTER_LABELS[selectedFilter]} · {MODE_LABELS[selectedMode]} ·{' '}
                    {studyOrder === 'LATEST' ? '최신 등록순' : '망각곡선'}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={[typography.titleMedium, { color: colors.textSecondary }]}>
                    단어가 없습니다
                  </Text>
                  <Text style={[typography.caption, { color: colors.textTertiary, marginTop: 6 }]}>
                    우측 상단 + 버튼으로 첫 단어를 추가해 보세요
                  </Text>
                </>
              )}
            </View>
          </Pressable>

          {/* 메인 CTA + ★3 1탭 바로가기 + 조정 시트 */}
          <View style={styles.ctaArea}>
            <Button
              label="학습 시작하기"
              rightText={`${activeCount.toLocaleString()}`}
              onPress={() =>
                onStartStudy(selectedFilter, selectedMode, studyOrder, previewWord?.id)
              }
              disabled={activeCount === 0}
              fullWidth
            />

            <View style={styles.quickControlRow}>
              <Pressable
                onPress={toggleStar3}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.quickChip,
                  {
                    backgroundColor: isStar3Selected ? colors.accentSoft : 'transparent',
                    borderColor: isStar3Selected ? colors.accent : colors.border,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.miniDot,
                    { backgroundColor: isStar3Selected ? colors.accent : colors.textTertiary },
                  ]}
                />
                <Text
                  style={[
                    typography.caption,
                    {
                      color: isStar3Selected ? colors.accent : colors.textSecondary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  ★3 집중 ({stats.star3.toLocaleString()})
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setOptionsSheetOpen(true)}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.optionsTrigger,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                  조정
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.hairline, { backgroundColor: colors.border }]} />

          {/* 외웠던 단어 복습 행 (인주 도트 1개로 시선 유도) */}
          <Pressable
            onPress={() => setReviewSheetOpen(true)}
            style={({ pressed }) => [styles.actionRow, { opacity: pressed ? 0.6 : 1 }]}
          >
            <View style={styles.actionRowMain}>
              <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                외웠던 단어 복습
              </Text>
              <View style={styles.actionSubRow}>
                {dueCount > 0 ? (
                  <View style={[styles.sealDot, { backgroundColor: colors.accent }]} />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    typography.caption,
                    { color: dueCount > 0 ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {dueCount > 0
                    ? `망각 임박 ${dueCount} · 스마트 통합`
                    : `학습 완료 ${reviewCounts.totalReviewed.toLocaleString()} · 오래된 순·최근 3일`}
                </Text>
              </View>
            </View>
            <Ionicons name="arrow-forward" size={18} color={colors.textTertiary} />
          </Pressable>

          <View style={[styles.hairline, { backgroundColor: colors.border }]} />

          {/* WORD RUSH 게임 행 */}
          <Pressable
            onPress={() => onStartRush(selectedFilter)}
            disabled={activeCount < 2}
            style={({ pressed }) => [
              styles.actionRow,
              { opacity: activeCount < 2 ? 0.4 : pressed ? 0.6 : 1 },
            ]}
          >
            <View style={styles.actionRowMain}>
              <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                WORD RUSH
              </Text>
              <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
                7초 2지선다 타임어택
                {bestRushScore > 0 ? ` · 최고 ${bestRushScore.toLocaleString()}` : ''}
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={colors.textTertiary} />
          </Pressable>
        </View>
      </ScrollView>

      <StudyOptionsSheet
        visible={optionsSheetOpen}
        stats={stats}
        selectedFilter={selectedFilter}
        selectedMode={selectedMode}
        selectedOrder={studyOrder}
        onSelectFilter={setSelectedFilter}
        onSelectMode={setSelectedMode}
        onSelectOrder={setStudyOrder}
        onClose={() => setOptionsSheetOpen(false)}
      />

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
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.lg,
  },
  inner: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  progressBlock: {
    flex: 1,
    gap: 6,
  },
  progressNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  counterPrimary: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 26,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  counterGoal: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  slimTrack: {
    flex: 1,
    maxWidth: 140,
    height: 2,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  slimFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWordSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: 56,
  },
  heroInkBar: {
    width: 3,
    height: 56,
    borderRadius: 2,
  },
  heroWordTextWrap: {
    flex: 1,
  },
  heroWord: {
    fontFamily: SERIF_FONT,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  ctaArea: {
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  quickControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  miniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  optionsTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  hairline: {
    height: 1,
    width: '100%',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  actionRowMain: {
    flex: 1,
    gap: 4,
  },
  actionSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sealDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

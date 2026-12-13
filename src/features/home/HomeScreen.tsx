import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StudyFilter, StudyMode, StudyOrder } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useHomeStats } from './useHomeStats';

export interface HomeScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  settingsService: SettingsService;
  onStartStudy: (filter: StudyFilter, mode: StudyMode, order: StudyOrder) => void;
}

const MODE_CYCLE: readonly StudyMode[] = ['NORMAL', 'MEANING_FIRST', 'CLOZE'];

const MODE_LABELS: Record<StudyMode, string> = {
  NORMAL: '영 → 한',
  MEANING_FIRST: '한 → 영',
  CLOZE: '예문 빈칸',
};

export function HomeScreen({
  wordRepository,
  folderRepository,
  settingsService,
  onStartStudy,
}: HomeScreenProps) {
  const colors = useThemeColors();
  const { stats, dailyProgress, studyOrder, setStudyOrder } = useHomeStats(
    wordRepository,
    folderRepository,
    settingsService
  );

  const [selectedFilter, setSelectedFilter] = useState<StudyFilter>('ALL_RANDOM');
  const [selectedMode, setSelectedMode] = useState<StudyMode>('NORMAL');

  const progressRatio = Math.min(
    1,
    dailyProgress.dailyGoal > 0 ? dailyProgress.todayReviewed / dailyProgress.dailyGoal : 0
  );
  const goalReached = dailyProgress.todayReviewed >= dailyProgress.dailyGoal;

  const filterItems: { filter: StudyFilter; label: string; count: number }[] = [
    { filter: 'ALL_RANDOM', label: '전체', count: stats.total },
    { filter: 'STAR_1', label: '★ 1', count: stats.star1 },
    { filter: 'STAR_2', label: '★★ 2', count: stats.star2 },
    { filter: 'STAR_3', label: '★★★ 3', count: stats.star3 },
  ];

  const activeCount =
    filterItems.find((item) => item.filter === selectedFilter)?.count ?? 0;

  const cycleMode = () => {
    const idx = MODE_CYCLE.indexOf(selectedMode);
    setSelectedMode(MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]);
  };

  const toggleOrder = () => {
    setStudyOrder(studyOrder === 'WEIGHTED_RANDOM' ? 'LATEST' : 'WEIGHTED_RANDOM');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.container}>
        {/* 상단 타이틀 */}
        <View style={styles.header}>
          <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>My Vocab</Text>
          <View style={[styles.totalBadge, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              총 {stats.total.toLocaleString()}단어
            </Text>
          </View>
        </View>

        {/* 오늘의 목표 히어로 카드 */}
        <View
          style={[
            styles.heroCard,
            cardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: goalReached ? colors.success : colors.border,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <View style={styles.heroTop}>
            <Text style={[typography.label, { color: colors.textSecondary }]}>
              오늘의 복습 목표
            </Text>
            {goalReached ? (
              <View style={[styles.donePill, { backgroundColor: colors.successSoft }]}>
                <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                <Text style={[typography.caption, { color: colors.success }]}>달성 완료</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.heroCountRow}>
            <Text
              style={[
                typography.display,
                { color: goalReached ? colors.success : colors.primary },
              ]}
            >
              {dailyProgress.todayReviewed}
            </Text>
            <Text style={[typography.titleMedium, { color: colors.textTertiary }]}>
              / {dailyProgress.dailyGoal}개
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressRatio * 100)}%`,
                  backgroundColor: goalReached ? colors.success : colors.primary,
                },
              ]}
            />
          </View>
        </View>

        {/* 중앙: 대상 선택 칩 1줄 + 메인 학습 시작 버튼 1개 */}
        <View style={styles.actionSection}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            학습할 단어 선택
          </Text>
          <View style={styles.filterRow}>
            {filterItems.map((item) => {
              const active = selectedFilter === item.filter;
              return (
                <Pressable
                  key={item.filter}
                  onPress={() => setSelectedFilter(item.filter)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.label,
                      { color: active ? colors.primaryText : colors.textPrimary },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: active ? colors.primaryText : colors.textTertiary,
                        opacity: active ? 0.9 : 1,
                      },
                    ]}
                  >
                    {item.count.toLocaleString()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label="학습 시작하기"
            rightText={`${activeCount.toLocaleString()}개`}
            leftIcon={<Ionicons name="play" size={18} color={colors.primaryText} />}
            onPress={() => onStartStudy(selectedFilter, selectedMode, studyOrder)}
            disabled={activeCount === 0}
            fullWidth
            style={styles.ctaButton}
          />
        </View>

        {/* 하단 컴팩트 옵션 알약 2개 (1탭 전환) */}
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
            <Ionicons name="layers-outline" size={16} color={colors.primary} />
            <View style={styles.optionTextWrap}>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>학습 모드</Text>
              <Text style={[typography.label, { color: colors.textPrimary }]}>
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
            <Ionicons
              name={studyOrder === 'LATEST' ? 'time-outline' : 'shuffle'}
              size={16}
              color={colors.primary}
            />
            <View style={styles.optionTextWrap}>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>출제 순서</Text>
              <Text style={[typography.label, { color: colors.textPrimary }]}>
                {studyOrder === 'LATEST' ? '최신 등록순' : '망각곡선 랜덤'}
              </Text>
            </View>
            <Ionicons name="sync-outline" size={15} color={colors.textTertiary} />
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
  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  heroCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xxl,
    gap: spacing.md,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  heroCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  progressTrack: {
    height: 10,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  actionSection: {
    gap: spacing.md,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 2,
  },
  ctaButton: {
    minHeight: 56,
    borderRadius: radius.lg,
    marginTop: spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  optionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  optionTextWrap: {
    flex: 1,
  },
});

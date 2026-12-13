import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { ToggleSwitch } from '../../design-system/components/ToggleSwitch';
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
  onStartStudy: (
    filter: StudyFilter,
    mode: StudyMode,
    order: StudyOrder,
    folderId?: string,
    folderName?: string
  ) => void;
  onOpenFolders: (mode: StudyMode, order: StudyOrder) => void;
  onOpenAddWord: () => void;
  onOpenWordList: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  wordRepository,
  folderRepository,
  settingsService,
  onStartStudy,
  onOpenFolders,
  onOpenAddWord,
  onOpenWordList,
  onOpenSettings,
}: HomeScreenProps) {
  const colors = useThemeColors();
  const {
    stats,
    folders,
    dailyProgress,
    studyMode,
    studyOrder,
    setStudyOrder,
    isMeaningFirst,
    isClozeMode,
    setIsMeaningFirst,
    setIsClozeMode,
  } = useHomeStats(wordRepository, folderRepository, settingsService);

  const progressRatio = Math.min(
    1,
    dailyProgress.dailyGoal > 0 ? dailyProgress.todayReviewed / dailyProgress.dailyGoal : 0
  );
  const goalReached = dailyProgress.todayReviewed >= dailyProgress.dailyGoal;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 헤더 */}
        <View style={styles.header}>
          <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>
            나만의 영단어장
          </Text>
          <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
            망각곡선 기반 지능형 플래시카드 학습
          </Text>
        </View>

        {/* 오늘의 목표 카드 */}
        <View
          style={[
            styles.goalCard,
            {
              backgroundColor: colors.surface,
              borderColor: goalReached ? colors.success : colors.border,
            },
          ]}
        >
          <View style={styles.goalHeader}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>
              오늘의 복습 목표
            </Text>
            <Text
              style={[
                typography.label,
                { color: goalReached ? colors.success : colors.primary },
              ]}
            >
              {dailyProgress.todayReviewed} / {dailyProgress.dailyGoal}개
              {goalReached ? ' 달성!' : ''}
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

        {/* 상단 통계 카드 */}
        <View
          style={[
            styles.statsCard,
            cardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            전체 등록 단어
          </Text>
          <Text style={[typography.display, { color: colors.primary, marginTop: spacing.xs }]}>
            {stats.total.toLocaleString()}
            <Text style={[typography.titleSmall, { color: colors.textSecondary }]}> 개</Text>
          </Text>

          <View style={[styles.statsDivider, { backgroundColor: colors.border }]} />

          <View style={styles.starRow}>
            <View style={styles.starCell}>
              <Text style={[typography.caption, { color: colors.starActive }]}>★ 1</Text>
              <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                {stats.star1.toLocaleString()}
              </Text>
            </View>
            <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
            <View style={styles.starCell}>
              <Text style={[typography.caption, { color: colors.starActive }]}>★★ 2</Text>
              <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                {stats.star2.toLocaleString()}
              </Text>
            </View>
            <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
            <View style={styles.starCell}>
              <Text style={[typography.caption, { color: colors.starActive }]}>★★★ 3</Text>
              <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                {stats.star3.toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* 학습 순서 선택 (v1.3: 망각곡선 랜덤 vs 최신 등록순) */}
        <View style={styles.section}>
          <Text style={[typography.label, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
            학습 순서
          </Text>
          <View style={styles.orderRow}>
            <Pressable
              onPress={() => setStudyOrder('WEIGHTED_RANDOM')}
              style={[
                styles.orderButton,
                {
                  backgroundColor:
                    studyOrder === 'WEIGHTED_RANDOM' ? colors.primary : colors.surface,
                  borderColor:
                    studyOrder === 'WEIGHTED_RANDOM' ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name="shuffle"
                size={16}
                color={
                  studyOrder === 'WEIGHTED_RANDOM' ? colors.primaryText : colors.textSecondary
                }
              />
              <Text
                style={[
                  typography.label,
                  {
                    color:
                      studyOrder === 'WEIGHTED_RANDOM'
                        ? colors.primaryText
                        : colors.textPrimary,
                  },
                ]}
              >
                망각곡선 랜덤
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setStudyOrder('LATEST')}
              style={[
                styles.orderButton,
                {
                  backgroundColor:
                    studyOrder === 'LATEST' ? colors.primary : colors.surface,
                  borderColor:
                    studyOrder === 'LATEST' ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={16}
                color={studyOrder === 'LATEST' ? colors.primaryText : colors.textSecondary}
              />
              <Text
                style={[
                  typography.label,
                  {
                    color:
                      studyOrder === 'LATEST' ? colors.primaryText : colors.textPrimary,
                  },
                ]}
              >
                최신 등록순
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 모드 스위치 */}
        <View style={styles.modeStack}>
          <ToggleSwitch
            label="뜻 먼저 보기 (한 → 영)"
            description="앞면에 한국어 뜻만 표시하여 영단어를 떠올려 봅니다"
            value={isMeaningFirst}
            onValueChange={setIsMeaningFirst}
          />
          <ToggleSwitch
            label="예문 빈칸 (Cloze) 모드"
            description="예문 속 표제어를 [ ____ ]로 가려 문맥으로 유추합니다"
            value={isClozeMode}
            onValueChange={setIsClozeMode}
          />
        </View>

        {/* 폴더별 학습 (v1.3) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[typography.label, { color: colors.textSecondary }]}>
              폴더별 학습 ({folders.length})
            </Text>
            <Pressable onPress={() => onOpenFolders(studyMode, studyOrder)} hitSlop={8}>
              <Text style={[typography.caption, { color: colors.primary }]}>
                전체 폴더 보기 →
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.folderStrip}
          >
            {folders.slice(0, 10).map((f) => (
              <Pressable
                key={f.id}
                onPress={() =>
                  onStartStudy('ALL_RANDOM', studyMode, studyOrder, f.id, f.name)
                }
                disabled={f.wordCount === 0}
                style={({ pressed }) => [
                  styles.folderChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: f.wordCount === 0 ? 0.5 : pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons name="folder-outline" size={16} color={colors.primary} />
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  {f.name}
                </Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  {f.wordCount}개
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* 학습 시작 버튼 4종 */}
        <View style={styles.section}>
          <Text style={[typography.label, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
            전체 · 별점별 학습
          </Text>
          <View style={styles.buttonStack}>
            <Button
              label={studyOrder === 'LATEST' ? '최신 등록순 전체 학습' : '전체 랜덤 학습'}
              rightText={`${stats.total}개`}
              onPress={() => onStartStudy('ALL_RANDOM', studyMode, studyOrder)}
              disabled={stats.total === 0}
              fullWidth
            />
            <Button
              label="★ 1 단어만 보기"
              rightText={`${stats.star1}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_1', studyMode, studyOrder)}
              disabled={stats.star1 === 0}
              fullWidth
            />
            <Button
              label="★★ 2 단어만 보기"
              rightText={`${stats.star2}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_2', studyMode, studyOrder)}
              disabled={stats.star2 === 0}
              fullWidth
            />
            <Button
              label="★★★ 3 단어만 보기"
              rightText={`${stats.star3}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_3', studyMode, studyOrder)}
              disabled={stats.star3 === 0}
              fullWidth
            />
          </View>
        </View>

        {/* 하단 내비게이션 */}
        <View style={styles.section}>
          <Text style={[typography.label, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
            단어장 관리
          </Text>
          <View style={styles.buttonStack}>
            <View style={styles.bottomRow}>
              <Button
                label="새 단어 등록"
                variant="outline"
                onPress={onOpenAddWord}
                leftIcon={<Ionicons name="add-circle-outline" size={18} color={colors.textPrimary} />}
                style={styles.flexOne}
              />
              <Button
                label="폴더 관리"
                variant="outline"
                onPress={() => onOpenFolders(studyMode, studyOrder)}
                leftIcon={<Ionicons name="folder-outline" size={18} color={colors.textPrimary} />}
                style={styles.flexOne}
              />
            </View>
            <View style={styles.bottomRow}>
              <Button
                label="단어 목록"
                variant="outline"
                onPress={onOpenWordList}
                leftIcon={<Ionicons name="book-outline" size={18} color={colors.textPrimary} />}
                style={styles.flexOne}
              />
              <Button
                label="백업 / 설정"
                variant="outline"
                onPress={onOpenSettings}
                leftIcon={<Ionicons name="settings-outline" size={18} color={colors.textPrimary} />}
                style={styles.flexOne}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    marginTop: spacing.xs,
  },
  goalCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  statsCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
  },
  statsDivider: {
    height: 1,
    marginVertical: spacing.lg,
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starCell: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  verticalDivider: {
    width: 1,
    height: 32,
  },
  orderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  orderButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  modeStack: {
    gap: spacing.sm,
  },
  section: {
    gap: spacing.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  folderStrip: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  folderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  buttonStack: {
    gap: spacing.md,
  },
  bottomRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flexOne: {
    flex: 1,
  },
});

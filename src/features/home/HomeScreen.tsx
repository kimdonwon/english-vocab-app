import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { ToggleSwitch } from '../../design-system/components/ToggleSwitch';
import { useThemeColors } from '../../design-system/tokens/colors';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StudyFilter } from '../../domain/models/Word';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useHomeStats } from './useHomeStats';

export interface HomeScreenProps {
  wordRepository: WordRepository;
  onStartStudy: (filter: StudyFilter, isMeaningFirst: boolean) => void;
  onOpenAddWord: () => void;
  onOpenWordList: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  wordRepository,
  onStartStudy,
  onOpenAddWord,
  onOpenWordList,
  onOpenSettings,
}: HomeScreenProps) {
  const colors = useThemeColors();
  const { stats, isMeaningFirst, setIsMeaningFirst } = useHomeStats(wordRepository);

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

        {/* 모드 스위치 */}
        <ToggleSwitch
          label="뜻 먼저 보기 (한 → 영)"
          description="앞면에 한국어 뜻만 표시하여 영단어를 떠올려 봅니다"
          value={isMeaningFirst}
          onValueChange={setIsMeaningFirst}
        />

        {/* 학습 시작 버튼 4종 */}
        <View style={styles.section}>
          <Text style={[typography.label, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
            학습 시작
          </Text>
          <View style={styles.buttonStack}>
            <Button
              label="전체 랜덤 학습"
              rightText={`${stats.total}개`}
              onPress={() => onStartStudy('ALL_RANDOM', isMeaningFirst)}
              disabled={stats.total === 0}
              fullWidth
            />
            <Button
              label="★ 1 단어만 보기"
              rightText={`${stats.star1}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_1', isMeaningFirst)}
              disabled={stats.star1 === 0}
              fullWidth
            />
            <Button
              label="★★ 2 단어만 보기"
              rightText={`${stats.star2}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_2', isMeaningFirst)}
              disabled={stats.star2 === 0}
              fullWidth
            />
            <Button
              label="★★★ 3 단어만 보기"
              rightText={`${stats.star3}개`}
              variant="secondary"
              onPress={() => onStartStudy('STAR_3', isMeaningFirst)}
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
            <Button
              label="새 단어 등록"
              variant="outline"
              onPress={onOpenAddWord}
              leftIcon={<Ionicons name="add-circle-outline" size={20} color={colors.textPrimary} />}
              fullWidth
            />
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
    gap: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  header: {
    marginTop: spacing.xs,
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
  section: {
    gap: spacing.xs,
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

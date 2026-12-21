import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BottomSheetModal } from '../../design-system/components/BottomSheetModal';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StudyFilter, StudyMode, StudyOrder, WordStats } from '../../domain/models/Word';

export interface StudyOptionsSheetProps {
  visible: boolean;
  stats: WordStats;
  selectedFilter: StudyFilter;
  selectedMode: StudyMode;
  selectedOrder: StudyOrder;
  onSelectFilter: (filter: StudyFilter) => void;
  onSelectMode: (mode: StudyMode) => void;
  onSelectOrder: (order: StudyOrder) => void;
  onClose: () => void;
}

const MODE_OPTIONS: { mode: StudyMode; label: string; desc: string }[] = [
  { mode: 'NORMAL', label: '영 → 한', desc: '단어를 보고 뜻 떠올리기' },
  { mode: 'MEANING_FIRST', label: '한 → 영', desc: '뜻을 보고 단어 떠올리기' },
  { mode: 'CLOZE', label: '예문 빈칸', desc: '문맥 속 빈칸 채우기' },
];

const ORDER_OPTIONS: { order: StudyOrder; label: string; desc: string }[] = [
  { order: 'WEIGHTED_RANDOM', label: '망각곡선', desc: 'FSRS 기반 우선 출제 + 랜덤' },
  { order: 'LATEST', label: '최신 등록순', desc: '최근 추가한 단어부터 순차' },
];

export function StudyOptionsSheet({
  visible,
  stats,
  selectedFilter,
  selectedMode,
  selectedOrder,
  onSelectFilter,
  onSelectMode,
  onSelectOrder,
  onClose,
}: StudyOptionsSheetProps) {
  const colors = useThemeColors();

  const filterOptions: { filter: StudyFilter; label: string; count: number }[] = [
    { filter: 'ALL_RANDOM', label: '전체', count: stats.total },
    { filter: 'STAR_1', label: '★1', count: stats.star1 },
    { filter: 'STAR_2', label: '★2', count: stats.star2 },
    { filter: 'STAR_3', label: '★3', count: stats.star3 },
  ];

  return (
    <BottomSheetModal visible={visible} onClose={onClose} maxHeightRatio="85%">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sheetContent}
      >
            <View style={styles.headerRow}>
              <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                학습 조정
              </Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* 범위 필터 */}
            <View style={styles.group}>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>범위</Text>
              <View style={styles.chipRow}>
                {filterOptions.map((opt) => {
                  const active = selectedFilter === opt.filter;
                  const isStar3 = opt.filter === 'STAR_3';
                  return (
                    <Pressable
                      key={opt.filter}
                      onPress={() => onSelectFilter(opt.filter)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? isStar3
                              ? colors.accent
                              : colors.primary
                            : colors.surfaceMuted,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          typography.caption,
                          {
                            color: active ? colors.primaryText : colors.textPrimary,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.chipCount,
                          {
                            color: active ? colors.primaryText : colors.textTertiary,
                          },
                        ]}
                      >
                        {opt.count.toLocaleString()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* 카드 방식 */}
            <View style={styles.group}>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>방식</Text>
              <View style={styles.list}>
                {MODE_OPTIONS.map((opt) => {
                  const active = selectedMode === opt.mode;
                  return (
                    <Pressable
                      key={opt.mode}
                      onPress={() => onSelectMode(opt.mode)}
                      style={({ pressed }) => [
                        styles.optionRow,
                        { opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <View style={styles.optionText}>
                        <Text
                          style={[
                            typography.label,
                            {
                              color: active ? colors.textPrimary : colors.textSecondary,
                              fontWeight: active ? '700' : '500',
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text style={[typography.caption, { color: colors.textTertiary }]}>
                          {opt.desc}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: active ? colors.accent : 'transparent',
                            borderColor: active ? colors.accent : colors.border,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* 출제 순서 */}
            <View style={styles.group}>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>순서</Text>
              <View style={styles.list}>
                {ORDER_OPTIONS.map((opt) => {
                  const active = selectedOrder === opt.order;
                  return (
                    <Pressable
                      key={opt.order}
                      onPress={() => onSelectOrder(opt.order)}
                      style={({ pressed }) => [
                        styles.optionRow,
                        { opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <View style={styles.optionText}>
                        <Text
                          style={[
                            typography.label,
                            {
                              color: active ? colors.textPrimary : colors.textSecondary,
                              fontWeight: active ? '700' : '500',
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <Text style={[typography.caption, { color: colors.textTertiary }]}>
                          {opt.desc}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: active ? colors.accent : 'transparent',
                            borderColor: active ? colors.accent : colors.border,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Button label="완료" onPress={onClose} fullWidth />
      </ScrollView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.42)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  sheetContent: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  group: {
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  chipCount: {
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    opacity: 0.8,
  },
  divider: {
    height: 1,
  },
  list: {
    gap: spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
  },
});

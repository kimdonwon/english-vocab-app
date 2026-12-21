import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { ReviewScope, StudyMode } from '../../domain/models/Word';
import { ReviewCounts } from '../../domain/services/WordScheduler';

export interface ReviewSheetProps {
  visible: boolean;
  counts: ReviewCounts;
  initialMode: StudyMode;
  onClose: () => void;
  onStartReview: (scope: ReviewScope, mode: StudyMode) => void;
}

const SCOPE_OPTIONS: {
  scope: ReviewScope;
  title: string;
  subtitle: string;
  tag: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    scope: 'SMART',
    title: '스마트 통합 복습',
    subtitle: '망각 임박 → 최근 3일 → 오래된 순으로 끊김 없이 회독',
    tag: 'RECOMMENDED',
    icon: 'sparkles-outline',
  },
  {
    scope: 'DUE',
    title: '망각 임박 복습',
    subtitle: '까먹기 직전(인출 확률 낮음)이거나 오답이 있었던 단어',
    tag: 'DUE',
    icon: 'alert-circle-outline',
  },
  {
    scope: 'OLDEST',
    title: '오래된 순 회독',
    subtitle: '한 번 이상 학습한 단어 중 가장 오래전에 본 것부터',
    tag: 'OLDEST',
    icon: 'hourglass-outline',
  },
  {
    scope: 'RECENT',
    title: '최근 3일 리마인드',
    subtitle: '최근 72시간 안에 학습한 단어를 빠르게 다시 점검',
    tag: '3 DAYS',
    icon: 'time-outline',
  },
];

const MODE_OPTIONS: { mode: StudyMode; label: string }[] = [
  { mode: 'NORMAL', label: '영 → 한' },
  { mode: 'MEANING_FIRST', label: '한 → 영' },
  { mode: 'CLOZE', label: '예문 빈칸' },
];

export function ReviewSheet({
  visible,
  counts,
  initialMode,
  onClose,
  onStartReview,
}: ReviewSheetProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(12);
  const [selectedScope, setSelectedScope] = useState<ReviewScope>('SMART');
  const [selectedMode, setSelectedMode] = useState<StudyMode>(initialMode);

  useEffect(() => {
    if (visible) {
      setSelectedMode(initialMode);
    }
  }, [visible, initialMode]);

  const getCountForScope = (scope: ReviewScope): number => {
    if (scope === 'DUE') return counts.dueCount;
    if (scope === 'RECENT') return counts.recentCount;
    if (scope === 'OLDEST') return counts.oldestCount;
    return counts.totalReviewed;
  };

  const activeCount = getCountForScope(selectedScope);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: bottomOffset,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetContent}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerTextWrap}>
                <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>
                  REVIEW ONLY · 새 단어 0개
                </Text>
                <Text style={[typography.titleMedium, { color: colors.textPrimary, marginTop: 2 }]}>
                  외웠던 단어 다시 보기
                </Text>
              </View>
              <Pressable onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.scopeList}>
              {SCOPE_OPTIONS.map((opt) => {
                const count = getCountForScope(opt.scope);
                const active = selectedScope === opt.scope;
                const isDueHighlight = opt.scope === 'DUE' && count > 0;
                return (
                  <Pressable
                    key={opt.scope}
                    onPress={() => setSelectedScope(opt.scope)}
                    style={({ pressed }) => [
                      styles.scopeCard,
                      {
                        backgroundColor: active ? colors.accentSoft : colors.surfaceMuted,
                        borderColor: active ? colors.accent : colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.scopeIconBox,
                        {
                          backgroundColor: active
                            ? colors.surface
                            : isDueHighlight
                            ? colors.dangerSoft
                            : colors.surface,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={18}
                        color={
                          active
                            ? colors.accent
                            : isDueHighlight
                            ? colors.danger
                            : colors.textSecondary
                        }
                      />
                    </View>
                    <View style={styles.scopeMain}>
                      <View style={styles.scopeTitleRow}>
                        <Text
                          style={[
                            typography.label,
                            { color: colors.textPrimary, fontWeight: '700' },
                          ]}
                        >
                          {opt.title}
                        </Text>
                        <Text
                          style={[
                            typography.monoMeta,
                            {
                              color: active ? colors.accent : colors.textTertiary,
                              fontSize: 9,
                            },
                          ]}
                        >
                          {opt.tag}
                        </Text>
                      </View>
                      <Text
                        numberOfLines={2}
                        style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}
                      >
                        {opt.subtitle}
                      </Text>
                    </View>
                    <Text
                      style={[
                        typography.monoNumber,
                        {
                          color: isDueHighlight
                            ? colors.danger
                            : active
                            ? colors.accent
                            : colors.textPrimary,
                          fontSize: 14,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {count.toLocaleString()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modeSection}>
              <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                CARD MODE
              </Text>
              <View style={styles.modeRow}>
                {MODE_OPTIONS.map((m) => {
                  const active = selectedMode === m.mode;
                  return (
                    <Pressable
                      key={m.mode}
                      onPress={() => setSelectedMode(m.mode)}
                      style={[
                        styles.modeChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surfaceMuted,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          {
                            color: active ? colors.primaryText : colors.textPrimary,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {activeCount === 0 ? (
              <View style={[styles.emptyHint, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                  해당 조건의 복습 단어가 아직 없습니다. 다른 복습 범위를 선택해 보세요.
                </Text>
              </View>
            ) : null}

            <Button
              label="복습 시작하기"
              rightText={`${activeCount.toLocaleString()} WORDS`}
              leftIcon={<Ionicons name="repeat" size={17} color={colors.primaryText} />}
              disabled={activeCount === 0}
              onPress={() => {
                onClose();
                onStartReview(selectedScope, selectedMode);
              }}
              fullWidth
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '86%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  sheetContent: {
    padding: spacing.xl,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerTextWrap: {
    flex: 1,
  },
  scopeList: {
    gap: spacing.sm,
  },
  scopeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  scopeIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeMain: {
    flex: 1,
  },
  scopeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flexWrap: 'wrap',
  },
  modeSection: {
    gap: spacing.xs + 2,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  emptyHint: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
});

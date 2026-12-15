import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../design-system/components/EmptyState';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import {
  cardShadow,
  DOCK_CLEARANCE,
  radius,
  spacing,
} from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { ArticleCategory } from '../../domain/models/Article';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { WordRepository } from '../../domain/ports/WordRepository';
import { ArticleListItem, useReaderList } from './useReaderList';

export interface ReaderListScreenProps {
  articleRepository: ArticleRepository;
  wordRepository: WordRepository;
  onOpenArticle: (articleId: string) => void;
}

const CATEGORY_FILTERS: readonly { id: ArticleCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: '전체' },
  { id: 'EMAIL', label: '이메일' },
  { id: 'MEETING', label: '회의' },
  { id: 'PROJECT', label: '프로젝트' },
  { id: 'INCIDENT', label: '장애' },
  { id: 'REVIEW', label: '리뷰' },
];

const CATEGORY_LABEL_MAP: Record<ArticleCategory, string> = {
  EMAIL: '이메일 · 협업',
  MEETING: '회의 · 안건',
  PROJECT: '프로젝트 · 일정',
  INCIDENT: '장애 · 대응',
  REVIEW: '성과 · 리뷰',
};

export function ReaderListScreen({
  articleRepository,
  wordRepository,
  onOpenArticle,
}: ReaderListScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);
  const {
    loading,
    totalCount,
    readCount,
    selectedCategory,
    setSelectedCategory,
    unreadOnly,
    setUnreadOnly,
    items,
  } = useReaderList(articleRepository, wordRepository);

  const getCategoryColor = (cat: ArticleCategory): string => {
    switch (cat) {
      case 'EMAIL':
        return colors.accent;
      case 'MEETING':
        return colors.primary;
      case 'PROJECT':
        return colors.starActive;
      case 'INCIDENT':
        return colors.danger;
      case 'REVIEW':
        return colors.success;
    }
  };

  const renderArticleCard = ({ item }: { item: ArticleListItem }) => {
    const { article, isRead, summary } = item;
    const spineColor = getCategoryColor(article.category);
    const docNum = String(article.number).padStart(2, '0');

    return (
      <Pressable
        onPress={() => onOpenArticle(article.id)}
        style={({ pressed }) => [
          styles.card,
          cardShadow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={[styles.spine, { backgroundColor: spineColor }]} />
        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            <Text style={[typography.monoMeta, { color: spineColor, fontSize: 10 }]}>
              DOC.{docNum} · {CATEGORY_LABEL_MAP[article.category]} · {article.readMinutes}M
            </Text>
            {isRead ? (
              <View style={[styles.readBadge, { backgroundColor: colors.successSoft }]}>
                <Ionicons name="checkmark" size={11} color={colors.success} />
                <Text style={[typography.monoMeta, { color: colors.success, fontSize: 9 }]}>
                  READ
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            numberOfLines={2}
            style={[typography.titleSmall, { color: colors.textPrimary, marginTop: 4 }]}
          >
            {article.titleEn}
          </Text>
          <Text
            numberOfLines={1}
            style={[typography.caption, { color: colors.textSecondary, marginTop: 3 }]}
          >
            {article.titleKo}
          </Text>

          <View style={[styles.perforated, { borderColor: colors.border }]} />

          <View style={styles.cardBottom}>
            <View style={styles.statBadges}>
              <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                내 단어 {summary.matchedWordCount}개
              </Text>
              {summary.priorityWordCount > 0 ? (
                <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
                  · ★3 취약 {summary.priorityWordCount}개
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 헤더 */}
        <View style={styles.header}>
          <View>
            <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>비즈니스 읽기</Text>
            <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              내 단어로 읽는 회사 실무 아티클 · 모르는 단어 탭해 바로 수집
            </Text>
          </View>
          <View style={[styles.progressChip, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[typography.monoNumber, { color: colors.textPrimary, fontSize: 12 }]}>
              {String(readCount).padStart(2, '0')}/{String(totalCount).padStart(2, '0')}
            </Text>
          </View>
        </View>

        {/* 카테고리 칩 & 안읽음 필터 */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {CATEGORY_FILTERS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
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
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => setUnreadOnly((prev) => !prev)}
            style={styles.unreadToggle}
          >
            <Ionicons
              name={unreadOnly ? 'checkbox' : 'square-outline'}
              size={16}
              color={unreadOnly ? colors.primary : colors.textTertiary}
            />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              안 읽은 글만 보기
            </Text>
          </Pressable>
        </View>

        {loading && items.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            title="표시할 아티클이 없습니다"
            description="선택한 카테고리 또는 필터 조건을 변경해 보세요."
            actionLabel="전체 글 보기"
            onAction={() => {
              setSelectedCategory('ALL');
              setUnreadOnly(false);
            }}
          />
        ) : (
          <FlatList
            style={styles.flexOne}
            data={items}
            keyExtractor={(item) => item.article.id}
            renderItem={renderArticleCard}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: DOCK_CLEARANCE + bottomOffset },
            ]}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  flexOne: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  progressChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  filterSection: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipRow: {
    gap: spacing.xs + 2,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  unreadToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  spine: {
    width: 4.5,
  },
  cardBody: {
    flex: 1,
    padding: spacing.lg,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  readBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  perforated: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: spacing.sm + 2,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

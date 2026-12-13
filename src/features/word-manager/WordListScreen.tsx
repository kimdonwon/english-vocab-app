import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../design-system/components/EmptyState';
import { StarRating } from '../../design-system/components/StarRating';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StarLevel, Word } from '../../domain/models/Word';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';

export interface WordListScreenProps {
  wordRepository: WordRepository;
  ttsService: TtsService;
  onBack: () => void;
  onAddWord: () => void;
  onEditWord: (id: string) => void;
}

const STAR_FILTERS: readonly { label: string; value?: StarLevel }[] = [
  { label: '전체', value: undefined },
  { label: '★ 1', value: 1 },
  { label: '★★ 2', value: 2 },
  { label: '★★★ 3', value: 3 },
];

export function WordListScreen({
  wordRepository,
  ttsService,
  onBack,
  onAddWord,
  onEditWord,
}: WordListScreenProps) {
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [starFilter, setStarFilter] = useState<StarLevel | undefined>(undefined);
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await wordRepository.search(query, starFilter);
      setWords(list);
    } finally {
      setLoading(false);
    }
  }, [wordRepository, query, starFilter]);

  useFocusEffect(
    useCallback(() => {
      void loadWords();
    }, [loadWords])
  );

  const handleDelete = useCallback(
    (item: Word) => {
      Alert.alert('단어 삭제', `"${item.word}" 단어를 삭제할까요?`, [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            await wordRepository.delete(item.id);
            setWords((prev) => prev.filter((w) => w.id !== item.id));
          },
        },
      ]);
    },
    [wordRepository]
  );

  const handleStarChange = useCallback(
    (item: Word, nextStar: StarLevel) => {
      setWords((prev) =>
        prev.map((w) => (w.id === item.id ? { ...w, star: nextStar } : w))
      );
      void wordRepository.updateStar(item.id, nextStar);
    },
    [wordRepository]
  );

  const renderItem = useCallback(
    ({ item }: { item: Word }) => (
      <Pressable
        onPress={() => onEditWord(item.id)}
        style={[
          styles.rowCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowHeader}>
          <View style={styles.wordTitleWrap}>
            <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
              {item.word}
            </Text>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                ttsService.speak(item.word);
              }}
              hitSlop={8}
            >
              <Ionicons name="volume-high-outline" size={18} color={colors.primary} />
            </Pressable>
          </View>
          <StarRating
            value={item.star}
            onChange={(next) => handleStarChange(item, next)}
            size={18}
          />
        </View>

        <Text
          numberOfLines={2}
          style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs }]}
        >
          {item.meaning}
        </Text>

        <View style={styles.rowFooter}>
          <Text style={[typography.caption, { color: colors.textTertiary }]}>
            복습 {item.reviewCount}회
          </Text>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleDelete(item);
            }}
            hitSlop={8}
            style={styles.deleteBtn}
          >
            <Ionicons name="trash-outline" size={14} color={colors.danger} />
            <Text style={[typography.caption, { color: colors.danger }]}>삭제</Text>
          </Pressable>
        </View>
      </Pressable>
    ),
    [colors, handleDelete, handleStarChange, onEditWord, ttsService]
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.headerAction}>
          <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
          <Text style={[typography.label, { color: colors.textSecondary }]}>뒤로</Text>
        </Pressable>
        <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
          단어 목록 ({words.length.toLocaleString()})
        </Text>
        <Pressable onPress={onAddWord} hitSlop={12} style={styles.headerAction}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={[typography.label, { color: colors.primary }]}>추가</Text>
        </Pressable>
      </View>

      <View style={styles.controls}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="영어 단어 또는 한국어 뜻 검색..."
            placeholderTextColor={colors.textTertiary}
            clearButtonMode="while-editing"
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
        </View>

        <View style={styles.filterRow}>
          {STAR_FILTERS.map((opt) => {
            const active = starFilter === opt.value;
            return (
              <Pressable
                key={opt.label}
                onPress={() => setStarFilter(opt.value)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    { color: active ? colors.primaryText : colors.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!loading && words.length === 0 ? (
        <EmptyState
          title="검색 결과가 없습니다"
          description="다른 검색어를 입력하거나 새 단어를 등록해 보세요."
          actionLabel="+ 새 단어 등록"
          onAction={onAddWord}
        />
      ) : (
        <FlatList
          data={words}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={7}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  controls: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.md,
    fontSize: 15,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  rowCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  wordTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
});

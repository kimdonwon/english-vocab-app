import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/EmptyState';
import { StarRating } from '../../design-system/components/StarRating';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StarLevel, StudyMode, StudyOrder, Word } from '../../domain/models/Word';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';

export interface FolderDetailScreenProps {
  wordRepository: WordRepository;
  ttsService: TtsService;
  folderId: string;
  folderName: string;
  onBack: () => void;
  onAddWordInFolder: () => void;
  onEditWord: (wordId: string) => void;
  onStartStudy: (mode: StudyMode, order: StudyOrder) => void;
}

const MODE_CYCLE: readonly StudyMode[] = ['NORMAL', 'MEANING_FIRST', 'CLOZE'];
const MODE_LABELS: Record<StudyMode, string> = {
  NORMAL: '영 → 한',
  MEANING_FIRST: '한 → 영',
  CLOZE: '예문 빈칸',
};

export function FolderDetailScreen({
  wordRepository,
  ttsService,
  folderId,
  folderName,
  onBack,
  onAddWordInFolder,
  onEditWord,
  onStartStudy,
}: FolderDetailScreenProps) {
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<StudyMode>('NORMAL');
  const [studyOrder, setStudyOrder] = useState<StudyOrder>('WEIGHTED_RANDOM');

  const loadWords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await wordRepository.search(query, undefined, folderId);
      setWords(list);
    } finally {
      setLoading(false);
    }
  }, [wordRepository, query, folderId]);

  useFocusEffect(
    useCallback(() => {
      void loadWords();
    }, [loadWords])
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

  const handleDeleteWord = useCallback(
    (item: Word) => {
      const doDelete = async () => {
        await wordRepository.delete(item.id);
        setWords((prev) => prev.filter((w) => w.id !== item.id));
      };
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (window.confirm(`"${item.word}" 단어를 삭제할까요?`)) {
          void doDelete();
        }
        return;
      }
      Alert.alert('단어 삭제', `"${item.word}" 단어를 삭제할까요?`, [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => void doDelete() },
      ]);
    },
    [wordRepository]
  );

  const cycleMode = () => {
    const idx = MODE_CYCLE.indexOf(studyMode);
    setStudyMode(MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]);
  };

  const renderItem = useCallback(
    ({ item }: { item: Word }) => (
      <Pressable
        onPress={() => onEditWord(item.id)}
        style={[
          styles.wordCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.wordTop}>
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
          style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs }]}
        >
          {item.meaning}
        </Text>

        <View style={styles.wordBottom}>
          <Text style={[typography.caption, { color: colors.textTertiary }]}>
            복습 {item.reviewCount}회
          </Text>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleDeleteWord(item);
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
    [colors, handleDeleteWord, handleStarChange, onEditWord, ttsService]
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.inner}>
        {/* 상단 헤더 */}
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={12} style={styles.headerAction}>
            <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
            <Text style={[typography.label, { color: colors.textSecondary }]}>폴더</Text>
          </Pressable>
          <Text numberOfLines={1} style={[typography.titleMedium, { color: colors.textPrimary }]}>
            {folderName} ({words.length})
          </Text>
          <Pressable onPress={onAddWordInFolder} hitSlop={12} style={styles.headerAction}>
            <Ionicons name="add" size={20} color={colors.primary} />
            <Text style={[typography.label, { color: colors.primary }]}>추가</Text>
          </Pressable>
        </View>

        {/* 폴더별 학습 시작 + 옵션 바 */}
        <View style={styles.studyBar}>
          <View style={styles.optionPills}>
            <Pressable
              onPress={cycleMode}
              style={[
                styles.miniPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="layers-outline" size={14} color={colors.primary} />
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                {MODE_LABELS[studyMode]}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setStudyOrder(
                  studyOrder === 'WEIGHTED_RANDOM' ? 'LATEST' : 'WEIGHTED_RANDOM'
                )
              }
              style={[
                styles.miniPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name={studyOrder === 'LATEST' ? 'time-outline' : 'shuffle'}
                size={14}
                color={colors.primary}
              />
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                {studyOrder === 'LATEST' ? '최신순' : '랜덤'}
              </Text>
            </Pressable>
          </View>

          <Button
            label="이 폴더 학습하기"
            rightText={`${words.length}개`}
            leftIcon={<Ionicons name="play" size={16} color={colors.primaryText} />}
            onPress={() => onStartStudy(studyMode, studyOrder)}
            disabled={words.length === 0}
            fullWidth
          />
        </View>

        {/* 폴더 내 검색 */}
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={17} color={colors.textTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="이 폴더에서 단어 또는 뜻 검색..."
              placeholderTextColor={colors.textTertiary}
              clearButtonMode="while-editing"
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>
        </View>

        {/* 단어·뜻 리스트 */}
        {!loading && words.length === 0 ? (
          <EmptyState
            title="폴더에 단어가 없습니다"
            description="우측 상단 + 추가 버튼으로 이 폴더에 새 단어를 등록해 보세요."
            actionLabel="+ 단어 추가"
            onAction={onAddWordInFolder}
          />
        ) : (
          <FlatList
            style={styles.flexOne}
            data={words}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            initialNumToRender={15}
            maxToRenderPerBatch={20}
            windowSize={7}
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
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  flexOne: {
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
  studyBar: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  optionPills: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  searchWrap: {
    paddingHorizontal: spacing.xl,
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
    paddingVertical: spacing.sm,
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  wordCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  wordTop: {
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
  wordBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

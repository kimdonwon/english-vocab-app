import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { FolderWithCount, StarLevel, StudyMode, StudyOrder, Word } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { TtsService } from '../../domain/ports/TtsService';
import { UNASSIGNED_FOLDER_FILTER, WordRepository } from '../../domain/ports/WordRepository';
import { MoveToFolderSheet } from './MoveToFolderSheet';

export interface FolderDetailScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  ttsService: TtsService;
  folderId: string;
  folderName: string;
  onBack: () => void;
  onAddWordInFolder: () => void;
  onEditWord: (wordId: string) => void;
  onStartStudy: (mode: StudyMode, order: StudyOrder) => void;
  onStartRush?: () => void;
}

const MODE_CYCLE: readonly StudyMode[] = ['NORMAL', 'MEANING_FIRST', 'CLOZE'];
const MODE_LABELS: Record<StudyMode, string> = {
  NORMAL: '영 → 한',
  MEANING_FIRST: '한 → 영',
  CLOZE: '예문 빈칸',
};

export function FolderDetailScreen({
  wordRepository,
  folderRepository,
  ttsService,
  folderId,
  folderName,
  onBack,
  onAddWordInFolder,
  onEditWord,
  onStartStudy,
  onStartRush,
}: FolderDetailScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(6);
  const isUnassignedFolder = folderId === UNASSIGNED_FOLDER_FILTER;
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [words, setWords] = useState<Word[]>([]);
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [unassignedTotal, setUnassignedTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<StudyMode>('NORMAL');
  const [studyOrder, setStudyOrder] = useState<StudyOrder>('WEIGHTED_RANDOM');
  const [blindPeek, setBlindPeek] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [moveTargetWord, setMoveTargetWord] = useState<Word | null>(null);
  const [bulkMoveUnassignedOpen, setBulkMoveUnassignedOpen] = useState(false);

  const lastLoadSigRef = useRef<string | null>(null);

  useEffect(() => {
    if (!query.trim()) {
      setDebouncedQuery('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 120);
    return () => clearTimeout(timer);
  }, [query]);

  const loadWords = useCallback(async () => {
    const signature = `${wordRepository.getRevision()}|${folderRepository.getRevision()}|${debouncedQuery}|${folderId}`;
    if (lastLoadSigRef.current === signature) {
      return;
    }

    setLoading((prev) => (lastLoadSigRef.current === null ? prev : false));
    try {
      const [list, folderRes] = await Promise.all([
        wordRepository.search(debouncedQuery, undefined, folderId),
        folderRepository.getAllWithCounts(),
      ]);
      setWords(list);
      setFolders(folderRes.folders);
      setUnassignedTotal(folderRes.unassignedCount);
      lastLoadSigRef.current = signature;
    } finally {
      setLoading(false);
    }
  }, [wordRepository, folderRepository, debouncedQuery, folderId]);

  useFocusEffect(
    useCallback(() => {
      void loadWords();
    }, [loadWords])
  );

  const toggleBlindPeek = () => {
    setBlindPeek((prev) => {
      if (!prev) {
        setRevealedIds(new Set());
      }
      return !prev;
    });
  };

  const toggleRevealWord = useCallback((id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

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

  const handleMoveWord = useCallback(
    async (nextFolderId: string | null) => {
      if (!moveTargetWord) return;
      await wordRepository.moveToFolder(moveTargetWord.id, nextFolderId);
      setMoveTargetWord(null);
      await loadWords();
    },
    [moveTargetWord, wordRepository, loadWords]
  );

  const handleCreateAndMoveWord = useCallback(
    async (newFolderName: string) => {
      if (!moveTargetWord) return;
      const created = await folderRepository.create(newFolderName);
      await wordRepository.moveToFolder(moveTargetWord.id, created.id);
      setMoveTargetWord(null);
      await loadWords();
    },
    [moveTargetWord, folderRepository, wordRepository, loadWords]
  );

  const handleMoveAllUnassigned = useCallback(
    async (nextFolderId: string | null) => {
      if (!nextFolderId) return;
      await wordRepository.moveUnassignedToFolder(nextFolderId);
      setBulkMoveUnassignedOpen(false);
      await loadWords();
    },
    [wordRepository, loadWords]
  );

  const handleCreateAndMoveAllUnassigned = useCallback(
    async (newFolderName: string) => {
      const created = await folderRepository.create(newFolderName);
      await wordRepository.moveUnassignedToFolder(created.id);
      setBulkMoveUnassignedOpen(false);
      await loadWords();
    },
    [folderRepository, wordRepository, loadWords]
  );

  const cycleMode = () => {
    const idx = MODE_CYCLE.indexOf(studyMode);
    setStudyMode(MODE_CYCLE[(idx + 1) % MODE_CYCLE.length]);
  };

  const renderItem = useCallback(
    ({ item }: { item: Word }) => {
      const isHidden = blindPeek && !revealedIds.has(item.id);
      const isUrgent = item.star === 3 || item.lapseCount >= 3;
      const isMastered =
        item.fsrsStability >= 21 || (item.fsrsState === 0 && item.reviewCount >= 4);
      return (
        <Pressable
          onPress={() => (blindPeek ? toggleRevealWord(item.id) : onEditWord(item.id))}
          style={({ pressed }) => [
            styles.wordCard,
            {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              borderBottomColor: colors.border,
              borderLeftColor: isUrgent ? colors.accent : 'transparent',
              borderLeftWidth: isUrgent ? 2.5 : 0,
              paddingLeft: isUrgent ? spacing.md : 0,
              borderRadius: 0,
              borderBottomWidth: 1,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <View style={styles.wordTop}>
            <View style={styles.wordTitleWrap}>
              <Text
                numberOfLines={1}
                style={[
                  typography.titleSmall,
                  {
                    color: isMastered ? colors.textTertiary : colors.textPrimary,
                    flexShrink: 1,
                  },
                ]}
              >
                {item.word}
              </Text>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  ttsService.speak(item.word);
                }}
                hitSlop={8}
                style={[styles.ttsMini, { backgroundColor: colors.surfaceMuted }]}
              >
                <Ionicons name="volume-high-outline" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>
            <StarRating
              value={item.star}
              onChange={(next) => handleStarChange(item, next)}
              size={16}
            />
          </View>

          {isHidden ? (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                toggleRevealWord(item.id);
              }}
              style={[styles.maskedPill, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name="eye-outline" size={14} color={colors.textTertiary} />
              <Text style={[typography.caption, { color: colors.textTertiary }]}>
                탭하여 뜻 확인
              </Text>
            </Pressable>
          ) : (
            <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.xs }]}>
              {item.meaning}
            </Text>
          )}

          <View style={styles.wordBottom}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
              REV {item.reviewCount}
            </Text>
            <View style={styles.rowRightActions}>
              {blindPeek ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    onEditWord(item.id);
                  }}
                  hitSlop={8}
                >
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>수정</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  setMoveTargetWord(item);
                }}
                hitSlop={8}
                style={styles.deleteBtn}
              >
                <Ionicons name="folder-outline" size={13} color={colors.textSecondary} />
                <Text style={[typography.caption, { color: colors.textSecondary }]}>이동</Text>
              </Pressable>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  handleDeleteWord(item);
                }}
                hitSlop={8}
                style={styles.deleteBtn}
              >
                <Ionicons name="trash-outline" size={13} color={colors.danger} />
                <Text style={[typography.caption, { color: colors.danger }]}>삭제</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      );
    },
    [
      blindPeek,
      colors,
      handleDeleteWord,
      handleStarChange,
      onEditWord,
      revealedIds,
      toggleRevealWord,
      ttsService,
    ]
  );

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 헤더 */}
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={12} style={styles.headerAction}>
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            <Text style={[typography.label, { color: colors.textPrimary }]}>덱</Text>
          </Pressable>

          <View style={styles.headerCenter}>
            <Text numberOfLines={1} style={[typography.titleMedium, { color: colors.textPrimary }]}>
              {folderName}
            </Text>
            <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
              {words.length.toLocaleString()} WORDS
            </Text>
          </View>

          <Pressable onPress={onAddWordInFolder} hitSlop={10} style={styles.headerRightBtn}>
            <Ionicons name="add" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* 검색 + Blind Peek 토글 바 */}
        <View style={styles.controlRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={16} color={colors.textTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="이 덱에서 검색..."
              placeholderTextColor={colors.textTertiary}
              clearButtonMode="while-editing"
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>

          <Pressable
            onPress={toggleBlindPeek}
            style={({ pressed }) => [
              styles.peekToggle,
              {
                backgroundColor: blindPeek ? colors.primary : colors.surface,
                borderColor: blindPeek ? colors.primary : colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons
              name={blindPeek ? 'eye-off-outline' : 'eye-outline'}
              size={15}
              color={blindPeek ? colors.primaryText : colors.textPrimary}
            />
            <Text
              style={[
                typography.caption,
                {
                  color: blindPeek ? colors.primaryText : colors.textPrimary,
                  fontWeight: '700',
                },
              ]}
            >
              뜻 가리기
            </Text>
          </Pressable>
        </View>

        {isUnassignedFolder && unassignedTotal > 0 ? (
          <Pressable
            onPress={() => setBulkMoveUnassignedOpen(true)}
            style={({ pressed }) => [
              styles.bulkMoveBar,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.accent,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons name="folder-open-outline" size={16} color={colors.accent} />
            <Text
              style={[
                typography.caption,
                styles.flexOne,
                { color: colors.accent, fontWeight: '700' },
              ]}
            >
              미분류 {unassignedTotal.toLocaleString()}개 통째로 폴더에 옮기기
            </Text>
            <Ionicons name="chevron-forward" size={15} color={colors.accent} />
          </Pressable>
        ) : null}

        {/* 단어 목록 */}
        {!loading && words.length === 0 ? (
          <EmptyState
            title="이 폴더에 단어가 없습니다"
            description="우측 상단 + 버튼으로 단어를 추가해 보세요."
            actionLabel="단어 추가하기"
            onAction={onAddWordInFolder}
          />
        ) : (
          <FlatList
            style={styles.flexOne}
            data={words}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}

        {/* 하단 고정 학습 바 (useSafeBottomOffset 적용) */}
        <View
          style={[
            styles.bottomBar,
            cardShadow,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: bottomOffset,
            },
          ]}
        >
          <View style={styles.modeChipRow}>
            <Pressable
              onPress={cycleMode}
              style={[styles.miniChip, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
                {MODE_LABELS[studyMode]} ↻
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setStudyOrder(studyOrder === 'WEIGHTED_RANDOM' ? 'LATEST' : 'WEIGHTED_RANDOM')
              }
              style={[styles.miniChip, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
                {studyOrder === 'LATEST' ? '최신순' : '망각곡선'} ↻
              </Text>
            </Pressable>
          </View>

          <View style={styles.ctaRow}>
            <Button
              label="이 덱 학습하기"
              leftIcon={<Ionicons name="play" size={16} color={colors.primaryText} />}
              onPress={() => onStartStudy(studyMode, studyOrder)}
              disabled={words.length === 0}
              style={styles.flexOne}
            />
            {onStartRush ? (
              <Pressable
                onPress={onStartRush}
                disabled={words.length < 2}
                style={({ pressed }) => [
                  styles.rushMiniBtn,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.danger,
                    opacity: words.length < 2 ? 0.4 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Ionicons name="flash" size={16} color={colors.danger} />
                <Text style={[typography.monoMeta, { color: colors.danger }]}>RUSH</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {/* 단일 단어 폴더 이동 시트 */}
      <MoveToFolderSheet
        visible={Boolean(moveTargetWord)}
        title={moveTargetWord ? `"${moveTargetWord.word}" 폴더 이동` : '폴더 이동'}
        subtitle="이동할 폴더를 선택하거나 새 폴더를 만들어 바로 넣을 수 있습니다."
        folders={folders}
        currentFolderId={moveTargetWord?.folderId ?? null}
        allowUnassigned
        onClose={() => setMoveTargetWord(null)}
        onSelectFolder={handleMoveWord}
        onCreateAndMove={handleCreateAndMoveWord}
      />

      {/* 미분류 단어 전체 이동 시트 */}
      <MoveToFolderSheet
        visible={bulkMoveUnassignedOpen}
        title="미분류 단어 전체 이동"
        subtitle={`미분류 단어 ${unassignedTotal.toLocaleString()}개를 선택한 폴더로 한 번에 옮깁니다.`}
        folders={folders}
        onClose={() => setBulkMoveUnassignedOpen(false)}
        onSelectFolder={handleMoveAllUnassigned}
        onCreateAndMove={handleCreateAndMoveAllUnassigned}
      />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 48,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerRightBtn: {
    minWidth: 48,
    alignItems: 'flex-end',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  peekToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  bulkMoveBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  wordCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  wordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  wordTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ttsMini: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  maskedPill: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wordBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  rowRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bottomBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  modeChipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rushMiniBtn: {
    height: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
});

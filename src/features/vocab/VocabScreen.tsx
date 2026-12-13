import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import {
  FolderWithCount,
  StarLevel,
  StudyMode,
  StudyOrder,
  Word,
} from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { TtsService } from '../../domain/ports/TtsService';
import { UNASSIGNED_FOLDER_FILTER, WordRepository } from '../../domain/ports/WordRepository';

export interface VocabScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  ttsService: TtsService;
  onAddWord: () => void;
  onEditWord: (id: string) => void;
  onStartFolderStudy: (
    folderId: string,
    folderName: string,
    mode: StudyMode,
    order: StudyOrder
  ) => void;
}

type VocabTab = 'FOLDERS' | 'WORDS';

const STAR_FILTERS: readonly { label: string; value?: StarLevel }[] = [
  { label: '전체', value: undefined },
  { label: '★ 1', value: 1 },
  { label: '★★ 2', value: 2 },
  { label: '★★★ 3', value: 3 },
];

export function VocabScreen({
  wordRepository,
  folderRepository,
  ttsService,
  onAddWord,
  onEditWord,
  onStartFolderStudy,
}: VocabScreenProps) {
  const colors = useThemeColors();
  const [activeTab, setActiveTab] = useState<VocabTab>('FOLDERS');

  // Folders state
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [folderOrder, setFolderOrder] = useState<StudyOrder>('WEIGHTED_RANDOM');
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderWithCount | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');

  // Words state
  const [query, setQuery] = useState('');
  const [starFilter, setStarFilter] = useState<StarLevel | undefined>(undefined);
  const [folderFilter, setFolderFilter] = useState<string | undefined>(undefined);
  const [words, setWords] = useState<Word[]>([]);
  const [totalWords, setTotalWords] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [folderRes, stats, searchedWords] = await Promise.all([
        folderRepository.getAllWithCounts(),
        wordRepository.getStats(),
        wordRepository.search(query, starFilter, folderFilter),
      ]);
      setFolders(folderRes.folders);
      setUnassignedCount(folderRes.unassignedCount);
      setTotalWords(stats.total);
      setWords(searchedWords);
    } finally {
      setLoading(false);
    }
  }, [folderRepository, wordRepository, query, starFilter, folderFilter]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  // Folder CRUD
  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setFolderModalOpen(true);
  };

  const openRenameFolder = (folder: FolderWithCount) => {
    setEditingFolder(folder);
    setFolderNameInput(folder.name);
    setFolderModalOpen(true);
  };

  const handleSaveFolder = async () => {
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;
    if (editingFolder) {
      await folderRepository.rename(editingFolder.id, trimmed);
    } else {
      await folderRepository.create(trimmed);
    }
    setFolderModalOpen(false);
    await loadData();
  };

  const handleDeleteFolder = (folder: FolderWithCount) => {
    const runDelete = async () => {
      await folderRepository.delete(folder.id);
      await loadData();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (
        window.confirm(
          `"${folder.name}" 폴더를 삭제할까요?\n(안의 단어는 삭제되지 않고 미분류로 이동됩니다.)`
        )
      ) {
        void runDelete();
      }
      return;
    }
    Alert.alert(
      '폴더 삭제',
      `"${folder.name}" 폴더를 삭제할까요?\n(안의 단어는 삭제되지 않고 미분류로 이동됩니다.)`,
      [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => void runDelete() },
      ]
    );
  };

  // Word actions
  const handleDeleteWord = useCallback(
    (item: Word) => {
      const doDelete = async () => {
        await wordRepository.delete(item.id);
        setWords((prev) => prev.filter((w) => w.id !== item.id));
        setTotalWords((prev) => Math.max(0, prev - 1));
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

  const handleStarChange = useCallback(
    (item: Word, nextStar: StarLevel) => {
      setWords((prev) =>
        prev.map((w) => (w.id === item.id ? { ...w, star: nextStar } : w))
      );
      void wordRepository.updateStar(item.id, nextStar);
    },
    [wordRepository]
  );

  const gridFolders: (FolderWithCount & { isUnassigned?: boolean })[] =
    unassignedCount > 0
      ? [
          ...folders,
          {
            id: UNASSIGNED_FOLDER_FILTER,
            name: '미분류',
            wordCount: unassignedCount,
            createdAt: 0,
            updatedAt: 0,
            isUnassigned: true,
          },
        ]
      : folders;

  const renderFolderCard = ({
    item,
  }: {
    item: FolderWithCount & { isUnassigned?: boolean };
  }) => (
    <Pressable
      onPress={() => onStartFolderStudy(item.id, item.name, 'NORMAL', folderOrder)}
      disabled={item.wordCount === 0}
      style={({ pressed }) => [
        styles.gridCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: item.wordCount === 0 ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.gridCardTop}>
        <View
          style={[
            styles.folderIcon,
            {
              backgroundColor: item.isUnassigned ? colors.surfaceMuted : colors.primarySoft,
            },
          ]}
        >
          <Ionicons
            name={item.isUnassigned ? 'file-tray-outline' : 'folder-outline'}
            size={18}
            color={item.isUnassigned ? colors.textSecondary : colors.primary}
          />
        </View>
        {!item.isUnassigned ? (
          <View style={styles.gridCardActions}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                openRenameFolder(item);
              }}
              hitSlop={8}
            >
              <Ionicons name="pencil-outline" size={15} color={colors.textTertiary} />
            </Pressable>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleDeleteFolder(item);
              }}
              hitSlop={8}
            >
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}
      </View>

      <Text
        numberOfLines={1}
        style={[typography.titleSmall, { color: colors.textPrimary, marginTop: spacing.md }]}
      >
        {item.name}
      </Text>
      <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
        {item.wordCount.toLocaleString()}개 단어
      </Text>
    </Pressable>
  );

  const renderWordRow = useCallback(
    ({ item }: { item: Word }) => (
      <Pressable
        onPress={() => onEditWord(item.id)}
        style={[
          styles.wordCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.wordRowTop}>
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

        <View style={styles.wordRowBottom}>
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
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 세그먼트 전환 */}
        <View style={styles.topHeader}>
          <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>단어장</Text>
        </View>

        <View style={[styles.segmentBar, { backgroundColor: colors.surfaceMuted }]}>
          <Pressable
            onPress={() => setActiveTab('FOLDERS')}
            style={[
              styles.segmentItem,
              activeTab === 'FOLDERS' && {
                backgroundColor: colors.surface,
              },
            ]}
          >
            <Text
              style={[
                typography.label,
                {
                  color:
                    activeTab === 'FOLDERS' ? colors.textPrimary : colors.textSecondary,
                },
              ]}
            >
              폴더 ({folders.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('WORDS')}
            style={[
              styles.segmentItem,
              activeTab === 'WORDS' && {
                backgroundColor: colors.surface,
              },
            ]}
          >
            <Text
              style={[
                typography.label,
                {
                  color:
                    activeTab === 'WORDS' ? colors.textPrimary : colors.textSecondary,
                },
              ]}
            >
              전체 단어 ({totalWords.toLocaleString()})
            </Text>
          </Pressable>
        </View>

        {activeTab === 'FOLDERS' ? (
          <>
            <View style={styles.folderSubBar}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                폴더를 누르면 바로 학습이 시작됩니다
              </Text>
              <Pressable
                onPress={() =>
                  setFolderOrder(
                    folderOrder === 'WEIGHTED_RANDOM' ? 'LATEST' : 'WEIGHTED_RANDOM'
                  )
                }
                style={[
                  styles.miniOrderPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons
                  name={folderOrder === 'LATEST' ? 'time-outline' : 'shuffle'}
                  size={13}
                  color={colors.primary}
                />
                <Text style={[typography.caption, { color: colors.textPrimary }]}>
                  {folderOrder === 'LATEST' ? '최신순' : '랜덤'}
                </Text>
              </Pressable>
            </View>

            <FlatList
              key="folders-grid"
              data={gridFolders}
              numColumns={2}
              keyExtractor={(item) => item.id}
              renderItem={renderFolderCard}
              columnWrapperStyle={styles.gridRow}
              contentContainerStyle={styles.gridContent}
            />
          </>
        ) : (
          <>
            <View style={styles.searchControls}>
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

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {STAR_FILTERS.map((opt) => {
                  const active = starFilter === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setStarFilter(opt.value)}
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
                          { color: active ? colors.primaryText : colors.textSecondary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <View style={[styles.chipDivider, { backgroundColor: colors.border }]} />
                <Pressable
                  onPress={() => setFolderFilter(undefined)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        folderFilter === undefined ? colors.primarySoft : colors.surface,
                      borderColor:
                        folderFilter === undefined ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      {
                        color:
                          folderFilter === undefined ? colors.primary : colors.textSecondary,
                      },
                    ]}
                  >
                    모든 폴더
                  </Text>
                </Pressable>
                {folders.map((f) => {
                  const active = folderFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFolderFilter(f.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          { color: active ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {f.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {!loading && words.length === 0 ? (
              <EmptyState
                title="표시할 단어가 없습니다"
                description="다른 검색어를 입력하거나 우측 하단 + 버튼으로 단어를 추가해 보세요."
              />
            ) : (
              <FlatList
                key="words-list"
                data={words}
                keyExtractor={(item) => item.id}
                renderItem={renderWordRow}
                contentContainerStyle={styles.wordListContent}
                initialNumToRender={15}
                maxToRenderPerBatch={20}
                windowSize={7}
              />
            )}
          </>
        )}

        {/* 우측 하단 플로팅 액션 버튼 (FAB) */}
        <Pressable
          onPress={activeTab === 'FOLDERS' ? openCreateFolder : onAddWord}
          accessibilityRole="button"
          accessibilityLabel={activeTab === 'FOLDERS' ? '새 폴더 추가' : '새 단어 등록'}
          style={({ pressed }) => [
            styles.fab,
            cardShadow,
            {
              backgroundColor: colors.primary,
              shadowColor: colors.shadow,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="add" size={28} color={colors.primaryText} />
        </Pressable>
      </View>

      {/* 폴더 생성/이름 수정 모달 */}
      <Modal
        visible={folderModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFolderModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
              {editingFolder ? '폴더 이름 변경' : '새 폴더 만들기'}
            </Text>
            <TextInput
              value={folderNameInput}
              onChangeText={setFolderNameInput}
              placeholder="예: 토익 필수, Day 36"
              placeholderTextColor={colors.textTertiary}
              autoFocus
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
            <View style={styles.modalButtons}>
              <Button
                label="취소"
                variant="outline"
                onPress={() => setFolderModalOpen(false)}
                style={styles.flexOne}
              />
              <Button
                label="저장"
                onPress={() => void handleSaveFolder()}
                disabled={!folderNameInput.trim()}
                style={styles.flexOne}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  topHeader: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  segmentBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.xl,
    padding: 4,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  folderSubBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  miniOrderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  gridContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 96,
    gap: spacing.md,
  },
  gridRow: {
    gap: spacing.md,
  },
  gridCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  gridCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  folderIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCardActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  searchControls: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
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
  filterChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  chipDivider: {
    width: 1,
    height: 18,
    marginHorizontal: 4,
  },
  wordListContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 96,
    gap: spacing.md,
  },
  wordCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  wordRowTop: {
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
  wordRowBottom: {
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
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { ColorPalette, useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import {
  cardShadow,
  DOCK_CLEARANCE,
  radius,
  spacing,
} from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { FolderWithCount, StarLevel, Word } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { TtsService } from '../../domain/ports/TtsService';
import { UNASSIGNED_FOLDER_FILTER, WordRepository } from '../../domain/ports/WordRepository';
import { MoveToFolderSheet } from './MoveToFolderSheet';

export interface VocabScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  ttsService: TtsService;
  onAddWord: () => void;
  onEditWord: (id: string) => void;
  onOpenFolder: (folderId: string, folderName: string) => void;
}

type VocabTab = 'FOLDERS' | 'WORDS';

const STAR_FILTERS: readonly { label: string; value?: StarLevel }[] = [
  { label: '전체', value: undefined },
  { label: '★1', value: 1 },
  { label: '★2', value: 2 },
  { label: '★3', value: 3 },
];

interface VocabWordRowProps {
  item: Word;
  folderLabel: string;
  colors: ColorPalette;
  onEditWord: (id: string) => void;
  onStarChange: (item: Word, nextStar: StarLevel) => void;
  onSpeak: (word: string) => void;
  onMoveWord: (item: Word) => void;
  onDeleteWord: (item: Word) => void;
}

const VocabWordRow = React.memo(function VocabWordRow({
  item,
  folderLabel,
  colors,
  onEditWord,
  onStarChange,
  onSpeak,
  onMoveWord,
  onDeleteWord,
}: VocabWordRowProps) {
  const isUrgent = item.star === 3 || item.lapseCount >= 3;
  const isMastered =
    item.fsrsStability >= 21 || (item.fsrsState === 0 && item.reviewCount >= 4);
  const memDotColor =
    item.lapseCount >= 3
      ? colors.danger
      : item.reviewCount >= 3
      ? colors.success
      : item.reviewCount >= 1
      ? colors.accent
      : colors.starInactive;

  return (
    <Pressable
      onPress={() => onEditWord(item.id)}
      style={({ pressed }) => [
        styles.dictRow,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftColor: isUrgent ? colors.accent : colors.border,
          borderLeftWidth: isUrgent ? 3 : 1,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.dictLeft}>
        <View style={styles.dictTitleRow}>
          <View style={[styles.memDot, { backgroundColor: memDotColor }]} />
          <Text
            numberOfLines={1}
            style={[
              typography.titleSmall,
              styles.flexOne,
              { color: isMastered ? colors.textTertiary : colors.textPrimary },
            ]}
          >
            {item.word}
          </Text>
        </View>
        <Text
          numberOfLines={2}
          style={[typography.body, { color: colors.textSecondary, marginTop: 3 }]}
        >
          {item.meaning}
        </Text>
        <View style={styles.dictMetaRow}>
          <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
            REV {item.reviewCount}
          </Text>
          <Text
            numberOfLines={1}
            style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10, flexShrink: 1 }]}
          >
            {folderLabel}
          </Text>
          <StarRating
            value={item.star}
            onChange={(next) => onStarChange(item, next)}
            size={14}
          />
        </View>
      </View>

      <View style={styles.dictActions}>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onSpeak(item.word);
          }}
          hitSlop={8}
          style={[styles.circleAction, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="volume-high-outline" size={16} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onMoveWord(item);
          }}
          hitSlop={8}
          style={[styles.circleAction, { backgroundColor: colors.surfaceMuted }]}
        >
          <Ionicons name="folder-outline" size={15} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onDeleteWord(item);
          }}
          hitSlop={8}
          style={[styles.circleAction, { backgroundColor: colors.dangerSoft }]}
        >
          <Ionicons name="trash-outline" size={15} color={colors.danger} />
        </Pressable>
      </View>
    </Pressable>
  );
});

export function VocabScreen({
  wordRepository,
  folderRepository,
  ttsService,
  onAddWord,
  onEditWord,
  onOpenFolder,
}: VocabScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);
  const [activeTab, setActiveTab] = useState<VocabTab>('FOLDERS');

  // Folders state
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderWithCount | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [menuFolder, setMenuFolder] = useState<FolderWithCount | null>(null);

  // Words state
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [starFilter, setStarFilter] = useState<StarLevel | undefined>(undefined);
  const [folderFilter, setFolderFilter] = useState<string | undefined>(undefined);
  const [words, setWords] = useState<Word[]>([]);
  const [totalWords, setTotalWords] = useState(0);
  const [loading, setLoading] = useState(true);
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

  const loadData = useCallback(async () => {
    const signature = `${wordRepository.getRevision()}|${folderRepository.getRevision()}|${debouncedQuery}|${starFilter ?? ''}|${folderFilter ?? ''}`;
    if (lastLoadSigRef.current === signature) {
      return;
    }

    setLoading((prev) => (lastLoadSigRef.current === null ? prev : false));
    try {
      const [folderRes, stats, searchedWords] = await Promise.all([
        folderRepository.getAllWithCounts(),
        wordRepository.getStats(),
        wordRepository.search(debouncedQuery, starFilter, folderFilter),
      ]);
      setFolders(folderRes.folders);
      setUnassignedCount(folderRes.unassignedCount);
      setTotalWords(stats.total);
      setWords(searchedWords);
      lastLoadSigRef.current = signature;
    } finally {
      setLoading(false);
    }
  }, [folderRepository, wordRepository, debouncedQuery, starFilter, folderFilter]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setFolderModalOpen(true);
  };

  const openRenameFolder = (folder: FolderWithCount) => {
    setMenuFolder(null);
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
    setFolderNameInput('');
    setEditingFolder(null);
    await loadData();
  };

  const handleDeleteFolder = (folder: FolderWithCount) => {
    setMenuFolder(null);
    const doDelete = async () => {
      await folderRepository.delete(folder.id);
      await loadData();
    };
    const msg = `"${folder.name}" 폴더를 삭제할까요?\n폴더 안의 단어들은 삭제되지 않고 '미분류'로 이동합니다.`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(msg)) {
        void doDelete();
      }
      return;
    }
    Alert.alert('폴더 삭제', msg, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => void doDelete() },
    ]);
  };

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
        await loadData();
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
    [wordRepository, loadData]
  );

  const handleMoveWord = useCallback(
    async (folderId: string | null) => {
      if (!moveTargetWord) return;
      await wordRepository.moveToFolder(moveTargetWord.id, folderId);
      setMoveTargetWord(null);
      await loadData();
    },
    [moveTargetWord, wordRepository, loadData]
  );

  const handleCreateAndMoveWord = useCallback(
    async (folderName: string) => {
      if (!moveTargetWord) return;
      const created = await folderRepository.create(folderName);
      await wordRepository.moveToFolder(moveTargetWord.id, created.id);
      setMoveTargetWord(null);
      await loadData();
    },
    [moveTargetWord, folderRepository, wordRepository, loadData]
  );

  const handleMoveAllUnassigned = useCallback(
    async (folderId: string | null) => {
      if (!folderId) return;
      await wordRepository.moveUnassignedToFolder(folderId);
      setBulkMoveUnassignedOpen(false);
      if (folderFilter === UNASSIGNED_FOLDER_FILTER) {
        setFolderFilter(undefined);
      }
      await loadData();
    },
    [wordRepository, folderFilter, loadData]
  );

  const handleCreateAndMoveAllUnassigned = useCallback(
    async (folderName: string) => {
      const created = await folderRepository.create(folderName);
      await wordRepository.moveUnassignedToFolder(created.id);
      setBulkMoveUnassignedOpen(false);
      if (folderFilter === UNASSIGNED_FOLDER_FILTER) {
        setFolderFilter(undefined);
      }
      await loadData();
    },
    [folderRepository, wordRepository, folderFilter, loadData]
  );

  const spineColors = [colors.primary, colors.textSecondary, colors.success, colors.accent];

  const gridFolders: (FolderWithCount & { isUnassigned?: boolean })[] = [
    ...folders,
    ...(unassignedCount > 0
      ? [
          {
            id: UNASSIGNED_FOLDER_FILTER,
            name: '미분류 단어',
            wordCount: unassignedCount,
            reviewedCount: 0,
            createdAt: 0,
            updatedAt: 0,
            isUnassigned: true,
          },
        ]
      : []),
  ];

  const renderFolderCard = ({
    item,
    index,
  }: {
    item: FolderWithCount & { isUnassigned?: boolean };
    index: number;
  }) => {
    const spineColor = item.isUnassigned
      ? colors.textTertiary
      : spineColors[index % spineColors.length];
    const reviewed = item.reviewedCount ?? 0;
    const progress = item.wordCount > 0 ? Math.min(1, reviewed / item.wordCount) : 0;
    const indexNum = item.isUnassigned ? '--' : String(index + 1).padStart(2, '0');

    return (
      <Pressable
        onPress={() => onOpenFolder(item.id, item.name)}
        style={({ pressed }) => [
          styles.spineCard,
          cardShadow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <View style={[styles.spineBar, { backgroundColor: spineColor }]} />
        <View style={styles.spineBody}>
          <View style={styles.spineTop}>
            <Text style={[typography.monoNumber, { color: colors.textTertiary }]}>{indexNum}</Text>
            {!item.isUnassigned ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  setMenuFolder(item);
                }}
                hitSlop={10}
                style={styles.menuBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.textTertiary} />
              </Pressable>
            ) : (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  setBulkMoveUnassignedOpen(true);
                }}
                hitSlop={10}
                style={styles.menuBtn}
              >
                <Ionicons name="ellipsis-horizontal" size={16} color={colors.accent} />
              </Pressable>
            )}
          </View>

          <Text
            numberOfLines={2}
            style={[typography.titleSmall, { color: colors.textPrimary, marginTop: spacing.xs }]}
          >
            {item.name}
          </Text>

          <View style={styles.spineFooter}>
            <View style={styles.spineMetaRow}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10 }]}>
                {item.wordCount.toLocaleString()} WORDS
              </Text>
              {!item.isUnassigned && item.wordCount > 0 ? (
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  {Math.round(progress * 100)}%
                </Text>
              ) : null}
            </View>
            {!item.isUnassigned ? (
              <View style={[styles.miniTrack, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${Math.round(progress * 100)}%`,
                      backgroundColor: progress >= 1 ? colors.success : spineColor,
                    },
                  ]}
                />
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  const folderNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) {
      map.set(f.id, f.name);
    }
    return map;
  }, [folders]);

  const handleSpeakWord = useCallback(
    (text: string) => {
      ttsService.speak(text);
    },
    [ttsService]
  );

  const renderWordRow = useCallback(
    ({ item }: { item: Word }) => {
      const folderLabel = item.folderId ? folderNameById.get(item.folderId) ?? '미분류' : '미분류';
      return (
        <VocabWordRow
          item={item}
          folderLabel={folderLabel}
          colors={colors}
          onEditWord={onEditWord}
          onStarChange={handleStarChange}
          onSpeak={handleSpeakWord}
          onMoveWord={setMoveTargetWord}
          onDeleteWord={handleDeleteWord}
        />
      );
    },
    [colors, folderNameById, handleDeleteWord, handleSpeakWord, handleStarChange, onEditWord]
  );

  const listBottomPadding = DOCK_CLEARANCE + bottomOffset;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 헤더 */}
        <View style={styles.topHeader}>
          <Text style={[typography.titleLarge, { color: colors.textPrimary }]}>단어장</Text>
          {activeTab === 'FOLDERS' ? (
            <Pressable
              onPress={openCreateFolder}
              style={({ pressed }) => [
                styles.newFolderBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <Ionicons name="folder-open-outline" size={14} color={colors.textPrimary} />
              <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
                + 새 폴더
              </Text>
            </Pressable>
          ) : (
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
              {words.length.toLocaleString()} MATCHED
            </Text>
          )}
        </View>

        {/* 세그먼트 전환 */}
        <View style={[styles.segmentBar, { backgroundColor: colors.surfaceMuted }]}>
          <Pressable
            onPress={() => setActiveTab('FOLDERS')}
            style={[
              styles.segmentItem,
              activeTab === 'FOLDERS' && {
                backgroundColor: colors.surfaceElevated,
              },
            ]}
          >
            <Text
              style={[
                typography.label,
                {
                  color: activeTab === 'FOLDERS' ? colors.textPrimary : colors.textSecondary,
                },
              ]}
            >
              덱 선반 ({folders.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('WORDS')}
            style={[
              styles.segmentItem,
              activeTab === 'WORDS' && {
                backgroundColor: colors.surfaceElevated,
              },
            ]}
          >
            <Text
              style={[
                typography.label,
                {
                  color: activeTab === 'WORDS' ? colors.textPrimary : colors.textSecondary,
                },
              ]}
            >
              사전 목록 ({totalWords.toLocaleString()})
            </Text>
          </Pressable>
        </View>

        {activeTab === 'FOLDERS' ? (
          <FlatList
            key="folders-grid"
            style={styles.flexOne}
            data={gridFolders}
            numColumns={2}
            keyExtractor={(item) => item.id}
            renderItem={renderFolderCard}
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={[styles.gridContent, { paddingBottom: listBottomPadding }]}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <>
            <View style={styles.searchControls}>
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
                  placeholder="영어 단어 또는 한국어 뜻 검색..."
                  placeholderTextColor={colors.textTertiary}
                  clearButtonMode="while-editing"
                  style={[styles.searchInput, { color: colors.textPrimary }]}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {STAR_FILTERS.map((sf) => {
                  const active = starFilter === sf.value;
                  return (
                    <Pressable
                      key={sf.label}
                      onPress={() => setStarFilter(sf.value)}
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
                        {sf.label}
                      </Text>
                    </Pressable>
                  );
                })}
                {unassignedCount > 0 ? (
                  <Pressable
                    onPress={() =>
                      setFolderFilter(
                        folderFilter === UNASSIGNED_FOLDER_FILTER
                          ? undefined
                          : UNASSIGNED_FOLDER_FILTER
                      )
                    }
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          folderFilter === UNASSIGNED_FOLDER_FILTER
                            ? colors.accent
                            : colors.surface,
                        borderColor:
                          folderFilter === UNASSIGNED_FOLDER_FILTER
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        {
                          color:
                            folderFilter === UNASSIGNED_FOLDER_FILTER
                              ? '#FFFDF9'
                              : colors.textSecondary,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      미분류 ({unassignedCount.toLocaleString()})
                    </Text>
                  </Pressable>
                ) : null}
                {folders.map((f) => {
                  const active = folderFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFolderFilter(active ? undefined : f.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.accent : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          { color: active ? '#FFFDF9' : colors.textSecondary, fontWeight: '600' },
                        ]}
                      >
                        {f.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {folderFilter === UNASSIGNED_FOLDER_FILTER && unassignedCount > 0 ? (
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
                    미분류 {unassignedCount.toLocaleString()}개 통째로 폴더에 옮기기
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.accent} />
                </Pressable>
              ) : null}
            </View>

            {!loading && words.length === 0 ? (
              <EmptyState
                title="검색된 단어가 없습니다"
                description="검색어/필터를 바꾸거나 하단 + 버튼으로 새 단어를 추가해 보세요."
                actionLabel="새 단어 추가"
                onAction={onAddWord}
              />
            ) : (
              <FlatList
                key="words-list"
                style={styles.flexOne}
                data={words}
                keyExtractor={(item) => item.id}
                renderItem={renderWordRow}
                contentContainerStyle={[styles.wordListContent, { paddingBottom: listBottomPadding }]}
                showsVerticalScrollIndicator={false}
                initialNumToRender={12}
                maxToRenderPerBatch={10}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
              />
            )}
          </>
        )}
      </View>

      {/* 폴더 액션 시트 모달 (...) */}
      <Modal
        visible={Boolean(menuFolder)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuFolder(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuFolder(null)}>
          <Pressable
            style={[
              styles.menuCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
              {menuFolder?.name}
            </Text>
            <View style={styles.menuActions}>
              <Button
                label="폴더 이름 변경"
                variant="secondary"
                leftIcon={<Ionicons name="pencil-outline" size={16} color={colors.textPrimary} />}
                onPress={() => {
                  if (menuFolder) openRenameFolder(menuFolder);
                }}
                fullWidth
              />
              <Button
                label="폴더 삭제"
                variant="danger"
                leftIcon={<Ionicons name="trash-outline" size={16} color={colors.danger} />}
                onPress={() => {
                  if (menuFolder) handleDeleteFolder(menuFolder);
                }}
                fullWidth
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 폴더 생성 / 이름 변경 모달 */}
      <Modal
        visible={folderModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setFolderModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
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
              placeholder="예: 토익 필수, 비즈니스 회화"
              placeholderTextColor={colors.textTertiary}
              autoFocus
              style={[
                styles.modalInput,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
            <View style={styles.modalActions}>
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
        subtitle={`미분류 단어 ${unassignedCount.toLocaleString()}개를 선택한 폴더로 한 번에 옮깁니다.`}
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
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  newFolderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  segmentBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: 4,
    borderRadius: radius.md,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm + 2,
  },
  gridContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  gridRow: {
    gap: spacing.md,
  },
  spineCard: {
    flex: 1,
    minHeight: 118,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  spineBar: {
    width: 5,
  },
  spineBody: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  spineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuBtn: {
    width: 24,
    height: 24,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  spineFooter: {
    marginTop: spacing.sm,
    gap: 5,
  },
  spineMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  miniTrack: {
    height: 4,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  miniFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  searchControls: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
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
  bulkMoveBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  wordListContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  dictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  dictLeft: {
    flex: 1,
  },
  dictTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  memDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  dictMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs + 2,
  },
  dictActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  circleAction: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  menuCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  menuActions: {
    gap: spacing.sm,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});

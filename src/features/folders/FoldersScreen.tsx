import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { FolderWithCount, StudyMode, StudyOrder } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { UNASSIGNED_FOLDER_FILTER } from '../../domain/ports/WordRepository';

export interface FoldersScreenProps {
  folderRepository: FolderRepository;
  initialMode: StudyMode;
  initialOrder: StudyOrder;
  onBack: () => void;
  onStartFolderStudy: (
    folderId: string,
    folderName: string,
    mode: StudyMode,
    order: StudyOrder
  ) => void;
}

export function FoldersScreen({
  folderRepository,
  initialMode,
  initialOrder,
  onBack,
  onStartFolderStudy,
}: FoldersScreenProps) {
  const colors = useThemeColors();
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);
  const [order, setOrder] = useState<StudyOrder>(initialOrder);

  // 폴더 생성/이름 수정 모달 상태
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<FolderWithCount | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');

  const loadFolders = useCallback(async () => {
    const res = await folderRepository.getAllWithCounts();
    setFolders(res.folders);
    setUnassignedCount(res.unassignedCount);
  }, [folderRepository]);

  useFocusEffect(
    useCallback(() => {
      void loadFolders();
    }, [loadFolders])
  );

  const openCreateModal = () => {
    setEditingFolder(null);
    setFolderNameInput('');
    setModalOpen(true);
  };

  const openRenameModal = (folder: FolderWithCount) => {
    setEditingFolder(folder);
    setFolderNameInput(folder.name);
    setModalOpen(true);
  };

  const handleSaveFolder = async () => {
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    if (editingFolder) {
      await folderRepository.rename(editingFolder.id, trimmed);
    } else {
      await folderRepository.create(trimmed);
    }
    setModalOpen(false);
    await loadFolders();
  };

  const handleDeleteFolder = (folder: FolderWithCount) => {
    const runDelete = async () => {
      await folderRepository.delete(folder.id);
      await loadFolders();
    };

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`"${folder.name}" 폴더를 삭제할까요?\n(안의 단어는 삭제되지 않고 미분류로 이동됩니다.)`)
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

  const renderFolder = ({ item }: { item: FolderWithCount }) => (
    <Pressable
      onPress={() => onStartFolderStudy(item.id, item.name, initialMode, order)}
      disabled={item.wordCount === 0}
      style={({ pressed }) => [
        styles.folderCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: item.wordCount === 0 ? 0.55 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.folderLeft}>
        <View style={[styles.folderIconBox, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="folder-outline" size={20} color={colors.primary} />
        </View>
        <View style={styles.folderMeta}>
          <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
            {item.name}
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {item.wordCount.toLocaleString()}개 단어
          </Text>
        </View>
      </View>

      <View style={styles.folderActions}>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            openRenameModal(item);
          }}
          hitSlop={8}
        >
          <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleDeleteFolder(item);
          }}
          hitSlop={8}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
        </Pressable>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} style={styles.headerAction}>
          <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
          <Text style={[typography.label, { color: colors.textSecondary }]}>뒤로</Text>
        </Pressable>
        <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
          폴더 ({folders.length})
        </Text>
        <Pressable onPress={openCreateModal} hitSlop={12} style={styles.headerAction}>
          <Ionicons name="add" size={20} color={colors.primary} />
          <Text style={[typography.label, { color: colors.primary }]}>새 폴더</Text>
        </Pressable>
      </View>

      {/* 폴더 학습 순서 선택 */}
      <View style={styles.orderRow}>
        <Pressable
          onPress={() => setOrder('WEIGHTED_RANDOM')}
          style={[
            styles.orderChip,
            {
              backgroundColor:
                order === 'WEIGHTED_RANDOM' ? colors.primary : colors.surface,
              borderColor:
                order === 'WEIGHTED_RANDOM' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              typography.caption,
              {
                color:
                  order === 'WEIGHTED_RANDOM' ? colors.primaryText : colors.textPrimary,
              },
            ]}
          >
            망각곡선 랜덤
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setOrder('LATEST')}
          style={[
            styles.orderChip,
            {
              backgroundColor: order === 'LATEST' ? colors.primary : colors.surface,
              borderColor: order === 'LATEST' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              typography.caption,
              { color: order === 'LATEST' ? colors.primaryText : colors.textPrimary },
            ]}
          >
            최신 등록순
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={folders}
        keyExtractor={(item) => item.id}
        renderItem={renderFolder}
        contentContainerStyle={styles.listContent}
        ListFooterComponent={
          unassignedCount > 0 ? (
            <Pressable
              onPress={() =>
                onStartFolderStudy(
                  UNASSIGNED_FOLDER_FILTER,
                  '미분류',
                  initialMode,
                  order
                )
              }
              style={[
                styles.folderCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  marginTop: spacing.sm,
                },
              ]}
            >
              <View style={styles.folderLeft}>
                <View style={[styles.folderIconBox, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="file-tray-outline" size={20} color={colors.textSecondary} />
                </View>
                <View style={styles.folderMeta}>
                  <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                    미분류 단어
                  </Text>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {unassignedCount.toLocaleString()}개 단어
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
            </Pressable>
          ) : undefined
        }
      />

      {/* 폴더 생성/이름 수정 모달 */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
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
                onPress={() => setModalOpen(false)}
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
  orderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  orderChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
  },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  folderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  folderIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderMeta: {
    gap: 2,
    flex: 1,
  },
  folderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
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

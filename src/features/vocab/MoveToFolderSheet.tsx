import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BottomSheetModal } from '../../design-system/components/BottomSheetModal';
import { Button } from '../../design-system/components/Button';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { FolderWithCount } from '../../domain/models/Word';

export interface MoveToFolderSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  folders: FolderWithCount[];
  currentFolderId?: string | null;
  allowUnassigned?: boolean;
  onClose: () => void;
  onSelectFolder: (folderId: string | null) => void | Promise<void>;
  onCreateAndMove: (folderName: string) => void | Promise<void>;
}

/**
 * 단어 1개 이동 및 미분류 단어 전체 이동에 공용으로 사용하는 바텀시트.
 * 기존 폴더 선택 또는 새 폴더를 만들어 즉시 이동할 수 있다.
 */
export function MoveToFolderSheet({
  visible,
  title,
  subtitle,
  folders,
  currentFolderId = null,
  allowUnassigned = false,
  onClose,
  onSelectFolder,
  onCreateAndMove,
}: MoveToFolderSheetProps) {
  const colors = useThemeColors();
  const [creatingNew, setCreatingNew] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCreatingNew(false);
      setNewFolderName('');
      setSubmitting(false);
    }
  }, [visible]);

  const handleSelect = async (folderId: string | null) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSelectFolder(folderId);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onCreateAndMove(trimmed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheetModal visible={visible} onClose={onClose} maxHeightRatio="82%">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>
              MOVE TO FOLDER
            </Text>
            <Text style={[typography.titleMedium, { color: colors.textPrimary, marginTop: 2 }]}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 3 }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>

        {/* 새 폴더 만들어서 바로 넣기 */}
        {creatingNew ? (
          <View
            style={[
              styles.newFolderCard,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10 }]}>
              NEW FOLDER
            </Text>
            <TextInput
              value={newFolderName}
              onChangeText={setNewFolderName}
              placeholder="새 폴더 이름 (예: Day 01, 필수 숙어)"
              placeholderTextColor={colors.textTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void handleCreate()}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
            <View style={styles.newFolderActions}>
              <Button
                label="취소"
                variant="outline"
                onPress={() => {
                  setCreatingNew(false);
                  setNewFolderName('');
                }}
                style={styles.flexOne}
              />
              <Button
                label="생성 후 이동"
                onPress={() => void handleCreate()}
                disabled={!newFolderName.trim() || submitting}
                style={styles.flexOne}
              />
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setCreatingNew(true)}
            style={({ pressed }) => [
              styles.createRow,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.accent,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="add" size={18} color={colors.accent} />
            </View>
            <View style={styles.flexOne}>
              <Text style={[typography.label, { color: colors.accent, fontWeight: '700' }]}>
                새 폴더 만들어 넣기
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                새 덱을 생성하고 선택한 단어를 바로 이동합니다
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.accent} />
          </Pressable>
        )}

        {/* 기존 폴더 목록 */}
        <View style={styles.list}>
          {folders.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>
                아직 생성된 폴더가 없습니다. 위에서 새 폴더를 만들어 이동해 보세요.
              </Text>
            </View>
          ) : (
            folders.map((folder) => {
              const isCurrent = allowUnassigned && currentFolderId === folder.id;
              return (
                <Pressable
                  key={folder.id}
                  disabled={submitting || isCurrent}
                  onPress={() => void handleSelect(folder.id)}
                  style={({ pressed }) => [
                    styles.folderRow,
                    {
                      backgroundColor: isCurrent ? colors.surfaceMuted : colors.surface,
                      borderColor: isCurrent ? colors.primary : colors.border,
                      opacity: pressed ? 0.76 : isCurrent ? 0.72 : 1,
                    },
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: colors.surfaceMuted }]}>
                    <Ionicons
                      name={isCurrent ? 'folder-open' : 'folder-outline'}
                      size={18}
                      color={isCurrent ? colors.primary : colors.textSecondary}
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <Text
                      numberOfLines={1}
                      style={[typography.label, { color: colors.textPrimary, fontWeight: '700' }]}
                    >
                      {folder.name}
                    </Text>
                    <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                      {folder.wordCount.toLocaleString()} WORDS
                    </Text>
                  </View>
                  {isCurrent ? (
                    <Text style={[typography.monoMeta, { color: colors.primary, fontSize: 10 }]}>
                      현재 폴더
                    </Text>
                  ) : (
                    <Ionicons name="arrow-forward" size={16} color={colors.textTertiary} />
                  )}
                </Pressable>
              );
            })
          )}

          {allowUnassigned ? (
            <Pressable
              disabled={submitting || !currentFolderId}
              onPress={() => void handleSelect(null)}
              style={({ pressed }) => [
                styles.folderRow,
                {
                  backgroundColor: !currentFolderId ? colors.surfaceMuted : colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.76 : !currentFolderId ? 0.65 : 1,
                },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="file-tray-outline" size={18} color={colors.textSecondary} />
              </View>
              <View style={styles.flexOne}>
                <Text style={[typography.label, { color: colors.textPrimary, fontWeight: '600' }]}>
                  미분류로 빼기
                </Text>
                <Text style={[typography.caption, { color: colors.textTertiary }]}>
                  폴더 지정을 해제합니다
                </Text>
              </View>
              {!currentFolderId ? (
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  현재 상태
                </Text>
              ) : (
                <Ionicons name="remove-circle-outline" size={17} color={colors.textTertiary} />
              )}
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  newFolderCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 15,
  },
  newFolderActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  list: {
    gap: spacing.xs + 2,
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
});

import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { StarRating } from '../../design-system/components/StarRating';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { ExampleGenerator } from '../../domain/ports/ExampleGenerator';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useWordForm } from './useWordForm';

export interface WordFormScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  exampleGenerator: ExampleGenerator;
  editWordId?: string;
  defaultFolderId?: string;
  onClose: () => void;
}

export function WordFormScreen({
  wordRepository,
  folderRepository,
  exampleGenerator,
  editWordId,
  defaultFolderId,
  onClose,
}: WordFormScreenProps) {
  const colors = useThemeColors();
  const {
    isEditMode,
    word,
    setWord,
    meaning,
    setMeaning,
    exampleEn,
    setExampleEn,
    exampleKo,
    setExampleKo,
    star,
    setStar,
    folderId,
    setFolderId,
    folders,
    loading,
    saving,
    errorMessage,
    canGenerateExample,
    generatingExample,
    handleSubmit,
    handleGenerateExample,
  } = useWordForm({
    wordRepository,
    folderRepository,
    exampleGenerator,
    editWordId,
    defaultFolderId,
    onSaved: onClose,
  });

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={[typography.label, { color: colors.textSecondary }]}>취소</Text>
        </Pressable>
        <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
          {isEditMode ? '단어 수정' : '새 단어 등록'}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage ? (
            <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
              <Text style={[typography.body, { color: colors.danger }]}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* 영어 단어 + [미래 확장 슬롯: 자동 예문 생성] */}
          <View style={styles.field}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>영어 단어 *</Text>
            <View style={styles.wordRow}>
              <TextInput
                value={word}
                onChangeText={setWord}
                placeholder="예: relentless"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  styles.flexOne,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
              />
              {canGenerateExample ? (
                <Button
                  label="✨ 예문 생성"
                  variant="secondary"
                  loading={generatingExample}
                  disabled={!word.trim()}
                  onPress={handleGenerateExample}
                />
              ) : null}
            </View>
          </View>

          {/* 한국어 뜻 */}
          <View style={styles.field}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>한국어 뜻 *</Text>
            <TextInput
              value={meaning}
              onChangeText={setMeaning}
              placeholder="예: 1. [형용사] 수그러들지 않는, 끈질긴"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.multiline,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 영어 예문 */}
          <View style={styles.field}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>
              영어 예문 (선택)
            </Text>
            <TextInput
              value={exampleEn}
              onChangeText={setExampleEn}
              placeholder="예: Her relentless pursuit of perfection"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={2}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.multilineSmall,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 예문 해석 */}
          <View style={styles.field}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>
              예문 해석 (선택)
            </Text>
            <TextInput
              value={exampleKo}
              onChangeText={setExampleKo}
              placeholder="예: 수그러들 줄 모르는 그녀의 완벽 추구"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={2}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.multilineSmall,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 소속 폴더 선택 (v1.3) */}
          <View style={styles.field}>
            <Text style={[typography.label, { color: colors.textPrimary }]}>소속 폴더</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.folderPickerRow}
            >
              <Pressable
                onPress={() => setFolderId(null)}
                style={[
                  styles.folderChip,
                  {
                    backgroundColor: folderId === null ? colors.primary : colors.surface,
                    borderColor: folderId === null ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.caption,
                    { color: folderId === null ? colors.primaryText : colors.textPrimary },
                  ]}
                >
                  미분류
                </Text>
              </Pressable>
              {folders.map((f) => {
                const selected = folderId === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setFolderId(f.id)}
                    style={[
                      styles.folderChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.caption,
                        { color: selected ? colors.primaryText : colors.textPrimary },
                      ]}
                    >
                      {f.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* 초기 별점 */}
          <View
            style={[
              styles.starBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[typography.label, { color: colors.textPrimary }]}>중요도 (별점)</Text>
            <StarRating value={star} onChange={setStar} size={28} />
          </View>

          <Button
            label={isEditMode ? '수정 완료' : '단어 저장'}
            onPress={handleSubmit}
            loading={saving}
            fullWidth
            style={{ marginTop: spacing.md }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  formContent: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
  field: {
    gap: spacing.sm,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
  },
  multiline: {
    minHeight: 92,
  },
  multilineSmall: {
    minHeight: 72,
  },
  folderPickerRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  folderChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  starBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});

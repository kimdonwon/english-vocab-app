import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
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
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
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

type FocusField = 'word' | 'meaning' | 'exampleEn' | 'exampleKo' | null;

export function WordFormScreen({
  wordRepository,
  folderRepository,
  exampleGenerator,
  editWordId,
  defaultFolderId,
  onClose,
}: WordFormScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(12);
  const [focusedField, setFocusedField] = useState<FocusField>(null);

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

  const getInputStyle = (field: FocusField) => {
    const active = focusedField === field;
    return {
      backgroundColor: active ? colors.surface : colors.surfaceMuted,
      borderColor: active ? colors.primary : colors.border,
      borderWidth: active ? 1.5 : 1,
      color: colors.textPrimary,
    };
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 헤더 */}
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.cancelBtn}>
            <Ionicons name="close" size={20} color={colors.textSecondary} />
            <Text style={[typography.label, { color: colors.textSecondary }]}>취소</Text>
          </Pressable>
          <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
            {isEditMode ? '단어 수정' : '새 단어 등록'}
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={[
              styles.formContent,
              { paddingBottom: bottomOffset + 24 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* 실시간 인덱스 카드 미니 프리뷰 */}
            <View
              style={[
                styles.previewCard,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={styles.previewTop}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  LIVE CARD PREVIEW
                </Text>
                <StarRating value={star} readonly size={13} />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  typography.titleMedium,
                  {
                    color: word.trim() ? colors.textPrimary : colors.textTertiary,
                    marginTop: 4,
                  },
                ]}
              >
                {word.trim() || 'relentless'}
              </Text>
              <View style={[styles.previewDash, { borderColor: colors.border }]} />
              <Text
                numberOfLines={2}
                style={[
                  typography.body,
                  {
                    color: meaning.trim() ? colors.textSecondary : colors.textTertiary,
                  },
                ]}
              >
                {meaning.trim() || '한국어 뜻이 여기에 표시됩니다'}
              </Text>
            </View>

            {errorMessage ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Text style={[typography.body, { color: colors.danger }]}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* 영어 단어 */}
            <View style={styles.field}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                WORD (REQUIRED) *
              </Text>
              <View style={styles.wordRow}>
                <TextInput
                  value={word}
                  onChangeText={setWord}
                  onFocus={() => setFocusedField('word')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="예: relentless"
                  placeholderTextColor={colors.textTertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, styles.flexOne, getInputStyle('word')]}
                />
                {canGenerateExample ? (
                  <Button
                    label="예문 생성"
                    variant="accent"
                    loading={generatingExample}
                    disabled={!word.trim()}
                    onPress={handleGenerateExample}
                  />
                ) : null}
              </View>
            </View>

            {/* 한국어 뜻 */}
            <View style={styles.field}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                MEANING (REQUIRED) *
              </Text>
              <TextInput
                value={meaning}
                onChangeText={setMeaning}
                onFocus={() => setFocusedField('meaning')}
                onBlur={() => setFocusedField(null)}
                placeholder="예: 1. [형용사] 수그러들지 않는, 끈질긴"
                placeholderTextColor={colors.textTertiary}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={[styles.input, styles.multiline, getInputStyle('meaning')]}
              />
            </View>

            {/* 영어 예문 */}
            <View style={styles.field}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                EXAMPLE EN (OPTIONAL)
              </Text>
              <TextInput
                value={exampleEn}
                onChangeText={setExampleEn}
                onFocus={() => setFocusedField('exampleEn')}
                onBlur={() => setFocusedField(null)}
                placeholder="예: Her relentless pursuit of perfection"
                placeholderTextColor={colors.textTertiary}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                style={[styles.input, styles.multilineSmall, getInputStyle('exampleEn')]}
              />
            </View>

            {/* 예문 해석 */}
            <View style={styles.field}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
                EXAMPLE KO (OPTIONAL)
              </Text>
              <TextInput
                value={exampleKo}
                onChangeText={setExampleKo}
                onFocus={() => setFocusedField('exampleKo')}
                onBlur={() => setFocusedField(null)}
                placeholder="예: 수그러들 줄 모르는 그녀의 완벽 추구"
                placeholderTextColor={colors.textTertiary}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                style={[styles.input, styles.multilineSmall, getInputStyle('exampleKo')]}
              />
            </View>

            {/* 소속 폴더 선택 */}
            <View style={styles.field}>
              <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>DECK / FOLDER</Text>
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
                      {
                        color: folderId === null ? colors.primaryText : colors.textPrimary,
                        fontWeight: '700',
                      },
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
                          {
                            color: selected ? colors.primaryText : colors.textPrimary,
                            fontWeight: '600',
                          },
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
              label={isEditMode ? '수정 완료' : '단어 저장하기'}
              onPress={handleSubmit}
              loading={saving}
              fullWidth
              style={{ marginTop: spacing.xs }}
            />
          </ScrollView>
        </KeyboardAvoidingView>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 56,
  },
  headerSpacer: {
    width: 56,
  },
  formContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.lg,
  },
  previewCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewDash: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: spacing.sm,
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
  field: {
    gap: spacing.xs + 2,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
  },
  multiline: {
    minHeight: 88,
  },
  multilineSmall: {
    minHeight: 68,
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

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AudioPulseButton } from '../../design-system/components/AudioPulseButton';
import { Button } from '../../design-system/components/Button';
import { MemorySignalBars } from '../../design-system/components/MemorySignalBars';
import { StarRating } from '../../design-system/components/StarRating';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { Folder, StarLevel } from '../../domain/models/Word';
import { LookupTargetState } from './useArticleReader';

export interface WordLookupSheetProps {
  target: LookupTargetState | null;
  folders: Folder[];
  saving: boolean;
  onClose: () => void;
  onSpeak: (text: string) => void;
  onUpdateExistingStar: (wordId: string, star: StarLevel) => void;
  onOpenEditWord: (wordId: string) => void;
  onSaveNewWord: (params: {
    word: string;
    meaning: string;
    exampleEn: string;
    exampleKo: string;
    star: StarLevel;
    folderId: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function WordLookupSheet({
  target,
  folders,
  saving,
  onClose,
  onSpeak,
  onUpdateExistingStar,
  onOpenEditWord,
  onSaveNewWord,
}: WordLookupSheetProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(12);

  const [wordInput, setWordInput] = useState('');
  const [meaningInput, setMeaningInput] = useState('');
  const [starInput, setStarInput] = useState<StarLevel>(1);
  const [folderIdInput, setFolderIdInput] = useState<string | null>('__AUTO_READER__');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastTargetKeyRef = useRef<string>('');

  useEffect(() => {
    if (!target) {
      lastTargetKeyRef.current = '';
      return;
    }
    const targetKey = `${target.surfaceText}::${target.sentenceEn}`;
    if (lastTargetKeyRef.current !== targetKey) {
      lastTargetKeyRef.current = targetKey;
      setWordInput(target.suggestedWord);
      setMeaningInput(target.suggestedMeaning);
      setStarInput(1);
      setErrorMsg(null);
      const readerFolder = folders.find((f) => f.name === '비즈니스 읽기');
      setFolderIdInput(readerFolder ? readerFolder.id : '__AUTO_READER__');
    } else if (!meaningInput.trim() && target.suggestedMeaning) {
      // 비동기 영한 조회 결과가 도착했을 때 입력칸이 비어 있으면 자동 채움
      setMeaningInput(target.suggestedMeaning);
    }
  }, [target, folders, meaningInput]);

  if (!target) {
    return null;
  }

  const openNaverDictionary = () => {
    const q = (wordInput || target.surfaceText).trim();
    if (!q) return;
    void Linking.openURL(`https://en.dict.naver.com/#/search?query=${encodeURIComponent(q)}`);
  };

  const handleSave = async () => {
    setErrorMsg(null);
    const res = await onSaveNewWord({
      word: wordInput,
      meaning: meaningInput,
      exampleEn: target.sentenceEn,
      exampleKo: '',
      star: starInput,
      folderId: folderIdInput,
    });
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const existing = target.matchedWord;

  return (
    <Modal
      visible={Boolean(target)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: bottomOffset,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          {existing ? (
            /* 케이스 A: 이미 등록된 단어 (중복 방지 + 내 뜻 & FSRS 강도 표시) */
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetContent}
            >
              <View style={styles.topRow}>
                <View style={[styles.statusPill, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
                  <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>
                    {target.matchType === 'lemma'
                      ? `이미 등록됨 (${target.surfaceText} → ${existing.word})`
                      : 'ALREADY IN VOCAB · 중복 방지'}
                  </Text>
                </View>
                <Pressable onPress={onClose} hitSlop={12}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.wordTitleRow}>
                <Text style={[typography.titleLarge, { color: colors.textPrimary, flex: 1 }]}>
                  {existing.word}
                </Text>
                <AudioPulseButton label="발음" compact onPress={() => onSpeak(existing.word)} />
              </View>

              <View style={styles.metaRow}>
                <MemorySignalBars
                  reviewCount={existing.reviewCount}
                  lapseCount={existing.lapseCount}
                  fsrsStability={existing.fsrsStability}
                />
                <StarRating
                  value={existing.star}
                  onChange={(next) => onUpdateExistingStar(existing.id, next)}
                  size={20}
                />
              </View>

              <View style={[styles.box, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                  MY MEANING
                </Text>
                <Text style={[typography.titleSmall, { color: colors.textPrimary, marginTop: 4 }]}>
                  {existing.meaning}
                </Text>
              </View>

              {existing.exampleEn ? (
                <View style={[styles.box, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    SAVED EXAMPLE
                  </Text>
                  <Text style={[typography.body, { color: colors.textPrimary, marginTop: 4 }]}>
                    {existing.exampleEn}
                  </Text>
                </View>
              ) : null}

              <Button
                label="단어 수정 화면으로 이동"
                variant="outline"
                onPress={() => {
                  onClose();
                  onOpenEditWord(existing.id);
                }}
                fullWidth
              />
            </ScrollView>
          ) : (
            /* 케이스 B: 새 단어 원탭 수집 (glossary/사전 뜻 + 문맥 예문 자동 첨부) */
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.sheetContent}
            >
              <View style={styles.topRow}>
                <View style={[styles.statusPill, { backgroundColor: colors.successSoft }]}>
                  <Ionicons name="add-circle" size={14} color={colors.success} />
                  <Text style={[typography.monoMeta, { color: colors.success, fontSize: 10 }]}>
                    NEW WORD · 중복 없음
                  </Text>
                </View>
                <Pressable onPress={onClose} hitSlop={12}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.wordTitleRow}>
                <TextInput
                  value={wordInput}
                  onChangeText={setWordInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.wordInput,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                />
                <AudioPulseButton label="발음" compact onPress={() => onSpeak(wordInput || target.surfaceText)} />
              </View>

              {target.phonetic ? (
                <Text style={[typography.caption, { color: colors.textTertiary }]}>
                  발음기호 {target.phonetic}
                </Text>
              ) : null}

              {target.lookingUpDict ? (
                <View style={styles.dictLoadingRow}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    사전 뜻을 찾는 중...
                  </Text>
                </View>
              ) : null}

              {!meaningInput && target.englishFallbackDefs.length > 0 ? (
                <View style={[styles.box, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>
                    ENGLISH DICTIONARY (참고용 · 아래에 한국어 뜻을 입력하세요)
                  </Text>
                  {target.englishFallbackDefs.map((def, i) => (
                    <Pressable
                      key={i}
                      onPress={() => setMeaningInput(def)}
                      style={{ marginTop: 4 }}
                    >
                      <Text style={[typography.caption, { color: colors.textPrimary }]}>
                        • {def}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <View style={styles.field}>
                <View style={styles.meaningLabelRow}>
                  <Text style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10 }]}>
                    한국어 뜻 *
                  </Text>
                  <Pressable onPress={openNaverDictionary} hitSlop={8} style={styles.naverLinkBtn}>
                    <Text style={[typography.caption, { color: colors.accent, fontWeight: '700' }]}>
                      네이버 사전 ↗
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={meaningInput}
                  onChangeText={setMeaningInput}
                  placeholder="한국어 뜻을 입력하거나 위 사전 뜻을 탭하세요"
                  placeholderTextColor={colors.textTertiary}
                  multiline
                  style={[
                    styles.meaningInput,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              {target.sentenceEn ? (
                <View style={[styles.box, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                    CONTEXT EXAMPLE (자동 첨부됨)
                  </Text>
                  <Text
                    numberOfLines={3}
                    style={[typography.caption, { color: colors.textPrimary, marginTop: 4, lineHeight: 18 }]}
                  >
                    {target.sentenceEn}
                  </Text>
                </View>
              ) : null}

              {/* 폴더 & 별점 */}
              <View style={styles.field}>
                <Text style={[typography.monoMeta, { color: colors.textSecondary, fontSize: 10 }]}>
                  저장 폴더
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.folderRow}
                >
                  {!folders.some((f) => f.name === '비즈니스 읽기') ? (
                    <Pressable
                      onPress={() => setFolderIdInput('__AUTO_READER__')}
                      style={[
                        styles.folderChip,
                        {
                          backgroundColor:
                            folderIdInput === '__AUTO_READER__' ? colors.primary : colors.surfaceMuted,
                          borderColor:
                            folderIdInput === '__AUTO_READER__' ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          {
                            color:
                              folderIdInput === '__AUTO_READER__'
                                ? colors.primaryText
                                : colors.textPrimary,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        비즈니스 읽기 (신규)
                      </Text>
                    </Pressable>
                  ) : null}
                  {folders.slice(0, 12).map((f) => {
                    const active = folderIdInput === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setFolderIdInput(f.id)}
                        style={[
                          styles.folderChip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceMuted,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.caption,
                            {
                              color: active ? colors.primaryText : colors.textPrimary,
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

              <View style={styles.starRow}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>중요도</Text>
                <StarRating value={starInput} onChange={setStarInput} size={24} />
              </View>

              {errorMsg ? (
                <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                  <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
                    {errorMsg}
                  </Text>
                </View>
              ) : null}

              <Button
                label="단어장에 바로 추가"
                leftIcon={<Ionicons name="add" size={18} color={colors.primaryText} />}
                onPress={() => void handleSave()}
                loading={saving}
                fullWidth
              />
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  sheetContent: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  wordTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  wordInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dictLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  field: {
    gap: 5,
  },
  meaningLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  naverLinkBtn: {
    paddingVertical: 2,
  },
  meaningInput: {
    minHeight: 68,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  box: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
  folderRow: {
    gap: spacing.xs + 2,
    paddingVertical: 2,
  },
  folderChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
  },
});

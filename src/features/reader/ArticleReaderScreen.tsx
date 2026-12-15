import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/EmptyState';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { DictionaryService } from '../../domain/ports/DictionaryService';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useArticleReader } from './useArticleReader';
import { WordLookupSheet } from './WordLookupSheet';

export interface ArticleReaderScreenProps {
  articleId: string;
  articleRepository: ArticleRepository;
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  dictionaryService: DictionaryService;
  ttsService: TtsService;
  onBack: () => void;
  onOpenArticle: (articleId: string) => void;
  onOpenEditWord: (wordId: string) => void;
  onStartArticleStudy: (articleId: string, articleLabel: string) => void;
  onStartArticleRush: (articleId: string, articleLabel: string) => void;
}

export function ArticleReaderScreen({
  articleId,
  articleRepository,
  wordRepository,
  folderRepository,
  dictionaryService,
  ttsService,
  onBack,
  onOpenArticle,
  onOpenEditWord,
  onStartArticleStudy,
  onStartArticleRush,
}: ArticleReaderScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);

  const {
    article,
    nextArticleId,
    folders,
    isRead,
    showTranslations,
    setShowTranslations,
    tokenizedParagraphs,
    matchedWordCount,
    lookupTarget,
    savingWord,
    toggleRead,
    markAsRead,
    speakText,
    speakFullArticle,
    openWordLookup,
    closeLookup,
    updateExistingStar,
    saveNewWord,
  } = useArticleReader(
    articleId,
    articleRepository,
    wordRepository,
    folderRepository,
    dictionaryService,
    ttsService
  );

  if (!article) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <EmptyState
          title="아티클을 찾을 수 없습니다"
          actionLabel="목록으로"
          onAction={onBack}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.inner}>
        {/* 상단 액션 바 */}
        <View style={styles.topBar}>
          <Pressable onPress={onBack} hitSlop={12} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            <Text style={[typography.monoMeta, { color: colors.textSecondary }]}>
              DOC.{String(article.number).padStart(2, '0')} · {article.readMinutes}M
            </Text>
          </Pressable>

          <View style={styles.topActions}>
            <Pressable
              onPress={speakFullArticle}
              hitSlop={8}
              style={[
                styles.iconChip,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
            >
              <Ionicons name="volume-high-outline" size={15} color={colors.accent} />
            </Pressable>

            <Pressable
              onPress={() => setShowTranslations((prev) => !prev)}
              style={[
                styles.textChip,
                {
                  backgroundColor: showTranslations ? colors.primary : colors.surface,
                  borderColor: showTranslations ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  {
                    color: showTranslations ? colors.primaryText : colors.textPrimary,
                    fontWeight: '700',
                  },
                ]}
              >
                해석 {showTranslations ? 'ON' : 'OFF'}
              </Text>
            </Pressable>

            <Pressable
              onPress={toggleRead}
              style={[
                styles.textChip,
                {
                  backgroundColor: isRead ? colors.successSoft : colors.surface,
                  borderColor: isRead ? colors.success : colors.border,
                },
              ]}
            >
              <Ionicons
                name={isRead ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={14}
                color={isRead ? colors.success : colors.textSecondary}
              />
              <Text
                style={[
                  typography.caption,
                  {
                    color: isRead ? colors.success : colors.textSecondary,
                    fontWeight: '700',
                  },
                ]}
              >
                읽음
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomOffset + 24 }]}
        >
          {/* 아티클 헤더 카드 */}
          <View style={styles.articleHeader}>
            <Text style={[typography.monoMeta, { color: colors.accent }]}>
              {article.contextMeta}
            </Text>
            <Text style={[typography.titleLarge, { color: colors.textPrimary, marginTop: 6 }]}>
              {article.titleEn}
            </Text>
            <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
              {article.titleKo}
            </Text>

            {/* 3색 밑줄 범례 */}
            <View style={[styles.legendBar, { backgroundColor: colors.surfaceMuted }]}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
                <Text style={[typography.caption, { color: colors.textSecondary }]}>내 단어</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.danger }]} />
                <Text style={[typography.caption, { color: colors.textSecondary }]}>★3 취약</Text>
              </View>
              <Text style={[typography.caption, { color: colors.textTertiary }]}>
                단어 탭 = 뜻·추가
              </Text>
            </View>
          </View>

          <View style={[styles.perforated, { borderColor: colors.border }]} />

          {/* 문단 본문 (인라인 단어 탭 가능) */}
          <View style={styles.paragraphsWrap}>
            {article.paragraphs.map((paragraph, pIdx) => {
              const tokens = tokenizedParagraphs[pIdx] ?? [];
              return (
                <View key={pIdx} style={styles.paragraphBlock}>
                  <View style={styles.paragraphMetaRow}>
                    <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                      P{pIdx + 1}
                    </Text>
                    <Pressable
                      onPress={() => speakText(paragraph.en)}
                      hitSlop={8}
                      style={[styles.pAudioBtn, { backgroundColor: colors.accentSoft }]}
                    >
                      <Ionicons name="volume-medium-outline" size={13} color={colors.accent} />
                      <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 9 }]}>
                        LISTEN
                      </Text>
                    </Pressable>
                  </View>

                  <Text style={[styles.paragraphText, { color: colors.textPrimary }]}>
                    {tokens.map((token, tIdx) => {
                      if (!token.isWord) {
                        return token.text;
                      }
                      const isPriority =
                        token.matchedWord &&
                        (token.matchedWord.star === 3 || token.matchedWord.lapseCount >= 3);
                      const isInVocab = Boolean(token.matchedWord);

                      return (
                        <Text
                          key={tIdx}
                          onPress={() => openWordLookup(token)}
                          style={
                            isPriority
                              ? {
                                  color: colors.danger,
                                  fontWeight: '700',
                                  textDecorationLine: 'underline',
                                  backgroundColor: colors.dangerSoft,
                                }
                              : isInVocab
                              ? {
                                  color: colors.accent,
                                  fontWeight: '600',
                                  textDecorationLine: 'underline',
                                }
                              : undefined
                          }
                        >
                          {token.text}
                        </Text>
                      );
                    })}
                  </Text>

                  {showTranslations ? (
                    <View style={[styles.koBox, { backgroundColor: colors.surfaceMuted }]}>
                      <Text style={[typography.body, { color: colors.textSecondary, lineHeight: 23 }]}>
                        {paragraph.ko}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={[styles.perforated, { borderColor: colors.border }]} />

          {/* 하단: 이 글 단어 학습 / RUSH + 완료 & 다음 글 */}
          <View
            style={[
              styles.studyActionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.studyCardHeader}>
              <Text style={[typography.monoMeta, { color: colors.textTertiary, fontSize: 10 }]}>
                ARTICLE VOCAB DECK
              </Text>
              <Text style={[typography.monoNumber, { color: colors.accent, fontSize: 12 }]}>
                내 단어 {matchedWordCount}개
              </Text>
            </View>
            <View style={styles.studyCardButtons}>
              <Button
                label="이 글 단어 학습"
                leftIcon={<Ionicons name="play" size={16} color={colors.primaryText} />}
                onPress={() =>
                  onStartArticleStudy(
                    article.id,
                    `DOC.${String(article.number).padStart(2, '0')}`
                  )
                }
                disabled={matchedWordCount === 0}
                style={styles.flexOne}
              />
              <Pressable
                onPress={() =>
                  onStartArticleRush(
                    article.id,
                    `DOC.${String(article.number).padStart(2, '0')}`
                  )
                }
                disabled={matchedWordCount < 2}
                style={({ pressed }) => [
                  styles.rushBtn,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.danger,
                    opacity: matchedWordCount < 2 ? 0.4 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Ionicons name="flash" size={16} color={colors.danger} />
                <Text style={[typography.monoMeta, { color: colors.danger }]}>RUSH</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.footerActions}>
            <Button
              label={isRead ? '읽음 완료됨' : '이 글 다 읽었어요'}
              variant={isRead ? 'secondary' : 'primary'}
              leftIcon={
                <Ionicons
                  name={isRead ? 'checkmark-circle' : 'checkmark-circle-outline'}
                  size={17}
                  color={isRead ? colors.success : colors.primaryText}
                />
              }
              onPress={toggleRead}
              style={styles.flexOne}
            />
            {nextArticleId ? (
              <Button
                label="다음 글"
                variant="outline"
                rightIcon={<Ionicons name="arrow-forward" size={16} color={colors.textPrimary} />}
                onPress={() => {
                  markAsRead();
                  onOpenArticle(nextArticleId);
                }}
              />
            ) : null}
          </View>
        </ScrollView>
      </View>

      <WordLookupSheet
        target={lookupTarget}
        folders={folders}
        saving={savingWord}
        onClose={closeLookup}
        onSpeak={speakText}
        onUpdateExistingStar={(id, star) => void updateExistingStar(id, star)}
        onOpenEditWord={onOpenEditWord}
        onSaveNewWord={saveNewWord}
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
    maxWidth: 620,
    alignSelf: 'center',
  },
  flexOne: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  iconChip: {
    width: 34,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  articleHeader: {
    paddingTop: spacing.xs,
  },
  legendBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  perforated: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
  },
  paragraphsWrap: {
    gap: spacing.xl,
  },
  paragraphBlock: {
    gap: spacing.sm,
  },
  paragraphMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pAudioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  paragraphText: {
    fontSize: 16.5,
    lineHeight: 28,
    letterSpacing: -0.1,
  },
  koBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: 2,
  },
  studyActionCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  studyCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  studyCardButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rushBtn: {
    height: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  footerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});

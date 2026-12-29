import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/EmptyState';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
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
    priorityWordCount,
    lookupTarget,
    savingWord,
    activeAudioKey,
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
                {
                  backgroundColor: activeAudioKey === 'FULL' ? colors.accent : colors.accentSoft,
                  borderColor: colors.accent,
                },
              ]}
            >
              <Ionicons
                name={activeAudioKey === 'FULL' ? 'stop' : 'volume-high-outline'}
                size={15}
                color={activeAudioKey === 'FULL' ? '#FFFDF9' : colors.accent}
              />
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
          {/* 에디토리얼 티켓 통합형 헤더 (제목 + 범례 + 학습/RUSH 상단 배치) */}
          <View
            style={[
              styles.headerTicket,
              cardShadow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <View style={styles.ticketTop}>
              <Text
                numberOfLines={2}
                style={[typography.monoMeta, { color: colors.accent }]}
              >
                {article.contextMeta}
              </Text>
              <Text style={[styles.ticketTitleEn, { color: colors.textPrimary }]}>
                {article.titleEn}
              </Text>
              <Text style={[typography.body, { color: colors.textSecondary, marginTop: 4 }]}>
                {article.titleKo}
              </Text>

              {article.summaryKo && article.summaryKo.length > 0 ? (
                <View
                  style={[
                    styles.summaryBox,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderLeftColor: colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.monoMeta,
                      { color: colors.textTertiary, fontSize: 9, marginBottom: 4 },
                    ]}
                  >
                    3줄 요약 · SUMMARY
                  </Text>
                  <View style={styles.summaryList}>
                    {article.summaryKo.map((line, idx) => (
                      <View key={idx} style={styles.summaryRow}>
                        <Text
                          style={[
                            typography.caption,
                            { color: colors.textTertiary, fontWeight: '700', lineHeight: 19 },
                          ]}
                        >
                          {idx + 1}.
                        </Text>
                        <Text
                          style={[
                            typography.caption,
                            styles.summaryText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {line}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.textPrimary }]} />
                  <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                    내 단어 {matchedWordCount}
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
                  <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}>
                    ★3 취약 {priorityWordCount}
                  </Text>
                </View>
                <Text style={[typography.caption, { color: colors.textTertiary }]}>
                  · 단어 탭=뜻·추가
                </Text>
              </View>
            </View>

            <View style={[styles.ticketPerforated, { borderColor: colors.border }]} />

            <View style={styles.ticketActions}>
              <Pressable
                onPress={() =>
                  onStartArticleStudy(
                    article.id,
                    `DOC.${String(article.number).padStart(2, '0')}`
                  )
                }
                disabled={matchedWordCount === 0}
                style={({ pressed }) => [
                  styles.studyPillBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: matchedWordCount === 0 ? 0.4 : pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons name="play" size={14} color={colors.primaryText} />
                <Text
                  numberOfLines={1}
                  style={[styles.studyPillText, { color: colors.primaryText }]}
                >
                  이 글 단어 학습
                </Text>
                <Text
                  numberOfLines={1}
                  style={[typography.monoMeta, { color: colors.primaryText, opacity: 0.78, fontSize: 10 }]}
                >
                  {matchedWordCount}
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  onStartArticleRush(
                    article.id,
                    `DOC.${String(article.number).padStart(2, '0')}`
                  )
                }
                disabled={matchedWordCount < 2}
                style={({ pressed }) => [
                  styles.rushPillBtn,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.danger,
                    opacity: matchedWordCount < 2 ? 0.4 : pressed ? 0.78 : 1,
                  },
                ]}
              >
                <Ionicons name="flash" size={14} color={colors.danger} />
                <Text
                  numberOfLines={1}
                  style={[typography.monoMeta, { color: colors.danger, fontSize: 11 }]}
                >
                  RUSH
                </Text>
              </Pressable>
            </View>
          </View>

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
                    {(() => {
                      const audioKey = `P${pIdx}`;
                      const isPlaying = activeAudioKey === audioKey;
                      return (
                        <Pressable
                          onPress={() => speakText(paragraph.en, audioKey)}
                          hitSlop={8}
                          style={[
                            styles.pAudioBtn,
                            { backgroundColor: isPlaying ? colors.accent : colors.accentSoft },
                          ]}
                        >
                          <Ionicons
                            name={isPlaying ? 'stop' : 'volume-medium-outline'}
                            size={13}
                            color={isPlaying ? '#FFFDF9' : colors.accent}
                          />
                          <Text
                            style={[
                              typography.monoMeta,
                              { color: isPlaying ? '#FFFDF9' : colors.accent, fontSize: 9 },
                            ]}
                          >
                            {isPlaying ? 'STOP' : 'LISTEN'}
                          </Text>
                        </Pressable>
                      );
                    })()}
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
                                  color: colors.textPrimary,
                                  fontWeight: '600',
                                  textDecorationLine: 'underline',
                                  textDecorationColor: colors.textSecondary,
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

          {/* 하단 완료 & 다음 글 */}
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
  headerTicket: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  ticketTop: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  ticketTitleEn: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
    letterSpacing: -0.4,
    marginTop: 6,
  },
  summaryBox: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderLeftWidth: 2.5,
  },
  summaryList: {
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  summaryText: {
    flex: 1,
    lineHeight: 19,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm + 2,
    marginTop: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  ticketPerforated: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginHorizontal: spacing.lg,
  },
  ticketActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  studyPillBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  studyPillText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  rushPillBtn: {
    height: 44,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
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
  footerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheetModal } from '../../design-system/components/BottomSheetModal';
import { EmptyState } from '../../design-system/components/EmptyState';
import { FlashcardView } from '../../design-system/components/FlashcardView';
import { StarRating } from '../../design-system/components/StarRating';
import { SwipeableDeck } from '../../design-system/components/SwipeableDeck';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import {
  ReviewScope,
  SessionHistoryItem,
  StudyFilter,
  StudyMode,
  StudyOrder,
} from '../../domain/models/Word';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useStudySession } from './useStudySession';

export interface StudyScreenProps {
  wordRepository: WordRepository;
  articleRepository?: ArticleRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  mode: StudyMode;
  order: StudyOrder;
  folderId?: string;
  folderName?: string;
  articleId?: string;
  reviewScope?: ReviewScope;
  initialWordId?: string;
  onClose: () => void;
}

function formatLastReviewedLabel(lastReviewedAt: number | null): string | undefined {
  if (!lastReviewedAt) return undefined;
  const now = new Date();
  const prev = new Date(lastReviewedAt);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startPrev = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate()).getTime();
  const diffDays = Math.max(0, Math.round((startToday - startPrev) / (24 * 60 * 60 * 1000)));
  if (diffDays === 0) return '오늘 학습';
  if (diffDays === 1) return '어제';
  return `${diffDays}일 전`;
}

export function StudyScreen({
  wordRepository,
  articleRepository,
  ttsService,
  settingsService,
  filter,
  mode,
  order,
  folderId,
  folderName,
  articleId,
  reviewScope,
  initialWordId,
  onClose,
}: StudyScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(4);
  const isMeaningFirst = mode === 'MEANING_FIRST';
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const {
    loading,
    totalCount,
    currentWord,
    nextWord,
    currentArticleContext,
    nextArticleContext,
    currentCloze,
    nextCloze,
    cardSerial,
    isFlipped,
    statusNotice,
    sessionHistory,
    setRevealed,
    handleSwipe,
    jumpToWord,
    updateCurrentStar,
    deleteCurrentWord,
    speakWord,
    speakExample,
  } = useStudySession({
    wordRepository,
    articleRepository,
    ttsService,
    settingsService,
    filter,
    mode,
    order,
    folderId,
    articleId,
    reviewScope,
    initialWordId,
  });

  // 카드가 넘어가면 핀 고정 자동 해제
  useEffect(() => {
    setIsPinned(false);
  }, [cardSerial]);

  const handleConfirmDelete = () => {
    if (!currentWord) return;
    const message = `"${currentWord.word}" 단어를 단어장에서 삭제할까요?`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(message)) {
        void deleteCurrentWord();
      }
      return;
    }
    Alert.alert('단어 삭제', message, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => void deleteCurrentWord(),
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!currentWord) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <EmptyState
          title={reviewScope ? '복습할 단어가 없습니다' : '학습할 단어가 없습니다'}
          description={
            reviewScope
              ? '아직 해당 조건에 맞는 학습 완료 단어가 없습니다. 먼저 일반 학습으로 단어를 외워보거나 다른 복습 범위를 선택해 보세요.'
              : '선택한 조건에 해당하는 단어가 없습니다. 새 단어를 추가하거나 다른 폴더/필터를 선택해 보세요.'
          }
          actionLabel="돌아가기"
          onAction={onClose}
        />
      </SafeAreaView>
    );
  }

  const progressRatio = totalCount > 0 ? Math.min(1, cardSerial / Math.max(totalCount, 1)) : 0;

  const renderHistoryItem = ({ item }: { item: SessionHistoryItem }) => {
    const isMemorized = item.outcome === 'right';
    return (
      <Pressable
        onPress={() => {
          jumpToWord(item.wordId);
          setHistoryOpen(false);
        }}
        style={({ pressed }) => [
          styles.historyRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <View style={styles.historyMain}>
          <View style={styles.historyTop}>
            <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
              {item.word}
            </Text>
            <View
              style={[
                styles.outcomePill,
                {
                  backgroundColor: isMemorized ? colors.successSoft : colors.dangerSoft,
                },
              ]}
            >
              <Text
                style={[
                  typography.monoMeta,
                  { color: isMemorized ? colors.success : colors.danger, fontSize: 9 },
                ]}
              >
                {isMemorized ? 'GOT IT' : 'AGAIN'}
              </Text>
            </View>
          </View>
          <Text
            numberOfLines={1}
            style={[typography.body, { color: colors.textSecondary, marginTop: 2 }]}
          >
            {item.meaning}
          </Text>
        </View>
        <StarRating value={item.star} readonly size={15} />
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {/* 상단 미니멀 바 */}
      <View style={styles.topBar}>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="학습 닫기"
          style={({ pressed }) => [
            styles.closeButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <Ionicons name="close" size={20} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.topCenter}>
          {folderName ? (
            <Text numberOfLines={1} style={[typography.monoMeta, { color: colors.textPrimary }]}>
              {folderName.toUpperCase()}
            </Text>
          ) : null}
          <Text style={[typography.monoNumber, { color: colors.textSecondary }]}>
            {String(cardSerial).padStart(3, '0')} / {totalCount.toLocaleString()}
            {!reviewScope && order === 'LATEST' ? ' · LATEST' : ''}
          </Text>
        </View>

        <View style={styles.topRightGroup}>
          <Pressable
            onPress={handleConfirmDelete}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="현재 단어 삭제"
            style={({ pressed }) => [
              styles.deleteIconButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.65 : 1,
              },
            ]}
          >
            <Ionicons name="trash-outline" size={15} color={colors.textTertiary} />
          </Pressable>

          <Pressable
            onPress={() => setIsPinned((prev) => !prev)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="뒷면 고정"
            style={({ pressed }) => [
              styles.pinButton,
              {
                backgroundColor: isPinned ? colors.primary : colors.surface,
                borderColor: isPinned ? colors.primary : colors.border,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Ionicons
              name={isPinned ? 'pin' : 'pin-outline'}
              size={15}
              color={isPinned ? colors.primaryText : colors.textSecondary}
            />
            <Text
              style={[
                typography.monoMeta,
                { color: isPinned ? colors.primaryText : colors.textSecondary, fontSize: 10 },
              ]}
            >
              {isPinned ? '고정' : '고정'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* 2px 초슬림 세션 프로그레스 라인 */}
      <View style={[styles.slimTrack, { backgroundColor: colors.surfaceMuted }]}>
        <View
          style={[
            styles.slimFill,
            {
              width: `${Math.max(4, Math.round(progressRatio * 100))}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>

      {/* Leech 자동 승급 등 인라인 상태 배너 */}
      {statusNotice ? (
        <View style={[styles.noticeBanner, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}>
            {statusNotice}
          </Text>
        </View>
      ) : null}

      {/* 중앙 2장 겹침 스와이프 카드 덱 */}
      <View style={styles.deckContainer}>
        <SwipeableDeck
          cardKey={`${cardSerial}-${currentWord.id}`}
          onSwipeComplete={handleSwipe}
          onSwipeUp={() => setHistoryOpen(true)}
          onHoldStart={() => setRevealed(true)}
          onHoldEnd={() => setRevealed(false)}
          leftLabel="AGAIN"
          rightLabel="GOT IT"
          currentCard={
            <FlashcardView
              wordText={currentWord.word}
              meaningText={currentWord.meaning}
              exampleEn={currentWord.exampleEn}
              exampleKo={currentWord.exampleKo}
              contextExampleEn={currentArticleContext?.sentenceEn}
              contextExampleKo={currentArticleContext?.sentenceKo}
              isMeaningFirst={isMeaningFirst}
              clozeSentence={currentCloze}
              isFlipped={isPinned || isFlipped}
              onRevealStart={() => setRevealed(true)}
              onRevealEnd={() => setRevealed(false)}
              onSpeakWord={speakWord}
              onSpeakExample={speakExample}
              metaTag={reviewScope ? formatLastReviewedLabel(currentWord.lastReviewedAt) : undefined}
              cardNumber={cardSerial}
              reviewCount={currentWord.reviewCount}
              lapseCount={currentWord.lapseCount}
              fsrsStability={currentWord.fsrsStability}
              star={currentWord.star}
            />
          }
          nextCard={
            nextWord ? (
              <FlashcardView
                wordText={nextWord.word}
                meaningText={nextWord.meaning}
                exampleEn={nextWord.exampleEn}
                exampleKo={nextWord.exampleKo}
                contextExampleEn={nextArticleContext?.sentenceEn}
                contextExampleKo={nextArticleContext?.sentenceKo}
                isMeaningFirst={isMeaningFirst}
                clozeSentence={nextCloze}
                isFlipped={false}
                onFlip={() => {}}
                metaTag={reviewScope ? formatLastReviewedLabel(nextWord.lastReviewedAt) : undefined}
                cardNumber={cardSerial + 1}
                reviewCount={nextWord.reviewCount}
                lapseCount={nextWord.lapseCount}
                fsrsStability={nextWord.fsrsStability}
                star={nextWord.star}
                interactive={false}
              />
            ) : null
          }
        />
      </View>

      {/* 하단 영역: [🔊 단어] + 별점 + [🔊 예문] + 드래그 핸들 바 */}
      <View style={[styles.bottomFooter, { paddingBottom: bottomOffset }]}>
        <View style={styles.thumbBarRow}>
          <Pressable
            onPress={speakWord}
            disabled={isMeaningFirst && !(isPinned || isFlipped)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="단어 발음 듣기"
            style={({ pressed }) => [
              styles.thumbAudioBtn,
              cardShadow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity:
                  isMeaningFirst && !(isPinned || isFlipped)
                    ? 0.35
                    : pressed
                    ? 0.72
                    : 1,
              },
            ]}
          >
            <Ionicons name="volume-high-outline" size={16} color={colors.accent} />
            <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>단어</Text>
          </Pressable>

          <View
            style={[
              styles.starTray,
              cardShadow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <StarRating value={currentWord.star} onChange={updateCurrentStar} size={26} />
          </View>

          <Pressable
            onPress={speakExample}
            disabled={!currentArticleContext?.sentenceEn && !currentWord.exampleEn.trim()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="예문 듣기"
            style={({ pressed }) => [
              styles.thumbAudioBtn,
              cardShadow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity:
                  !currentArticleContext?.sentenceEn && !currentWord.exampleEn.trim()
                    ? 0.32
                    : pressed
                    ? 0.72
                    : 1,
              },
            ]}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={15} color={colors.accent} />
            <Text style={[typography.monoMeta, { color: colors.accent, fontSize: 10 }]}>예문</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => setHistoryOpen(true)}
          hitSlop={10}
          style={({ pressed }) => [styles.historyTrigger, { opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={[styles.handlePill, { backgroundColor: colors.border }]} />
          <View style={styles.historyLabelRow}>
            <Ionicons name="chevron-up" size={14} color={colors.textTertiary} />
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>
              SESSION LOG ({sessionHistory.length})
            </Text>
          </View>
        </Pressable>
      </View>

      {/* 세션 학습 기록 바텀 시트 */}
      <BottomSheetModal
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        maxHeightRatio="75%"
      >
        <View style={styles.sheetHeader}>
          <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
            세션 학습 기록 ({sessionHistory.length})
          </Text>
          <Pressable onPress={() => setHistoryOpen(false)} hitSlop={12}>
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>

        {sessionHistory.length === 0 ? (
          <View style={styles.emptyHistory}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>
              아직 넘긴 단어가 없습니다. 카드를 좌우로 스와이프해 학습을 시작해 보세요!
            </Text>
          </View>
        ) : (
          <FlatList
            data={sessionHistory}
            keyExtractor={(item) => item.wordId}
            renderItem={renderHistoryItem}
            contentContainerStyle={styles.historyList}
          />
        )}
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  topCenter: {
    alignItems: 'center',
    gap: 2,
    flex: 1,
    paddingHorizontal: spacing.sm,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteIconButton: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    height: 34,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  thumbBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  thumbAudioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    height: 44,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  slimTrack: {
    height: 2,
    width: '100%',
  },
  slimFill: {
    height: '100%',
  },
  noticeBanner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  deckContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  bottomFooter: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  starTray: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  historyTrigger: {
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
  },
  historyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetContainer: {
    maxHeight: '72%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
    marginTop: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  emptyHistory: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
  },
  historyList: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  historyMain: {
    flex: 1,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  outcomePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
});

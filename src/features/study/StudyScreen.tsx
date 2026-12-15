import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../design-system/components/EmptyState';
import { FlashcardView } from '../../design-system/components/FlashcardView';
import { StarRating } from '../../design-system/components/StarRating';
import { SwipeableDeck } from '../../design-system/components/SwipeableDeck';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import { cardShadow, radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import {
  SessionHistoryItem,
  StudyFilter,
  StudyMode,
  StudyOrder,
} from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useStudySession } from './useStudySession';

export interface StudyScreenProps {
  wordRepository: WordRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  mode: StudyMode;
  order: StudyOrder;
  folderId?: string;
  folderName?: string;
  initialWordId?: string;
  onClose: () => void;
}

export function StudyScreen({
  wordRepository,
  ttsService,
  settingsService,
  filter,
  mode,
  order,
  folderId,
  folderName,
  initialWordId,
  onClose,
}: StudyScreenProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(4);
  const isMeaningFirst = mode === 'MEANING_FIRST';
  const [historyOpen, setHistoryOpen] = useState(false);

  const {
    loading,
    totalCount,
    currentWord,
    nextWord,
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
    speakWord,
    speakExample,
  } = useStudySession({
    wordRepository,
    ttsService,
    settingsService,
    filter,
    mode,
    order,
    folderId,
    initialWordId,
  });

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
          title="학습할 단어가 없습니다"
          description="선택한 조건에 해당하는 단어가 없습니다. 새 단어를 추가하거나 다른 폴더/필터를 선택해 보세요."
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
            {order === 'LATEST' ? ' · LATEST' : ''}
          </Text>
        </View>

        <View style={styles.topRightSpacer} />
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
          leftLabel="AGAIN"
          rightLabel="GOT IT"
          currentCard={
            <FlashcardView
              wordText={currentWord.word}
              meaningText={currentWord.meaning}
              exampleEn={currentWord.exampleEn}
              exampleKo={currentWord.exampleKo}
              isMeaningFirst={isMeaningFirst}
              clozeSentence={currentCloze}
              isFlipped={isFlipped}
              onRevealStart={() => setRevealed(true)}
              onRevealEnd={() => setRevealed(false)}
              onSpeakWord={speakWord}
              onSpeakExample={speakExample}
              cardNumber={cardSerial}
              reviewCount={currentWord.reviewCount}
              lapseCount={currentWord.lapseCount}
            />
          }
          nextCard={
            nextWord ? (
              <FlashcardView
                wordText={nextWord.word}
                meaningText={nextWord.meaning}
                exampleEn={nextWord.exampleEn}
                exampleKo={nextWord.exampleKo}
                isMeaningFirst={isMeaningFirst}
                clozeSentence={nextCloze}
                isFlipped={false}
                onFlip={() => {}}
                cardNumber={cardSerial + 1}
                reviewCount={nextWord.reviewCount}
                lapseCount={nextWord.lapseCount}
                interactive={false}
              />
            ) : null
          }
        />
      </View>

      {/* 하단 영역: 컴팩트 별점 캡슐 + 드래그 핸들 바 기록 힌트 */}
      <View style={[styles.bottomFooter, { paddingBottom: bottomOffset }]}>
        <View
          style={[
            styles.starTray,
            cardShadow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <StarRating value={currentWord.star} onChange={updateCurrentStar} size={28} />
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
      <Modal
        visible={historyOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.backdropDismiss}
            onPress={() => setHistoryOpen(false)}
          />
          <View
            style={[
              styles.sheetContainer,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                paddingBottom: bottomOffset + 12,
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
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
  topRightSpacer: {
    width: 38,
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

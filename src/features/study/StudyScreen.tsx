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
import { radius, spacing } from '../../design-system/tokens/spacing';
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
  onClose,
}: StudyScreenProps) {
  const colors = useThemeColors();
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
    flipCard,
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
                  typography.caption,
                  { color: isMemorized ? colors.success : colors.danger },
                ]}
              >
                {isMemorized ? '암기 완료' : '다시 보기'}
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      {/* 상단 바: 닫기 + 진행 카운터/폴더명 (별점은 하단으로 이동) */}
      <View style={styles.topBar}>
        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="학습 닫기"
          style={({ pressed }) => [styles.closeButton, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.topCenter}>
          {folderName ? (
            <View style={[styles.folderPill, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="folder-outline" size={13} color={colors.primary} />
              <Text style={[typography.caption, { color: colors.primary }]}>{folderName}</Text>
            </View>
          ) : null}
          <Text style={[typography.label, { color: colors.textSecondary }]}>
            {cardSerial}번째 · 총 {totalCount.toLocaleString()}개
            {order === 'LATEST' ? ' · 최신순' : ''}
          </Text>
        </View>

        <View style={{ width: 36 }} />
      </View>

      {/* Leech 자동 승급 등 안내 배너 */}
      {statusNotice ? (
        <View style={[styles.noticeBanner, { backgroundColor: colors.primarySoft }]}>
          <Text style={[typography.caption, { color: colors.primary }]}>{statusNotice}</Text>
        </View>
      ) : null}

      {/* 중앙 2장 겹침 스와이프 카드 덱 (위로 스와이프 시 세션 기록 시트 열기) */}
      <View style={styles.deckContainer}>
        <SwipeableDeck
          cardKey={`${cardSerial}-${currentWord.id}`}
          onSwipeComplete={handleSwipe}
          onSwipeUp={() => setHistoryOpen(true)}
          currentCard={
            <FlashcardView
              wordText={currentWord.word}
              meaningText={currentWord.meaning}
              exampleEn={currentWord.exampleEn}
              exampleKo={currentWord.exampleKo}
              isMeaningFirst={isMeaningFirst}
              clozeSentence={currentCloze}
              isFlipped={isFlipped}
              onFlip={flipCard}
              onSpeakWord={speakWord}
              onSpeakExample={speakExample}
              badgeText={`복습 ${currentWord.reviewCount}회`}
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
                badgeText={`복습 ${nextWord.reviewCount}회`}
                interactive={false}
              />
            ) : null
          }
        />
      </View>

      {/* 하단 영역: 별점 체크 + 위로 스와이프 기록 힌트 (버튼 3종 제거) */}
      <View style={styles.bottomFooter}>
        <View
          style={[
            styles.starTray,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <StarRating value={currentWord.star} onChange={updateCurrentStar} size={32} />
        </View>

        <Pressable
          onPress={() => setHistoryOpen(true)}
          hitSlop={10}
          style={({ pressed }) => [styles.historyTrigger, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="chevron-up" size={16} color={colors.textTertiary} />
          <Text style={[typography.caption, { color: colors.textTertiary }]}>
            위로 스와이프 · 세션 학습 기록 ({sessionHistory.length})
          </Text>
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
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[typography.titleMedium, { color: colors.textPrimary }]}>
                이번 세션 학습 기록 ({sessionHistory.length})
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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  topCenter: {
    alignItems: 'center',
    gap: 4,
  },
  folderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBanner: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  deckContainer: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  bottomFooter: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  starTray: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  historyTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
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
    paddingBottom: spacing.xxl,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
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
    borderRadius: radius.full,
  },
});

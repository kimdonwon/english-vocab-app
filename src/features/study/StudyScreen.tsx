import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { EmptyState } from '../../design-system/components/EmptyState';
import { FlashcardView } from '../../design-system/components/FlashcardView';
import { StarRating } from '../../design-system/components/StarRating';
import { SwipeableDeck } from '../../design-system/components/SwipeableDeck';
import { useThemeColors } from '../../design-system/tokens/colors';
import { spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { StudyFilter } from '../../domain/models/Word';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useStudySession } from './useStudySession';

export interface StudyScreenProps {
  wordRepository: WordRepository;
  ttsService: TtsService;
  filter: StudyFilter;
  isMeaningFirst: boolean;
  onClose: () => void;
}

export function StudyScreen({
  wordRepository,
  ttsService,
  filter,
  isMeaningFirst,
  onClose,
}: StudyScreenProps) {
  const colors = useThemeColors();
  const {
    loading,
    totalCount,
    currentWord,
    nextWord,
    cardSerial,
    isFlipped,
    flipCard,
    goToNextCard,
    updateCurrentStar,
    speakWord,
    speakExample,
  } = useStudySession({ wordRepository, ttsService, filter });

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
          description="해당 별점에 등록된 단어가 없습니다. 새 단어를 추가하거나 다른 필터를 선택해 보세요."
          actionLabel="홈으로 돌아가기"
          onAction={onClose}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      {/* 상단 바 */}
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

        <Text style={[typography.label, { color: colors.textSecondary }]}>
          {cardSerial}번째 · 총 {totalCount.toLocaleString()}개
        </Text>

        <StarRating value={currentWord.star} onChange={updateCurrentStar} size={24} />
      </View>

      {/* 중앙 2장 겹침 스와이프 카드 덱 */}
      <View style={styles.deckContainer}>
        <SwipeableDeck
          cardKey={`${cardSerial}-${currentWord.id}`}
          onSwipeComplete={goToNextCard}
          currentCard={
            <FlashcardView
              wordText={currentWord.word}
              meaningText={currentWord.meaning}
              exampleEn={currentWord.exampleEn}
              exampleKo={currentWord.exampleKo}
              isMeaningFirst={isMeaningFirst}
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
                isFlipped={false}
                onFlip={() => {}}
                badgeText={`복습 ${nextWord.reviewCount}회`}
                interactive={false}
              />
            ) : null
          }
        />
      </View>

      {/* 하단 보조 컨트롤 */}
      <View style={styles.bottomActions}>
        <Button
          label={isFlipped ? '정답 숨기기' : '뜻 · 예문 보기'}
          variant="outline"
          onPress={flipCard}
          style={styles.flexOne}
        />
        <Button
          label="다음 카드"
          variant="primary"
          onPress={goToNextCard}
          rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.primaryText} />}
          style={styles.flexOne}
        />
      </View>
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
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckContainer: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  flexOne: {
    flex: 1,
  },
});

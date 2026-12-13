import { useCallback, useEffect, useRef, useState } from 'react';
import { StarLevel, StudyFilter, Word } from '../../domain/models/Word';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { WordScheduler } from '../../domain/services/WordScheduler';

export interface UseStudySessionParams {
  wordRepository: WordRepository;
  ttsService: TtsService;
  filter: StudyFilter;
}

export function useStudySession({
  wordRepository,
  ttsService,
  filter,
}: UseStudySessionParams) {
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [nextWord, setNextWord] = useState<Word | null>(null);
  const [cardSerial, setCardSerial] = useState(1);
  const [isFlipped, setIsFlipped] = useState(false);

  const wordsRef = useRef<Word[]>([]);
  const recentIdsRef = useRef<string[]>([]);
  const reviewedInSessionRef = useRef<Set<string>>(new Set());

  const pickPair = useCallback(
    (pool: Word[]) => {
      const first = WordScheduler.pickNextWord(pool, filter, []);
      if (!first) {
        setCurrentWord(null);
        setNextWord(null);
        return;
      }
      recentIdsRef.current = [first.id];
      const second =
        pool.length > 1
          ? WordScheduler.pickNextWord(pool, filter, [first.id])
          : null;
      setCurrentWord(first);
      setNextWord(second);
    },
    [filter]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const fetched = await wordRepository.getByFilter(filter);
        if (!active) return;
        wordsRef.current = fetched;
        setTotalCount(fetched.length);
        reviewedInSessionRef.current = new Set();
        setCardSerial(1);
        setIsFlipped(false);
        pickPair(fetched);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      ttsService.stop();
    };
  }, [wordRepository, ttsService, filter, pickPair]);

  const flipCard = useCallback(() => {
    if (!currentWord) return;

    setIsFlipped((prev) => {
      const nextFlipped = !prev;
      if (nextFlipped && !reviewedInSessionRef.current.has(currentWord.id)) {
        reviewedInSessionRef.current.add(currentWord.id);
        const now = Date.now();
        const nextReviewCount = currentWord.reviewCount + 1;
        const nextReviewAt = WordScheduler.computeNextReviewAt(nextReviewCount, now);

        const updatedWord: Word = {
          ...currentWord,
          reviewCount: nextReviewCount,
          lastReviewedAt: now,
          nextReviewAt,
          updatedAt: now,
        };

        wordsRef.current = wordsRef.current.map((w) =>
          w.id === updatedWord.id ? updatedWord : w
        );
        setCurrentWord(updatedWord);

        void wordRepository.recordReview(
          updatedWord.id,
          nextReviewCount,
          now,
          nextReviewAt
        );
      }
      return nextFlipped;
    });
  }, [currentWord, wordRepository]);

  const goToNextCard = useCallback(() => {
    ttsService.stop();
    setIsFlipped(false);

    const pool = wordsRef.current;
    if (pool.length === 0) {
      setCurrentWord(null);
      setNextWord(null);
      return;
    }

    const promoted = nextWord
      ? pool.find((w) => w.id === nextWord.id) ?? nextWord
      : WordScheduler.pickNextWord(pool, filter, recentIdsRef.current);

    if (!promoted) {
      return;
    }

    const updatedRecent = [...recentIdsRef.current, promoted.id].slice(-3);
    recentIdsRef.current = updatedRecent;

    const upcoming =
      pool.length > 1
        ? WordScheduler.pickNextWord(pool, filter, updatedRecent)
        : null;

    setCurrentWord(promoted);
    setNextWord(upcoming);
    setCardSerial((prev) => prev + 1);
  }, [filter, nextWord, ttsService]);

  const updateCurrentStar = useCallback(
    (star: StarLevel) => {
      if (!currentWord || currentWord.star === star) return;
      const updated: Word = { ...currentWord, star, updatedAt: Date.now() };
      wordsRef.current = wordsRef.current.map((w) => (w.id === updated.id ? updated : w));
      setCurrentWord(updated);
      void wordRepository.updateStar(updated.id, star);
    },
    [currentWord, wordRepository]
  );

  const speakWord = useCallback(() => {
    if (!currentWord) return;
    ttsService.speak(currentWord.word);
  }, [currentWord, ttsService]);

  const speakExample = useCallback(() => {
    if (!currentWord || !currentWord.exampleEn) return;
    ttsService.speak(currentWord.exampleEn);
  }, [currentWord, ttsService]);

  return {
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
  };
}

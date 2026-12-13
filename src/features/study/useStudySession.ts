import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StarLevel, StudyFilter, StudyMode, Word } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { WordScheduler } from '../../domain/services/WordScheduler';

export interface UseStudySessionParams {
  wordRepository: WordRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  mode: StudyMode;
}

interface RequeueEntry {
  wordId: string;
  dueAtSerial: number;
}

export function useStudySession({
  wordRepository,
  ttsService,
  settingsService,
  filter,
  mode,
}: UseStudySessionParams) {
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [nextWord, setNextWord] = useState<Word | null>(null);
  const [cardSerial, setCardSerial] = useState(1);
  const [isFlipped, setIsFlipped] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const wordsRef = useRef<Word[]>([]);
  const recentIdsRef = useRef<string[]>([]);
  const requeueRef = useRef<RequeueEntry[]>([]);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = setTimeout(() => {
      setStatusNotice(null);
    }, 2200);
  }, []);

  const pickUpcomingWord = useCallback(
    (pool: Word[], nextSerial: number, excludeIds: string[]): Word | null => {
      if (pool.length <= 1) return null;

      // 왼쪽 스와이프로 재출제 예약된 단어가 도래했으면 우선 출제
      const dueIdx = requeueRef.current.findIndex(
        (entry) =>
          entry.dueAtSerial <= nextSerial &&
          !excludeIds.includes(entry.wordId)
      );
      if (dueIdx !== -1) {
        const [entry] = requeueRef.current.splice(dueIdx, 1);
        const found = pool.find((w) => w.id === entry.wordId);
        if (found) return found;
      }

      return WordScheduler.pickNextWord(pool, filter, excludeIds);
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
        requeueRef.current = [];
        setCardSerial(1);
        setIsFlipped(false);

        const first = WordScheduler.pickNextWord(fetched, filter, []);
        if (!first) {
          setCurrentWord(null);
          setNextWord(null);
          return;
        }
        recentIdsRef.current = [first.id];
        const second =
          fetched.length > 1
            ? WordScheduler.pickNextWord(fetched, filter, [first.id])
            : null;
        setCurrentWord(first);
        setNextWord(second);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      ttsService.stop();
    };
  }, [wordRepository, ttsService, filter]);

  // Auto-TTS: 일반 모드에서 새 카드 등장 시 자동 발음 재생
  useEffect(() => {
    if (!currentWord || loading) return;
    if (settingsService.getAutoTts() && mode === 'NORMAL') {
      ttsService.speak(currentWord.word);
    }
  }, [currentWord?.id, cardSerial, loading, mode, settingsService, ttsService]);

  const flipCard = useCallback(() => {
    if (!currentWord) return;
    setIsFlipped((prev) => {
      const nextFlipped = !prev;
      // 역방향/Cloze 모드에서 정답 공개 시 Auto-TTS 실행
      if (
        nextFlipped &&
        settingsService.getAutoTts() &&
        (mode === 'MEANING_FIRST' || mode === 'CLOZE')
      ) {
        ttsService.speak(currentWord.word);
      }
      return nextFlipped;
    });
  }, [currentWord, mode, settingsService, ttsService]);

  const handleSwipe = useCallback(
    (direction: 'left' | 'right') => {
      ttsService.stop();
      setIsFlipped(false);

      const pool = wordsRef.current;
      if (pool.length === 0) {
        setCurrentWord(null);
        setNextWord(null);
        return;
      }

      // 현재 카드의 좌/우 스와이프 결과를 망각곡선 + Leech 규칙으로 반영
      if (currentWord) {
        const now = Date.now();
        const evaluation = WordScheduler.evaluateSwipe(currentWord, direction, now);
        const updatedWord: Word = {
          ...currentWord,
          reviewCount: evaluation.reviewCount,
          lapseCount: evaluation.lapseCount,
          lastReviewedAt: evaluation.lastReviewedAt,
          nextReviewAt: evaluation.nextReviewAt,
          star: evaluation.star,
          updatedAt: now,
        };

        wordsRef.current = wordsRef.current.map((w) =>
          w.id === updatedWord.id ? updatedWord : w
        );

        void wordRepository.recordSwipeOutcome(updatedWord.id, {
          reviewCount: evaluation.reviewCount,
          lapseCount: evaluation.lapseCount,
          lastReviewedAt: evaluation.lastReviewedAt,
          nextReviewAt: evaluation.nextReviewAt,
          star: evaluation.star,
        });

        if (direction === 'left') {
          // 5~8장 뒤에 세션 내 재출제 예약
          const offset = 5 + Math.floor(Math.random() * 4);
          requeueRef.current = requeueRef.current.filter(
            (e) => e.wordId !== updatedWord.id
          );
          requeueRef.current.push({
            wordId: updatedWord.id,
            dueAtSerial: cardSerial + offset,
          });
          if (evaluation.promotedToLeech) {
            showNotice(`"${updatedWord.word}" 3회 오답 → ★3 집중 복습으로 승급!`);
          }
        }
      }

      const nextSerial = cardSerial + 1;
      const latestPool = wordsRef.current;

      const promoted = nextWord
        ? latestPool.find((w) => w.id === nextWord.id) ?? nextWord
        : WordScheduler.pickNextWord(latestPool, filter, recentIdsRef.current);

      if (!promoted) {
        return;
      }

      const updatedRecent = [...recentIdsRef.current, promoted.id].slice(-3);
      recentIdsRef.current = updatedRecent;

      const upcoming = pickUpcomingWord(latestPool, nextSerial + 1, updatedRecent);

      setCurrentWord(promoted);
      setNextWord(upcoming);
      setCardSerial(nextSerial);
    },
    [
      cardSerial,
      currentWord,
      filter,
      nextWord,
      pickUpcomingWord,
      showNotice,
      ttsService,
      wordRepository,
    ]
  );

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

  const currentCloze = useMemo(() => {
    if (mode !== 'CLOZE' || !currentWord) return null;
    const { masked, didMask } = WordScheduler.maskWordInExample(
      currentWord.exampleEn,
      currentWord.word
    );
    return didMask ? masked : null;
  }, [mode, currentWord]);

  const nextCloze = useMemo(() => {
    if (mode !== 'CLOZE' || !nextWord) return null;
    const { masked, didMask } = WordScheduler.maskWordInExample(
      nextWord.exampleEn,
      nextWord.word
    );
    return didMask ? masked : null;
  }, [mode, nextWord]);

  return {
    loading,
    totalCount,
    currentWord,
    nextWord,
    currentCloze,
    nextCloze,
    cardSerial,
    isFlipped,
    statusNotice,
    flipCard,
    handleSwipe,
    updateCurrentStar,
    speakWord,
    speakExample,
  };
}

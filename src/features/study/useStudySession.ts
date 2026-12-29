import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReviewScope,
  SessionHistoryItem,
  StarLevel,
  StudyFilter,
  StudyMode,
  StudyOrder,
  Word,
} from '../../domain/models/Word';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import {
  ArticleWordContext,
  extractArticleWordsWithContext,
} from '../../domain/services/WordMatcher';
import { WordScheduler } from '../../domain/services/WordScheduler';

export interface UseStudySessionParams {
  wordRepository: WordRepository;
  articleRepository?: ArticleRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  filter: StudyFilter;
  mode: StudyMode;
  order: StudyOrder;
  folderId?: string;
  articleId?: string;
  reviewScope?: ReviewScope;
  initialWordId?: string;
}

interface RequeueEntry {
  wordId: string;
  dueAtSerial: number;
}

export function useStudySession({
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
}: UseStudySessionParams) {
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [nextWord, setNextWord] = useState<Word | null>(null);
  const [cardSerial, setCardSerial] = useState(1);
  const [isFlipped, setIsFlipped] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [sessionHistory, setSessionHistory] = useState<SessionHistoryItem[]>([]);

  const wordsRef = useRef<Word[]>([]);
  const articleContextMapRef = useRef<Record<string, ArticleWordContext>>({});
  const recentIdsRef = useRef<string[]>([]);
  const requeueRef = useRef<RequeueEntry[]>([]);
  const latestCursorRef = useRef(0);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRevealTtsSerialRef = useRef<number>(0);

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

      if (order === 'LATEST' || reviewScope) {
        const nextIdx = latestCursorRef.current % pool.length;
        latestCursorRef.current += 1;
        const candidate = pool[nextIdx];
        if (candidate && !excludeIds.includes(candidate.id)) {
          return candidate;
        }
        const fallbackIdx = latestCursorRef.current % pool.length;
        latestCursorRef.current += 1;
        return pool[fallbackIdx] ?? null;
      }

      return WordScheduler.pickNextWord(pool, filter, excludeIds);
    },
    [filter, order, reviewScope]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        let fetched: Word[];
        let nextContextMap: Record<string, ArticleWordContext> = {};
        if (reviewScope) {
          const allWords = await wordRepository.getAll();
          if (reviewScope === 'RECENT_60_30') {
            const resolved = WordScheduler.resolveDailyRecentPool(
              allWords,
              settingsService.getDailyRecentPool(),
              Date.now()
            );
            if (resolved.didRefresh && resolved.snapshot.wordIds.length > 0) {
              settingsService.setDailyRecentPool(resolved.snapshot);
            }
            fetched = WordScheduler.buildDailyRecent30Queue(resolved.words);
          } else {
            fetched = WordScheduler.buildReviewQueue(allWords, reviewScope);
          }
        } else if (articleId && articleRepository) {
          const article = articleRepository.getById(articleId);
          if (article) {
            const allWords = await wordRepository.getAll();
            const extracted = extractArticleWordsWithContext(article, allWords);
            fetched = extracted.words;
            nextContextMap = extracted.contextByWordId;
          } else {
            fetched = [];
          }
        } else {
          fetched = await wordRepository.getByFilter(filter, folderId);
        }
        if (!active) return;
        articleContextMapRef.current = nextContextMap;

        const orderedPool = reviewScope
          ? fetched
          : order === 'LATEST'
          ? [...fetched].sort((a, b) => b.createdAt - a.createdAt)
          : fetched;

        wordsRef.current = orderedPool;
        setTotalCount(orderedPool.length);
        requeueRef.current = [];
        setSessionHistory([]);
        setCardSerial(1);
        setIsFlipped(false);
        latestCursorRef.current = 0;

        if (orderedPool.length === 0) {
          setCurrentWord(null);
          setNextWord(null);
          return;
        }

        let first: Word | null = null;
        let second: Word | null = null;
        const matchedInitial = initialWordId
          ? orderedPool.find((w) => w.id === initialWordId) ?? null
          : null;

        if (order === 'LATEST' || reviewScope) {
          first = matchedInitial ?? orderedPool[0];
          const remaining = orderedPool.filter((w) => w.id !== first?.id);
          latestCursorRef.current = 1;
          if (remaining.length > 0) {
            second = remaining[0];
            latestCursorRef.current = 2;
          }
        } else {
          first = matchedInitial ?? WordScheduler.pickNextWord(orderedPool, filter, []);
          if (first && orderedPool.length > 1) {
            second = WordScheduler.pickNextWord(orderedPool, filter, [first.id]);
          }
        }

        recentIdsRef.current = first ? [first.id] : [];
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
  }, [wordRepository, articleRepository, ttsService, settingsService, filter, order, folderId, articleId, reviewScope, initialWordId]);

  // Auto-TTS: 일반 모드에서 새 카드 등장 시 자동 발음 재생
  useEffect(() => {
    if (!currentWord || loading) return;
    if (settingsService.getAutoTts() && mode === 'NORMAL') {
      ttsService.speak(currentWord.word);
    }
  }, [currentWord?.id, cardSerial, loading, mode, settingsService, ttsService]);

  const setRevealed = useCallback(
    (revealed: boolean) => {
      if (!currentWord) return;
      setIsFlipped(revealed);
      if (
        revealed &&
        lastRevealTtsSerialRef.current !== cardSerial &&
        settingsService.getAutoTts() &&
        (mode === 'MEANING_FIRST' || mode === 'CLOZE')
      ) {
        lastRevealTtsSerialRef.current = cardSerial;
        ttsService.speak(currentWord.word);
      }
    },
    [cardSerial, currentWord, mode, settingsService, ttsService]
  );

  const flipCard = useCallback(() => {
    setRevealed(!isFlipped);
  }, [isFlipped, setRevealed]);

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
          fsrsStability: evaluation.fsrsStability,
          fsrsDifficulty: evaluation.fsrsDifficulty,
          fsrsState: evaluation.fsrsState,
          fsrsScheduledDays: evaluation.fsrsScheduledDays,
          updatedAt: now,
        };

        wordsRef.current = wordsRef.current.map((w) =>
          w.id === updatedWord.id ? updatedWord : w
        );

        // 세션 학습 기록에 최신 결과 반영 (동일 단어는 최상단으로 갱신)
        setSessionHistory((prev) => {
          const filtered = prev.filter((item) => item.wordId !== updatedWord.id);
          return [
            {
              wordId: updatedWord.id,
              word: updatedWord.word,
              meaning: updatedWord.meaning,
              star: updatedWord.star,
              outcome: direction,
              reviewedAt: now,
            },
            ...filtered,
          ];
        });

        void wordRepository.recordSwipeOutcome(updatedWord.id, {
          reviewCount: evaluation.reviewCount,
          lapseCount: evaluation.lapseCount,
          lastReviewedAt: evaluation.lastReviewedAt,
          nextReviewAt: evaluation.nextReviewAt,
          star: evaluation.star,
          fsrsStability: evaluation.fsrsStability,
          fsrsDifficulty: evaluation.fsrsDifficulty,
          fsrsState: evaluation.fsrsState,
          fsrsScheduledDays: evaluation.fsrsScheduledDays,
        });

        if (direction === 'left') {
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
        : pickUpcomingWord(latestPool, nextSerial, recentIdsRef.current);

      if (!promoted) {
        return;
      }

      const updatedRecent = [...recentIdsRef.current, promoted.id].slice(-15);
      recentIdsRef.current = updatedRecent;

      const upcoming = pickUpcomingWord(latestPool, nextSerial + 1, updatedRecent);

      setCurrentWord(promoted);
      setNextWord(upcoming);
      setCardSerial(nextSerial);
    },
    [
      cardSerial,
      currentWord,
      nextWord,
      pickUpcomingWord,
      showNotice,
      ttsService,
      wordRepository,
    ]
  );

  const jumpToWord = useCallback(
    (wordId: string) => {
      const target = wordsRef.current.find((w) => w.id === wordId);
      if (!target) return;

      ttsService.stop();
      setIsFlipped(false);

      const nextSerial = cardSerial + 1;
      const updatedRecent = [...recentIdsRef.current, target.id].slice(-15);
      recentIdsRef.current = updatedRecent;

      const upcoming = pickUpcomingWord(wordsRef.current, nextSerial + 1, updatedRecent);
      setCurrentWord(target);
      setNextWord(upcoming);
      setCardSerial(nextSerial);
    },
    [cardSerial, pickUpcomingWord, ttsService]
  );

  const updateCurrentStar = useCallback(
    (star: StarLevel) => {
      if (!currentWord || currentWord.star === star) return;
      const updated: Word = { ...currentWord, star, updatedAt: Date.now() };
      wordsRef.current = wordsRef.current.map((w) => (w.id === updated.id ? updated : w));
      setCurrentWord(updated);
      setSessionHistory((prev) =>
        prev.map((item) => (item.wordId === updated.id ? { ...item, star } : item))
      );
      void wordRepository.updateStar(updated.id, star);
    },
    [currentWord, wordRepository]
  );

  const deleteCurrentWord = useCallback(async () => {
    if (!currentWord) return;
    const targetId = currentWord.id;
    const targetText = currentWord.word;

    ttsService.stop();
    setIsFlipped(false);

    const remainingPool = wordsRef.current.filter((w) => w.id !== targetId);
    wordsRef.current = remainingPool;
    requeueRef.current = requeueRef.current.filter((e) => e.wordId !== targetId);
    recentIdsRef.current = recentIdsRef.current.filter((id) => id !== targetId);
    setTotalCount(remainingPool.length);
    setSessionHistory((prev) => prev.filter((item) => item.wordId !== targetId));

    await wordRepository.delete(targetId);

    if (remainingPool.length === 0) {
      setCurrentWord(null);
      setNextWord(null);
      return;
    }

    const promoted =
      nextWord && remainingPool.some((w) => w.id === nextWord.id)
        ? remainingPool.find((w) => w.id === nextWord.id) ?? null
        : pickUpcomingWord(remainingPool, cardSerial, recentIdsRef.current);

    if (!promoted) {
      setCurrentWord(null);
      setNextWord(null);
      return;
    }

    const updatedRecent = [...recentIdsRef.current, promoted.id].slice(-15);
    recentIdsRef.current = updatedRecent;
    const upcoming = pickUpcomingWord(remainingPool, cardSerial + 1, updatedRecent);

    setCurrentWord(promoted);
    setNextWord(upcoming);
    showNotice(`"${targetText}" 단어를 삭제했습니다.`);
  }, [cardSerial, currentWord, nextWord, pickUpcomingWord, showNotice, ttsService, wordRepository]);

  const speakWord = useCallback(() => {
    if (!currentWord) return;
    ttsService.speak(currentWord.word);
  }, [currentWord, ttsService]);

  const currentArticleContext = currentWord
    ? articleContextMapRef.current[currentWord.id] ?? null
    : null;
  const nextArticleContext = nextWord
    ? articleContextMapRef.current[nextWord.id] ?? null
    : null;

  const speakExample = useCallback(() => {
    const text = currentArticleContext?.sentenceEn || currentWord?.exampleEn;
    if (!text) return;
    ttsService.speak(text);
  }, [currentArticleContext?.sentenceEn, currentWord, ttsService]);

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
    currentArticleContext,
    nextArticleContext,
    currentCloze,
    nextCloze,
    cardSerial,
    isFlipped,
    statusNotice,
    sessionHistory,
    flipCard,
    setRevealed,
    handleSwipe,
    jumpToWord,
    updateCurrentStar,
    deleteCurrentWord,
    speakWord,
    speakExample,
  };
}

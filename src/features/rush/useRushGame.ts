import { useCallback, useEffect, useRef, useState } from 'react';
import { StudyFilter, Word } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import {
  calculateRoundScore,
  generateRushQuestion,
  getRushTier,
  INITIAL_LIVES,
  RushQuestion,
  WRONG_FEEDBACK_MS,
} from '../../domain/services/RushGameEngine';

export type RushPhase = 'PLAYING' | 'FEEDBACK' | 'GAME_OVER';

export interface RushFeedback {
  correct: boolean;
  reason: 'correct' | 'wrong' | 'timeout';
  wasTrue: boolean;
  word: string;
  actualMeaning: string;
  deltaScore: number;
}

export interface RushHitEvent {
  id: number;
  deltaScore: number;
  combo: number;
  tierLabel: string;
  isFever: boolean;
  tierUp: boolean;
}

export interface FakeMatchToast {
  id: number;
  word: string;
  actualMeaning: string;
}

export interface UseRushGameParams {
  wordRepository: WordRepository;
  settingsService: SettingsService;
  filter: StudyFilter;
  folderId?: string;
}

export function useRushGame({
  wordRepository,
  settingsService,
  filter,
  folderId,
}: UseRushGameParams) {
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<RushPhase>('PLAYING');
  const [fluencyOnly, setFluencyOnly] = useState(false);
  const [reviewedPoolCount, setReviewedPoolCount] = useState(0);
  const [fluencyNotice, setFluencyNotice] = useState<string | null>(null);
  const [round, setRound] = useState(1);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => settingsService.getBestRushScore());
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [totalReactionMs, setTotalReactionMs] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<RushQuestion | null>(null);
  const [limitMs, setLimitMs] = useState(getRushTier(0).limitMs);
  const [remainingMs, setRemainingMs] = useState(getRushTier(0).limitMs);
  const [feedback, setFeedback] = useState<RushFeedback | null>(null);
  const [hitEvent, setHitEvent] = useState<RushHitEvent | null>(null);
  const [fakeToast, setFakeToast] = useState<FakeMatchToast | null>(null);
  const [missedWords, setMissedWords] = useState<Word[]>([]);
  const [promotedIds, setPromotedIds] = useState<Set<string>>(() => new Set());

  const allTargetPoolRef = useRef<Word[]>([]);
  const activePoolRef = useRef<Word[]>([]);
  const decoyPoolRef = useRef<Word[]>([]);
  const recentIdsRef = useRef<string[]>([]);
  const recentOutcomesRef = useRef<boolean[]>([]);
  const roundStartRef = useRef<number>(Date.now());
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingGameOverRef = useRef<boolean>(false);
  const scoreRef = useRef<number>(0);
  const hitSerialRef = useRef<number>(0);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const spawnNextRound = useCallback((nextRoundNum: number, nextCombo: number) => {
    const q = generateRushQuestion(
      activePoolRef.current,
      decoyPoolRef.current,
      recentIdsRef.current,
      recentOutcomesRef.current,
      nextRoundNum
    );
    if (!q) {
      setCurrentQuestion(null);
      return;
    }
    recentIdsRef.current = [...recentIdsRef.current.slice(-15), q.word.id];
    recentOutcomesRef.current = [...recentOutcomesRef.current.slice(-5), q.isTrue];

    const tier = getRushTier(nextCombo);
    roundStartRef.current = Date.now();
    setRound(nextRoundNum);
    setLimitMs(tier.limitMs);
    setRemainingMs(tier.limitMs);
    setCurrentQuestion(q);
    setFeedback(null);
    setPhase('PLAYING');
  }, []);

  const finalizeGameOver = useCallback(() => {
    clearFeedbackTimer();
    clearToastTimer();
    setFakeToast(null);
    const finalScore = scoreRef.current;
    const prevBest = settingsService.getBestRushScore();
    if (finalScore > prevBest) {
      settingsService.setBestRushScore(finalScore);
      setBestScore(finalScore);
      setIsNewRecord(true);
    } else {
      setBestScore(prevBest);
      setIsNewRecord(false);
    }
    setFeedback(null);
    setPhase('GAME_OVER');
  }, [clearFeedbackTimer, clearToastTimer, settingsService]);

  const startFreshGame = useCallback(
    (useFluencyOnly: boolean) => {
      clearFeedbackTimer();
      clearToastTimer();
      recentIdsRef.current = [];
      recentOutcomesRef.current = [];
      pendingGameOverRef.current = false;
      scoreRef.current = 0;

      const fullPool = allTargetPoolRef.current;
      const reviewed = fullPool.filter((w) => w.reviewCount >= 1 || w.fsrsState !== 0);

      if (useFluencyOnly && reviewed.length >= 4) {
        activePoolRef.current = reviewed;
        setFluencyNotice(null);
      } else {
        activePoolRef.current = fullPool;
        if (useFluencyOnly && reviewed.length < 4) {
          setFluencyOnly(false);
          setFluencyNotice('복습한 단어가 4개 미만이라 전체 단어로 진행합니다');
        } else {
          setFluencyNotice(null);
        }
      }

      setLives(INITIAL_LIVES);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setCorrectCount(0);
      setTotalAnswered(0);
      setTotalReactionMs(0);
      setIsNewRecord(false);
      setHitEvent(null);
      setFakeToast(null);
      setMissedWords([]);
      setPromotedIds(new Set());
      spawnNextRound(1, 0);
    },
    [clearFeedbackTimer, clearToastTimer, spawnNextRound]
  );

  // 초기 풀 로드
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [targetPool, allWords] = await Promise.all([
          folderId
            ? wordRepository.getByFilter('ALL_RANDOM', folderId)
            : wordRepository.getByFilter(filter),
          wordRepository.getAll(),
        ]);
        if (!active) return;
        allTargetPoolRef.current = targetPool;
        decoyPoolRef.current = allWords;
        setReviewedPoolCount(
          targetPool.filter((w) => w.reviewCount >= 1 || w.fsrsState !== 0).length
        );
        if (targetPool.length >= 2) {
          startFreshGame(false);
        } else {
          setCurrentQuestion(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      clearFeedbackTimer();
      clearToastTimer();
    };
  }, [wordRepository, filter, folderId, startFreshGame, clearFeedbackTimer, clearToastTimer]);

  const toggleFluencyMode = useCallback(
    (nextFluency: boolean) => {
      setFluencyOnly(nextFluency);
      startFreshGame(nextFluency);
    },
    [startFreshGame]
  );

  const handleMiss = useCallback(
    (reason: 'wrong' | 'timeout') => {
      if (phase !== 'PLAYING' || !currentQuestion) return;

      clearToastTimer();
      setFakeToast(null);

      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      setCombo(0);
      setTotalAnswered((prev) => prev + 1);
      setMissedWords((prev) =>
        prev.some((w) => w.id === currentQuestion.word.id)
          ? prev
          : [currentQuestion.word, ...prev]
      );

      setFeedback({
        correct: false,
        reason,
        wasTrue: currentQuestion.isTrue,
        word: currentQuestion.word.word,
        actualMeaning: currentQuestion.actualMeaning,
        deltaScore: 0,
      });
      setPhase('FEEDBACK');

      pendingGameOverRef.current = nextLives <= 0;
      clearFeedbackTimer();
      feedbackTimerRef.current = setTimeout(() => {
        if (pendingGameOverRef.current) {
          finalizeGameOver();
        } else {
          spawnNextRound(round + 1, 0);
        }
      }, WRONG_FEEDBACK_MS);
    },
    [
      clearFeedbackTimer,
      clearToastTimer,
      currentQuestion,
      finalizeGameOver,
      lives,
      phase,
      round,
      spawnNextRound,
    ]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || !currentQuestion) {
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Date.now() - roundStartRef.current;
      const nextRem = Math.max(0, limitMs - elapsed);
      setRemainingMs(nextRem);
      if (nextRem <= 0) {
        clearInterval(interval);
        handleMiss('timeout');
      }
    }, 50);

    return () => clearInterval(interval);
  }, [phase, currentQuestion, limitMs, handleMiss]);

  const submitAnswer = useCallback(
    (choice: boolean) => {
      if (phase !== 'PLAYING' || !currentQuestion) return;

      const elapsed = Math.max(0, Date.now() - roundStartRef.current);
      const rem = Math.max(0, limitMs - elapsed);

      if (choice === currentQuestion.isTrue) {
        const prevTier = getRushTier(combo);
        const nextCombo = combo + 1;
        const nextTier = getRushTier(nextCombo);
        const delta = calculateRoundScore(nextCombo, rem, limitMs);
        const nextScore = scoreRef.current + delta;
        scoreRef.current = nextScore;

        hitSerialRef.current += 1;
        setScore(nextScore);
        setCombo(nextCombo);
        setMaxCombo((prev) => Math.max(prev, nextCombo));
        setCorrectCount((prev) => prev + 1);
        setTotalAnswered((prev) => prev + 1);
        setTotalReactionMs((prev) => prev + elapsed);
        setHitEvent({
          id: hitSerialRef.current,
          deltaScore: delta,
          combo: nextCombo,
          tierLabel: nextTier.label,
          isFever: nextTier.isFever,
          tierUp: nextTier.multiplier > prevTier.multiplier,
        });

        // FAKE 적중 시 원래 뜻 논블로킹 리마인드 토스트
        if (!currentQuestion.isTrue) {
          clearToastTimer();
          setFakeToast({
            id: hitSerialRef.current,
            word: currentQuestion.word.word,
            actualMeaning: currentQuestion.actualMeaning,
          });
          toastTimerRef.current = setTimeout(() => {
            setFakeToast(null);
          }, 2200);
        }

        spawnNextRound(round + 1, nextCombo);
      } else {
        handleMiss('wrong');
      }
    },
    [
      clearToastTimer,
      combo,
      currentQuestion,
      handleMiss,
      limitMs,
      phase,
      round,
      spawnNextRound,
    ]
  );

  const skipFeedback = useCallback(() => {
    if (phase !== 'FEEDBACK') return;
    clearFeedbackTimer();
    if (pendingGameOverRef.current) {
      finalizeGameOver();
    } else {
      spawnNextRound(round + 1, 0);
    }
  }, [clearFeedbackTimer, finalizeGameOver, phase, round, spawnNextRound]);

  const promoteWordToStar3 = useCallback(
    async (wordId: string) => {
      await wordRepository.updateStar(wordId, 3);
      setPromotedIds((prev) => new Set(prev).add(wordId));
      setMissedWords((prev) =>
        prev.map((w) => (w.id === wordId ? { ...w, star: 3 } : w))
      );
    },
    [wordRepository]
  );

  const promoteAllMissedToStar3 = useCallback(async () => {
    const targets = missedWords.filter((w) => w.star !== 3 && !promotedIds.has(w.id));
    await Promise.all(targets.map((w) => wordRepository.updateStar(w.id, 3)));
    setPromotedIds((prev) => {
      const next = new Set(prev);
      for (const t of targets) next.add(t.id);
      return next;
    });
    setMissedWords((prev) => prev.map((w) => ({ ...w, star: 3 })));
  }, [missedWords, promotedIds, wordRepository]);

  const tier = getRushTier(combo);
  const avgReactionMs = correctCount > 0 ? Math.round(totalReactionMs / correctCount) : 0;

  return {
    loading,
    phase,
    fluencyOnly,
    reviewedPoolCount,
    fluencyNotice,
    round,
    lives,
    score,
    bestScore,
    isNewRecord,
    combo,
    maxCombo,
    correctCount,
    totalAnswered,
    avgReactionMs,
    tier,
    currentQuestion,
    limitMs,
    remainingMs,
    feedback,
    hitEvent,
    fakeToast,
    missedWords,
    promotedIds,
    submitAnswer,
    skipFeedback,
    toggleFluencyMode,
    restart: () => startFreshGame(fluencyOnly),
    promoteWordToStar3,
    promoteAllMissedToStar3,
  };
}

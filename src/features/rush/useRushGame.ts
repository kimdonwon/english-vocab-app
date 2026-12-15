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
  word: string;
  actualMeaning: string;
  deltaScore: number;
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
  const [round, setRound] = useState(1);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => settingsService.getBestRushScore());
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<RushQuestion | null>(null);
  const [limitMs, setLimitMs] = useState(getRushTier(0).limitMs);
  const [remainingMs, setRemainingMs] = useState(getRushTier(0).limitMs);
  const [feedback, setFeedback] = useState<RushFeedback | null>(null);
  const [missedWords, setMissedWords] = useState<Word[]>([]);
  const [promotedIds, setPromotedIds] = useState<Set<string>>(() => new Set());

  const poolRef = useRef<Word[]>([]);
  const decoyPoolRef = useRef<Word[]>([]);
  const recentIdsRef = useRef<string[]>([]);
  const recentOutcomesRef = useRef<boolean[]>([]);
  const roundStartRef = useRef<number>(Date.now());
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingGameOverRef = useRef<boolean>(false);
  const scoreRef = useRef<number>(0);

  const clearFeedbackTimer = useCallback(() => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  }, []);

  const spawnNextRound = useCallback((nextRoundNum: number, nextCombo: number) => {
    const q = generateRushQuestion(
      poolRef.current,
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
  }, [clearFeedbackTimer, settingsService]);

  const startFreshGame = useCallback(() => {
    clearFeedbackTimer();
    recentIdsRef.current = [];
    recentOutcomesRef.current = [];
    pendingGameOverRef.current = false;
    scoreRef.current = 0;

    setLives(INITIAL_LIVES);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setTotalAnswered(0);
    setIsNewRecord(false);
    setMissedWords([]);
    setPromotedIds(new Set());
    spawnNextRound(1, 0);
  }, [clearFeedbackTimer, spawnNextRound]);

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
        poolRef.current = targetPool;
        decoyPoolRef.current = allWords;
        if (targetPool.length >= 2) {
          startFreshGame();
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
    };
  }, [wordRepository, filter, folderId, startFreshGame, clearFeedbackTimer]);

  const handleMiss = useCallback(
    (reason: 'wrong' | 'timeout') => {
      if (phase !== 'PLAYING' || !currentQuestion) return;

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
      currentQuestion,
      finalizeGameOver,
      lives,
      phase,
      round,
      spawnNextRound,
    ]
  );

  // 50ms 정밀 카운트다운 타이머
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

      const elapsed = Date.now() - roundStartRef.current;
      const rem = Math.max(0, limitMs - elapsed);

      if (choice === currentQuestion.isTrue) {
        const nextCombo = combo + 1;
        const delta = calculateRoundScore(nextCombo, rem, limitMs);
        const nextScore = scoreRef.current + delta;
        scoreRef.current = nextScore;

        setScore(nextScore);
        setCombo(nextCombo);
        setMaxCombo((prev) => Math.max(prev, nextCombo));
        setCorrectCount((prev) => prev + 1);
        setTotalAnswered((prev) => prev + 1);
        setFeedback({
          correct: true,
          reason: 'correct',
          word: currentQuestion.word.word,
          actualMeaning: currentQuestion.actualMeaning,
          deltaScore: delta,
        });

        spawnNextRound(round + 1, nextCombo);
      } else {
        handleMiss('wrong');
      }
    },
    [combo, currentQuestion, handleMiss, limitMs, phase, round, spawnNextRound]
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

  return {
    loading,
    phase,
    round,
    lives,
    score,
    bestScore,
    isNewRecord,
    combo,
    maxCombo,
    correctCount,
    totalAnswered,
    tier,
    currentQuestion,
    limitMs,
    remainingMs,
    feedback,
    missedWords,
    promotedIds,
    submitAnswer,
    skipFeedback,
    restart: startFreshGame,
    promoteWordToStar3,
    promoteAllMissedToStar3,
  };
}

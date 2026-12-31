import { useCallback, useEffect, useRef, useState } from 'react';
import { StudyFilter, Word } from '../../domain/models/Word';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { extractMatchedWordsFromArticle } from '../../domain/services/WordMatcher';
import { WordScheduler } from '../../domain/services/WordScheduler';
import {
  calculateRoundScore,
  ChoiceSide,
  generateRushQuestion,
  getRoundTimeLimitMs,
  getRushTier,
  INITIAL_LIVES,
  RushQuestion,
  SPEED_SHIFT_SCORE,
} from '../../domain/services/RushGameEngine';

export type RushPhase = 'PLAYING' | 'FEEDBACK' | 'GAME_OVER';

export interface RushFeedback {
  correct: boolean;
  reason: 'wrong' | 'timeout';
  word: string;
  actualMeaning: string;
  chosenMeaning?: string;
  decoyWord: string;
}

export interface RushHitEvent {
  id: number;
  deltaScore: number;
  combo: number;
  tierLabel: string;
  isFever: boolean;
  tierUp: boolean;
  speedShift?: boolean;
  isReverse?: boolean;
}

export interface UseRushGameParams {
  wordRepository: WordRepository;
  articleRepository?: ArticleRepository;
  settingsService: SettingsService;
  filter: StudyFilter;
  folderId?: string;
  articleId?: string;
}

export function useRushGame({
  wordRepository,
  articleRepository,
  settingsService,
  filter,
  folderId,
  articleId,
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
  const [roundStartAt, setRoundStartAt] = useState<number>(() => Date.now());
  const [isDangerTime, setIsDangerTime] = useState(false);
  const [feedback, setFeedback] = useState<RushFeedback | null>(null);
  const [hitEvent, setHitEvent] = useState<RushHitEvent | null>(null);
  const [missedWords, setMissedWords] = useState<Word[]>([]);
  const [promotedIds, setPromotedIds] = useState<Set<string>>(() => new Set());

  const allTargetPoolRef = useRef<Word[]>([]);
  const activePoolRef = useRef<Word[]>([]);
  const decoyPoolRef = useRef<Word[]>([]);
  const recentIdsRef = useRef<string[]>([]);
  const recentSidesRef = useRef<ChoiceSide[]>([]);
  const roundStartRef = useRef<number>(Date.now());
  const pendingGameOverRef = useRef<boolean>(false);
  const scoreRef = useRef<number>(0);
  const hitSerialRef = useRef<number>(0);

  const spawnNextRound = useCallback((nextRoundNum: number, nextCombo: number) => {
    const q = generateRushQuestion(
      activePoolRef.current,
      decoyPoolRef.current,
      recentIdsRef.current,
      recentSidesRef.current,
      nextRoundNum
    );
    if (!q) {
      setCurrentQuestion(null);
      return;
    }
    recentIdsRef.current = [...recentIdsRef.current.slice(-15), q.word.id];
    recentSidesRef.current = [...recentSidesRef.current.slice(-5), q.correctSide];

    const nextLimitMs = getRoundTimeLimitMs(scoreRef.current);
    const startedAt = Date.now();
    roundStartRef.current = startedAt;
    setRound(nextRoundNum);
    setLimitMs(nextLimitMs);
    setRoundStartAt(startedAt);
    setIsDangerTime(false);
    setCurrentQuestion(q);
    setFeedback(null);
    setPhase('PLAYING');
  }, []);

  const finalizeGameOver = useCallback(() => {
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
  }, [settingsService]);

  const startFreshGame = useCallback(
    (useFluencyOnly: boolean) => {
      recentIdsRef.current = [];
      recentSidesRef.current = [];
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
      setMissedWords([]);
      setPromotedIds(new Set());
      spawnNextRound(1, 0);
    },
    [spawnNextRound]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const allWords = await wordRepository.getAll();
        let targetPool: Word[];
        if (articleId && articleRepository) {
          const article = articleRepository.getById(articleId);
          targetPool = article ? extractMatchedWordsFromArticle(article, allWords) : [];
        } else if (folderId) {
          targetPool = await wordRepository.getByFilter('ALL_RANDOM', folderId);
        } else {
          targetPool = await wordRepository.getByFilter(filter);
        }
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
    };
  }, [wordRepository, articleRepository, filter, folderId, articleId, startFreshGame]);

  const toggleFluencyMode = useCallback(
    (nextFluency: boolean) => {
      setFluencyOnly(nextFluency);
      startFreshGame(nextFluency);
    },
    [startFreshGame]
  );

  const recordRushOutcome = useCallback(
    (targetWord: Word, direction: 'left' | 'right') => {
      const now = Date.now();
      const evaluation = WordScheduler.evaluateSwipe(targetWord, direction, now);
      const updatedWord: Word = {
        ...targetWord,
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

      const patchList = (list: Word[]) =>
        list.map((w) => (w.id === updatedWord.id ? updatedWord : w));

      allTargetPoolRef.current = patchList(allTargetPoolRef.current);
      activePoolRef.current = patchList(activePoolRef.current);
      decoyPoolRef.current = patchList(decoyPoolRef.current);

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

      return updatedWord;
    },
    [wordRepository]
  );

  const handleMiss = useCallback(
    (reason: 'wrong' | 'timeout', chosenSide?: ChoiceSide) => {
      if (phase !== 'PLAYING' || !currentQuestion) return;

      const updatedWord = recordRushOutcome(currentQuestion.word, 'left');
      const nextLives = Math.max(0, lives - 1);
      setLives(nextLives);
      setCombo(0);
      setTotalAnswered((prev) => prev + 1);
      setMissedWords((prev) =>
        prev.some((w) => w.id === updatedWord.id)
          ? prev.map((w) => (w.id === updatedWord.id ? updatedWord : w))
          : [updatedWord, ...prev]
      );

      const chosenMeaning =
        chosenSide === 'left'
          ? currentQuestion.leftMeaning
          : chosenSide === 'right'
          ? currentQuestion.rightMeaning
          : undefined;

      setFeedback({
        correct: false,
        reason,
        word: currentQuestion.word.word,
        actualMeaning: currentQuestion.actualMeaning,
        chosenMeaning,
        decoyWord: currentQuestion.decoyWord,
      });
      setPhase('FEEDBACK');

      pendingGameOverRef.current = nextLives <= 0;
    },
    [currentQuestion, lives, phase, recordRushOutcome]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || !currentQuestion) {
      return;
    }

    const elapsed = Math.max(0, Date.now() - roundStartRef.current);
    const remaining = Math.max(0, limitMs - elapsed);
    const dangerDelay = Math.max(0, Math.round(limitMs * 0.68) - elapsed);

    const dangerTimer = setTimeout(() => {
      setIsDangerTime(true);
    }, dangerDelay);

    const timeoutTimer = setTimeout(() => {
      handleMiss('timeout');
    }, remaining);

    return () => {
      clearTimeout(dangerTimer);
      clearTimeout(timeoutTimer);
    };
  }, [phase, currentQuestion, limitMs, roundStartAt, handleMiss]);

  const submitAnswer = useCallback(
    (chosenSide: ChoiceSide) => {
      if (phase !== 'PLAYING' || !currentQuestion) return;

      const elapsed = Math.max(0, Date.now() - roundStartRef.current);
      const rem = Math.max(0, limitMs - elapsed);

      if (chosenSide === currentQuestion.correctSide) {
        recordRushOutcome(currentQuestion.word, 'right');
        const prevTier = getRushTier(combo);
        const nextCombo = combo + 1;
        const nextTier = getRushTier(nextCombo);
        const isReverse = currentQuestion.mode === 'REVERSE';
        const prevScore = scoreRef.current;
        const delta = calculateRoundScore(nextCombo, rem, limitMs, isReverse);
        const nextScore = prevScore + delta;
        scoreRef.current = nextScore;
        const crossedSpeedShift =
          prevScore < SPEED_SHIFT_SCORE && nextScore >= SPEED_SHIFT_SCORE;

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
          speedShift: crossedSpeedShift,
          isReverse,
        });

        spawnNextRound(round + 1, nextCombo);
      } else {
        handleMiss('wrong', chosenSide);
      }
    },
    [combo, currentQuestion, handleMiss, limitMs, phase, recordRushOutcome, round, spawnNextRound]
  );

  const skipFeedback = useCallback(() => {
    if (phase !== 'FEEDBACK') return;
    if (pendingGameOverRef.current) {
      finalizeGameOver();
    } else {
      spawnNextRound(round + 1, 0);
    }
  }, [finalizeGameOver, phase, round, spawnNextRound]);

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
    roundStartAt,
    isDangerTime,
    feedback,
    hitEvent,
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

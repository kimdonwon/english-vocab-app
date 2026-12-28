import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  DailyProgress,
  FolderWithCount,
  StudyFilter,
  StudyMode,
  StudyOrder,
  Word,
  WordStats,
} from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import {
  getLocalDateKey,
  getReviewCounts,
  pickNextWord,
  ReviewCounts,
  WordScheduler,
} from '../../domain/services/WordScheduler';

const INITIAL_STATS: WordStats = {
  total: 0,
  star1: 0,
  star2: 0,
  star3: 0,
};

export type PreviewWordMap = Record<StudyFilter, Word | null>;

const EMPTY_PREVIEWS: PreviewWordMap = {
  ALL_RANDOM: null,
  STAR_1: null,
  STAR_2: null,
  STAR_3: null,
};

export function useHomeStats(
  wordRepository: WordRepository,
  folderRepository: FolderRepository,
  settingsService: SettingsService
) {
  const [stats, setStats] = useState<WordStats>(INITIAL_STATS);
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [longTermCount, setLongTermCount] = useState(0);
  const [reviewCounts, setReviewCounts] = useState<ReviewCounts>({
    totalReviewed: 0,
    dueCount: 0,
    recentCount: 0,
    oldestCount: 0,
    dailyRecentCount: 0,
    dailyRecentPoolCount: 0,
  });
  const [randomPreviews, setRandomPreviews] = useState<PreviewWordMap>(EMPTY_PREVIEWS);
  const [latestPreviews, setLatestPreviews] = useState<PreviewWordMap>(EMPTY_PREVIEWS);
  const [bestRushScore, setBestRushScore] = useState(() => settingsService.getBestRushScore());
  const [dailyProgress, setDailyProgress] = useState<DailyProgress>({
    todayReviewed: 0,
    dailyGoal: settingsService.getDailyGoal(),
  });
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<StudyMode>('NORMAL');
  const [studyOrder, setStudyOrder] = useState<StudyOrder>('WEIGHTED_RANDOM');

  const lastSignatureRef = useRef<string | null>(null);

  const isMeaningFirst = studyMode === 'MEANING_FIRST';
  const isClozeMode = studyMode === 'CLOZE';

  const setIsMeaningFirst = useCallback((enabled: boolean) => {
    setStudyMode(enabled ? 'MEANING_FIRST' : 'NORMAL');
  }, []);

  const setIsClozeMode = useCallback((enabled: boolean) => {
    setStudyMode(enabled ? 'CLOZE' : 'NORMAL');
  }, []);

  const refresh = useCallback(async (force = false) => {
    const now = Date.now();
    const dateKey = getLocalDateKey(now);
    const currentGoal = settingsService.getDailyGoal();
    const currentBestRush = settingsService.getBestRushScore();
    const signature = `${wordRepository.getRevision()}|${folderRepository.getRevision()}|${dateKey}|${currentGoal}|${currentBestRush}`;

    if (!force && lastSignatureRef.current === signature) {
      return;
    }

    try {
      const [folderData, allWords] = await Promise.all([
        folderRepository.getAllWithCounts(),
        wordRepository.getAll(),
      ]);

      const dailyPool = WordScheduler.resolveDailyRecentPool(
        allWords,
        settingsService.getDailyRecentPool(),
        now
      );
      if (dailyPool.didRefresh && dailyPool.snapshot.wordIds.length > 0) {
        settingsService.setDailyRecentPool(dailyPool.snapshot);
      }

      const startOfToday = new Date(now);
      startOfToday.setHours(0, 0, 0, 0);
      const startOfTodayMs = startOfToday.getTime();

      const nextStats: WordStats = { total: allWords.length, star1: 0, star2: 0, star3: 0 };
      let todayReviewed = 0;
      let longTerm = 0;
      const star1Pool: Word[] = [];
      const star2Pool: Word[] = [];
      const star3Pool: Word[] = [];
      let latestAll: Word | null = null;
      let latest1: Word | null = null;
      let latest2: Word | null = null;
      let latest3: Word | null = null;

      // 1-pass 통합 집계
      for (const w of allWords) {
        if (!latestAll || w.createdAt > latestAll.createdAt) {
          latestAll = w;
        }
        if (w.lastReviewedAt !== null && w.lastReviewedAt >= startOfTodayMs) {
          todayReviewed += 1;
        }
        if (w.fsrsStability >= 21 || (w.fsrsState === 0 && w.reviewCount >= 4)) {
          longTerm += 1;
        }
        if (w.star === 1) {
          nextStats.star1 += 1;
          star1Pool.push(w);
          if (!latest1 || w.createdAt > latest1.createdAt) latest1 = w;
        } else if (w.star === 2) {
          nextStats.star2 += 1;
          star2Pool.push(w);
          if (!latest2 || w.createdAt > latest2.createdAt) latest2 = w;
        } else {
          nextStats.star3 += 1;
          star3Pool.push(w);
          if (!latest3 || w.createdAt > latest3.createdAt) latest3 = w;
        }
      }

      const nextReviewCounts = getReviewCounts(allWords, now, undefined, dailyPool.words.length);

      setStats(nextStats);
      setFolders(folderData.folders);
      setDueCount(nextReviewCounts.dueCount);
      setReviewCounts(nextReviewCounts);
      setLongTermCount(longTerm);
      setRandomPreviews({
        ALL_RANDOM: pickNextWord(allWords, 'ALL_RANDOM', [], now),
        STAR_1: pickNextWord(star1Pool, 'STAR_1', [], now),
        STAR_2: pickNextWord(star2Pool, 'STAR_2', [], now),
        STAR_3: pickNextWord(star3Pool, 'STAR_3', [], now),
      });
      setLatestPreviews({
        ALL_RANDOM: latestAll,
        STAR_1: latest1,
        STAR_2: latest2,
        STAR_3: latest3,
      });
      setBestRushScore(currentBestRush);
      setDailyProgress({
        todayReviewed,
        dailyGoal: currentGoal,
      });
      lastSignatureRef.current = signature;
    } finally {
      setLoading(false);
    }
  }, [wordRepository, folderRepository, settingsService]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const previewWords = studyOrder === 'LATEST' ? latestPreviews : randomPreviews;

  return {
    stats,
    folders,
    dueCount,
    longTermCount,
    reviewCounts,
    previewWords,
    bestRushScore,
    dailyProgress,
    loading,
    studyMode,
    studyOrder,
    setStudyOrder,
    isMeaningFirst,
    isClozeMode,
    setIsMeaningFirst,
    setIsClozeMode,
    refresh: () => refresh(true),
  };
}

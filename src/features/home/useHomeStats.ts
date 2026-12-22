import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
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

function pickLatestWord(pool: Word[]): Word | null {
  if (pool.length === 0) return null;
  return pool.reduce((best, cur) => (cur.createdAt > best.createdAt ? cur : best), pool[0]);
}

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

  const isMeaningFirst = studyMode === 'MEANING_FIRST';
  const isClozeMode = studyMode === 'CLOZE';

  const setIsMeaningFirst = useCallback((enabled: boolean) => {
    setStudyMode(enabled ? 'MEANING_FIRST' : 'NORMAL');
  }, []);

  const setIsClozeMode = useCallback((enabled: boolean) => {
    setStudyMode(enabled ? 'CLOZE' : 'NORMAL');
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [nextStats, todayReviewed, folderData, allWords] = await Promise.all([
        wordRepository.getStats(),
        wordRepository.getTodayReviewedCount(),
        folderRepository.getAllWithCounts(),
        wordRepository.getAll(),
      ]);

      const now = Date.now();
      const dailyPool = WordScheduler.resolveDailyRecentPool(
        allWords,
        settingsService.getDailyRecentPool(),
        now
      );
      if (dailyPool.didRefresh && dailyPool.snapshot.wordIds.length > 0) {
        settingsService.setDailyRecentPool(dailyPool.snapshot);
      }
      const nextReviewCounts = getReviewCounts(allWords, now, undefined, dailyPool.words.length);
      let longTerm = 0;
      const star1Pool: Word[] = [];
      const star2Pool: Word[] = [];
      const star3Pool: Word[] = [];

      for (const w of allWords) {
        if (w.fsrsStability >= 21 || (w.fsrsState === 0 && w.reviewCount >= 4)) {
          longTerm += 1;
        }
        if (w.star === 1) star1Pool.push(w);
        else if (w.star === 2) star2Pool.push(w);
        else star3Pool.push(w);
      }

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
        ALL_RANDOM: pickLatestWord(allWords),
        STAR_1: pickLatestWord(star1Pool),
        STAR_2: pickLatestWord(star2Pool),
        STAR_3: pickLatestWord(star3Pool),
      });
      setBestRushScore(settingsService.getBestRushScore());
      setDailyProgress({
        todayReviewed,
        dailyGoal: settingsService.getDailyGoal(),
      });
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
    refresh,
  };
}

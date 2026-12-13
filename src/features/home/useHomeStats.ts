import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  DailyProgress,
  FolderWithCount,
  StudyMode,
  StudyOrder,
  WordStats,
} from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { WordRepository } from '../../domain/ports/WordRepository';

const INITIAL_STATS: WordStats = {
  total: 0,
  star1: 0,
  star2: 0,
  star3: 0,
};

export function useHomeStats(
  wordRepository: WordRepository,
  folderRepository: FolderRepository,
  settingsService: SettingsService
) {
  const [stats, setStats] = useState<WordStats>(INITIAL_STATS);
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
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
      const [nextStats, todayReviewed, folderData] = await Promise.all([
        wordRepository.getStats(),
        wordRepository.getTodayReviewedCount(),
        folderRepository.getAllWithCounts(),
      ]);
      setStats(nextStats);
      setFolders(folderData.folders);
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

  return {
    stats,
    folders,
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

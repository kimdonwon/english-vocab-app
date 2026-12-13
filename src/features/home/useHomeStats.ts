import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { DailyProgress, StudyMode, WordStats } from '../../domain/models/Word';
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
  settingsService: SettingsService
) {
  const [stats, setStats] = useState<WordStats>(INITIAL_STATS);
  const [dailyProgress, setDailyProgress] = useState<DailyProgress>({
    todayReviewed: 0,
    dailyGoal: settingsService.getDailyGoal(),
  });
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<StudyMode>('NORMAL');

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
      const [nextStats, todayReviewed] = await Promise.all([
        wordRepository.getStats(),
        wordRepository.getTodayReviewedCount(),
      ]);
      setStats(nextStats);
      setDailyProgress({
        todayReviewed,
        dailyGoal: settingsService.getDailyGoal(),
      });
    } finally {
      setLoading(false);
    }
  }, [wordRepository, settingsService]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return {
    stats,
    dailyProgress,
    loading,
    studyMode,
    isMeaningFirst,
    isClozeMode,
    setIsMeaningFirst,
    setIsClozeMode,
    refresh,
  };
}

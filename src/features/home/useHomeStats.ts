import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { WordStats } from '../../domain/models/Word';
import { WordRepository } from '../../domain/ports/WordRepository';

const INITIAL_STATS: WordStats = {
  total: 0,
  star1: 0,
  star2: 0,
  star3: 0,
};

export function useHomeStats(wordRepository: WordRepository) {
  const [stats, setStats] = useState<WordStats>(INITIAL_STATS);
  const [loading, setLoading] = useState(true);
  const [isMeaningFirst, setIsMeaningFirst] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const nextStats = await wordRepository.getStats();
      setStats(nextStats);
    } finally {
      setLoading(false);
    }
  }, [wordRepository]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return {
    stats,
    loading,
    isMeaningFirst,
    setIsMeaningFirst,
    refresh,
  };
}

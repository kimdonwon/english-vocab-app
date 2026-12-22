import { useRouter } from 'expo-router';
import React from 'react';
import { ReviewScope, StudyFilter, StudyMode, StudyOrder } from '../../domain/models/Word';
import { HomeScreen } from '../../features/home/HomeScreen';
import { useAppServices } from '../_layout';

export default function HomeTabRoute() {
  const router = useRouter();
  const { wordRepository, folderRepository, settingsService } = useAppServices();

  const handleStartStudy = (
    filter: StudyFilter,
    mode: StudyMode,
    order: StudyOrder,
    initialWordId?: string
  ) => {
    router.push({
      pathname: '/study',
      params: {
        filter,
        mode,
        order,
        ...(initialWordId ? { initialWordId } : {}),
      },
    });
  };

  const handleStartReview = (reviewScope: ReviewScope, mode: StudyMode) => {
    const labelMap: Record<ReviewScope, string> = {
      SMART: 'SMART REVIEW',
      DUE: 'DUE REVIEW',
      OLDEST: 'OLDEST REVIEW',
      RECENT: 'RECENT 3D',
      RECENT_60_30: 'RECENT 30',
    };
    router.push({
      pathname: '/study',
      params: {
        filter: 'ALL_RANDOM',
        mode,
        order: 'LATEST',
        reviewScope,
        folderName: labelMap[reviewScope],
      },
    });
  };

  const handleStartRush = (filter: StudyFilter) => {
    router.push({
      pathname: '/rush',
      params: {
        filter,
      },
    });
  };

  const handleAddWord = () => {
    router.push('/words/form');
  };

  return (
    <HomeScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      settingsService={settingsService}
      onStartStudy={handleStartStudy}
      onStartReview={handleStartReview}
      onStartRush={handleStartRush}
      onAddWord={handleAddWord}
    />
  );
}

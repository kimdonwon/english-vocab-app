import { useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter, StudyMode, StudyOrder } from '../../domain/models/Word';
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
      onStartRush={handleStartRush}
      onAddWord={handleAddWord}
    />
  );
}

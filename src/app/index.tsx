import { useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter, StudyMode } from '../domain/models/Word';
import { HomeScreen } from '../features/home/HomeScreen';
import { useAppServices } from './_layout';

export default function HomeRoute() {
  const router = useRouter();
  const { wordRepository, settingsService } = useAppServices();

  const handleStartStudy = (filter: StudyFilter, mode: StudyMode) => {
    router.push({
      pathname: '/study',
      params: {
        filter,
        mode,
      },
    });
  };

  return (
    <HomeScreen
      wordRepository={wordRepository}
      settingsService={settingsService}
      onStartStudy={handleStartStudy}
      onOpenAddWord={() => router.push('/words/form')}
      onOpenWordList={() => router.push('/words')}
      onOpenSettings={() => router.push('/settings')}
    />
  );
}

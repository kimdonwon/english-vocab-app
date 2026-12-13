import { useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter } from '../domain/models/Word';
import { HomeScreen } from '../features/home/HomeScreen';
import { useAppServices } from './_layout';

export default function HomeRoute() {
  const router = useRouter();
  const { wordRepository } = useAppServices();

  const handleStartStudy = (filter: StudyFilter, isMeaningFirst: boolean) => {
    router.push({
      pathname: '/study',
      params: {
        filter,
        meaningFirst: isMeaningFirst ? '1' : '0',
      },
    });
  };

  return (
    <HomeScreen
      wordRepository={wordRepository}
      onStartStudy={handleStartStudy}
      onOpenAddWord={() => router.push('/words/form')}
      onOpenWordList={() => router.push('/words')}
      onOpenSettings={() => router.push('/settings')}
    />
  );
}

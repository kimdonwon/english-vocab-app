import { useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter, StudyMode, StudyOrder } from '../domain/models/Word';
import { HomeScreen } from '../features/home/HomeScreen';
import { useAppServices } from './_layout';

export default function HomeRoute() {
  const router = useRouter();
  const { wordRepository, folderRepository, settingsService } = useAppServices();

  const handleStartStudy = (
    filter: StudyFilter,
    mode: StudyMode,
    order: StudyOrder,
    folderId?: string,
    folderName?: string
  ) => {
    router.push({
      pathname: '/study',
      params: {
        filter,
        mode,
        order,
        ...(folderId ? { folderId } : {}),
        ...(folderName ? { folderName } : {}),
      },
    });
  };

  return (
    <HomeScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      settingsService={settingsService}
      onStartStudy={handleStartStudy}
      onOpenFolders={(mode, order) =>
        router.push({
          pathname: '/folders',
          params: { mode, order },
        })
      }
      onOpenAddWord={() => router.push('/words/form')}
      onOpenWordList={() => router.push('/words')}
      onOpenSettings={() => router.push('/settings')}
    />
  );
}

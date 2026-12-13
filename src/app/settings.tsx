import { useRouter } from 'expo-router';
import React from 'react';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { useAppServices } from './_layout';

export default function SettingsRoute() {
  const router = useRouter();
  const { wordRepository, folderRepository, ttsService, settingsService, backupService } =
    useAppServices();

  return (
    <SettingsScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      ttsService={ttsService}
      settingsService={settingsService}
      backupService={backupService}
      onBack={() => router.back()}
    />
  );
}

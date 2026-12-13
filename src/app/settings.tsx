import { useRouter } from 'expo-router';
import React from 'react';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { useAppServices } from './_layout';

export default function SettingsRoute() {
  const router = useRouter();
  const { wordRepository, ttsService, backupService } = useAppServices();

  return (
    <SettingsScreen
      wordRepository={wordRepository}
      ttsService={ttsService}
      backupService={backupService}
      onBack={() => router.back()}
    />
  );
}

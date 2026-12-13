import React from 'react';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { useAppServices } from '../_layout';

export default function SettingsTabRoute() {
  const { wordRepository, folderRepository, ttsService, settingsService, backupService } =
    useAppServices();

  return (
    <SettingsScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      ttsService={ttsService}
      settingsService={settingsService}
      backupService={backupService}
    />
  );
}

import { ManualExampleStub } from './ai/ManualExampleStub';
import { WebBackupService } from './backup/WebBackupService';
import { WebFolderRepository } from './database/WebFolderRepository';
import { WebSettingsService } from './database/WebSettingsService';
import { WebWordRepository } from './database/WebWordRepository';
import { WebTtsService } from './speech/WebTtsService';
import type { AppServices } from './services';

export type { AppServices };

export async function createAppServices(): Promise<AppServices> {
  if (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost'
  ) {
    navigator.serviceWorker
      .register('/english-vocab-app/sw.js', { scope: '/english-vocab-app/' })
      .catch(() => {
        // ignore SW registration failure
      });
  }

  const wordRepository = new WebWordRepository();
  const folderRepository = new WebFolderRepository(wordRepository);

  return {
    wordRepository,
    folderRepository,
    ttsService: new WebTtsService(),
    settingsService: new WebSettingsService(),
    exampleGenerator: new ManualExampleStub(),
    backupService: new WebBackupService(),
  };
}

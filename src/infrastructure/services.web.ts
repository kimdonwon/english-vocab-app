import { ManualExampleStub } from './ai/ManualExampleStub';
import { LocalArticleRepository } from './articles/LocalArticleRepository';
import { ManualArticleGeneratorStub } from './articles/ManualArticleGeneratorStub';
import { WebBackupService } from './backup/WebBackupService';
import { WebFolderRepository } from './database/WebFolderRepository';
import { WebSettingsService } from './database/WebSettingsService';
import { WebWordRepository } from './database/WebWordRepository';
import { CompositeDictionaryService } from './dictionary/CompositeDictionaryService';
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
  const settingsService = new WebSettingsService();
  const articleRepository = new LocalArticleRepository(settingsService);

  return {
    wordRepository,
    folderRepository,
    articleRepository,
    articleGenerator: new ManualArticleGeneratorStub(),
    dictionaryService: new CompositeDictionaryService(),
    ttsService: new WebTtsService(),
    settingsService,
    exampleGenerator: new ManualExampleStub(),
    backupService: new WebBackupService(),
  };
}

import { ManualExampleStub } from './ai/ManualExampleStub';
import { FileBackupService } from './backup/FileBackupService';
import { getDatabase } from './database/sqliteClient';
import { SqliteFolderRepository } from './database/SqliteFolderRepository';
import { SqliteSettingsService } from './database/SqliteSettingsService';
import { SqliteWordRepository } from './database/SqliteWordRepository';
import { ExpoTtsService } from './speech/ExpoTtsService';
import type { AppServices } from './services';

export type { AppServices };

export async function createAppServices(): Promise<AppServices> {
  const db = await getDatabase();
  const wordRepository = new SqliteWordRepository(db);
  const folderRepository = new SqliteFolderRepository(db);
  const ttsService = new ExpoTtsService();
  const settingsService = new SqliteSettingsService();
  await Promise.all([ttsService.loadSavedRate(), settingsService.load()]);
  const exampleGenerator = new ManualExampleStub();
  const backupService = new FileBackupService();

  return {
    wordRepository,
    folderRepository,
    ttsService,
    settingsService,
    exampleGenerator,
    backupService,
  };
}

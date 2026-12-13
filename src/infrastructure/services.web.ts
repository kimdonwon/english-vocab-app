import { ManualExampleStub } from './ai/ManualExampleStub';
import { WebBackupService } from './backup/WebBackupService';
import { WebSettingsService } from './database/WebSettingsService';
import { WebWordRepository } from './database/WebWordRepository';
import { WebTtsService } from './speech/WebTtsService';
import type { AppServices } from './services';

export type { AppServices };

export async function createAppServices(): Promise<AppServices> {
  return {
    wordRepository: new WebWordRepository(),
    ttsService: new WebTtsService(),
    settingsService: new WebSettingsService(),
    exampleGenerator: new ManualExampleStub(),
    backupService: new WebBackupService(),
  };
}

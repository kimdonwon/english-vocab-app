import { BackupService } from '../domain/ports/BackupService';
import { ExampleGenerator } from '../domain/ports/ExampleGenerator';
import { SettingsService } from '../domain/ports/SettingsService';
import { TtsService } from '../domain/ports/TtsService';
import { WordRepository } from '../domain/ports/WordRepository';

export interface AppServices {
  wordRepository: WordRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  exampleGenerator: ExampleGenerator;
  backupService: BackupService;
}

export async function createAppServices(): Promise<AppServices> {
  throw new Error('Platform-specific services implementation not resolved.');
}

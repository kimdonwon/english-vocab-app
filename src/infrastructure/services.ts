import { ArticleGenerator } from '../domain/ports/ArticleGenerator';
import { ArticleRepository } from '../domain/ports/ArticleRepository';
import { BackupService } from '../domain/ports/BackupService';
import { DictionaryService } from '../domain/ports/DictionaryService';
import { ExampleGenerator } from '../domain/ports/ExampleGenerator';
import { FolderRepository } from '../domain/ports/FolderRepository';
import { SettingsService } from '../domain/ports/SettingsService';
import { TtsService } from '../domain/ports/TtsService';
import { WordRepository } from '../domain/ports/WordRepository';

export interface AppServices {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  articleRepository: ArticleRepository;
  articleGenerator: ArticleGenerator;
  dictionaryService: DictionaryService;
  ttsService: TtsService;
  settingsService: SettingsService;
  exampleGenerator: ExampleGenerator;
  backupService: BackupService;
}

export async function createAppServices(): Promise<AppServices> {
  throw new Error('Platform-specific services implementation not resolved.');
}

import { Word } from '../models/Word';

export interface BackupService {
  exportWords(words: Word[]): Promise<{ fileUri: string; count: number }>;
  pickBackupWords(): Promise<Word[] | null>;
}

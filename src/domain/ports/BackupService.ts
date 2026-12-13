import { Folder, Word } from '../models/Word';

export interface BackupPayload {
  folders: Folder[];
  words: Word[];
}

export interface BackupService {
  exportBackup(payload: BackupPayload): Promise<{ fileUri: string; count: number }>;
  pickBackupPayload(): Promise<BackupPayload | null>;
}

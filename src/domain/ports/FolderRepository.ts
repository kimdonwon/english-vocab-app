import { Folder, FolderWithCount } from '../models/Word';
import { ImportMode } from './WordRepository';

export interface FolderRepository {
  getRevision(): number;
  getAllWithCounts(): Promise<{ folders: FolderWithCount[]; unassignedCount: number }>;
  getById(id: string): Promise<Folder | null>;
  create(name: string): Promise<Folder>;
  rename(id: string, name: string): Promise<Folder>;
  delete(id: string): Promise<void>;
  importFolders(folders: Folder[], mode: ImportMode): Promise<void>;
}

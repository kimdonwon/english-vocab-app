import { Folder, FolderWithCount } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { ImportMode } from '../../domain/ports/WordRepository';
import { WebWordRepository } from './WebWordRepository';

export class WebFolderRepository implements FolderRepository {
  constructor(private readonly store: WebWordRepository) {}

  getRevision(): number {
    return this.store.getFolderRevisionInternal();
  }

  async getAllWithCounts(): Promise<{ folders: FolderWithCount[]; unassignedCount: number }> {
    const folders = this.store.getFoldersInternal();
    const { counts, reviewedCounts, unassignedCount } = this.store.getWordCountByFolderInternal();
    return {
      folders: folders.map((f) => ({
        ...f,
        wordCount: counts.get(f.id) ?? 0,
        reviewedCount: reviewedCounts.get(f.id) ?? 0,
      })),
      unassignedCount,
    };
  }

  async getById(id: string): Promise<Folder | null> {
    return this.store.getFoldersInternal().find((f) => f.id === id) ?? null;
  }

  async create(name: string): Promise<Folder> {
    return this.store.createFolderInternal(name);
  }

  async rename(id: string, name: string): Promise<Folder> {
    return this.store.renameFolderInternal(id, name);
  }

  async delete(id: string): Promise<void> {
    this.store.deleteFolderInternal(id);
  }

  async importFolders(folders: Folder[], mode: ImportMode): Promise<void> {
    this.store.importFoldersInternal(folders, mode);
  }
}

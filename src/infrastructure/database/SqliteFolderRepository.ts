import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { Folder, FolderWithCount } from '../../domain/models/Word';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { ImportMode } from '../../domain/ports/WordRepository';

interface FolderDbRow {
  id: string;
  name: string;
  created_at: number;
  updated_at: number;
}

function mapRowToFolder(row: FolderDbRow): Folder {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteFolderRepository implements FolderRepository {
  private revision = 0;

  constructor(
    private readonly db: SQLite.SQLiteDatabase,
    private readonly onWordsMutated?: () => void
  ) {}

  getRevision(): number {
    return this.revision;
  }

  async getAllWithCounts(): Promise<{ folders: FolderWithCount[]; unassignedCount: number }> {
    const rows = await this.db.getAllAsync<
      FolderDbRow & { word_count: number; reviewed_count: number }
    >(`
      SELECT f.id, f.name, f.created_at, f.updated_at,
             COUNT(w.id) as word_count,
             SUM(CASE WHEN w.review_count > 0 THEN 1 ELSE 0 END) as reviewed_count
      FROM folders f
      LEFT JOIN words w ON w.folder_id = f.id
      GROUP BY f.id
      ORDER BY f.created_at ASC;
    `);
    const unassignedRow = await this.db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) as count FROM words WHERE folder_id IS NULL OR folder_id = '';"
    );

    return {
      folders: rows.map((r) => ({
        ...mapRowToFolder(r),
        wordCount: r.word_count ?? 0,
        reviewedCount: r.reviewed_count ?? 0,
      })),
      unassignedCount: unassignedRow?.count ?? 0,
    };
  }

  async getById(id: string): Promise<Folder | null> {
    const row = await this.db.getFirstAsync<FolderDbRow>(
      'SELECT * FROM folders WHERE id = ?;',
      [id]
    );
    return row ? mapRowToFolder(row) : null;
  }

  async create(name: string): Promise<Folder> {
    const trimmed = name.trim();
    const now = Date.now();
    const folder: Folder = {
      id: Crypto.randomUUID(),
      name: trimmed,
      createdAt: now,
      updatedAt: now,
    };
    await this.db.runAsync(
      'INSERT INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?);',
      [folder.id, folder.name, folder.createdAt, folder.updatedAt]
    );
    this.revision += 1;
    return folder;
  }

  async rename(id: string, name: string): Promise<Folder> {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error(`Folder not found: ${id}`);
    }
    const updated: Folder = {
      ...existing,
      name: name.trim(),
      updatedAt: Date.now(),
    };
    await this.db.runAsync(
      'UPDATE folders SET name = ?, updated_at = ? WHERE id = ?;',
      [updated.name, updated.updatedAt, id]
    );
    this.revision += 1;
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync('UPDATE words SET folder_id = NULL WHERE folder_id = ?;', [id]);
      await this.db.runAsync('DELETE FROM folders WHERE id = ?;', [id]);
    });
    this.revision += 1;
    this.onWordsMutated?.();
  }

  async importFolders(folders: Folder[], mode: ImportMode): Promise<void> {
    if (folders.length === 0) return;
    const sql =
      mode === 'overwrite'
        ? 'INSERT OR REPLACE INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?);'
        : 'INSERT OR IGNORE INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?);';

    await this.db.withTransactionAsync(async () => {
      const stmt = await this.db.prepareAsync(sql);
      try {
        for (const f of folders) {
          await stmt.executeAsync([f.id, f.name, f.createdAt, f.updatedAt]);
        }
      } finally {
        await stmt.finalizeAsync();
      }
    });
    this.revision += 1;
  }
}

import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import {
  CreateWordInput,
  FsrsState,
  StarLevel,
  StudyFilter,
  UpdateWordInput,
  Word,
  WordStats,
} from '../../domain/models/Word';
import {
  ImportMode,
  ImportResult,
  SwipeOutcomeInput,
  UNASSIGNED_FOLDER_FILTER,
  WordRepository,
} from '../../domain/ports/WordRepository';

interface WordDbRow {
  id: string;
  folder_id: string | null;
  word: string;
  meaning: string;
  example_en: string;
  example_ko: string;
  star: number;
  example_source: string;
  review_count: number;
  lapse_count: number;
  last_reviewed_at: number | null;
  next_review_at: number | null;
  fsrs_stability: number;
  fsrs_difficulty: number;
  fsrs_state: number;
  fsrs_scheduled_days: number;
  created_at: number;
  updated_at: number;
}

function normalizeState(raw: number): FsrsState {
  if (raw === 1 || raw === 2 || raw === 3) return raw;
  return 0;
}

function mapRowToWord(row: WordDbRow): Word {
  const star: StarLevel = row.star === 2 || row.star === 3 ? row.star : 1;
  return {
    id: row.id,
    folderId: row.folder_id && row.folder_id.length > 0 ? row.folder_id : null,
    word: row.word,
    meaning: row.meaning,
    exampleEn: row.example_en,
    exampleKo: row.example_ko,
    star,
    exampleSource: row.example_source === 'ai' ? 'ai' : 'manual',
    reviewCount: row.review_count ?? 0,
    lapseCount: row.lapse_count ?? 0,
    lastReviewedAt: row.last_reviewed_at ?? null,
    nextReviewAt: row.next_review_at ?? null,
    fsrsStability: row.fsrs_stability ?? 0,
    fsrsDifficulty: row.fsrs_difficulty ?? 0,
    fsrsState: normalizeState(row.fsrs_state ?? 0),
    fsrsScheduledDays: row.fsrs_scheduled_days ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteWordRepository implements WordRepository {
  private cachedWords: Word[] | null = null;
  private cachedById = new Map<string, Word>();
  private loadPromise: Promise<Word[]> | null = null;
  private revision = 0;

  constructor(private readonly db: SQLite.SQLiteDatabase) {}

  getRevision(): number {
    return this.revision;
  }

  invalidateCache(): void {
    this.cachedWords = null;
    this.cachedById.clear();
    this.loadPromise = null;
    this.revision += 1;
  }

  private async ensureLoaded(): Promise<Word[]> {
    if (this.cachedWords) {
      return this.cachedWords;
    }
    if (!this.loadPromise) {
      this.loadPromise = this.db
        .getAllAsync<WordDbRow>('SELECT * FROM words ORDER BY created_at DESC;')
        .then((rows) => {
          const list = rows.map(mapRowToWord);
          const map = new Map<string, Word>();
          for (const w of list) {
            map.set(w.id, w);
          }
          this.cachedWords = list;
          this.cachedById = map;
          return list;
        })
        .finally(() => {
          this.loadPromise = null;
        });
    }
    return this.loadPromise;
  }

  private patchCachedWord(id: string, updater: (prev: Word) => Word): void {
    if (!this.cachedWords) return;
    const prev = this.cachedById.get(id);
    if (!prev) return;
    const next = updater(prev);
    this.cachedById.set(id, next);
    const idx = this.cachedWords.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.cachedWords[idx] = next;
    }
  }

  async getAll(): Promise<Word[]> {
    const list = await this.ensureLoaded();
    return list.slice();
  }

  async getByFilter(filter: StudyFilter, folderId?: string): Promise<Word[]> {
    const list = await this.ensureLoaded();
    if (filter === 'ALL_RANDOM' && !folderId) {
      return list.slice();
    }
    const targetStar: StarLevel | null =
      filter === 'STAR_1' ? 1 : filter === 'STAR_2' ? 2 : filter === 'STAR_3' ? 3 : null;

    return list.filter((w) => {
      if (targetStar !== null && w.star !== targetStar) return false;
      if (folderId === UNASSIGNED_FOLDER_FILTER) {
        if (w.folderId !== null) return false;
      } else if (folderId) {
        if (w.folderId !== folderId) return false;
      }
      return true;
    });
  }

  async getById(id: string): Promise<Word | null> {
    await this.ensureLoaded();
    return this.cachedById.get(id) ?? null;
  }

  async findByWord(word: string): Promise<Word | null> {
    const trimmed = word.trim().toLowerCase();
    if (!trimmed) {
      return null;
    }
    const list = await this.ensureLoaded();
    return list.find((w) => w.word.trim().toLowerCase() === trimmed) ?? null;
  }

  async search(query: string, star?: StarLevel, folderId?: string): Promise<Word[]> {
    const list = await this.ensureLoaded();
    const trimmed = query.trim().toLowerCase();
    if (!trimmed && !star && !folderId) {
      return list.slice();
    }
    return list.filter((w) => {
      if (star && w.star !== star) return false;
      if (folderId === UNASSIGNED_FOLDER_FILTER) {
        if (w.folderId !== null) return false;
      } else if (folderId) {
        if (w.folderId !== folderId) return false;
      }
      if (!trimmed) return true;
      return (
        w.word.toLowerCase().includes(trimmed) ||
        w.meaning.toLowerCase().includes(trimmed)
      );
    });
  }

  async getStats(): Promise<WordStats> {
    const list = await this.ensureLoaded();
    const stats: WordStats = { total: list.length, star1: 0, star2: 0, star3: 0 };
    for (const w of list) {
      if (w.star === 1) stats.star1 += 1;
      else if (w.star === 2) stats.star2 += 1;
      else if (w.star === 3) stats.star3 += 1;
    }
    return stats;
  }

  async getTodayReviewedCount(now: number = Date.now()): Promise<number> {
    const list = await this.ensureLoaded();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startMs = startOfToday.getTime();
    let count = 0;
    for (const w of list) {
      if (w.lastReviewedAt !== null && w.lastReviewedAt >= startMs) {
        count += 1;
      }
    }
    return count;
  }

  async create(input: CreateWordInput): Promise<Word> {
    const now = Date.now();
    const word: Word = {
      id: Crypto.randomUUID(),
      folderId: input.folderId ?? null,
      word: input.word.trim(),
      meaning: input.meaning.trim(),
      exampleEn: (input.exampleEn ?? '').trim(),
      exampleKo: (input.exampleKo ?? '').trim(),
      star: input.star ?? 1,
      exampleSource: input.exampleSource ?? 'manual',
      reviewCount: 0,
      lapseCount: 0,
      lastReviewedAt: null,
      nextReviewAt: null,
      fsrsStability: 0,
      fsrsDifficulty: 0,
      fsrsState: 0,
      fsrsScheduledDays: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.db.runAsync(
      `INSERT INTO words (
        id, folder_id, word, meaning, example_en, example_ko,
        star, example_source, review_count, lapse_count, last_reviewed_at, next_review_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        word.id,
        word.folderId,
        word.word,
        word.meaning,
        word.exampleEn,
        word.exampleKo,
        word.star,
        word.exampleSource,
        word.reviewCount,
        word.lapseCount,
        word.lastReviewedAt,
        word.nextReviewAt,
        word.createdAt,
        word.updatedAt,
      ]
    );
    if (this.cachedWords) {
      this.cachedWords.unshift(word);
      this.cachedById.set(word.id, word);
    }
    this.revision += 1;
    return word;
  }

  async update(id: string, input: UpdateWordInput): Promise<Word> {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error(`Word not found: ${id}`);
    }
    const now = Date.now();
    const updated: Word = {
      ...existing,
      folderId: input.folderId !== undefined ? input.folderId : existing.folderId,
      word: input.word.trim(),
      meaning: input.meaning.trim(),
      exampleEn: input.exampleEn.trim(),
      exampleKo: input.exampleKo.trim(),
      star: input.star,
      exampleSource: input.exampleSource ?? existing.exampleSource,
      updatedAt: now,
    };

    await this.db.runAsync(
      `UPDATE words
       SET folder_id = ?, word = ?, meaning = ?, example_en = ?, example_ko = ?,
           star = ?, example_source = ?, updated_at = ?
       WHERE id = ?;`,
      [
        updated.folderId,
        updated.word,
        updated.meaning,
        updated.exampleEn,
        updated.exampleKo,
        updated.star,
        updated.exampleSource,
        updated.updatedAt,
        id,
      ]
    );
    this.patchCachedWord(id, () => updated);
    this.revision += 1;
    return updated;
  }

  async updateStar(id: string, star: StarLevel): Promise<void> {
    const now = Date.now();
    await this.db.runAsync(
      'UPDATE words SET star = ?, updated_at = ? WHERE id = ?;',
      [star, now, id]
    );
    this.patchCachedWord(id, (prev) => ({ ...prev, star, updatedAt: now }));
    this.revision += 1;
  }

  async moveToFolder(id: string, folderId: string | null): Promise<void> {
    const now = Date.now();
    await this.db.runAsync(
      'UPDATE words SET folder_id = ?, updated_at = ? WHERE id = ?;',
      [folderId, now, id]
    );
    this.patchCachedWord(id, (prev) => ({ ...prev, folderId, updatedAt: now }));
    this.revision += 1;
  }

  async moveUnassignedToFolder(folderId: string): Promise<number> {
    const now = Date.now();
    const result = await this.db.runAsync(
      "UPDATE words SET folder_id = ?, updated_at = ? WHERE folder_id IS NULL OR folder_id = '';",
      [folderId, now]
    );
    if (this.cachedWords) {
      for (let i = 0; i < this.cachedWords.length; i++) {
        const w = this.cachedWords[i];
        if (!w.folderId) {
          const updated = { ...w, folderId, updatedAt: now };
          this.cachedWords[i] = updated;
          this.cachedById.set(w.id, updated);
        }
      }
    }
    this.revision += 1;
    return result.changes ?? 0;
  }

  async recordReview(
    id: string,
    reviewCount: number,
    lastReviewedAt: number,
    nextReviewAt: number
  ): Promise<void> {
    await this.db.runAsync(
      `UPDATE words
       SET review_count = ?, last_reviewed_at = ?, next_review_at = ?, updated_at = ?
       WHERE id = ?;`,
      [reviewCount, lastReviewedAt, nextReviewAt, lastReviewedAt, id]
    );
    this.patchCachedWord(id, (prev) => ({
      ...prev,
      reviewCount,
      lastReviewedAt,
      nextReviewAt,
      updatedAt: lastReviewedAt,
    }));
    this.revision += 1;
  }

  async recordSwipeOutcome(id: string, outcome: SwipeOutcomeInput): Promise<void> {
    await this.db.runAsync(
      `UPDATE words
       SET review_count = ?, lapse_count = ?, last_reviewed_at = ?,
           next_review_at = ?, star = ?,
           fsrs_stability = ?, fsrs_difficulty = ?, fsrs_state = ?, fsrs_scheduled_days = ?,
           updated_at = ?
       WHERE id = ?;`,
      [
        outcome.reviewCount,
        outcome.lapseCount,
        outcome.lastReviewedAt,
        outcome.nextReviewAt,
        outcome.star,
        outcome.fsrsStability,
        outcome.fsrsDifficulty,
        outcome.fsrsState,
        outcome.fsrsScheduledDays,
        outcome.lastReviewedAt,
        id,
      ]
    );
    this.patchCachedWord(id, (prev) => ({
      ...prev,
      reviewCount: outcome.reviewCount,
      lapseCount: outcome.lapseCount,
      lastReviewedAt: outcome.lastReviewedAt,
      nextReviewAt: outcome.nextReviewAt,
      star: outcome.star,
      fsrsStability: outcome.fsrsStability,
      fsrsDifficulty: outcome.fsrsDifficulty,
      fsrsState: outcome.fsrsState,
      fsrsScheduledDays: outcome.fsrsScheduledDays,
      updatedAt: outcome.lastReviewedAt,
    }));
    this.revision += 1;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM words WHERE id = ?;', [id]);
    if (this.cachedWords) {
      this.cachedWords = this.cachedWords.filter((w) => w.id !== id);
      this.cachedById.delete(id);
    }
    this.revision += 1;
  }

  async importWords(words: Word[], mode: ImportMode): Promise<ImportResult> {
    let imported = 0;
    let skipped = 0;

    const sql =
      mode === 'overwrite'
        ? `INSERT OR REPLACE INTO words (
            id, folder_id, word, meaning, example_en, example_ko,
            star, example_source, review_count, lapse_count, last_reviewed_at, next_review_at,
            fsrs_stability, fsrs_difficulty, fsrs_state, fsrs_scheduled_days,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`
        : `INSERT OR IGNORE INTO words (
            id, folder_id, word, meaning, example_en, example_ko,
            star, example_source, review_count, lapse_count, last_reviewed_at, next_review_at,
            fsrs_stability, fsrs_difficulty, fsrs_state, fsrs_scheduled_days,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;

    await this.db.withTransactionAsync(async () => {
      const stmt = await this.db.prepareAsync(sql);
      try {
        for (const item of words) {
          const result = await stmt.executeAsync([
            item.id,
            item.folderId ?? null,
            item.word,
            item.meaning,
            item.exampleEn,
            item.exampleKo,
            item.star,
            item.exampleSource,
            item.reviewCount,
            item.lapseCount ?? 0,
            item.lastReviewedAt,
            item.nextReviewAt,
            item.fsrsStability ?? 0,
            item.fsrsDifficulty ?? 0,
            item.fsrsState ?? 0,
            item.fsrsScheduledDays ?? 0,
            item.createdAt,
            item.updatedAt,
          ]);
          if (result.changes > 0) {
            imported += 1;
          } else {
            skipped += 1;
          }
        }
      } finally {
        await stmt.finalizeAsync();
      }
    });

    this.invalidateCache();
    return { imported, skipped };
  }
}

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
    folderId: row.folder_id ?? null,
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
  constructor(private readonly db: SQLite.SQLiteDatabase) {}

  async getAll(): Promise<Word[]> {
    const rows = await this.db.getAllAsync<WordDbRow>(
      'SELECT * FROM words ORDER BY created_at DESC;'
    );
    return rows.map(mapRowToWord);
  }

  async getByFilter(filter: StudyFilter, folderId?: string): Promise<Word[]> {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (filter !== 'ALL_RANDOM') {
      const starVal: StarLevel = filter === 'STAR_1' ? 1 : filter === 'STAR_2' ? 2 : 3;
      clauses.push('star = ?');
      params.push(starVal);
    }

    if (folderId === UNASSIGNED_FOLDER_FILTER) {
      clauses.push('folder_id IS NULL');
    } else if (folderId) {
      clauses.push('folder_id = ?');
      params.push(folderId);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await this.db.getAllAsync<WordDbRow>(
      `SELECT * FROM words ${where} ORDER BY created_at DESC;`,
      params
    );
    return rows.map(mapRowToWord);
  }

  async getById(id: string): Promise<Word | null> {
    const row = await this.db.getFirstAsync<WordDbRow>(
      'SELECT * FROM words WHERE id = ?;',
      [id]
    );
    return row ? mapRowToWord(row) : null;
  }

  async findByWord(word: string): Promise<Word | null> {
    const trimmed = word.trim();
    if (!trimmed) {
      return null;
    }
    const row = await this.db.getFirstAsync<WordDbRow>(
      'SELECT * FROM words WHERE word = ? COLLATE NOCASE LIMIT 1;',
      [trimmed]
    );
    return row ? mapRowToWord(row) : null;
  }

  async search(query: string, star?: StarLevel, folderId?: string): Promise<Word[]> {
    const trimmed = query.trim();
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (star) {
      clauses.push('star = ?');
      params.push(star);
    }
    if (folderId === UNASSIGNED_FOLDER_FILTER) {
      clauses.push('folder_id IS NULL');
    } else if (folderId) {
      clauses.push('folder_id = ?');
      params.push(folderId);
    }
    if (trimmed) {
      const pattern = `%${trimmed}%`;
      clauses.push('(word LIKE ? COLLATE NOCASE OR meaning LIKE ?)');
      params.push(pattern, pattern);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await this.db.getAllAsync<WordDbRow>(
      `SELECT * FROM words ${where} ORDER BY created_at DESC;`,
      params
    );
    return rows.map(mapRowToWord);
  }

  async getStats(): Promise<WordStats> {
    const rows = await this.db.getAllAsync<{ star: number; count: number }>(
      'SELECT star, COUNT(*) as count FROM words GROUP BY star;'
    );
    const stats: WordStats = { total: 0, star1: 0, star2: 0, star3: 0 };
    for (const row of rows) {
      if (row.star === 1) stats.star1 = row.count;
      else if (row.star === 2) stats.star2 = row.count;
      else if (row.star === 3) stats.star3 = row.count;
      stats.total += row.count;
    }
    return stats;
  }

  async getTodayReviewedCount(now: number = Date.now()): Promise<number> {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const row = await this.db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM words WHERE last_reviewed_at >= ?;',
      [startOfToday.getTime()]
    );
    return row?.count ?? 0;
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
    return updated;
  }

  async updateStar(id: string, star: StarLevel): Promise<void> {
    await this.db.runAsync(
      'UPDATE words SET star = ?, updated_at = ? WHERE id = ?;',
      [star, Date.now(), id]
    );
  }

  async moveToFolder(id: string, folderId: string | null): Promise<void> {
    await this.db.runAsync(
      'UPDATE words SET folder_id = ?, updated_at = ? WHERE id = ?;',
      [folderId, Date.now(), id]
    );
  }

  async moveUnassignedToFolder(folderId: string): Promise<number> {
    const result = await this.db.runAsync(
      "UPDATE words SET folder_id = ?, updated_at = ? WHERE folder_id IS NULL OR folder_id = '';",
      [folderId, Date.now()]
    );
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
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM words WHERE id = ?;', [id]);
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

    return { imported, skipped };
  }
}

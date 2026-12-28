import * as SQLite from 'expo-sqlite';
import { seedFsrsFromCounts } from '../../domain/services/WordScheduler';

const DB_NAME = 'my_vocab_app.db';
const CURRENT_DB_VERSION = 5;
const WORDS_PER_FOLDER = 30;

interface SeedWordRow {
  id: string;
  word: string;
  meaning: string;
  exampleEn?: string;
  exampleKo?: string;
  star?: number;
  exampleSource?: string;
  reviewCount?: number;
  lapseCount?: number;
  lastReviewedAt?: number | null;
  nextReviewAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function formatDayFolder(index: number): { id: string; name: string } {
  const num = String(index + 1).padStart(2, '0');
  return {
    id: `folder-day-${num}`,
    name: `Day ${num}`,
  };
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -16000;
  `);

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS words (
        id TEXT PRIMARY KEY NOT NULL,
        folder_id TEXT DEFAULT NULL,
        word TEXT NOT NULL,
        meaning TEXT NOT NULL,
        example_en TEXT NOT NULL DEFAULT '',
        example_ko TEXT NOT NULL DEFAULT '',
        star INTEGER NOT NULL DEFAULT 1 CHECK (star IN (1, 2, 3)),
        example_source TEXT NOT NULL DEFAULT 'manual',
        review_count INTEGER NOT NULL DEFAULT 0,
        lapse_count INTEGER NOT NULL DEFAULT 0,
        last_reviewed_at INTEGER DEFAULT NULL,
        next_review_at INTEGER DEFAULT NULL,
        fsrs_stability REAL NOT NULL DEFAULT 0,
        fsrs_difficulty REAL NOT NULL DEFAULT 0,
        fsrs_state INTEGER NOT NULL DEFAULT 0,
        fsrs_scheduled_days INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_words_star ON words(star);
      CREATE INDEX IF NOT EXISTS idx_words_word ON words(word COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_words_next_review ON words(next_review_at);
      CREATE INDEX IF NOT EXISTS idx_words_folder ON words(folder_id);
      CREATE INDEX IF NOT EXISTS idx_words_last_reviewed ON words(last_reviewed_at);
      CREATE INDEX IF NOT EXISTS idx_words_created_at ON words(created_at DESC);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      PRAGMA user_version = ${CURRENT_DB_VERSION};
    `);
    return;
  }

  if (currentVersion < 2) {
    await db.execAsync(`
      ALTER TABLE words ADD COLUMN lapse_count INTEGER NOT NULL DEFAULT 0;
      PRAGMA user_version = 2;
    `);
  }

  if (currentVersion < 3) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      ALTER TABLE words ADD COLUMN folder_id TEXT DEFAULT NULL;
      CREATE INDEX IF NOT EXISTS idx_words_folder ON words(folder_id);

      PRAGMA user_version = 3;
    `);
  }

  if (currentVersion < 4) {
    await db.execAsync(`
      ALTER TABLE words ADD COLUMN fsrs_stability REAL NOT NULL DEFAULT 0;
      ALTER TABLE words ADD COLUMN fsrs_difficulty REAL NOT NULL DEFAULT 0;
      ALTER TABLE words ADD COLUMN fsrs_state INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE words ADD COLUMN fsrs_scheduled_days INTEGER NOT NULL DEFAULT 0;
    `);

    const existingReviewed = await db.getAllAsync<{
      id: string;
      review_count: number;
      lapse_count: number;
    }>('SELECT id, review_count, lapse_count FROM words WHERE review_count > 0 OR lapse_count > 0;');

    if (existingReviewed.length > 0) {
      await db.withTransactionAsync(async () => {
        const stmt = await db.prepareAsync(
          `UPDATE words
           SET fsrs_stability = ?, fsrs_difficulty = ?, fsrs_state = ?, fsrs_scheduled_days = ?
           WHERE id = ?;`
        );
        try {
          for (const row of existingReviewed) {
            const seeded = seedFsrsFromCounts(row.review_count ?? 0, row.lapse_count ?? 0);
            await stmt.executeAsync([
              seeded.fsrsStability,
              seeded.fsrsDifficulty,
              seeded.fsrsState,
              seeded.fsrsScheduledDays,
              row.id,
            ]);
          }
        } finally {
          await stmt.finalizeAsync();
        }
      });
    }

    await db.execAsync('PRAGMA user_version = 4;');
  }

  if (currentVersion < 5) {
    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_words_last_reviewed ON words(last_reviewed_at);
      CREATE INDEX IF NOT EXISTS idx_words_created_at ON words(created_at DESC);
      PRAGMA user_version = ${CURRENT_DB_VERSION};
    `);
  }
}

async function seedInitialWordsIfEmpty(db: SQLite.SQLiteDatabase): Promise<void> {
  const countRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM words;'
  );
  if ((countRow?.count ?? 0) > 0) {
    return;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const seedWords = require('../../../assets/data/initial_words.json') as SeedWordRow[];
  if (!Array.isArray(seedWords) || seedWords.length === 0) {
    return;
  }

  const now = Date.now();
  const folderCount = Math.ceil(seedWords.length / WORDS_PER_FOLDER);

  await db.withTransactionAsync(async () => {
    const folderStmt = await db.prepareAsync(
      'INSERT OR IGNORE INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?);'
    );
    try {
      for (let i = 0; i < folderCount; i++) {
        const f = formatDayFolder(i);
        await folderStmt.executeAsync([f.id, f.name, now + i, now + i]);
      }
    } finally {
      await folderStmt.finalizeAsync();
    }

    const wordStmt = await db.prepareAsync(`
      INSERT OR IGNORE INTO words (
        id, folder_id, word, meaning, example_en, example_ko,
        star, example_source, review_count, lapse_count, last_reviewed_at, next_review_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `);
    try {
      for (let idx = 0; idx < seedWords.length; idx++) {
        const item = seedWords[idx];
        const f = formatDayFolder(Math.floor(idx / WORDS_PER_FOLDER));
        const star = item.star === 2 || item.star === 3 ? item.star : 1;
        const source = item.exampleSource === 'ai' ? 'ai' : 'manual';
        // 초기 단어들도 순서를 유지하도록 createdAt에 미세 오프셋 부여
        const createdAt = (item.createdAt ?? now) + idx;
        await wordStmt.executeAsync([
          item.id,
          f.id,
          item.word,
          item.meaning,
          item.exampleEn ?? '',
          item.exampleKo ?? '',
          star,
          source,
          item.reviewCount ?? 0,
          item.lapseCount ?? 0,
          item.lastReviewedAt ?? null,
          item.nextReviewAt ?? null,
          createdAt,
          item.updatedAt ?? createdAt,
        ]);
      }
    } finally {
      await wordStmt.finalizeAsync();
    }
  });
}

async function autoPartitionExistingWordsIfNoFolders(
  db: SQLite.SQLiteDatabase
): Promise<void> {
  const folderRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM folders;'
  );
  if ((folderRow?.count ?? 0) > 0) {
    return;
  }

  const wordRows = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM words WHERE folder_id IS NULL ORDER BY created_at ASC, rowid ASC;'
  );
  if (wordRows.length === 0) {
    return;
  }

  const now = Date.now();
  const folderCount = Math.ceil(wordRows.length / WORDS_PER_FOLDER);

  await db.withTransactionAsync(async () => {
    const folderStmt = await db.prepareAsync(
      'INSERT OR IGNORE INTO folders (id, name, created_at, updated_at) VALUES (?, ?, ?, ?);'
    );
    try {
      for (let i = 0; i < folderCount; i++) {
        const f = formatDayFolder(i);
        await folderStmt.executeAsync([f.id, f.name, now + i, now + i]);
      }
    } finally {
      await folderStmt.finalizeAsync();
    }

    const updateStmt = await db.prepareAsync(
      'UPDATE words SET folder_id = ? WHERE id = ?;'
    );
    try {
      for (let idx = 0; idx < wordRows.length; idx++) {
        const f = formatDayFolder(Math.floor(idx / WORDS_PER_FOLDER));
        await updateStmt.executeAsync([f.id, wordRows[idx].id]);
      }
    } finally {
      await updateStmt.finalizeAsync();
    }
  });
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await runMigrations(db);
      await seedInitialWordsIfEmpty(db);
      await autoPartitionExistingWordsIfNoFolders(db);
      dbInstance = db;
      return db;
    })();
  }
  return initPromise;
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?;',
    [key]
  );
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);',
    [key, value]
  );
}

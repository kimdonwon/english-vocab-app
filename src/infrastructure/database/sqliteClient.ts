import * as SQLite from 'expo-sqlite';

const DB_NAME = 'my_vocab_app.db';
const CURRENT_DB_VERSION = 2;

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

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS words (
        id TEXT PRIMARY KEY NOT NULL,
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
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_words_star ON words(star);
      CREATE INDEX IF NOT EXISTS idx_words_word ON words(word COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_words_next_review ON words(next_review_at);

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      PRAGMA user_version = ${CURRENT_DB_VERSION};
    `);
  } else if (currentVersion < 2) {
    await db.execAsync(`
      ALTER TABLE words ADD COLUMN lapse_count INTEGER NOT NULL DEFAULT 0;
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
  await db.withTransactionAsync(async () => {
    const stmt = await db.prepareAsync(`
      INSERT OR IGNORE INTO words (
        id, word, meaning, example_en, example_ko,
        star, example_source, review_count, lapse_count, last_reviewed_at, next_review_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    `);
    try {
      for (const item of seedWords) {
        const star = item.star === 2 || item.star === 3 ? item.star : 1;
        const source = item.exampleSource === 'ai' ? 'ai' : 'manual';
        await stmt.executeAsync([
          item.id,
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
          item.createdAt ?? now,
          item.updatedAt ?? now,
        ]);
      }
    } finally {
      await stmt.finalizeAsync();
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

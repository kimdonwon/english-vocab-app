import {
  CreateWordInput,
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
  WordRepository,
} from '../../domain/ports/WordRepository';

const STORAGE_KEY = 'my_vocab_words_v1';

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

function generateId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizeSeedWord(item: SeedWordRow, fallbackNow: number): Word {
  const star: StarLevel = item.star === 2 || item.star === 3 ? item.star : 1;
  return {
    id: item.id,
    word: item.word,
    meaning: item.meaning,
    exampleEn: item.exampleEn ?? '',
    exampleKo: item.exampleKo ?? '',
    star,
    exampleSource: item.exampleSource === 'ai' ? 'ai' : 'manual',
    reviewCount: item.reviewCount ?? 0,
    lapseCount: item.lapseCount ?? 0,
    lastReviewedAt: item.lastReviewedAt ?? null,
    nextReviewAt: item.nextReviewAt ?? null,
    createdAt: item.createdAt ?? fallbackNow,
    updatedAt: item.updatedAt ?? fallbackNow,
  };
}

export class WebWordRepository implements WordRepository {
  private words: Word[] = [];

  constructor() {
    this.loadOrSeed();
  }

  private loadOrSeed(): void {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Word[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.words = parsed.map((w) => ({
            ...w,
            lapseCount: w.lapseCount ?? 0,
          }));
          return;
        }
      }
    } catch {
      // ignore corrupted storage and re-seed
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const seedWords = require('../../../assets/data/initial_words.json') as SeedWordRow[];
    const now = Date.now();
    this.words = Array.isArray(seedWords)
      ? seedWords.map((item) => normalizeSeedWord(item, now))
      : [];
    this.persist();
  }

  private persist(): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.words));
    } catch {
      // ignore storage quota errors
    }
  }

  async getAll(): Promise<Word[]> {
    return [...this.words].sort((a, b) => b.createdAt - a.createdAt);
  }

  async getByFilter(filter: StudyFilter): Promise<Word[]> {
    if (filter === 'ALL_RANDOM') {
      return [...this.words];
    }
    const targetStar: StarLevel = filter === 'STAR_1' ? 1 : filter === 'STAR_2' ? 2 : 3;
    return this.words.filter((w) => w.star === targetStar);
  }

  async getById(id: string): Promise<Word | null> {
    return this.words.find((w) => w.id === id) ?? null;
  }

  async findByWord(word: string): Promise<Word | null> {
    const trimmed = word.trim().toLowerCase();
    if (!trimmed) return null;
    return this.words.find((w) => w.word.trim().toLowerCase() === trimmed) ?? null;
  }

  async search(query: string, star?: StarLevel): Promise<Word[]> {
    const trimmed = query.trim().toLowerCase();
    return this.words
      .filter((w) => {
        if (star && w.star !== star) return false;
        if (!trimmed) return true;
        return (
          w.word.toLowerCase().includes(trimmed) ||
          w.meaning.toLowerCase().includes(trimmed)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getStats(): Promise<WordStats> {
    const stats: WordStats = { total: 0, star1: 0, star2: 0, star3: 0 };
    for (const w of this.words) {
      stats.total += 1;
      if (w.star === 1) stats.star1 += 1;
      else if (w.star === 2) stats.star2 += 1;
      else if (w.star === 3) stats.star3 += 1;
    }
    return stats;
  }

  async getTodayReviewedCount(now: number = Date.now()): Promise<number> {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startMs = startOfToday.getTime();
    return this.words.filter(
      (w) => w.lastReviewedAt !== null && w.lastReviewedAt >= startMs
    ).length;
  }

  async create(input: CreateWordInput): Promise<Word> {
    const now = Date.now();
    const created: Word = {
      id: generateId(),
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
      createdAt: now,
      updatedAt: now,
    };
    this.words.unshift(created);
    this.persist();
    return created;
  }

  async update(id: string, input: UpdateWordInput): Promise<Word> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx === -1) {
      throw new Error(`Word not found: ${id}`);
    }
    const existing = this.words[idx];
    const updated: Word = {
      ...existing,
      word: input.word.trim(),
      meaning: input.meaning.trim(),
      exampleEn: input.exampleEn.trim(),
      exampleKo: input.exampleKo.trim(),
      star: input.star,
      exampleSource: input.exampleSource ?? existing.exampleSource,
      updatedAt: Date.now(),
    };
    this.words[idx] = updated;
    this.persist();
    return updated;
  }

  async updateStar(id: string, star: StarLevel): Promise<void> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.words[idx] = { ...this.words[idx], star, updatedAt: Date.now() };
      this.persist();
    }
  }

  async recordReview(
    id: string,
    reviewCount: number,
    lastReviewedAt: number,
    nextReviewAt: number
  ): Promise<void> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.words[idx] = {
        ...this.words[idx],
        reviewCount,
        lastReviewedAt,
        nextReviewAt,
        updatedAt: lastReviewedAt,
      };
      this.persist();
    }
  }

  async recordSwipeOutcome(id: string, outcome: SwipeOutcomeInput): Promise<void> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.words[idx] = {
        ...this.words[idx],
        reviewCount: outcome.reviewCount,
        lapseCount: outcome.lapseCount,
        lastReviewedAt: outcome.lastReviewedAt,
        nextReviewAt: outcome.nextReviewAt,
        star: outcome.star,
        updatedAt: outcome.lastReviewedAt,
      };
      this.persist();
    }
  }

  async delete(id: string): Promise<void> {
    this.words = this.words.filter((w) => w.id !== id);
    this.persist();
  }

  async importWords(words: Word[], mode: ImportMode): Promise<ImportResult> {
    let imported = 0;
    let skipped = 0;
    const map = new Map(this.words.map((w) => [w.id, w]));

    for (const item of words) {
      if (map.has(item.id)) {
        if (mode === 'overwrite') {
          map.set(item.id, item);
          imported += 1;
        } else {
          skipped += 1;
        }
      } else {
        map.set(item.id, item);
        imported += 1;
      }
    }

    this.words = Array.from(map.values());
    this.persist();
    return { imported, skipped };
  }
}

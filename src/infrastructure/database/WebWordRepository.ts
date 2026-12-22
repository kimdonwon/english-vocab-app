import {
  CreateWordInput,
  Folder,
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
import { seedFsrsFromCounts } from '../../domain/services/WordScheduler';

const WORDS_STORAGE_KEY = 'my_vocab_words_v1';
const FOLDERS_STORAGE_KEY = 'my_vocab_folders_v1';
const WORDS_PER_FOLDER = 30;

interface SeedWordRow {
  id: string;
  folderId?: string | null;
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

function formatDayFolder(index: number): { id: string; name: string } {
  const num = String(index + 1).padStart(2, '0');
  return {
    id: `folder-day-${num}`,
    name: `Day ${num}`,
  };
}

function normalizeSeedWord(item: SeedWordRow, fallbackNow: number, index: number): Word {
  const star: StarLevel = item.star === 2 || item.star === 3 ? item.star : 1;
  const createdAt = (item.createdAt ?? fallbackNow) + index;
  return {
    id: item.id,
    folderId: item.folderId ?? null,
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
    fsrsStability: 0,
    fsrsDifficulty: 0,
    fsrsState: 0,
    fsrsScheduledDays: 0,
    createdAt,
    updatedAt: item.updatedAt ?? createdAt,
  };
}

export class WebWordRepository implements WordRepository {
  private words: Word[] = [];
  private folders: Folder[] = [];

  constructor() {
    this.loadOrSeed();
  }

  private loadOrSeed(): void {
    let loadedWords: Word[] | null = null;
    let loadedFolders: Folder[] | null = null;

    try {
      const rawWords = globalThis.localStorage?.getItem(WORDS_STORAGE_KEY);
      if (rawWords) {
        const parsed = JSON.parse(rawWords) as Word[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          loadedWords = parsed.map((w) => {
            const rc = w.reviewCount ?? 0;
            const lc = w.lapseCount ?? 0;
            const hasFsrs = typeof w.fsrsStability === 'number' && typeof w.fsrsState === 'number';
            const fallback = seedFsrsFromCounts(rc, lc);
            const rawState = w.fsrsState;
            const fsrsState: FsrsState =
              rawState === 1 || rawState === 2 || rawState === 3 ? rawState : 0;
            return {
              ...w,
              folderId: w.folderId ?? null,
              lapseCount: lc,
              fsrsStability: hasFsrs ? w.fsrsStability : fallback.fsrsStability,
              fsrsDifficulty: hasFsrs ? w.fsrsDifficulty : fallback.fsrsDifficulty,
              fsrsState: hasFsrs ? fsrsState : fallback.fsrsState,
              fsrsScheduledDays: hasFsrs ? w.fsrsScheduledDays : fallback.fsrsScheduledDays,
            };
          });
        }
      }
      const rawFolders = globalThis.localStorage?.getItem(FOLDERS_STORAGE_KEY);
      if (rawFolders) {
        const parsedF = JSON.parse(rawFolders) as Folder[];
        if (Array.isArray(parsedF)) {
          loadedFolders = parsedF;
        }
      }
    } catch {
      // ignore corrupted storage
    }

    const now = Date.now();

    if (!loadedWords) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const seedWords = require('../../../assets/data/initial_words.json') as SeedWordRow[];
      loadedWords = Array.isArray(seedWords)
        ? seedWords.map((item, idx) => normalizeSeedWord(item, now, idx))
        : [];
    }

    // 기존 단어에 폴더가 아직 없으면 30개씩 Day 01 ~ Day NN 자동 분할
    if (!loadedFolders || loadedFolders.length === 0) {
      const folderCount = Math.ceil(loadedWords.length / WORDS_PER_FOLDER);
      const generatedFolders: Folder[] = [];
      for (let i = 0; i < folderCount; i++) {
        const f = formatDayFolder(i);
        generatedFolders.push({
          id: f.id,
          name: f.name,
          createdAt: now + i,
          updatedAt: now + i,
        });
      }
      loadedWords = loadedWords.map((w, idx) => {
        if (w.folderId) return w;
        const f = formatDayFolder(Math.floor(idx / WORDS_PER_FOLDER));
        return { ...w, folderId: f.id };
      });
      loadedFolders = generatedFolders;
    }

    this.words = loadedWords;
    this.folders = loadedFolders;
    this.persistWords();
    this.persistFolders();
  }

  private persistWords(): void {
    try {
      globalThis.localStorage?.setItem(WORDS_STORAGE_KEY, JSON.stringify(this.words));
    } catch {
      // ignore quota errors
    }
  }

  private persistFolders(): void {
    try {
      globalThis.localStorage?.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(this.folders));
    } catch {
      // ignore quota errors
    }
  }

  // Folder helper methods used by WebFolderRepository
  getFoldersInternal(): Folder[] {
    return [...this.folders].sort((a, b) => a.createdAt - b.createdAt);
  }

  getWordCountByFolderInternal(): {
    counts: Map<string, number>;
    reviewedCounts: Map<string, number>;
    unassignedCount: number;
  } {
    const counts = new Map<string, number>();
    const reviewedCounts = new Map<string, number>();
    let unassignedCount = 0;
    for (const w of this.words) {
      if (!w.folderId) {
        unassignedCount += 1;
      } else {
        counts.set(w.folderId, (counts.get(w.folderId) ?? 0) + 1);
        if (w.reviewCount > 0) {
          reviewedCounts.set(w.folderId, (reviewedCounts.get(w.folderId) ?? 0) + 1);
        }
      }
    }
    return { counts, reviewedCounts, unassignedCount };
  }

  createFolderInternal(name: string): Folder {
    const now = Date.now();
    const folder: Folder = {
      id: generateId(),
      name: name.trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.folders.push(folder);
    this.persistFolders();
    return folder;
  }

  renameFolderInternal(id: string, name: string): Folder {
    const idx = this.folders.findIndex((f) => f.id === id);
    if (idx === -1) throw new Error(`Folder not found: ${id}`);
    const updated: Folder = {
      ...this.folders[idx],
      name: name.trim(),
      updatedAt: Date.now(),
    };
    this.folders[idx] = updated;
    this.persistFolders();
    return updated;
  }

  deleteFolderInternal(id: string): void {
    this.folders = this.folders.filter((f) => f.id !== id);
    this.words = this.words.map((w) => (w.folderId === id ? { ...w, folderId: null } : w));
    this.persistFolders();
    this.persistWords();
  }

  importFoldersInternal(incoming: Folder[], mode: ImportMode): void {
    const map = new Map(this.folders.map((f) => [f.id, f]));
    for (const f of incoming) {
      if (!map.has(f.id) || mode === 'overwrite') {
        map.set(f.id, f);
      }
    }
    this.folders = Array.from(map.values());
    this.persistFolders();
  }

  async getAll(): Promise<Word[]> {
    return [...this.words].sort((a, b) => b.createdAt - a.createdAt);
  }

  async getByFilter(filter: StudyFilter, folderId?: string): Promise<Word[]> {
    return this.words
      .filter((w) => {
        if (filter !== 'ALL_RANDOM') {
          const targetStar: StarLevel = filter === 'STAR_1' ? 1 : filter === 'STAR_2' ? 2 : 3;
          if (w.star !== targetStar) return false;
        }
        if (folderId === UNASSIGNED_FOLDER_FILTER) {
          if (w.folderId !== null) return false;
        } else if (folderId) {
          if (w.folderId !== folderId) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async getById(id: string): Promise<Word | null> {
    return this.words.find((w) => w.id === id) ?? null;
  }

  async findByWord(word: string): Promise<Word | null> {
    const trimmed = word.trim().toLowerCase();
    if (!trimmed) return null;
    return this.words.find((w) => w.word.trim().toLowerCase() === trimmed) ?? null;
  }

  async search(query: string, star?: StarLevel, folderId?: string): Promise<Word[]> {
    const trimmed = query.trim().toLowerCase();
    return this.words
      .filter((w) => {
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
      })
      .sort((a, b) => b.createdAt - a.createdAt);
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
    this.words.unshift(created);
    this.persistWords();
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
      folderId: input.folderId !== undefined ? input.folderId : existing.folderId,
      word: input.word.trim(),
      meaning: input.meaning.trim(),
      exampleEn: input.exampleEn.trim(),
      exampleKo: input.exampleKo.trim(),
      star: input.star,
      exampleSource: input.exampleSource ?? existing.exampleSource,
      updatedAt: Date.now(),
    };
    this.words[idx] = updated;
    this.persistWords();
    return updated;
  }

  async updateStar(id: string, star: StarLevel): Promise<void> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.words[idx] = { ...this.words[idx], star, updatedAt: Date.now() };
      this.persistWords();
    }
  }

  async moveToFolder(id: string, folderId: string | null): Promise<void> {
    const idx = this.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      this.words[idx] = { ...this.words[idx], folderId, updatedAt: Date.now() };
      this.persistWords();
    }
  }

  async moveUnassignedToFolder(folderId: string): Promise<number> {
    const now = Date.now();
    let moved = 0;
    this.words = this.words.map((w) => {
      if (!w.folderId) {
        moved += 1;
        return { ...w, folderId, updatedAt: now };
      }
      return w;
    });
    if (moved > 0) {
      this.persistWords();
    }
    return moved;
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
      this.persistWords();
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
        fsrsStability: outcome.fsrsStability,
        fsrsDifficulty: outcome.fsrsDifficulty,
        fsrsState: outcome.fsrsState,
        fsrsScheduledDays: outcome.fsrsScheduledDays,
        updatedAt: outcome.lastReviewedAt,
      };
      this.persistWords();
    }
  }

  async delete(id: string): Promise<void> {
    this.words = this.words.filter((w) => w.id !== id);
    this.persistWords();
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
    this.persistWords();
    return { imported, skipped };
  }
}

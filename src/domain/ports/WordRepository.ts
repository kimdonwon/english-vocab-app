import {
  CreateWordInput,
  FsrsState,
  StarLevel,
  StudyFilter,
  UpdateWordInput,
  Word,
  WordStats,
} from '../models/Word';

export type ImportMode = 'skip' | 'overwrite';

export interface ImportResult {
  imported: number;
  skipped: number;
}

export interface SwipeOutcomeInput {
  reviewCount: number;
  lapseCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  star: StarLevel;
  fsrsStability: number;
  fsrsDifficulty: number;
  fsrsState: FsrsState;
  fsrsScheduledDays: number;
}

export const UNASSIGNED_FOLDER_FILTER = '__UNASSIGNED__';

export interface WordRepository {
  getRevision(): number;
  getAll(): Promise<Word[]>;
  getByFilter(filter: StudyFilter, folderId?: string): Promise<Word[]>;
  getById(id: string): Promise<Word | null>;
  findByWord(word: string): Promise<Word | null>;
  search(query: string, star?: StarLevel, folderId?: string): Promise<Word[]>;
  getStats(): Promise<WordStats>;
  getTodayReviewedCount(now?: number): Promise<number>;
  create(input: CreateWordInput): Promise<Word>;
  update(id: string, input: UpdateWordInput): Promise<Word>;
  updateStar(id: string, star: StarLevel): Promise<void>;
  moveToFolder(id: string, folderId: string | null): Promise<void>;
  moveUnassignedToFolder(folderId: string): Promise<number>;
  recordReview(
    id: string,
    reviewCount: number,
    lastReviewedAt: number,
    nextReviewAt: number
  ): Promise<void>;
  recordSwipeOutcome(id: string, outcome: SwipeOutcomeInput): Promise<void>;
  delete(id: string): Promise<void>;
  importWords(words: Word[], mode: ImportMode): Promise<ImportResult>;
}

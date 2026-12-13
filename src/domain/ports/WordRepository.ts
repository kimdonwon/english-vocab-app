import {
  CreateWordInput,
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

export interface WordRepository {
  getAll(): Promise<Word[]>;
  getByFilter(filter: StudyFilter): Promise<Word[]>;
  getById(id: string): Promise<Word | null>;
  findByWord(word: string): Promise<Word | null>;
  search(query: string, star?: StarLevel): Promise<Word[]>;
  getStats(): Promise<WordStats>;
  create(input: CreateWordInput): Promise<Word>;
  update(id: string, input: UpdateWordInput): Promise<Word>;
  updateStar(id: string, star: StarLevel): Promise<void>;
  recordReview(
    id: string,
    reviewCount: number,
    lastReviewedAt: number,
    nextReviewAt: number
  ): Promise<void>;
  delete(id: string): Promise<void>;
  importWords(words: Word[], mode: ImportMode): Promise<ImportResult>;
}

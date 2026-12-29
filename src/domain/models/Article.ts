import { Word } from './Word';

export type ArticleCategory = 'EMAIL' | 'MEETING' | 'PROJECT' | 'INCIDENT' | 'REVIEW';

export interface ArticleParagraph {
  en: string;
  ko: string;
}

export interface GlossaryEntry {
  lemma: string;
  meaning: string;
}

export interface Article {
  id: string;
  number: number;
  category: ArticleCategory;
  titleEn: string;
  titleKo: string;
  summaryKo?: string[];
  contextMeta: string;
  readMinutes: number;
  paragraphs: ArticleParagraph[];
  glossary: Record<string, GlossaryEntry>;
}

export interface ParagraphToken {
  text: string;
  isWord: boolean;
  sentenceEn: string;
  sentenceKo: string;
  matchedWord: Word | null;
  matchType: 'exact' | 'lemma' | null;
}

export interface ArticleMatchSummary {
  matchedWordCount: number;
  priorityWordCount: number;
}

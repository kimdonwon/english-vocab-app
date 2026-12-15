import { Article, ArticleCategory } from '../models/Article';
import { Word } from '../models/Word';

export interface ArticleGenerator {
  isAvailable(): boolean;
  generateFromWords(words: Word[], category: ArticleCategory): Promise<Article>;
}

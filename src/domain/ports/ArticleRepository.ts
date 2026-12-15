import { Article } from '../models/Article';

export interface ArticleRepository {
  getAll(): Article[];
  getById(id: string): Article | null;
  getReadArticleIds(): string[];
  isRead(id: string): boolean;
  setRead(id: string, read: boolean): void;
}

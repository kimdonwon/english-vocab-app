import { Article } from '../../domain/models/Article';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const BUNDLED_ARTICLES = require('../../../assets/data/business_articles.json') as Article[];

export class LocalArticleRepository implements ArticleRepository {
  private readonly articles: Article[];

  constructor(private readonly settingsService: SettingsService) {
    this.articles = Array.isArray(BUNDLED_ARTICLES)
      ? [...BUNDLED_ARTICLES].sort((a, b) => a.number - b.number)
      : [];
  }

  getAll(): Article[] {
    return this.articles;
  }

  getById(id: string): Article | null {
    return this.articles.find((a) => a.id === id) ?? null;
  }

  getReadArticleIds(): string[] {
    return this.settingsService.getReadArticleIds();
  }

  isRead(id: string): boolean {
    return this.settingsService.getReadArticleIds().includes(id);
  }

  setRead(id: string, read: boolean): void {
    this.settingsService.setArticleRead(id, read);
  }
}

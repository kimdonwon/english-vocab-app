import { Article } from '../../domain/models/Article';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { SettingsService } from '../../domain/ports/SettingsService';

let cachedArticles: Article[] | null = null;
let cachedById: Map<string, Article> | null = null;

function loadBundledArticles(): Article[] {
  if (cachedArticles) {
    return cachedArticles;
  }
  // 읽기 탭 최초 진입 시점까지 293KB JSON 파싱 지연
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const raw = require('../../../assets/data/business_articles.json') as Article[];
  cachedArticles = Array.isArray(raw) ? [...raw].sort((a, b) => a.number - b.number) : [];
  cachedById = new Map(cachedArticles.map((a) => [a.id, a]));
  return cachedArticles;
}

export class LocalArticleRepository implements ArticleRepository {
  constructor(private readonly settingsService: SettingsService) {}

  getAll(): Article[] {
    return loadBundledArticles();
  }

  getById(id: string): Article | null {
    loadBundledArticles();
    return cachedById?.get(id) ?? null;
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

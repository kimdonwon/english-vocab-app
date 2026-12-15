import { Article, ArticleCategory } from '../../domain/models/Article';
import { ArticleGenerator } from '../../domain/ports/ArticleGenerator';
import { Word } from '../../domain/models/Word';

export class ManualArticleGeneratorStub implements ArticleGenerator {
  isAvailable(): boolean {
    return false;
  }

  async generateFromWords(_words: Word[], _category: ArticleCategory): Promise<Article> {
    throw new Error('AI 아티클 실시간 생성 기능은 아직 연결되지 않았습니다.');
  }
}

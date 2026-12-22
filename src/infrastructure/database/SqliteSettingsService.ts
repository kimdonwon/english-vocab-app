import { DailyGoalOption, DailyRecentPoolSnapshot } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { getSetting, setSetting } from './sqliteClient';

const AUTO_TTS_KEY = 'auto_tts';
const DAILY_GOAL_KEY = 'daily_goal';
const BEST_RUSH_SCORE_KEY = 'best_rush_score';
const READ_ARTICLES_KEY = 'read_article_ids';
const DAILY_RECENT_POOL_KEY = 'daily_recent_pool';

function parseStringArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

function parseDailyRecentPool(raw: string | null): DailyRecentPoolSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DailyRecentPoolSnapshot> | null;
    if (
      parsed &&
      typeof parsed.dateKey === 'string' &&
      Array.isArray(parsed.wordIds)
    ) {
      return {
        dateKey: parsed.dateKey,
        wordIds: parsed.wordIds.filter((x): x is string => typeof x === 'string'),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function parseDailyGoal(raw: string | null): DailyGoalOption {
  if (raw === '10') return 10;
  if (raw === '30') return 30;
  if (raw === '50') return 50;
  return 20;
}

function parseNonNegativeInt(raw: string | null): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export class SqliteSettingsService implements SettingsService {
  private autoTts = false;
  private dailyGoal: DailyGoalOption = 20;
  private bestRushScore = 0;
  private readArticleIds: string[] = [];
  private dailyRecentPool: DailyRecentPoolSnapshot | null = null;

  async load(): Promise<void> {
    try {
      const [rawAutoTts, rawDailyGoal, rawBestRush, rawReadIds, rawDailyRecentPool] =
        await Promise.all([
          getSetting(AUTO_TTS_KEY),
          getSetting(DAILY_GOAL_KEY),
          getSetting(BEST_RUSH_SCORE_KEY),
          getSetting(READ_ARTICLES_KEY),
          getSetting(DAILY_RECENT_POOL_KEY),
        ]);
      this.autoTts = rawAutoTts === '1';
      this.dailyGoal = parseDailyGoal(rawDailyGoal);
      this.bestRushScore = parseNonNegativeInt(rawBestRush);
      this.readArticleIds = parseStringArray(rawReadIds);
      this.dailyRecentPool = parseDailyRecentPool(rawDailyRecentPool);
    } catch {
      this.autoTts = false;
      this.dailyGoal = 20;
      this.bestRushScore = 0;
      this.readArticleIds = [];
      this.dailyRecentPool = null;
    }
  }

  getAutoTts(): boolean {
    return this.autoTts;
  }

  setAutoTts(enabled: boolean): void {
    this.autoTts = enabled;
    void setSetting(AUTO_TTS_KEY, enabled ? '1' : '0');
  }

  getDailyGoal(): DailyGoalOption {
    return this.dailyGoal;
  }

  setDailyGoal(goal: DailyGoalOption): void {
    this.dailyGoal = goal;
    void setSetting(DAILY_GOAL_KEY, String(goal));
  }

  getBestRushScore(): number {
    return this.bestRushScore;
  }

  setBestRushScore(score: number): void {
    const safe = Math.max(0, Math.round(score));
    if (safe > this.bestRushScore) {
      this.bestRushScore = safe;
      void setSetting(BEST_RUSH_SCORE_KEY, String(safe));
    }
  }

  getReadArticleIds(): string[] {
    return [...this.readArticleIds];
  }

  setArticleRead(id: string, read: boolean): void {
    const set = new Set(this.readArticleIds);
    if (read) set.add(id);
    else set.delete(id);
    this.readArticleIds = Array.from(set);
    void setSetting(READ_ARTICLES_KEY, JSON.stringify(this.readArticleIds));
  }

  getDailyRecentPool(): DailyRecentPoolSnapshot | null {
    if (!this.dailyRecentPool) return null;
    return {
      dateKey: this.dailyRecentPool.dateKey,
      wordIds: [...this.dailyRecentPool.wordIds],
    };
  }

  setDailyRecentPool(snapshot: DailyRecentPoolSnapshot): void {
    this.dailyRecentPool = {
      dateKey: snapshot.dateKey,
      wordIds: [...snapshot.wordIds],
    };
    void setSetting(DAILY_RECENT_POOL_KEY, JSON.stringify(this.dailyRecentPool));
  }
}

import { DailyGoalOption, DailyRecentPoolSnapshot } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';

const AUTO_TTS_KEY = 'my_vocab_auto_tts';
const DAILY_GOAL_KEY = 'my_vocab_daily_goal';
const BEST_RUSH_SCORE_KEY = 'my_vocab_best_rush_score';
const READ_ARTICLES_KEY = 'my_vocab_read_article_ids';
const DAILY_RECENT_POOL_KEY = 'my_vocab_daily_recent_pool';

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

export class WebSettingsService implements SettingsService {
  private autoTts = false;
  private dailyGoal: DailyGoalOption = 20;
  private bestRushScore = 0;
  private readArticleIds: string[] = [];
  private dailyRecentPool: DailyRecentPoolSnapshot | null = null;

  constructor() {
    try {
      this.autoTts = globalThis.localStorage?.getItem(AUTO_TTS_KEY) === '1';
      this.dailyGoal = parseDailyGoal(globalThis.localStorage?.getItem(DAILY_GOAL_KEY) ?? null);
      this.bestRushScore = parseNonNegativeInt(
        globalThis.localStorage?.getItem(BEST_RUSH_SCORE_KEY) ?? null
      );
      this.readArticleIds = parseStringArray(
        globalThis.localStorage?.getItem(READ_ARTICLES_KEY) ?? null
      );
      this.dailyRecentPool = parseDailyRecentPool(
        globalThis.localStorage?.getItem(DAILY_RECENT_POOL_KEY) ?? null
      );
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
    try {
      globalThis.localStorage?.setItem(AUTO_TTS_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }

  getDailyGoal(): DailyGoalOption {
    return this.dailyGoal;
  }

  setDailyGoal(goal: DailyGoalOption): void {
    this.dailyGoal = goal;
    try {
      globalThis.localStorage?.setItem(DAILY_GOAL_KEY, String(goal));
    } catch {
      // ignore
    }
  }

  getBestRushScore(): number {
    return this.bestRushScore;
  }

  setBestRushScore(score: number): void {
    const safe = Math.max(0, Math.round(score));
    if (safe > this.bestRushScore) {
      this.bestRushScore = safe;
      try {
        globalThis.localStorage?.setItem(BEST_RUSH_SCORE_KEY, String(safe));
      } catch {
        // ignore
      }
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
    try {
      globalThis.localStorage?.setItem(READ_ARTICLES_KEY, JSON.stringify(this.readArticleIds));
    } catch {
      // ignore
    }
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
    try {
      globalThis.localStorage?.setItem(
        DAILY_RECENT_POOL_KEY,
        JSON.stringify(this.dailyRecentPool)
      );
    } catch {
      // ignore
    }
  }
}

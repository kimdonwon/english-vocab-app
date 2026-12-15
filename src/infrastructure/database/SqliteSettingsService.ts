import { DailyGoalOption } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { getSetting, setSetting } from './sqliteClient';

const AUTO_TTS_KEY = 'auto_tts';
const DAILY_GOAL_KEY = 'daily_goal';
const BEST_RUSH_SCORE_KEY = 'best_rush_score';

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

  async load(): Promise<void> {
    try {
      const [rawAutoTts, rawDailyGoal, rawBestRush] = await Promise.all([
        getSetting(AUTO_TTS_KEY),
        getSetting(DAILY_GOAL_KEY),
        getSetting(BEST_RUSH_SCORE_KEY),
      ]);
      this.autoTts = rawAutoTts === '1';
      this.dailyGoal = parseDailyGoal(rawDailyGoal);
      this.bestRushScore = parseNonNegativeInt(rawBestRush);
    } catch {
      this.autoTts = false;
      this.dailyGoal = 20;
      this.bestRushScore = 0;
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
}

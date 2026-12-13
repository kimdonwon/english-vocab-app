import { DailyGoalOption } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';
import { getSetting, setSetting } from './sqliteClient';

const AUTO_TTS_KEY = 'auto_tts';
const DAILY_GOAL_KEY = 'daily_goal';

function parseDailyGoal(raw: string | null): DailyGoalOption {
  if (raw === '10') return 10;
  if (raw === '30') return 30;
  if (raw === '50') return 50;
  return 20;
}

export class SqliteSettingsService implements SettingsService {
  private autoTts = false;
  private dailyGoal: DailyGoalOption = 20;

  async load(): Promise<void> {
    try {
      const [rawAutoTts, rawDailyGoal] = await Promise.all([
        getSetting(AUTO_TTS_KEY),
        getSetting(DAILY_GOAL_KEY),
      ]);
      this.autoTts = rawAutoTts === '1';
      this.dailyGoal = parseDailyGoal(rawDailyGoal);
    } catch {
      this.autoTts = false;
      this.dailyGoal = 20;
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
}

import { DailyGoalOption } from '../../domain/models/Word';
import { SettingsService } from '../../domain/ports/SettingsService';

const AUTO_TTS_KEY = 'my_vocab_auto_tts';
const DAILY_GOAL_KEY = 'my_vocab_daily_goal';

function parseDailyGoal(raw: string | null): DailyGoalOption {
  if (raw === '10') return 10;
  if (raw === '30') return 30;
  if (raw === '50') return 50;
  return 20;
}

export class WebSettingsService implements SettingsService {
  private autoTts = false;
  private dailyGoal: DailyGoalOption = 20;

  constructor() {
    try {
      this.autoTts = globalThis.localStorage?.getItem(AUTO_TTS_KEY) === '1';
      this.dailyGoal = parseDailyGoal(globalThis.localStorage?.getItem(DAILY_GOAL_KEY) ?? null);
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
}

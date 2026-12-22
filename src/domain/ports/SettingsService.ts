import { DailyGoalOption, DailyRecentPoolSnapshot } from '../models/Word';

export interface SettingsService {
  getAutoTts(): boolean;
  setAutoTts(enabled: boolean): void;
  getDailyGoal(): DailyGoalOption;
  setDailyGoal(goal: DailyGoalOption): void;
  getBestRushScore(): number;
  setBestRushScore(score: number): void;
  getReadArticleIds(): string[];
  setArticleRead(id: string, read: boolean): void;
  getDailyRecentPool(): DailyRecentPoolSnapshot | null;
  setDailyRecentPool(snapshot: DailyRecentPoolSnapshot): void;
}

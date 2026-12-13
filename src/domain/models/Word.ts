export type StarLevel = 1 | 2 | 3;

export interface Word {
  id: string;                     // UUID v4
  word: string;                   // 영어 단어 또는 숙어
  meaning: string;                // 한국어 뜻 (다중 뜻은 줄바꿈 \n 구분)
  exampleEn: string;              // 영어 예문
  exampleKo: string;              // 예문 한국어 해석 (선택)
  star: StarLevel;                // 중요도/난이도 (기본값: 1)
  exampleSource: 'manual' | 'ai'; // 추후 AI 자동 예문 구분용
  reviewCount: number;            // 암기 완료(오른쪽 스와이프) 누적 횟수 (기본값: 0)
  lapseCount: number;             // 모름(왼쪽 스와이프) 누적 횟수 (기본값: 0)
  lastReviewedAt: number | null;  // 마지막으로 확인한 시각 (Unix ms)
  nextReviewAt: number | null;    // 망각곡선 기반 다음 권장 복습 시각 (Unix ms)
  createdAt: number;              // 생성 시각 (Unix ms)
  updatedAt: number;              // 수정 시각 (Unix ms)
}

export type StudyFilter = 'ALL_RANDOM' | 'STAR_1' | 'STAR_2' | 'STAR_3';

export type StudyMode = 'NORMAL' | 'MEANING_FIRST' | 'CLOZE';

export type DailyGoalOption = 10 | 20 | 30 | 50;

export interface DailyProgress {
  todayReviewed: number;
  dailyGoal: number;
}

export interface WordStats {
  total: number;
  star1: number;
  star2: number;
  star3: number;
}

export interface CreateWordInput {
  word: string;
  meaning: string;
  exampleEn?: string;
  exampleKo?: string;
  star?: StarLevel;
  exampleSource?: 'manual' | 'ai';
}

export interface UpdateWordInput {
  word: string;
  meaning: string;
  exampleEn: string;
  exampleKo: string;
  star: StarLevel;
  exampleSource?: 'manual' | 'ai';
}

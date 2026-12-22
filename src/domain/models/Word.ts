export type StarLevel = 1 | 2 | 3;

export type FsrsState = 0 | 1 | 2 | 3; // 0: New, 1: Learning, 2: Review, 3: Relearning

export interface Folder {
  id: string;                     // UUID v4
  name: string;                   // 폴더명 (예: "Day 01", "토익 필수")
  createdAt: number;              // 생성 시각 (Unix ms)
  updatedAt: number;              // 수정 시각 (Unix ms)
}

export interface FolderWithCount extends Folder {
  wordCount: number;
  reviewedCount?: number;
}

export interface Word {
  id: string;                     // UUID v4
  folderId: string | null;        // 소속 폴더 ID (미분류는 null)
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
  fsrsStability: number;          // FSRS 기억 안정성 S (일 단위, 기본값: 0)
  fsrsDifficulty: number;         // FSRS 난이도 D (1~10, 기본값: 0)
  fsrsState: FsrsState;           // FSRS 상태 (0: New, 1: Learning, 2: Review, 3: Relearning)
  fsrsScheduledDays: number;      // FSRS 직전 예약 간격(일, 기본값: 0)
  createdAt: number;              // 생성 시각 (Unix ms)
  updatedAt: number;              // 수정 시각 (Unix ms)
}

export type StudyFilter = 'ALL_RANDOM' | 'STAR_1' | 'STAR_2' | 'STAR_3';

export type StudyMode = 'NORMAL' | 'MEANING_FIRST' | 'CLOZE';

export type StudyOrder = 'WEIGHTED_RANDOM' | 'LATEST';

export type ReviewScope = 'SMART' | 'DUE' | 'OLDEST' | 'RECENT' | 'RECENT_60_30';

export interface DailyRecentPoolSnapshot {
  dateKey: string;   // 로컬 날짜 키 (YYYY-MM-DD)
  wordIds: string[]; // 하루 1회 갱신되는 최근 학습 단어 최대 60개 ID
}

export type DailyGoalOption = 10 | 20 | 30 | 50;

export interface SessionHistoryItem {
  wordId: string;
  word: string;
  meaning: string;
  star: StarLevel;
  outcome: 'left' | 'right';
  reviewedAt: number;
}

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
  folderId?: string | null;
  exampleSource?: 'manual' | 'ai';
}

export interface UpdateWordInput {
  word: string;
  meaning: string;
  exampleEn: string;
  exampleKo: string;
  star: StarLevel;
  folderId?: string | null;
  exampleSource?: 'manual' | 'ai';
}

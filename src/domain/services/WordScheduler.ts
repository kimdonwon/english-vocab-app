import type { StarLevel, StudyFilter, Word } from '../models/Word';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WINDOW_12H_MS = 12 * HOUR_MS;
const PURE_RANDOM_RATIO = 0.35;
const MAX_RECENT_EXCLUSION = 15;

const STAR_WEIGHT: Record<StarLevel, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.5,
};

export interface SwipeEvaluationResult {
  reviewCount: number;
  lapseCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  star: StarLevel;
  promotedToLeech: boolean;
}

function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * 누적 확인 횟수별 다음 권장 복습 시각(Unix ms)을 계산한다.
 * - 1회: 1일 뒤
 * - 2회: 3일 뒤
 * - 3회: 7일 뒤
 * - 4회: 14일 뒤
 * - 5회 이상: 30일 뒤
 */
export function computeNextReviewAt(reviewCount: number, now: number = Date.now()): number {
  let days = 1;
  if (reviewCount <= 1) {
    days = 1;
  } else if (reviewCount === 2) {
    days = 3;
  } else if (reviewCount === 3) {
    days = 7;
  } else if (reviewCount === 4) {
    days = 14;
  } else {
    days = 30;
  }
  return now + days * DAY_MS;
}

/**
 * 좌/우 스와이프 결과를 망각곡선 및 Leech 규칙(v1.2)에 따라 평가한다.
 * - right (암기 완료): reviewCount + 1, 다음 복습 주기 연장
 * - left (모름/다시 보기): reviewCount = 0, lapseCount + 1, 즉시 복습 대상, lapseCount >= 3이면 ★3 자동 승급
 */
export function evaluateSwipe(
  word: Word,
  direction: 'left' | 'right',
  now: number = Date.now()
): SwipeEvaluationResult {
  if (direction === 'right') {
    const nextReviewCount = word.reviewCount + 1;
    return {
      reviewCount: nextReviewCount,
      lapseCount: word.lapseCount,
      lastReviewedAt: now,
      nextReviewAt: computeNextReviewAt(nextReviewCount, now),
      star: word.star,
      promotedToLeech: false,
    };
  }

  const nextLapseCount = word.lapseCount + 1;
  const shouldPromote = nextLapseCount >= 3 && word.star < 3;
  const nextStar: StarLevel = nextLapseCount >= 3 ? 3 : word.star;

  return {
    reviewCount: 0,
    lapseCount: nextLapseCount,
    lastReviewedAt: now,
    nextReviewAt: now,
    star: nextStar,
    promotedToLeech: shouldPromote,
  };
}

/**
 * 망각곡선 시점 계수(W_curve)를 계산한다. (v1.6: 0.2 ~ 3.0 완만한 범위)
 */
export function getCurveWeight(word: Word, now: number = Date.now()): number {
  // 오늘 왼쪽 스와이프로 틀린 단어(reviewCount === 0, lapseCount > 0)는 우선 복습
  if (word.reviewCount === 0 && word.lapseCount > 0) {
    return 3.0;
  }

  // 오늘 이미 암기 완료로 확인한 단어: 쿨타임 적용
  if (word.lastReviewedAt !== null && isSameLocalDay(word.lastReviewedAt, now)) {
    return 0.2;
  }

  // 한 번도 안 본 새 단어
  if (word.reviewCount === 0 || word.nextReviewAt === null) {
    return 1.5;
  }

  // 목표 복습일 초과 (오래 안 본 단어: 최우선 복습)
  if (now > word.nextReviewAt + WINDOW_12H_MS) {
    return 3.0;
  }

  // 목표 복습일 임박/도달 (±12시간 이내)
  if (Math.abs(now - word.nextReviewAt) <= WINDOW_12H_MS) {
    return 2.2;
  }

  // 목표 복습일 미도달
  return 0.5;
}

/**
 * 최종 출제 가중치 W = W_base(1.0) * W_curve * W_star
 */
export function calculateWordWeight(
  word: Word,
  filter: StudyFilter,
  now: number = Date.now()
): number {
  const baseWeight = 1.0;
  const curveWeight = getCurveWeight(word, now);
  const starWeight = filter === 'ALL_RANDOM' ? STAR_WEIGHT[word.star] : 1.0;
  return baseWeight * curveWeight * starWeight;
}

/**
 * 최근 본 단어(최대 15개, 소규모 풀은 60%)를 제외하고
 * 순수 랜덤(35%) + 망각곡선 가중치 랜덤(65%) 하이브리드로 다음 단어를 추출한다.
 */
export function pickNextWord(
  words: Word[],
  filter: StudyFilter,
  recentHistoryIds: string[] = [],
  now: number = Date.now(),
  randomFn: () => number = Math.random
): Word | null {
  if (words.length === 0) {
    return null;
  }
  if (words.length === 1) {
    return words[0];
  }

  const maxExclude = Math.min(
    MAX_RECENT_EXCLUSION,
    Math.max(1, Math.floor(words.length * 0.6))
  );
  const recentSet = new Set(recentHistoryIds.slice(-maxExclude));
  let candidates = words.filter((w) => !recentSet.has(w.id));

  if (candidates.length === 0) {
    const lastId = recentHistoryIds[recentHistoryIds.length - 1];
    candidates = words.filter((w) => w.id !== lastId);
  }
  if (candidates.length === 0) {
    candidates = words;
  }

  // 35% 확률로 순수 균등 랜덤 출제 (안 본 단어 골고루 노출)
  if (randomFn() < PURE_RANDOM_RATIO) {
    const idx = Math.floor(randomFn() * candidates.length);
    return candidates[idx] ?? candidates[0];
  }

  const weights = candidates.map((w) => calculateWordWeight(w, filter, now));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  if (totalWeight <= 0) {
    const fallbackIdx = Math.floor(randomFn() * candidates.length);
    return candidates[fallbackIdx];
  }

  let threshold = randomFn() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) {
      return candidates[i];
    }
  }

  return candidates[candidates.length - 1];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 예문 빈칸(Cloze) 모드용: 영어 예문에서 표제어(또는 굴절형)를 `[ ____ ]`로 가린다.
 */
export function maskWordInExample(
  exampleEn: string,
  word: string
): { masked: string; didMask: boolean } {
  const trimmedExample = exampleEn.trim();
  const trimmedWord = word.trim();
  if (!trimmedExample || !trimmedWord) {
    return { masked: trimmedExample, didMask: false };
  }

  // 1) 정확한 단어/숙어 일치 (대소문자 무시, 단어 경계 포함)
  const exactRegex = new RegExp(`\\b${escapeRegExp(trimmedWord)}(?:s|es|ed|d|ing|er|est)?\\b`, 'gi');
  if (exactRegex.test(trimmedExample)) {
    return {
      masked: trimmedExample.replace(exactRegex, '[ ____ ]'),
      didMask: true,
    };
  }

  // 2) 끝이 e/y로 끝나는 단일 단어의 굴절형 매칭 (예: reserve -> reserving, tidy -> tidied)
  if (!trimmedWord.includes(' ') && trimmedWord.length >= 4) {
    const stem = trimmedWord.replace(/[ey]$/i, '');
    const stemRegex = new RegExp(`\\b${escapeRegExp(stem)}[a-z]{0,4}\\b`, 'gi');
    if (stemRegex.test(trimmedExample)) {
      return {
        masked: trimmedExample.replace(stemRegex, '[ ____ ]'),
        didMask: true,
      };
    }
  }

  return { masked: trimmedExample, didMask: false };
}

export const WordScheduler = {
  computeNextReviewAt,
  evaluateSwipe,
  getCurveWeight,
  calculateWordWeight,
  pickNextWord,
  maskWordInExample,
};

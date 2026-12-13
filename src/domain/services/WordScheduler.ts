import type { StarLevel, StudyFilter, Word } from '../models/Word';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WINDOW_12H_MS = 12 * HOUR_MS;

const STAR_WEIGHT: Record<StarLevel, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.5,
};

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
 * 망각곡선 시점 계수(W_curve)를 계산한다.
 */
export function getCurveWeight(word: Word, now: number = Date.now()): number {
  // 오늘 이미 확인한 단어: 쿨타임 적용
  if (word.lastReviewedAt !== null && isSameLocalDay(word.lastReviewedAt, now)) {
    return 0.05;
  }

  // 한 번도 안 본 새 단어
  if (word.reviewCount === 0 || word.nextReviewAt === null) {
    return 2.0;
  }

  // 목표 복습일 초과 (오래 안 본 단어: 최우선 복습)
  if (now > word.nextReviewAt + WINDOW_12H_MS) {
    return 5.0;
  }

  // 목표 복습일 임박/도달 (±12시간 이내)
  if (Math.abs(now - word.nextReviewAt) <= WINDOW_12H_MS) {
    return 3.0;
  }

  // 목표 복습일 미도달
  return 0.3;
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
 * 직전 3개 카드(recentHistoryIds)를 일시 제외하고 가중치 랜덤으로 다음 단어를 추출한다.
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

  const recentSet = new Set(recentHistoryIds.slice(-3));
  let candidates = words.filter((w) => !recentSet.has(w.id));

  // 후보가 모두 최근 3개에 걸린 소규모 단어장에서는 직전 1개만 제외
  if (candidates.length === 0) {
    const lastId = recentHistoryIds[recentHistoryIds.length - 1];
    candidates = words.filter((w) => w.id !== lastId);
  }
  if (candidates.length === 0) {
    candidates = words;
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

export const WordScheduler = {
  computeNextReviewAt,
  getCurveWeight,
  calculateWordWeight,
  pickNextWord,
};

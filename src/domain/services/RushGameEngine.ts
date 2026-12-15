import { Word } from '../models/Word';

export interface RushQuestion {
  id: string;
  word: Word;
  displayedMeaning: string;
  actualMeaning: string;
  isTrue: boolean;
}

export interface RushTier {
  limitMs: number;
  multiplier: number;
  label: string;
  isFever: boolean;
}

export const INITIAL_LIVES = 3;
export const WRONG_FEEDBACK_MS = 2400;

/**
 * 3초 제한시간 내 한눈에 읽히도록 다중 줄 뜻을 핵심 뜻 1~2줄(최대 48자)로 정제한다.
 */
export function formatRushMeaning(rawMeaning: string): string {
  const lines = rawMeaning
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return rawMeaning.trim();
  }

  let primary = lines[0];
  if (primary.length < 14 && lines.length > 1) {
    primary = `${primary} / ${lines[1]}`;
  }

  if (primary.length > 52) {
    return `${primary.slice(0, 50).trim()}…`;
  }
  return primary;
}

/**
 * 연속 콤보에 따른 라운드 제한시간 및 점수 배율 계산 (기본 5.0초 시작).
 */
export function getRushTier(combo: number): RushTier {
  if (combo >= 20) {
    return { limitMs: 2800, multiplier: 4, label: 'FEVER x4', isFever: true };
  }
  if (combo >= 10) {
    return { limitMs: 3500, multiplier: 3, label: 'COMBO x3', isFever: false };
  }
  if (combo >= 5) {
    return { limitMs: 4200, multiplier: 2, label: 'COMBO x2', isFever: false };
  }
  return { limitMs: 5000, multiplier: 1, label: 'x1', isFever: false };
}

/**
 * 기본 100점 × 배율 + 남은 시간 스피드 보너스(최대 +50점).
 */
export function calculateRoundScore(
  comboAfterHit: number,
  remainingMs: number,
  limitMs: number
): number {
  const tier = getRushTier(comboAfterHit);
  const ratio = limitMs > 0 ? Math.max(0, Math.min(1, remainingMs / limitMs)) : 0;
  return Math.round(100 * tier.multiplier + ratio * 50);
}

/**
 * 다음 라운드 문제를 생성한다.
 * - 기본 50% TRUE / 50% FAKE, 연속 4회 동일 정답 방지(Streak Cap) 적용
 * - FAKE 미끼는 정답과 ID/뜻이 다르고 유사한 길이대의 뜻을 우선 선별
 */
export function generateRushQuestion(
  pool: Word[],
  decoyPool: Word[],
  recentWordIds: string[] = [],
  recentOutcomes: boolean[] = [],
  roundSerial = 1
): RushQuestion | null {
  if (pool.length === 0) {
    return null;
  }

  const effectiveDecoys = decoyPool.length >= 2 ? decoyPool : pool;

  // 최근 출제 단어 제외 (풀이 충분할 때)
  const recentSet = new Set(recentWordIds.slice(-Math.min(12, Math.floor(pool.length * 0.5))));
  const candidates = pool.filter((w) => !recentSet.has(w.id));
  const pickPool = candidates.length > 0 ? candidates : pool;
  const target = pickPool[Math.floor(Math.random() * pickPool.length)];
  const actualMeaning = formatRushMeaning(target.meaning);

  // 연속 3회 동일 정답이면 4회째는 강제 반전
  let isTrue = Math.random() < 0.5;
  if (recentOutcomes.length >= 3) {
    const last3 = recentOutcomes.slice(-3);
    if (last3.every((v) => v === true)) {
      isTrue = false;
    } else if (last3.every((v) => v === false)) {
      isTrue = true;
    }
  }

  if (!isTrue) {
    const validDecoys = effectiveDecoys.filter((w) => {
      if (w.id === target.id) return false;
      return formatRushMeaning(w.meaning) !== actualMeaning;
    });

    if (validDecoys.length === 0) {
      // 미끼를 만들 수 없으면 TRUE로 폴백
      isTrue = true;
    } else {
      // 비슷한 길이대(±12자) 우선 선별
      const similarLen = validDecoys.filter(
        (w) => Math.abs(formatRushMeaning(w.meaning).length - actualMeaning.length) <= 12
      );
      const decoySource = similarLen.length > 0 ? similarLen : validDecoys;
      const decoy = decoySource[Math.floor(Math.random() * decoySource.length)];

      return {
        id: `${roundSerial}-${target.id}`,
        word: target,
        displayedMeaning: formatRushMeaning(decoy.meaning),
        actualMeaning,
        isTrue: false,
      };
    }
  }

  return {
    id: `${roundSerial}-${target.id}`,
    word: target,
    displayedMeaning: actualMeaning,
    actualMeaning,
    isTrue: true,
  };
}

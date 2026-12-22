import { Word } from '../models/Word';

export type ChoiceSide = 'left' | 'right';

export interface RushQuestion {
  id: string;
  word: Word;
  leftMeaning: string;
  rightMeaning: string;
  correctSide: ChoiceSide;
  actualMeaning: string;
  decoyWord: string;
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
 * 7초 제한시간 내 한눈에 읽히도록 다중 줄 뜻을 핵심 뜻 1~2줄(최대 48자)로 정제한다.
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

  if (primary.length > 48) {
    return `${primary.slice(0, 46).trim()}…`;
  }
  return primary;
}

export const ROUND_TIME_LIMIT_MS = 7000;

/**
 * 연속 콤보에 따른 점수 배율 계산 (제한시간은 7.0초 고정).
 */
export function getRushTier(combo: number): RushTier {
  if (combo >= 20) {
    return { limitMs: ROUND_TIME_LIMIT_MS, multiplier: 4, label: 'FEVER x4', isFever: true };
  }
  if (combo >= 10) {
    return { limitMs: ROUND_TIME_LIMIT_MS, multiplier: 3, label: 'COMBO x3', isFever: false };
  }
  if (combo >= 5) {
    return { limitMs: ROUND_TIME_LIMIT_MS, multiplier: 2, label: 'COMBO x2', isFever: false };
  }
  return { limitMs: ROUND_TIME_LIMIT_MS, multiplier: 1, label: 'x1', isFever: false };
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
 * 2지선다(맞는 뜻 1개 + 틀린 뜻 1개) 라운드 문제를 생성한다.
 * - 연속 3회 이상 같은 방향 정답 방지(Streak Cap) 적용
 * - 틀린 뜻(미끼)은 정답 단어와 ID/뜻이 다르고 유사한 길이대의 뜻을 우선 선별
 */
export function generateRushQuestion(
  pool: Word[],
  decoyPool: Word[],
  recentWordIds: string[] = [],
  recentCorrectSides: ChoiceSide[] = [],
  roundSerial = 1
): RushQuestion | null {
  if (pool.length === 0) {
    return null;
  }

  const effectiveDecoys = decoyPool.length >= 2 ? decoyPool : pool;

  const recentSet = new Set(recentWordIds.slice(-Math.min(12, Math.floor(pool.length * 0.5))));
  const candidates = pool.filter((w) => !recentSet.has(w.id));
  const pickPool = candidates.length > 0 ? candidates : pool;
  const target = pickPool[Math.floor(Math.random() * pickPool.length)];
  const actualMeaning = formatRushMeaning(target.meaning);

  const validDecoys = effectiveDecoys.filter((w) => {
    if (w.id === target.id) return false;
    return formatRushMeaning(w.meaning) !== actualMeaning;
  });

  if (validDecoys.length === 0) {
    return null;
  }

  const similarLen = validDecoys.filter(
    (w) => Math.abs(formatRushMeaning(w.meaning).length - actualMeaning.length) <= 12
  );
  const decoySource = similarLen.length > 0 ? similarLen : validDecoys;
  const decoy = decoySource[Math.floor(Math.random() * decoySource.length)];
  const decoyMeaning = formatRushMeaning(decoy.meaning);

  // 연속 3회 같은 방향이면 4회째는 반대쪽에 배치
  let correctSide: ChoiceSide = Math.random() < 0.5 ? 'left' : 'right';
  if (recentCorrectSides.length >= 3) {
    const last3 = recentCorrectSides.slice(-3);
    if (last3.every((s) => s === 'left')) {
      correctSide = 'right';
    } else if (last3.every((s) => s === 'right')) {
      correctSide = 'left';
    }
  }

  return {
    id: `${roundSerial}-${target.id}`,
    word: target,
    leftMeaning: correctSide === 'left' ? actualMeaning : decoyMeaning,
    rightMeaning: correctSide === 'right' ? actualMeaning : decoyMeaning,
    correctSide,
    actualMeaning,
    decoyWord: decoy.word,
  };
}

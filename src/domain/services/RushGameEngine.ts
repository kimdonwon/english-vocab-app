import { Word } from '../models/Word';

export type ChoiceSide = 'left' | 'right';
export type RushQuestionMode = 'EN_TO_KO' | 'REVERSE';

export interface RushQuestion {
  id: string;
  word: Word;
  mode: RushQuestionMode;
  promptText: string;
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
export const ROUND_TIME_LIMIT_MS = 7000;
export const FAST_ROUND_TIME_LIMIT_MS = 5000;
export const SPEED_SHIFT_SCORE = 3000;
export const REVERSE_ROUND_INTERVAL = 10;
export const REVERSE_BONUS_SCORE = 100;

/**
 * 제한시간 내 한눈에 읽히도록 다중 줄 뜻을 핵심 뜻 1~2줄(최대 48자)로 정제한다.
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

/**
 * 누적 점수에 따른 라운드 제한시간 계산.
 * 3,000점 도달 전에는 7.0초, 도달 이후에는 5.0초로 고정해 긴장감을 높인다.
 */
export function getRoundTimeLimitMs(score: number): number {
  return score >= SPEED_SHIFT_SCORE ? FAST_ROUND_TIME_LIMIT_MS : ROUND_TIME_LIMIT_MS;
}

/**
 * 연속 콤보에 따른 점수 배율 계산.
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
 * 기본 100점 × 배율 + 남은 시간 스피드 보너스(최대 +50점) + REVERSE 보너스(+100점).
 */
export function calculateRoundScore(
  comboAfterHit: number,
  remainingMs: number,
  limitMs: number,
  isReverse = false
): number {
  const tier = getRushTier(comboAfterHit);
  const ratio = limitMs > 0 ? Math.max(0, Math.min(1, remainingMs / limitMs)) : 0;
  return Math.round(100 * tier.multiplier + ratio * 50 + (isReverse ? REVERSE_BONUS_SCORE : 0));
}

/**
 * Smart Decoy 점수 계산:
 * - 비슷한 철자(첫 글자 / 접두·접미사 / 단어 길이)
 * - 비슷한 뜻 길이(길이 찍기 방지)
 * - 취약 단어(★3 / 오답 2회 이상) 가중치
 */
function scoreDecoyCandidate(target: Word, candidate: Word, actualMeaning: string): number {
  const tWord = target.word.trim().toLowerCase();
  const cWord = candidate.word.trim().toLowerCase();
  const cMeaning = formatRushMeaning(candidate.meaning);

  let score = 0;

  if (tWord[0] && tWord[0] === cWord[0]) {
    score += 4;
  }
  if (tWord.length >= 2 && cWord.length >= 2 && tWord.slice(0, 2) === cWord.slice(0, 2)) {
    score += 4;
  }
  if (tWord.length >= 4 && cWord.length >= 4 && tWord.slice(-3) === cWord.slice(-3)) {
    score += 3;
  }

  const wordLenDiff = Math.abs(tWord.length - cWord.length);
  if (wordLenDiff <= 2) score += 3;
  else if (wordLenDiff <= 4) score += 1;

  const meaningLenDiff = Math.abs(actualMeaning.length - cMeaning.length);
  if (meaningLenDiff <= 8) score += 2;
  else if (meaningLenDiff <= 14) score += 1;

  if (candidate.star === 3 || candidate.lapseCount >= 2) {
    score += 2;
  }

  // 매 라운드 고정된 1쌍만 나오지 않도록 약간의 무작위 변동 부여
  score += Math.random() * 2.5;
  return score;
}

/**
 * 2지선다(맞는 보기 1개 + 헷갈리는 미끼 1개) 라운드 문제를 생성한다.
 * - 매 10라운드(10, 20, 30...)는 한→영 REVERSE 라운드로 출제
 * - 연속 3회 이상 같은 방향 정답 방지(Streak Cap) 적용
 * - Smart Decoy: 철자/접사/길이/취약도가 유사한 단어를 우선 미끼로 선별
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

  const scoredDecoys = validDecoys
    .map((candidate) => ({
      word: candidate,
      score: scoreDecoyCandidate(target, candidate, actualMeaning),
    }))
    .sort((a, b) => b.score - a.score);

  const topSlice = scoredDecoys.slice(0, Math.min(8, scoredDecoys.length));
  const decoy = topSlice[Math.floor(Math.random() * topSlice.length)].word;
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

  const mode: RushQuestionMode =
    roundSerial > 0 && roundSerial % REVERSE_ROUND_INTERVAL === 0 ? 'REVERSE' : 'EN_TO_KO';

  const isReverse = mode === 'REVERSE';
  const correctChoice = isReverse ? target.word : actualMeaning;
  const wrongChoice = isReverse ? decoy.word : decoyMeaning;

  return {
    id: `${roundSerial}-${target.id}`,
    word: target,
    mode,
    promptText: isReverse ? actualMeaning : target.word,
    leftMeaning: correctSide === 'left' ? correctChoice : wrongChoice,
    rightMeaning: correctSide === 'right' ? correctChoice : wrongChoice,
    correctSide,
    actualMeaning,
    decoyWord: decoy.word,
  };
}

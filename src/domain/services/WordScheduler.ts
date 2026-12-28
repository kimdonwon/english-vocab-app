import { Card, createEmptyCard, fsrs, Rating, State } from 'ts-fsrs';
import type {
  DailyRecentPoolSnapshot,
  FsrsState,
  ReviewScope,
  StarLevel,
  StudyFilter,
  Word,
} from '../models/Word';

const DAY_MS = 24 * 60 * 60 * 1000;
const PURE_RANDOM_RATIO = 0.25;
const MAX_RECENT_EXCLUSION = 15;

const STAR_WEIGHT: Record<StarLevel, number> = {
  1: 1.0,
  2: 1.5,
  3: 2.5,
};

/**
 * 2버튼 한 손 스와이프(Again / Good)에 최적화된 FSRS 인스턴스.
 * 세션 내 단기 재출제는 useStudySession이 담당하므로 enable_short_term: false로 설정.
 */
const fsrsEngine = fsrs({
  request_retention: 0.9,
  enable_short_term: false,
});

export interface SwipeEvaluationResult {
  reviewCount: number;
  lapseCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  star: StarLevel;
  fsrsStability: number;
  fsrsDifficulty: number;
  fsrsState: FsrsState;
  fsrsScheduledDays: number;
  promotedToLeech: boolean;
}

export interface SeededFsrsFields {
  fsrsStability: number;
  fsrsDifficulty: number;
  fsrsState: FsrsState;
  fsrsScheduledDays: number;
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
 * 기존 v1~v3 학습 기록(reviewCount, lapseCount)을 FSRS 초기 상태로 변환한다.
 * 마이그레이션 및 구버전 JSON 백업 복원 시 데이터 손실 0% 보장.
 */
export function seedFsrsFromCounts(reviewCount: number, lapseCount: number): SeededFsrsFields {
  if (reviewCount <= 0) {
    if (lapseCount > 0) {
      return {
        fsrsStability: 0.5,
        fsrsDifficulty: Math.min(9.5, 5.5 + lapseCount * 0.6),
        fsrsState: 3,
        fsrsScheduledDays: 0,
      };
    }
    return {
      fsrsStability: 0,
      fsrsDifficulty: 0,
      fsrsState: 0,
      fsrsScheduledDays: 0,
    };
  }

  let stability = 1.5;
  let difficulty = 5.0;
  let scheduledDays = 1;

  if (reviewCount === 2) {
    stability = 4.0;
    difficulty = 4.8;
    scheduledDays = 3;
  } else if (reviewCount === 3) {
    stability = 9.0;
    difficulty = 4.5;
    scheduledDays = 7;
  } else if (reviewCount === 4) {
    stability = 16.0;
    difficulty = 4.2;
    scheduledDays = 14;
  } else if (reviewCount >= 5) {
    stability = 30.0;
    difficulty = 4.0;
    scheduledDays = 30;
  }

  if (lapseCount > 0) {
    difficulty = Math.min(9.5, difficulty + lapseCount * 0.6);
  }

  return {
    fsrsStability: stability,
    fsrsDifficulty: difficulty,
    fsrsState: 2,
    fsrsScheduledDays: scheduledDays,
  };
}

function wordToFsrsCard(word: Word, now: number): Card {
  const base = createEmptyCard(new Date(now));
  const hasFsrs = word.fsrsState !== 0 || word.fsrsStability > 0;
  const seeded = hasFsrs
    ? {
        fsrsStability: word.fsrsStability,
        fsrsDifficulty: word.fsrsDifficulty,
        fsrsState: word.fsrsState,
        fsrsScheduledDays: word.fsrsScheduledDays,
      }
    : seedFsrsFromCounts(word.reviewCount, word.lapseCount);

  if (seeded.fsrsState === 0) {
    return base;
  }

  const lastReviewMs = word.lastReviewedAt ?? now - DAY_MS;
  const elapsedDays = Math.max(0, (now - lastReviewMs) / DAY_MS);

  return {
    ...base,
    due: new Date(word.nextReviewAt ?? now),
    stability: seeded.fsrsStability,
    difficulty: seeded.fsrsDifficulty,
    elapsed_days: elapsedDays,
    scheduled_days: seeded.fsrsScheduledDays,
    reps: Math.max(1, word.reviewCount),
    lapses: word.lapseCount,
    state: seeded.fsrsState as State,
    last_review: new Date(lastReviewMs),
  };
}

function normalizeFsrsState(state: State): FsrsState {
  if (state === State.Learning) return 1;
  if (state === State.Review) return 2;
  if (state === State.Relearning) return 3;
  return 0;
}

const RETRIEVABILITY_BUCKET_MS = 10 * 60 * 1000;
const MAX_RETRIEVABILITY_CACHE = 4000;
const retrievabilityCache = new Map<string, number>();

/**
 * 현재 시점에서의 FSRS 인출 확률 R (0.0 ~ 1.0)을 반환한다.
 * 동일 단어 상태에 대해 10분 단위 버킷 캐싱으로 반복 객체 할당을 방지한다.
 */
export function getRetrievability(word: Word, now: number = Date.now()): number {
  if (word.fsrsState === 0 && word.fsrsStability <= 0 && word.reviewCount <= 0 && word.lapseCount <= 0) {
    return 0;
  }
  const bucket = Math.floor(now / RETRIEVABILITY_BUCKET_MS);
  const cacheKey = `${word.id}|${word.lastReviewedAt ?? 0}|${word.fsrsStability}|${word.fsrsState}|${word.reviewCount}|${word.lapseCount}|${bucket}`;
  const cached = retrievabilityCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const card = wordToFsrsCard(word, now);
  if (card.state === State.New || card.stability <= 0) {
    return 0;
  }
  const ret = fsrsEngine.get_retrievability(card, new Date(now), false);
  const safeRet = typeof ret === 'number' && Number.isFinite(ret) ? ret : 0;

  if (retrievabilityCache.size >= MAX_RETRIEVABILITY_CACHE) {
    retrievabilityCache.clear();
  }
  retrievabilityCache.set(cacheKey, safeRet);
  return safeRet;
}

/**
 * 좌/우 스와이프 결과를 FSRS(Again / Good) + Leech 규칙에 따라 평가한다.
 * - right (암기 완료): Rating.Good -> 안정성(S) 및 다음 복습 간격 지능적 연장
 * - left (모름/다시 보기): Rating.Again -> 완전 초기화 없이 S 감소 + D 상향, lapseCount >= 3이면 ★3 자동 승급
 */
export function evaluateSwipe(
  word: Word,
  direction: 'left' | 'right',
  now: number = Date.now()
): SwipeEvaluationResult {
  const card = wordToFsrsCard(word, now);
  const reviewDate = new Date(now);
  const rating = direction === 'right' ? Rating.Good : Rating.Again;
  const scheduled = fsrsEngine.repeat(card, reviewDate)[rating].card;

  const nextStability = Number(scheduled.stability.toFixed(4));
  const nextDifficulty = Number(scheduled.difficulty.toFixed(4));
  const nextState = normalizeFsrsState(scheduled.state);
  const nextScheduledDays = Math.max(0, Math.round(scheduled.scheduled_days));
  const nextReviewAt =
    direction === 'right' ? Math.max(now + DAY_MS, scheduled.due.getTime()) : now;

  if (direction === 'right') {
    return {
      reviewCount: word.reviewCount + 1,
      lapseCount: word.lapseCount,
      lastReviewedAt: now,
      nextReviewAt,
      star: word.star,
      fsrsStability: nextStability,
      fsrsDifficulty: nextDifficulty,
      fsrsState: nextState,
      fsrsScheduledDays: nextScheduledDays,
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
    fsrsStability: nextStability,
    fsrsDifficulty: nextDifficulty,
    fsrsState: nextState === 0 ? 3 : nextState,
    fsrsScheduledDays: nextScheduledDays,
    promotedToLeech: shouldPromote,
  };
}

/**
 * FSRS Retrievability(인출 확률 R) 기반 출제 가중치(W_curve).
 */
export function getCurveWeight(word: Word, now: number = Date.now()): number {
  const isTodayReviewed = word.lastReviewedAt !== null && isSameLocalDay(word.lastReviewedAt, now);

  // 오늘 왼쪽 스와이프로 틀린 단어(Relearning/오답)는 최우선 복습
  if ((word.reviewCount === 0 && word.lapseCount > 0) || word.fsrsState === 3) {
    return 3.2;
  }

  // 오늘 이미 암기 완료(Good)로 확인한 단어: 쿨타임 적용
  if (isTodayReviewed) {
    return 0.15;
  }

  // 한 번도 안 본 새 단어
  if (word.fsrsState === 0 && word.reviewCount === 0) {
    return 1.4;
  }

  const r = getRetrievability(word, now);
  if (r <= 0.85) return 3.0;
  if (r <= 0.92) return 2.2;
  return 0.45;
}

/**
 * 최종 출제 가중치 W = W_base(1.0) * W_curve * W_star
 */
export function calculateWordWeight(
  word: Word,
  filter: StudyFilter,
  now: number = Date.now()
): number {
  const curveWeight = getCurveWeight(word, now);
  const starWeight = filter === 'ALL_RANDOM' ? STAR_WEIGHT[word.star] : 1.0;
  return curveWeight * starWeight;
}

/**
 * 최근 본 단어(최대 15개, 소규모 풀은 60%)를 제외하고
 * 순수 랜덤(25%) + FSRS 가중치 랜덤(75%) 하이브리드로 다음 단어를 추출한다.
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

const IRREGULAR_VERB_FORMS: Record<string, readonly string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  come: ['came', 'coming', 'comes'],
  go: ['went', 'gone', 'going', 'goes'],
  stand: ['stood', 'standing', 'stands'],
  take: ['took', 'taken', 'taking', 'takes'],
  make: ['made', 'making', 'makes'],
  give: ['gave', 'given', 'giving', 'gives'],
  get: ['got', 'gotten', 'getting', 'gets'],
  put: ['putting', 'puts'],
  set: ['setting', 'sets'],
  run: ['ran', 'running', 'runs'],
  keep: ['kept', 'keeping', 'keeps'],
  hold: ['held', 'holding', 'holds'],
  bring: ['brought', 'bringing', 'brings'],
  find: ['found', 'finding', 'finds'],
  know: ['knew', 'known', 'knowing', 'knows'],
  think: ['thought', 'thinking', 'thinks'],
  see: ['saw', 'seen', 'seeing', 'sees'],
  say: ['said', 'saying', 'says'],
  tell: ['told', 'telling', 'tells'],
  feel: ['felt', 'feeling', 'feels'],
  leave: ['left', 'leaving', 'leaves'],
  break: ['broke', 'broken', 'breaking', 'breaks'],
  dry: ['dried', 'drying', 'dries'],
  fall: ['fell', 'fallen', 'falling', 'falls'],
  grow: ['grew', 'grown', 'growing', 'grows'],
  hang: ['hung', 'hanged', 'hanging', 'hangs'],
  lay: ['laid', 'laying', 'lays'],
  lead: ['led', 'leading', 'leads'],
  pay: ['paid', 'paying', 'pays'],
  rise: ['rose', 'risen', 'rising', 'rises'],
  send: ['sent', 'sending', 'sends'],
  show: ['showed', 'shown', 'showing', 'shows'],
  sit: ['sat', 'sitting', 'sits'],
  speak: ['spoke', 'spoken', 'speaking', 'speaks'],
  spend: ['spent', 'spending', 'spends'],
  wear: ['wore', 'worn', 'wearing', 'wears'],
  win: ['won', 'winning', 'wins'],
  write: ['wrote', 'written', 'writing', 'writes'],
  bringup: ['brought'],
};

/**
 * 예문 빈칸(Cloze) 모드용: 영어 예문에서 표제어(또는 불규칙·굴절형 숙어)를 `[ ____ ]`로 가린다.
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

  // 2) 다어 숙어/구동사의 첫 동사 불규칙·굴절형 매칭 (예: dry up -> dried up, come forward -> came forward)
  if (trimmedWord.includes(' ')) {
    const tokens = trimmedWord.split(/\s+/);
    const first = tokens[0].toLowerCase();
    const rest = tokens.slice(1).map(escapeRegExp).join('\\s+');
    const variants = [
      `${escapeRegExp(first)}(?:s|es|ed|d|ing)?`,
      ...(IRREGULAR_VERB_FORMS[first] ?? []),
    ];
    if (first.endsWith('y') && first.length >= 3) {
      variants.push(`${escapeRegExp(first.slice(0, -1))}ied`);
    }
    const phraseRegex = new RegExp(`\\b(?:${variants.join('|')})\\s+${rest}\\b`, 'gi');
    if (phraseRegex.test(trimmedExample)) {
      return {
        masked: trimmedExample.replace(phraseRegex, '[ ____ ]'),
        didMask: true,
      };
    }

    // "be bound to do"처럼 끝의 "to do" / "sb" / "sth" 제거 후 앞 핵심 구문 매칭
    const coreTokens = tokens.filter((t) => !/^(?:do|sb|sth|oneself)$/i.test(t));
    if (coreTokens.length >= 2 && coreTokens.length < tokens.length) {
      const coreFirst = coreTokens[0].toLowerCase();
      const coreRest = coreTokens.slice(1).map(escapeRegExp).join('\\s+');
      const coreVariants = [
        `${escapeRegExp(coreFirst)}(?:s|es|ed|d|ing)?`,
        ...(IRREGULAR_VERB_FORMS[coreFirst] ?? []),
      ];
      const coreRegex = new RegExp(`\\b(?:${coreVariants.join('|')})\\s+${coreRest}\\b`, 'gi');
      if (coreRegex.test(trimmedExample)) {
        return {
          masked: trimmedExample.replace(coreRegex, '[ ____ ]'),
          didMask: true,
        };
      }
    }
  }

  // 3) 단일 단어 불규칙 / 어간 굴절형 매칭 (예: reserve -> reserving, tidy -> tidied)
  if (!trimmedWord.includes(' ')) {
    const irregulars = IRREGULAR_VERB_FORMS[trimmedWord.toLowerCase()];
    if (irregulars && irregulars.length > 0) {
      const irrRegex = new RegExp(`\\b(?:${irregulars.join('|')})\\b`, 'gi');
      if (irrRegex.test(trimmedExample)) {
        return {
          masked: trimmedExample.replace(irrRegex, '[ ____ ]'),
          didMask: true,
        };
      }
    }

    if (trimmedWord.length >= 4) {
      const stem = trimmedWord.replace(/[ey]$/i, '');
      const stemRegex = new RegExp(`\\b${escapeRegExp(stem)}[a-z]{0,4}\\b`, 'gi');
      if (stemRegex.test(trimmedExample)) {
        return {
          masked: trimmedExample.replace(stemRegex, '[ ____ ]'),
          didMask: true,
        };
      }
    }
  }

  return { masked: trimmedExample, didMask: false };
}

export const DEFAULT_RECENT_REVIEW_DAYS = 3;
export const DAILY_RECENT_POOL_SIZE = 60;
export const DAILY_RECENT_SAMPLE_SIZE = 30;

export interface ReviewCounts {
  totalReviewed: number;
  dueCount: number;
  recentCount: number;
  oldestCount: number;
  dailyRecentCount: number;
  dailyRecentPoolCount: number;
}

export interface ResolvedDailyRecentPool {
  snapshot: DailyRecentPoolSnapshot;
  didRefresh: boolean;
  words: Word[];
}

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isWordReviewed(word: Word): boolean {
  return word.lastReviewedAt !== null || word.reviewCount > 0 || word.fsrsState !== 0;
}

export function isWordDueForReview(word: Word, now: number = Date.now()): boolean {
  if ((word.reviewCount === 0 && word.lapseCount > 0) || word.fsrsState === 3) {
    return true;
  }
  return word.nextReviewAt !== null && word.nextReviewAt <= now;
}

/**
 * 가장 최근에 학습한 단어 상위 N개(기본 60개)의 ID를 추출한다.
 */
export function buildDailyRecent60Pool(
  words: Word[],
  poolSize: number = DAILY_RECENT_POOL_SIZE
): string[] {
  return words
    .filter((w) => isWordReviewed(w))
    .sort((a, b) => (b.lastReviewedAt ?? 0) - (a.lastReviewedAt ?? 0))
    .slice(0, poolSize)
    .map((w) => w.id);
}

/**
 * 하루에 한 번만 갱신되는 '최근 학습 60개' 스냅샷을 해석한다.
 * - 오늘 날짜(YYYY-MM-DD)와 일치하는 유효 스냅샷이 있으면 재계산하지 않고 그대로 유지한다.
 * - 날짜가 바뀌었거나 스냅샷이 없거나 모두 삭제된 경우에만 새로 60개를 갱신한다.
 */
export function resolveDailyRecentPool(
  words: Word[],
  saved: DailyRecentPoolSnapshot | null,
  now: number = Date.now(),
  poolSize: number = DAILY_RECENT_POOL_SIZE
): ResolvedDailyRecentPool {
  const todayKey = getLocalDateKey(now);
  const wordById = new Map<string, Word>();
  for (const w of words) {
    wordById.set(w.id, w);
  }

  if (saved && saved.dateKey === todayKey && saved.wordIds.length > 0) {
    const existingWords: Word[] = [];
    const seen = new Set<string>();
    for (const id of saved.wordIds) {
      if (seen.has(id)) continue;
      const found = wordById.get(id);
      if (found) {
        seen.add(id);
        existingWords.push(found);
      }
    }
    if (existingWords.length > 0) {
      return {
        snapshot: saved,
        didRefresh: false,
        words: existingWords,
      };
    }
  }

  const freshIds = buildDailyRecent60Pool(words, poolSize);
  const freshWords = freshIds
    .map((id) => wordById.get(id))
    .filter((w): w is Word => w !== undefined);

  return {
    snapshot: { dateKey: todayKey, wordIds: freshIds },
    didRefresh: true,
    words: freshWords,
  };
}

/**
 * 일일 60개 풀에서 30개를 무작위 선별(Fisher-Yates)해 복습 큐로 반환한다.
 */
export function buildDailyRecent30Queue(
  poolWords: Word[],
  sampleSize: number = DAILY_RECENT_SAMPLE_SIZE,
  randomFn: () => number = Math.random
): Word[] {
  const shuffled = [...poolWords];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(sampleSize, shuffled.length));
}

/**
 * 복습 전용 모드용 카운트 집계 (새 단어는 제외).
 */
export function getReviewCounts(
  words: Word[],
  now: number = Date.now(),
  recentDays: number = DEFAULT_RECENT_REVIEW_DAYS,
  dailyRecentPoolCount?: number
): ReviewCounts {
  const recentCutoff = now - recentDays * DAY_MS;
  let totalReviewed = 0;
  let dueCount = 0;
  let recentCount = 0;

  for (const w of words) {
    const due = isWordDueForReview(w, now);
    if (due) {
      dueCount += 1;
    }
    if (isWordReviewed(w)) {
      totalReviewed += 1;
      if (w.lastReviewedAt !== null && w.lastReviewedAt >= recentCutoff) {
        recentCount += 1;
      }
    }
  }

  const resolvedPoolCount =
    dailyRecentPoolCount ?? Math.min(DAILY_RECENT_POOL_SIZE, totalReviewed);

  return {
    totalReviewed,
    dueCount,
    recentCount,
    oldestCount: totalReviewed,
    dailyRecentPoolCount: resolvedPoolCount,
    dailyRecentCount: Math.min(DAILY_RECENT_SAMPLE_SIZE, resolvedPoolCount),
  };
}

/**
 * 새 단어를 제외하고 이미 학습한 단어만으로 복습 큐를 구성한다.
 * - DUE: 망각 임박(nextReviewAt <= now) 및 오답/재학습 단어 (인출 확률 R 낮은 순)
 * - OLDEST: 한 번 이상 본 모든 단어 (가장 오래 안 본 순)
 * - RECENT: 최근 N일(기본 3일) 내 학습한 단어 (가장 최근 학습 순)
 * - RECENT_60_30: 최근 60개(하루 1회 갱신) 중 30개 랜덤 선별
 * - SMART: 1순위 DUE → 2순위 RECENT → 3순위 OLDEST (중복 제거)
 */
export function buildReviewQueue(
  words: Word[],
  scope: ReviewScope,
  now: number = Date.now(),
  recentDays: number = DEFAULT_RECENT_REVIEW_DAYS
): Word[] {
  const reviewedWords = words.filter((w) => isWordReviewed(w) || isWordDueForReview(w, now));
  if (reviewedWords.length === 0) {
    return [];
  }

  if (scope === 'RECENT_60_30') {
    const top60 = [...reviewedWords]
      .sort((a, b) => (b.lastReviewedAt ?? 0) - (a.lastReviewedAt ?? 0))
      .slice(0, DAILY_RECENT_POOL_SIZE);
    return buildDailyRecent30Queue(top60);
  }

  const dueSorted = reviewedWords
    .filter((w) => isWordDueForReview(w, now))
    .sort((a, b) => {
      const aRelearn = (a.reviewCount === 0 && a.lapseCount > 0) || a.fsrsState === 3 ? 0 : 1;
      const bRelearn = (b.reviewCount === 0 && b.lapseCount > 0) || b.fsrsState === 3 ? 0 : 1;
      if (aRelearn !== bRelearn) return aRelearn - bRelearn;
      const rDiff = getRetrievability(a, now) - getRetrievability(b, now);
      if (Math.abs(rDiff) > 0.0001) return rDiff;
      return (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0);
    });

  if (scope === 'DUE') {
    return dueSorted;
  }

  const recentCutoff = now - recentDays * DAY_MS;
  const recentSorted = reviewedWords
    .filter((w) => w.lastReviewedAt !== null && w.lastReviewedAt >= recentCutoff)
    .sort((a, b) => (b.lastReviewedAt ?? 0) - (a.lastReviewedAt ?? 0));

  if (scope === 'RECENT') {
    return recentSorted;
  }

  const oldestSorted = [...reviewedWords].sort(
    (a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0)
  );

  if (scope === 'OLDEST') {
    return oldestSorted;
  }

  // SMART: 1순위 DUE → 2순위 RECENT → 3순위 OLDEST
  const seen = new Set<string>();
  const combined: Word[] = [];
  const pushUnique = (list: Word[]) => {
    for (const w of list) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        combined.push(w);
      }
    }
  };
  pushUnique(dueSorted);
  pushUnique(recentSorted);
  pushUnique(oldestSorted);
  return combined;
}

export const WordScheduler = {
  seedFsrsFromCounts,
  getRetrievability,
  evaluateSwipe,
  getCurveWeight,
  calculateWordWeight,
  pickNextWord,
  maskWordInExample,
  getLocalDateKey,
  isWordReviewed,
  isWordDueForReview,
  buildDailyRecent60Pool,
  resolveDailyRecentPool,
  buildDailyRecent30Queue,
  getReviewCounts,
  buildReviewQueue,
};

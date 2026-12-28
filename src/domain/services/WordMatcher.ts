import {
  Article,
  ArticleMatchSummary,
  GlossaryEntry,
  ParagraphToken,
} from '../models/Article';
import { Word } from '../models/Word';

const IRREGULAR_FORMS: Record<string, readonly string[]> = {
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
};

const IRREGULAR_TO_BASE = new Map<string, string>();
for (const [base, forms] of Object.entries(IRREGULAR_FORMS)) {
  for (const form of forms) {
    IRREGULAR_TO_BASE.set(form, base);
  }
}

export interface WordLookupIndex {
  singleWords: Map<string, Word>;
  phrases: Map<string, Word>;
  maxPhraseWords: number;
}

export interface DuplicateCheckResult {
  matchedWord: Word;
  matchType: 'exact' | 'lemma';
}

function normalizeTokenKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '');
}

/**
 * 단어 표면형으로부터 원형(lemma) 후보들을 우선순위 순으로 생성한다.
 */
export function generateLemmaCandidates(rawSurface: string): string[] {
  const cleaned = normalizeTokenKey(rawSurface).replace(/'s$/i, '');
  if (!cleaned) return [];

  const out: string[] = [cleaned];
  const add = (cand: string) => {
    if (cand.length >= 2 && !out.includes(cand)) {
      out.push(cand);
    }
  };

  const irregularBase = IRREGULAR_TO_BASE.get(cleaned);
  if (irregularBase) {
    add(irregularBase);
  }

  if (cleaned.endsWith('ies') && cleaned.length > 4) {
    add(`${cleaned.slice(0, -3)}y`);
  }
  if (cleaned.endsWith('ied') && cleaned.length > 4) {
    add(`${cleaned.slice(0, -3)}y`);
  }
  if (cleaned.endsWith('es') && cleaned.length > 3) {
    add(cleaned.slice(0, -2));
    add(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith('s') && !cleaned.endsWith('ss') && cleaned.length > 3) {
    add(cleaned.slice(0, -1));
  }
  if (cleaned.endsWith('ed') && cleaned.length > 4) {
    const stem = cleaned.slice(0, -2);
    add(stem);
    add(`${stem}e`);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      add(stem.slice(0, -1));
    }
  }
  if (cleaned.endsWith('ing') && cleaned.length > 5) {
    const stem = cleaned.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      add(stem.slice(0, -1));
    }
  }

  return out;
}

/**
 * 내 단어장으로부터 고속 O(1) 조회 인덱스 구축 (단일 단어 + 다어 숙어 + 불규칙 숙어 변형).
 */
export function buildWordLookupIndex(words: Word[]): WordLookupIndex {
  const singleWords = new Map<string, Word>();
  const phrases = new Map<string, Word>();
  let maxPhraseWords = 1;

  for (const w of words) {
    const key = w.word.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!key) continue;

    if (!key.includes(' ')) {
      if (!singleWords.has(key)) {
        singleWords.set(key, w);
      }
      continue;
    }

    const parts = key.split(' ');
    maxPhraseWords = Math.max(maxPhraseWords, parts.length);
    if (!phrases.has(key)) {
      phrases.set(key, w);
    }

    // 숙어 첫 동사의 굴절형/불규칙형도 phrase 맵에 등록해 본문 매칭률 극대화
    const first = parts[0];
    const rest = parts.slice(1).join(' ');
    const firstVariants = new Set<string>([
      `${first}s`,
      `${first}es`,
      `${first}ed`,
      `${first}d`,
      `${first}ing`,
      ...(IRREGULAR_FORMS[first] ?? []),
    ]);
    if (first.endsWith('y') && first.length >= 3) {
      firstVariants.add(`${first.slice(0, -1)}ied`);
    }
    for (const fv of firstVariants) {
      const variantPhrase = `${fv} ${rest}`;
      if (!phrases.has(variantPhrase)) {
        phrases.set(variantPhrase, w);
      }
    }
  }

  return { singleWords, phrases, maxPhraseWords };
}

/**
 * 선택한 단어나 숙어가 내 DB에 이미 등록되어 있는지(정확 일치 + 원형 추정) 검사한다.
 */
export function findDuplicateWord(
  surface: string,
  index: WordLookupIndex
): DuplicateCheckResult | null {
  const normalizedPhrase = surface.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalizedPhrase) return null;

  if (normalizedPhrase.includes(' ')) {
    const exactPhrase = index.phrases.get(normalizedPhrase);
    if (exactPhrase) {
      return {
        matchedWord: exactPhrase,
        matchType: exactPhrase.word.trim().toLowerCase() === normalizedPhrase ? 'exact' : 'lemma',
      };
    }
  }

  const candidates = generateLemmaCandidates(normalizedPhrase);
  for (let i = 0; i < candidates.length; i++) {
    const hit = index.singleWords.get(candidates[i]);
    if (hit) {
      return {
        matchedWord: hit,
        matchType: i === 0 ? 'exact' : 'lemma',
      };
    }
  }

  return null;
}

/**
 * 아티클 내장 glossary와 형태소 후보를 바탕으로 새 단어 저장 시 권장 원형(lemma)을 제안한다.
 */
export function suggestLemma(
  surface: string,
  glossary?: Record<string, GlossaryEntry>
): string {
  const cleanedPhrase = surface.trim().toLowerCase().replace(/\s+/g, ' ');
  if (glossary) {
    const direct = glossary[cleanedPhrase];
    if (direct?.lemma) return direct.lemma;
    const candidates = generateLemmaCandidates(cleanedPhrase);
    for (const c of candidates) {
      if (glossary[c]?.lemma) return glossary[c].lemma;
    }
  }
  if (cleanedPhrase.includes(' ')) {
    return cleanedPhrase;
  }
  const cands = generateLemmaCandidates(cleanedPhrase);
  // 굴절형이면 어간(2번째 후보) 또는 원문 유지
  return cands[0] ?? cleanedPhrase;
}

function getSentenceBounds(text: string): { start: number; end: number; sentence: string }[] {
  const bounds: { start: number; end: number; sentence: string }[] = [];
  const regex = /[^.!?]+(?:[.!?]+["']?|$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed) {
      bounds.push({
        start: match.index,
        end: match.index + raw.length,
        sentence: trimmed,
      });
    }
  }
  if (bounds.length === 0 && text.trim()) {
    bounds.push({ start: 0, end: text.length, sentence: text.trim() });
  }
  return bounds;
}

function findSentenceAt(
  bounds: { start: number; end: number; sentence: string }[],
  offset: number
): string {
  for (const b of bounds) {
    if (offset >= b.start && offset < b.end) {
      return b.sentence;
    }
  }
  return bounds[0]?.sentence ?? '';
}

interface PreParsedChunk {
  text: string;
  lower: string;
  start: number;
  end: number;
  isWord: boolean;
  isWhitespaceOnly: boolean;
  sentenceEn: string;
  lemmaCandidates: string[];
}

const MAX_PARSED_PARAGRAPH_CACHE = 500;
const parsedParagraphCache = new Map<string, PreParsedChunk[]>();

function getPreParsedParagraph(enText: string): PreParsedChunk[] {
  const cached = parsedParagraphCache.get(enText);
  if (cached) {
    return cached;
  }

  const sentenceBounds = getSentenceBounds(enText);
  const chunks: PreParsedChunk[] = [];
  const wordRegex = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(enText)) !== null) {
    if (match.index > lastIndex) {
      const gap = enText.slice(lastIndex, match.index);
      chunks.push({
        text: gap,
        lower: '',
        start: lastIndex,
        end: match.index,
        isWord: false,
        isWhitespaceOnly: /^\s+$/.test(gap),
        sentenceEn: '',
        lemmaCandidates: [],
      });
    }
    const wordText = match[0];
    chunks.push({
      text: wordText,
      lower: wordText.toLowerCase(),
      start: match.index,
      end: match.index + wordText.length,
      isWord: true,
      isWhitespaceOnly: false,
      sentenceEn: findSentenceAt(sentenceBounds, match.index),
      lemmaCandidates: generateLemmaCandidates(wordText),
    });
    lastIndex = match.index + wordText.length;
  }

  if (lastIndex < enText.length) {
    const tail = enText.slice(lastIndex);
    chunks.push({
      text: tail,
      lower: '',
      start: lastIndex,
      end: enText.length,
      isWord: false,
      isWhitespaceOnly: /^\s+$/.test(tail),
      sentenceEn: '',
      lemmaCandidates: [],
    });
  }

  if (parsedParagraphCache.size >= MAX_PARSED_PARAGRAPH_CACHE) {
    parsedParagraphCache.clear();
  }
  parsedParagraphCache.set(enText, chunks);
  return chunks;
}

function matchSingleFromCandidates(
  candidates: string[],
  index: WordLookupIndex
): DuplicateCheckResult | null {
  for (let i = 0; i < candidates.length; i++) {
    const hit = index.singleWords.get(candidates[i]);
    if (hit) {
      return {
        matchedWord: hit,
        matchType: i === 0 ? 'exact' : 'lemma',
      };
    }
  }
  return null;
}

/**
 * 영어 문단을 인라인 탭 가능한 단어/숙어/구두점 토큰으로 분할한다.
 * 문장 경계·단어 분리·원형 후보는 캐시된 사전 파싱 결과를 재사용한다.
 */
export function tokenizeParagraph(
  enText: string,
  koText: string,
  index: WordLookupIndex
): ParagraphToken[] {
  const rawChunks = getPreParsedParagraph(enText);
  const tokens: ParagraphToken[] = [];
  let i = 0;

  while (i < rawChunks.length) {
    const cur = rawChunks[i];
    if (!cur.isWord) {
      tokens.push({
        text: cur.text,
        isWord: false,
        sentenceEn: '',
        sentenceKo: koText,
        matchedWord: null,
        matchType: null,
      });
      i += 1;
      continue;
    }

    // 숙어 우선 매칭 (예: cur + ' ' + word + ...)
    let matchedPhraseSpanEndChunk = -1;
    let matchedPhraseWord: Word | null = null;

    if (index.maxPhraseWords > 1) {
      let phraseKey = cur.lower;
      let scanIdx = i;
      let wordCount = 1;

      while (wordCount < index.maxPhraseWords && scanIdx + 2 < rawChunks.length) {
        const spaceChunk = rawChunks[scanIdx + 1];
        const nextWordChunk = rawChunks[scanIdx + 2];
        if (!spaceChunk.isWhitespaceOnly || !nextWordChunk.isWord) {
          break;
        }
        phraseKey = `${phraseKey} ${nextWordChunk.lower}`;
        wordCount += 1;
        scanIdx += 2;

        const hit = index.phrases.get(phraseKey);
        if (hit) {
          matchedPhraseWord = hit;
          matchedPhraseSpanEndChunk = scanIdx;
        }
      }
    }

    if (matchedPhraseWord && matchedPhraseSpanEndChunk > i) {
      const spanText = enText.slice(cur.start, rawChunks[matchedPhraseSpanEndChunk].end);
      tokens.push({
        text: spanText,
        isWord: true,
        sentenceEn: cur.sentenceEn,
        sentenceKo: koText,
        matchedWord: matchedPhraseWord,
        matchType:
          matchedPhraseWord.word.trim().toLowerCase() === spanText.toLowerCase()
            ? 'exact'
            : 'lemma',
      });
      i = matchedPhraseSpanEndChunk + 1;
      continue;
    }

    const dup = matchSingleFromCandidates(cur.lemmaCandidates, index);
    tokens.push({
      text: cur.text,
      isWord: true,
      sentenceEn: cur.sentenceEn,
      sentenceKo: koText,
      matchedWord: dup?.matchedWord ?? null,
      matchType: dup?.matchType ?? null,
    });
    i += 1;
  }

  return tokens;
}

/**
 * 아티클 본문 전체에 포함된 내 단어장 단어 수 및 우선 복습(★3/Leech) 단어 수를 집계한다.
 * 토큰 객체 할당 없이 사전 파싱된 청크를 직접 스캔하여 고속 집계한다.
 */
export function countArticleWordMatches(
  article: Article,
  index: WordLookupIndex
): ArticleMatchSummary {
  const matchedIds = new Set<string>();
  const priorityIds = new Set<string>();

  const recordHit = (w: Word) => {
    matchedIds.add(w.id);
    if (w.star === 3 || w.lapseCount >= 3) {
      priorityIds.add(w.id);
    }
  };

  for (const p of article.paragraphs) {
    const rawChunks = getPreParsedParagraph(p.en);
    let i = 0;

    while (i < rawChunks.length) {
      const cur = rawChunks[i];
      if (!cur.isWord) {
        i += 1;
        continue;
      }

      let matchedPhraseSpanEndChunk = -1;
      let matchedPhraseWord: Word | null = null;

      if (index.maxPhraseWords > 1) {
        let phraseKey = cur.lower;
        let scanIdx = i;
        let wordCount = 1;

        while (wordCount < index.maxPhraseWords && scanIdx + 2 < rawChunks.length) {
          const spaceChunk = rawChunks[scanIdx + 1];
          const nextWordChunk = rawChunks[scanIdx + 2];
          if (!spaceChunk.isWhitespaceOnly || !nextWordChunk.isWord) {
            break;
          }
          phraseKey = `${phraseKey} ${nextWordChunk.lower}`;
          wordCount += 1;
          scanIdx += 2;

          const hit = index.phrases.get(phraseKey);
          if (hit) {
            matchedPhraseWord = hit;
            matchedPhraseSpanEndChunk = scanIdx;
          }
        }
      }

      if (matchedPhraseWord && matchedPhraseSpanEndChunk > i) {
        recordHit(matchedPhraseWord);
        i = matchedPhraseSpanEndChunk + 1;
        continue;
      }

      const dup = matchSingleFromCandidates(cur.lemmaCandidates, index);
      if (dup) {
        recordHit(dup.matchedWord);
      }
      i += 1;
    }
  }

  return {
    matchedWordCount: matchedIds.size,
    priorityWordCount: priorityIds.size,
  };
}

export interface ArticleWordContext {
  sentenceEn: string;
  sentenceKo: string;
}

/**
 * 아티클 본문에 등장한 내 단어장 단어들과 해당 글에서의 첫 등장 문맥 문장을 함께 추출한다.
 */
export function extractArticleWordsWithContext(
  article: Article,
  allWords: Word[]
): { words: Word[]; contextByWordId: Record<string, ArticleWordContext> } {
  const index = buildWordLookupIndex(allWords);
  const seenIds = new Set<string>();
  const words: Word[] = [];
  const contextByWordId: Record<string, ArticleWordContext> = {};

  for (const p of article.paragraphs) {
    const tokens = tokenizeParagraph(p.en, p.ko, index);
    for (const t of tokens) {
      if (t.matchedWord && !seenIds.has(t.matchedWord.id)) {
        seenIds.add(t.matchedWord.id);
        words.push(t.matchedWord);
        if (t.sentenceEn) {
          contextByWordId[t.matchedWord.id] = {
            sentenceEn: t.sentenceEn,
            sentenceKo: t.sentenceKo,
          };
        }
      }
    }
  }

  return { words, contextByWordId };
}

/**
 * 아티클 본문에 등장한 내 단어장 단어들을 중복 없이 등장 순서대로 반환한다.
 */
export function extractMatchedWordsFromArticle(
  article: Article,
  allWords: Word[]
): Word[] {
  return extractArticleWordsWithContext(article, allWords).words;
}

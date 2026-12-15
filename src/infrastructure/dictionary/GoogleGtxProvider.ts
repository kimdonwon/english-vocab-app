const POS_KO_MAP: Record<string, string> = {
  noun: '명사',
  verb: '동사',
  adjective: '형용사',
  adverb: '부사',
  preposition: '전치사',
  conjunction: '접속사',
  pronoun: '대명사',
  interjection: '감탄사',
  exclamation: '감탄사',
  abbreviation: '약어',
  auxiliary: '조동사',
};

export interface GoogleGtxWordResult {
  koreanMeanings: string[];
  formattedMeaning: string;
}

/**
 * Google Translate GTX 엔드포인트(dt=bd 품사별 사전 + dt=t 번역)로 한국어 뜻을 조회한다.
 */
export async function lookupGoogleGtxWord(
  word: string
): Promise<GoogleGtxWordResult | null> {
  const cleaned = word.trim();
  if (!cleaned) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&dt=bd&q=${encodeURIComponent(
      cleaned
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;

    const json = (await res.json()) as unknown;
    if (!Array.isArray(json)) return null;

    const dictArr = json[1];
    const koreanMeanings: string[] = [];

    if (Array.isArray(dictArr) && dictArr.length > 0) {
      let idx = 1;
      for (const entry of dictArr) {
        if (!Array.isArray(entry)) continue;
        const rawPos = typeof entry[0] === 'string' ? entry[0].toLowerCase() : '';
        const termsRaw = Array.isArray(entry[1]) ? entry[1] : [];
        const terms = termsRaw
          .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          .slice(0, 3);
        if (terms.length === 0) continue;

        const posKo = POS_KO_MAP[rawPos] ?? rawPos;
        const prefix = posKo ? `[${posKo}] ` : '';
        koreanMeanings.push(`${idx}. ${prefix}${terms.join(', ')}`);
        idx += 1;
        if (koreanMeanings.length >= 3) break;
      }
    }

    // 숙어/복합어 등으로 품사 사전 배열이 비어 있으면 일반 번역(dt=t)으로 폴백
    if (koreanMeanings.length === 0 && Array.isArray(json[0])) {
      const translatedParts = (json[0] as unknown[])
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join('')
        .trim();

      if (translatedParts && translatedParts.toLowerCase() !== cleaned.toLowerCase()) {
        koreanMeanings.push(translatedParts);
      }
    }

    if (koreanMeanings.length === 0) return null;

    return {
      koreanMeanings,
      formattedMeaning: koreanMeanings.join('\n'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * 영어 예문을 한국어로 번역한다 (sampleExampleEn 존재 시 사용).
 */
export async function translateSentenceToKo(sentence: string): Promise<string | undefined> {
  const cleaned = sentence.trim();
  if (!cleaned) return undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&q=${encodeURIComponent(
      cleaned
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return undefined;

    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || !Array.isArray(json[0])) return undefined;

    const translated = (json[0] as unknown[])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();

    return translated || undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

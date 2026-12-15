export interface DictionaryLookupOutcome {
  phonetic?: string;
  englishDefinitions: string[];
}

/**
 * 아티클 내장 glossary에 없는 일반 단어를 눌렀을 때 무료 영어 사전 API(dictionaryapi.dev)로 보조 조회한다.
 * 오프라인이거나 실패 시 null을 반환해 수동 입력 흐름을 방해하지 않는다.
 */
export async function lookupFreeDictionary(
  word: string
): Promise<DictionaryLookupOutcome | null> {
  const cleaned = word.trim().toLowerCase();
  if (!cleaned || cleaned.includes(' ')) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`,
      { signal: controller.signal }
    );
    if (!res.ok) {
      return null;
    }
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || json.length === 0) {
      return null;
    }

    const first = json[0] as {
      phonetic?: string;
      meanings?: {
        partOfSpeech?: string;
        definitions?: { definition?: string }[];
      }[];
    };

    const defs: string[] = [];
    for (const m of first.meanings ?? []) {
      const pos = m.partOfSpeech ? `[${m.partOfSpeech}] ` : '';
      for (const d of (m.definitions ?? []).slice(0, 2)) {
        if (d.definition) {
          defs.push(`${pos}${d.definition}`);
        }
        if (defs.length >= 3) break;
      }
      if (defs.length >= 3) break;
    }

    if (defs.length === 0) {
      return null;
    }

    return {
      phonetic: first.phonetic,
      englishDefinitions: defs,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export interface DictionaryLookupOutcome {
  phonetic?: string;
  englishDefinitions: string[];
  sampleExampleEn?: string;
}

/**
 * 무료 영어 사전 API(dictionaryapi.dev)로 발음기호·영영 뜻·예문을 보조 조회한다.
 * 오프라인이거나 실패 시 null을 반환한다.
 */
export async function lookupFreeDictionary(
  word: string
): Promise<DictionaryLookupOutcome | null> {
  const cleaned = word.trim().toLowerCase();
  if (!cleaned || cleaned.includes(' ')) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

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
        definitions?: { definition?: string; example?: string }[];
      }[];
    };

    const defs: string[] = [];
    let sampleExampleEn: string | undefined;

    for (const m of first.meanings ?? []) {
      const pos = m.partOfSpeech ? `[${m.partOfSpeech}] ` : '';
      for (const d of (m.definitions ?? []).slice(0, 2)) {
        if (d.definition && defs.length < 3) {
          defs.push(`${pos}${d.definition}`);
        }
        if (!sampleExampleEn && typeof d.example === 'string' && d.example.trim()) {
          sampleExampleEn = d.example.trim();
        }
      }
      if (defs.length >= 3 && sampleExampleEn) break;
    }

    if (defs.length === 0 && !sampleExampleEn && !first.phonetic) {
      return null;
    }

    return {
      phonetic: first.phonetic,
      englishDefinitions: defs,
      sampleExampleEn,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

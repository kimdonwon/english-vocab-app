export type DictionarySource = 'glossary' | 'free_api' | 'ai';

export interface DictionaryLookupOptions {
  /** 추후 AI 문맥 뜻 추출용 (선택) */
  contextSentence?: string;
}

export interface DictionaryLookupResult {
  word: string;
  phonetic?: string;
  /** 품사 포맷이 정규화된 한국어 뜻 목록 (예: "1. [명사] 병목, 좁은 통로") */
  koreanMeanings: string[];
  /** 입력칸에 바로 채울 수 있는 줄바꿈 조합 문자열 (최대 3줄) */
  formattedMeaning: string;
  /** 참고용 영영사전 뜻 */
  englishDefinitions: string[];
  /** 사전에서 찾은 영어 예문 (없으면 undefined) */
  sampleExampleEn?: string;
  /** 영어 예문의 한국어 번역 (sampleExampleEn 존재 시 자동 번역) */
  sampleExampleKo?: string;
  source: DictionarySource;
}

export interface DictionaryService {
  lookup(
    word: string,
    options?: DictionaryLookupOptions
  ): Promise<DictionaryLookupResult | null>;
}

import {
  DictionaryLookupOptions,
  DictionaryLookupResult,
  DictionaryService,
} from '../../domain/ports/DictionaryService';
import { lookupFreeDictionary } from './FreeDictionaryLookup';
import { lookupGoogleGtxWord, translateSentenceToKo } from './GoogleGtxProvider';

const CACHE_MAX_ENTRIES = 200;
const CACHE_TTL_MS = 30 * 60 * 1000;

interface CacheEntry {
  value: DictionaryLookupResult;
  expiresAt: number;
}

export class CompositeDictionaryService implements DictionaryService {
  private readonly cache = new Map<string, CacheEntry>();

  async lookup(
    word: string,
    _options?: DictionaryLookupOptions
  ): Promise<DictionaryLookupResult | null> {
    const cleaned = word.trim();
    if (!cleaned) return null;

    const cacheKey = cleaned.toLowerCase();
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const [gtxSettled, freeDictSettled] = await Promise.allSettled([
      lookupGoogleGtxWord(cleaned),
      lookupFreeDictionary(cleaned),
    ]);

    const gtx = gtxSettled.status === 'fulfilled' ? gtxSettled.value : null;
    const freeDict = freeDictSettled.status === 'fulfilled' ? freeDictSettled.value : null;

    if (!gtx && !freeDict) {
      return null;
    }

    let sampleExampleKo: string | undefined;
    if (freeDict?.sampleExampleEn) {
      sampleExampleKo = await translateSentenceToKo(freeDict.sampleExampleEn);
    }

    const result: DictionaryLookupResult = {
      word: cleaned,
      phonetic: freeDict?.phonetic,
      koreanMeanings: gtx?.koreanMeanings ?? [],
      formattedMeaning: gtx?.formattedMeaning ?? '',
      englishDefinitions: freeDict?.englishDefinitions ?? [],
      sampleExampleEn: freeDict?.sampleExampleEn,
      sampleExampleKo,
      source: 'free_api',
    };

    this.setInCache(cacheKey, result);
    return result;
  }

  private getFromCache(key: string): DictionaryLookupResult | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    // LRU: 최근 조회 항목을 뒤로 이동
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  private setInCache(key: string, value: DictionaryLookupResult): void {
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }
}

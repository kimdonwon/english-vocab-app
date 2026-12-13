import { TtsRate, TtsService } from '../../domain/ports/TtsService';

const TTS_RATE_KEY = 'my_vocab_tts_rate';

function parseTtsRate(raw: string | null): TtsRate {
  if (raw === '0.8') return 0.8;
  if (raw === '1.2') return 1.2;
  return 1.0;
}

export class WebTtsService implements TtsService {
  private rate: TtsRate = 1.0;

  constructor() {
    try {
      this.rate = parseTtsRate(globalThis.localStorage?.getItem(TTS_RATE_KEY) ?? null);
    } catch {
      this.rate = 1.0;
    }
  }

  speak(text: string, rateOverride?: TtsRate): void {
    const trimmed = text.trim();
    if (!trimmed || typeof globalThis.speechSynthesis === 'undefined') {
      return;
    }
    globalThis.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = 'en-US';
    utterance.rate = rateOverride ?? this.rate;
    globalThis.speechSynthesis.speak(utterance);
  }

  stop(): void {
    if (typeof globalThis.speechSynthesis !== 'undefined') {
      globalThis.speechSynthesis.cancel();
    }
  }

  getRate(): TtsRate {
    return this.rate;
  }

  setRate(rate: TtsRate): void {
    this.rate = rate;
    try {
      globalThis.localStorage?.setItem(TTS_RATE_KEY, String(rate));
    } catch {
      // ignore
    }
  }
}

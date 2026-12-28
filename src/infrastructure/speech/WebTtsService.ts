import { TtsRate, TtsService } from '../../domain/ports/TtsService';
import { scoreEnglishVoice, splitTextIntoSentences } from '../../domain/services/SpeechText';

const TTS_RATE_KEY = 'my_vocab_tts_rate';

function parseTtsRate(raw: string | null): TtsRate {
  if (raw === '0.8') return 0.8;
  if (raw === '1.2') return 1.2;
  return 1.0;
}

export class WebTtsService implements TtsService {
  private rate: TtsRate = 1.0;
  private bestVoice: SpeechSynthesisVoice | null = null;
  private playbackSession = 0;

  constructor() {
    try {
      this.rate = parseTtsRate(globalThis.localStorage?.getItem(TTS_RATE_KEY) ?? null);
    } catch {
      this.rate = 1.0;
    }

    if (typeof globalThis.speechSynthesis !== 'undefined') {
      this.pickBestVoice();
      try {
        globalThis.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.pickBestVoice();
        });
      } catch {
        // ignore unsupported listener
      }
    }
  }

  private pickBestVoice(): SpeechSynthesisVoice | null {
    if (typeof globalThis.speechSynthesis === 'undefined') {
      return null;
    }
    try {
      const voices = globalThis.speechSynthesis.getVoices();
      let bestScore = -1;
      let chosen: SpeechSynthesisVoice | null = null;

      for (const v of voices) {
        const s = scoreEnglishVoice({
          name: v.name,
          lang: v.lang,
          identifier: v.voiceURI,
        });
        if (s > bestScore) {
          bestScore = s;
          chosen = v;
        }
      }

      if (chosen && bestScore > 0) {
        this.bestVoice = chosen;
      }
      return this.bestVoice;
    } catch {
      return null;
    }
  }

  speak(text: string, rateOverride?: TtsRate, onDone?: () => void): void {
    const sentences = splitTextIntoSentences(text);
    if (sentences.length === 0 || typeof globalThis.speechSynthesis === 'undefined') {
      onDone?.();
      return;
    }

    const voice = this.bestVoice ?? this.pickBestVoice();
    const rate = rateOverride ?? this.rate;

    this.playbackSession += 1;
    const mySession = this.playbackSession;
    globalThis.speechSynthesis.cancel();

    const speakAt = (idx: number) => {
      if (mySession !== this.playbackSession) {
        return;
      }
      if (idx >= sentences.length) {
        onDone?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(sentences[idx]);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || 'en-US';
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = rate;
      utterance.onend = () => {
        speakAt(idx + 1);
      };
      utterance.onerror = () => {
        if (mySession === this.playbackSession) {
          onDone?.();
        }
      };

      globalThis.speechSynthesis.speak(utterance);
    };

    speakAt(0);
  }

  stop(): void {
    this.playbackSession += 1;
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

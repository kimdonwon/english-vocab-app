import * as Speech from 'expo-speech';
import { TtsRate, TtsService } from '../../domain/ports/TtsService';
import { scoreEnglishVoice, splitTextIntoSentences } from '../../domain/services/SpeechText';
import { getSetting, setSetting } from '../database/sqliteClient';

const TTS_RATE_SETTING_KEY = 'tts_rate';

function parseTtsRate(raw: string | null): TtsRate {
  if (raw === '0.8') return 0.8;
  if (raw === '1.2') return 1.2;
  return 1.0;
}

export class ExpoTtsService implements TtsService {
  private rate: TtsRate = 1.0;
  private preferredVoiceId: string | undefined = undefined;
  private preferredLang = 'en-US';
  private loadedVoices = false;
  private playbackSession = 0;

  async loadSavedRate(): Promise<TtsRate> {
    try {
      const saved = await getSetting(TTS_RATE_SETTING_KEY);
      this.rate = parseTtsRate(saved);
    } catch {
      this.rate = 1.0;
    }
    void this.loadBestVoice();
    return this.rate;
  }

  private async loadBestVoice(): Promise<void> {
    if (this.loadedVoices) {
      return;
    }
    this.loadedVoices = true;
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      let bestScore = -1;
      let bestVoice: Speech.Voice | null = null;

      for (const v of voices) {
        const s = scoreEnglishVoice({
          name: v.name,
          lang: v.language,
          identifier: v.identifier,
          quality: v.quality,
        });
        if (s > bestScore) {
          bestScore = s;
          bestVoice = v;
        }
      }

      if (bestVoice && bestScore > 0) {
        this.preferredVoiceId = bestVoice.identifier;
        this.preferredLang = bestVoice.language || 'en-US';
      }
    } catch {
      // 기기에서 보이스 목록 조회를 지원하지 않으면 기본 en-US 사용
    }
  }

  speak(text: string, rateOverride?: TtsRate, onDone?: () => void): void {
    const sentences = splitTextIntoSentences(text);
    if (sentences.length === 0) {
      onDone?.();
      return;
    }

    if (!this.loadedVoices) {
      void this.loadBestVoice();
    }

    this.playbackSession += 1;
    const mySession = this.playbackSession;
    Speech.stop();

    const rate = rateOverride ?? this.rate;

    const speakAt = (idx: number) => {
      if (mySession !== this.playbackSession) {
        return;
      }
      if (idx >= sentences.length) {
        onDone?.();
        return;
      }
      const sentence = sentences[idx];
      Speech.speak(sentence, {
        language: this.preferredLang,
        ...(this.preferredVoiceId ? { voice: this.preferredVoiceId } : {}),
        rate,
        onDone: () => {
          speakAt(idx + 1);
        },
        onError: () => {
          if (mySession === this.playbackSession) {
            onDone?.();
          }
        },
        onStopped: () => {
          // stop() 호출 또는 다른 speak() 선점 시 다음 문장을 이어서 재생하지 않음
        },
      });
    };

    speakAt(0);
  }

  stop(): void {
    this.playbackSession += 1;
    Speech.stop();
  }

  getRate(): TtsRate {
    return this.rate;
  }

  setRate(rate: TtsRate): void {
    this.rate = rate;
    void setSetting(TTS_RATE_SETTING_KEY, String(rate));
  }
}

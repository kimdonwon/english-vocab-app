import * as Speech from 'expo-speech';
import { TtsRate, TtsService } from '../../domain/ports/TtsService';
import { getSetting, setSetting } from '../database/sqliteClient';

const TTS_RATE_SETTING_KEY = 'tts_rate';

function parseTtsRate(raw: string | null): TtsRate {
  if (raw === '0.8') return 0.8;
  if (raw === '1.2') return 1.2;
  return 1.0;
}

export class ExpoTtsService implements TtsService {
  private rate: TtsRate = 1.0;

  async loadSavedRate(): Promise<TtsRate> {
    try {
      const saved = await getSetting(TTS_RATE_SETTING_KEY);
      this.rate = parseTtsRate(saved);
    } catch {
      this.rate = 1.0;
    }
    return this.rate;
  }

  speak(text: string, rateOverride?: TtsRate): void {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    Speech.stop();
    Speech.speak(trimmed, {
      language: 'en-US',
      rate: rateOverride ?? this.rate,
    });
  }

  stop(): void {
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

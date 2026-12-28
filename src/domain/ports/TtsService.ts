export type TtsRate = 0.8 | 1.0 | 1.2;

export interface TtsService {
  speak(text: string, rateOverride?: TtsRate, onDone?: () => void): void;
  stop(): void;
  getRate(): TtsRate;
  setRate(rate: TtsRate): void;
}

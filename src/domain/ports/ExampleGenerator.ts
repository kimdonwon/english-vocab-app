export interface GeneratedExample {
  exampleEn: string;
  exampleKo: string;
}

export interface ExampleGenerator {
  isAvailable(): boolean;
  generate(word: string, meaning?: string): Promise<GeneratedExample>;
}

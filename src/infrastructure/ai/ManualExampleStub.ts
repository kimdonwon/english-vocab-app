import { ExampleGenerator, GeneratedExample } from '../../domain/ports/ExampleGenerator';

export class ManualExampleStub implements ExampleGenerator {
  isAvailable(): boolean {
    return false;
  }

  async generate(_word: string, _meaning?: string): Promise<GeneratedExample> {
    throw new Error('AI 예문 자동 생성 기능은 아직 연결되지 않았습니다.');
  }
}

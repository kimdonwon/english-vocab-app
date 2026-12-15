# My Vocab App — 사전 자동 조회 (`DictionaryService`) 아키텍처 & 내부 로직 설계

> **작성일:** 2026-12-15  
> **목적:** `읽기(READER)` 탭의 미등록 단어 조회와 `단어 추가(WordFormScreen)` 화면의 뜻·예문 자동 채우기를 **하나의 통합된 확장형 파이프라인**으로 설계한다.  
> 비공식 무료 API(`translate.googleapis.com` 등)에 코드가 강하게 결합되지 않도록 **Port & Adapter + 책임 연쇄(Composite Provider) + 인메모리 캐시** 구조를 채택해, 추후 공식 AI(Gemini/OpenAI)나 유료 사전으로 1줄 교체만으로 전환할 수 있게 한다.

---

## 1. 아키텍처 구조 (`DESIGN.md` 단방향 의존성 준수)

```text
  [WordFormScreen / useWordForm]      [ArticleReaderScreen / useArticleReader]
                 │                                       │
                 └───────────────┬───────────────────────┘
                                 ▼
              [Domain Port: DictionaryService]  (src/domain/ports/DictionaryService.ts)
                                 ▲
                                 │ (DI 주입: services.native.ts / services.web.ts)
              [CompositeDictionaryService]      (src/infrastructure/dictionary/)
                ├── 0. InMemoryCache (LRU 200개, 30분 TTL — 중복 요청/차단 방어)
                ├── 1. GoogleGtxProvider (품사별 한국어 뜻 + 숙어/예문 번역, CORS `*` 실측 검증 완료)
                └── 2. FreeDictionaryProvider (발음기호 + 영영 뜻 + 영어 예문 추출)
```

- **미래 확장성 (`AiDictionaryService` 슬롯):**
  - 추후 AI API 키를 연결할 때는 `DictionaryService`를 구현한 `AiDictionaryService`만 작성해 `CompositeDictionaryService` 최상단에 추가하면 된다.
  - `lookup(word, { contextSentence })` 시그니처에 선택적 `contextSentence`를 미리 받아두므로, 나중에 AI가 **"방금 읽던 문장 문맥에 딱 맞는 뜻 1개"** 를 뽑아주는 기능도 화면 코드 수정 없이 바로 붙는다.

---

## 2. Domain Port & 데이터 규격 (`src/domain/ports/DictionaryService.ts`)

```ts
export type DictionarySource = 'glossary' | 'free_api' | 'ai';

export interface DictionaryLookupOptions {
  /** 추후 AI 문맥 뜻 추출용 (선택) */
  contextSentence?: string;
  /** 영어 예문도 함께 조회할지 여부 (WordFormScreen용) */
  includeExample?: boolean;
}

export interface DictionaryLookupResult {
  word: string;
  phonetic?: string;
  /** 품사 포맷이 정규화된 한국어 뜻 목록 (예: "[명사] 병목 현상, 정체") */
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
```

---

## 3. 내부 로직 & 데이터 정제 파이프라인 (`CompositeDictionaryService`)

### 3.1 품사 포맷 정규화 (기존 `initial_words.json`과 완벽 통일)
- `translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ko&dt=t&dt=bd&q=...` 응답의 `data[1]`(Dictionary 배열)에는 품사(`noun`, `verb`, `adjective`, `adverb` 등)별 한국어 역어 리스트가 들어온다.
- 이를 우리 앱 표준 포맷으로 매핑·정제한다:
  - `noun` → `[명사]`, `verb` → `[동사]`, `adjective` → `[형용사]`, `adverb` → `[부사]`, `preposition` → `[전치사]`
  - 각 품사당 상위 3개 역어만 추려 `1. [명사] 병목, 정체 구간` 형태로 포맷팅 (최대 3개 품사까지만 조합해 카드가 과도하게 길어지는 현상 방지).
  - 만약 숙어/복합어라 `data[1]`이 비어 있으면 `data[0]`(일반 번역 결과)을 단일 뜻으로 채운다.

### 3.2 병렬 조회 & 부분 성공 보장 (`Promise.allSettled` + 3.5초 타임아웃)
- 한국어 뜻(`GoogleGtxProvider`)과 발음·예문(`FreeDictionaryProvider`)을 **`Promise.allSettled`로 병렬 호출**한다.
- 둘 중 하나가 실패하거나 타임아웃(3.5초)되어도 **성공한 쪽의 데이터는 살려서 반환**한다.
- `FreeDictionaryProvider`에서 `sampleExampleEn`을 찾은 경우 `GoogleGtxProvider`로 `sampleExampleKo`까지 자동 번역해 함께 캐시한다.
- 불필요한 저품질 3차 API(`MyMemory`)는 제외하고, 완전 오프라인이거나 모두 실패 시 예외 없이 `null`을 반환해 수동 입력 + **`[네이버 사전 열기]`** 외부 링크로 깔끔하게 폴백한다.

### 3.3 인메모리 캐시 & 레이트 리밋 방어
- 키: `normalizedWord` (소문자 + trim). 항상 예문(`sampleExampleEn`/`Ko`)까지 통합 조회해 캐시하므로, `읽기` 탭에서 조회한 단어를 `단어 추가` 화면에서 재조회할 때 캐시 불일치 없이 100% 재사용된다.
- 최대 200개, TTL 30분 캐싱.

---

## 4. 화면별 적용 로직 & 안전장치

### 4.1 공통 안전장치 (레이스 컨디션 & 덮어쓰기 방지)
1. **요청 시퀀스 ID (`requestIdRef`):**
   - 사용자가 빠르게 다른 단어를 탭하거나 입력어를 바꿀 때 이전 요청이 뒤늦게 도착해 화면을 덮어쓰지 않도록 `myId === requestIdRef.current`인 응답만 반영한다.
2. **사용자 입력 보호:**
   - `WordFormScreen`에서 이미 사용자가 한국어 뜻을 입력해 둔 상태에서 `[뜻 찾기]`를 눌렀을 때는 **입력칸을 강제로 덮어쓰지 않고** 입력칸 아래에 **"추천 뜻 후보 칩"** 으로 띄워 사용자가 탭해서 선택/추가할 수 있게 한다. (입력칸이 비어 있을 때만 자동 채움)
   - `exampleEn` 역시 비어 있을 때만 사전 예문을 채운다. (`읽기` 탭에서 문맥 예문이 넘어온 경우 절대 덮어쓰지 않음)

### 4.2 화면별 UX 흐름
- **① `읽기(READER)` 탭 (`WordLookupSheet`):**
  - `내 단어장 DB(중복 체크)` → `아티클 glossary` → `DictionaryService.lookup()` 순으로 자동 조회.
  - 한국어 뜻 자동 채움 + 발음기호 표시 + 하단 **`[네이버 사전에서 더 보기]`** 링크 제공.
- **② `단어 추가/수정` 화면 (`useWordForm` + `WordFormScreen`):**
  - 360px 좁은 화면에서 영어 단어 입력칸이 좁아지지 않도록, 단어 입력칸 **바로 아래 슬림 액션 바**에 **`[🔍 뜻·예문 자동 찾기]`** 와 **`[네이버 사전 ↗]`** 버튼을 나란히 배치한다.
  - `[🔍 뜻·예문 자동 찾기]` 클릭 시 먼저 `wordRepository.findByWord()`로 **중복 여부 사전 알림**을 띄우고, `DictionaryService.lookup(word)` 결과로 비어 있는 뜻·예문·예문 해석을 자동 채움(이미 입력된 뜻이 있으면 덮어쓰지 않고 아래 후보 칩으로 제안).

---

## 5. 구현 단계 (예정)

| 단계 | 파일 | 내용 |
| :--- | :--- | :--- |
| **Step 1** | `src/domain/ports/DictionaryService.ts` | 포트 인터페이스 & 결과 타입 정의 |
| **Step 2** | `src/infrastructure/dictionary/*` | `CompositeDictionaryService`, `GoogleGtxProvider`, `FreeDictionaryLookup` 확장, `services.*.ts` DI 연결 |
| **Step 3** | `useArticleReader.ts`, `WordLookupSheet.tsx` | `DictionaryService` 주입 + 한국어 뜻 자동 채움 + 네이버 사전 외부 링크 |
| **Step 4** | `useWordForm.ts`, `WordFormScreen.tsx` | `[🔍 뜻 찾기]` 버튼, 레이스 컨디션/덮어쓰기 방지, 네이버 사전 외부 링크 |

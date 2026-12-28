# 앱 성능 고속화 (`STRATEGY A — 안전 팩`) 설계서

> **작성일:** 2026-12-28  
> **목적:** 기존 Expo (Android APK + Web PWA) 스택과 모든 기능(FSRS 망각곡선, 복습 전용 모드, `WORD RUSH`, 비즈니스 읽기, 단어장/폴더, 백업/복원)을 **100% 그대로 유지**하고 네이티브 패키지 추가 없이(OTA 자동 업데이트 호환) 앱의 부팅·탭 전환·스와이프·게임·검색 체감 속도를 **5~10배 이상 고속화**한다.

---

## 1. 현황 진단 — 실측 병목 7곳

기준 데이터셋: 단어 `1,027`개 (`initial_words.json` 412KB), 비즈니스 아티클 `30`편 / `150`문단 / `76,631`자 (`business_articles.json` 293KB).

| # | 영역 | 위치 | 병목 원인 | 체감 지연 |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Android 부팅 | `app.json` (`updates.fallbackToCacheTimeout`) | 앱 시작 시 OTA 서버 응답을 최대 `3000ms` 블로킹 | **+500~3,000ms** |
| 2 | Web PWA 부팅 | `public/sw.js` + `LocalArticleRepository.ts` | 모든 요청이 `Network-First` + 앱 시작 시 293KB 아티클 JSON을 최상단 `require`로 즉시 파싱 | **+400~1,500ms** |
| 3 | Web 스와이프 | `src/infrastructure/database/WebWordRepository.ts` | 스와이프 1회마다 `1,027`개 단어 전체(~500KB)를 동기 `JSON.stringify` 후 `localStorage.setItem` 호출 | **매 스와이프 15~60ms 프리즈** |
| 4 | 탭 전환 / 재조회 | `useHomeStats.ts`, `VocabScreen.tsx`, `useReaderList.ts` | 탭 복귀(`useFocusEffect`)마다 변경 여부와 무관하게 `getAll()` 등 DB 4회 재조회 | **탭 전환마다 80~250ms** |
| 5 | 읽기 탭 진입 | `useReaderList.ts` + `WordMatcher.ts` | 탭 진입마다 1,027단어 숙어 인덱스 재생성 + **30편 76KB 전체 정규식 토큰화** 재실행 | **탭 진입마다 150~500ms 멈춤** |
| 6 | 홈 FSRS 연산 | `useHomeStats.ts` + `WordScheduler.ts` | 홈 복귀마다 `pickNextWord` 4회 호출 → 내부에서 모든 단어마다 `new Date()` + `createEmptyCard()` + `ts-fsrs` 반복 | **홈 복귀마다 수천 회 객체 할당** |
| 7 | 게임 & 목록 렌더 | `useRushGame.ts`, `RushGameScreen.tsx`, `VocabScreen.tsx` | 게임모드 `50ms` `setInterval`이 1,185줄 화면 전체를 **초당 20회(7초간 140회)** 리렌더. 단어장 검색 디바운스·행 메모이제이션 부재 | **프레임 드랍 / 타이핑 버벅임** |

---

## 2. 핵심 설계 원칙 & 사전 리스크 검토 (제외 항목)

속도를 얻는 대신 **데이터 유실·오작동·알고리즘 오차**가 생길 수 있는 과잉 최적화는 의도적으로 제외한다.

| 검토 후 제외한 기법 | 제외 이유 (부작용) | 안전한 대체안 |
| :--- | :--- | :--- |
| **FSRS 인라인 수식 하드코딩** | `ts-fsrs` v5.4.2 내부 decay/factor와 미세한 오차 발생 위험 | `ts-fsrs` 계산 100% 유지 + **단기 캐싱(10분)** + 홈 1-pass 통합 |
| **Fenwick Tree (BIT)** | `★1~3`, 폴더, 최근 제외 15개 조합 시 트리 동기화 버그 위험 (1,027~5,000단어 규모 대비 과잉) | `getRetrievability` 캐시 + 단일 순회로 이미 `<1ms` 달성 |
| **별도 AOT 빌드 인덱스 파일** | 아티클 JSON 수정 시 스크립트 미실행으로 본문-인덱스 불일치 위험, 다어 숙어/굴절형 누락 우려 | **런타임 문단 1회 토큰 캐시** + 단어장 `version` 변경 시에만 재집계 |
| **스크롤/스와이프 영역 `onPressIn`** | 스크롤/스와이프 시도 시 손가락이 닿자마자 클릭이 오발동하는 치명적 UX 버그 | 전면 제외 (렌더·저장 지연 자체를 제거) |
| **`FlatList` 고정 `getItemLayout`** | 1~2줄 가변 뜻 높이로 인해 스크롤 점프/겹침 발생 | `React.memo` 행 + 120ms 검색 디바운스 + `windowSize` 튜닝 |

---

## 3. 7대 구현 명세 (`SAFETY PACK`)

### 3.1 부팅 가속 (Android + Web PWA)
- **`app.json`:**
  - `expo.updates.fallbackToCacheTimeout`: `3000` → **`0`** (캐시된 앱 즉시 실행, OTA 업데이트는 백그라운드 다운로드 후 다음 실행 시 반영).
- **`public/sw.js`:**
  - 자산별 분리 캐싱 전략 적용 (`CACHE_NAME = 'my-vocab-pwa-v3'`):
    - 해시된 정적 에셋(`/_expo/static/`, `.png`, `.woff2`, `.svg`, `.ico`) → **Cache-First** (네트워크 왕복 0ms).
    - 진입 문서(`event.request.mode === 'navigate'` / `index.html`) → **짧은 타임아웃(1,000ms) Network-First + 캐시 폴백** (배포 직후 구 HTML-신 JS 청크 불일치로 인한 흰 화면 방지).
- **`src/infrastructure/articles/LocalArticleRepository.ts`:**
  - 모듈 최상단 `require('../../../assets/data/business_articles.json')` 제거 → `getAll()` 최초 호출 시 1회 지연 `require` 후 메모리 캐싱.
  - 기존 동기 인터페이스(`ArticleRepository`) 100% 유지.

### 3.2 SQLite 엔진 튜닝 (`src/infrastructure/database/sqliteClient.ts`)
- DB 오픈 직후 기존 `PRAGMA journal_mode = WAL;`에 더해 성능 PRAGMA 적용:
  - `PRAGMA synchronous = NORMAL;` (WAL 모드에서 SQLite 공식 안전 권장 설정, 쓰기 지연 대폭 감소)
  - `PRAGMA temp_store = MEMORY;` (정렬/GROUP BY 임시 테이블 메모리 처리)
  - `PRAGMA cache_size = -16000;` (16MB 페이지 캐시 확보)
- 추가 인덱스 생성 (`migration v5` 또는 `IF NOT EXISTS`):
  - `idx_words_last_reviewed ON words(last_reviewed_at)` (`getTodayReviewedCount`, 최근 60개 정렬 고속화)
  - `idx_words_created_at ON words(created_at DESC)` (기본 정렬 풀스캔 제거)

### 3.3 Web 저장소 비블로킹 + 데이터 유실 0% (`WebWordRepository.ts`)
- **문제:** `recordSwipeOutcome`, `updateStar`, `moveToFolder` 등 모든 쓰기에서 `JSON.stringify(1027 words)`가 동기 실행되어 스와이프 애니메이션을 끊음.
- **개선:**
  - `schedulePersistWords()`: `150ms` trailing debounce로 연속 스와이프 중에는 직렬화를 1회로 병합(애니메이션 프레임 보호).
  - **유실 0% 안전장치:**
    - `window`의 `pagehide` 및 `document`의 `visibilitychange` (`hidden`) 이벤트에서 대기 중인 쓰기가 있으면 **즉시 동기 `flushPersist()` 실행**.
    - 대량 작업(`importWords`, `deleteFolderInternal`, `moveUnassignedToFolder`)은 즉시 flush.

### 3.4 Repository 내부 인메모리 캐시 & 버전 카운터 (SQLite + Web 공통)
- **포트 확장 (`src/domain/ports/WordRepository.ts`):**
  - `getRevision(): number` 추가 (읽기 전용 변경 버전 번호; 선택적/기본 구현 제공).
- **내부 캐시 일관성 보장:**
  - `SqliteWordRepository`:
    - 최초 `getAll()` 시 `Map`/배열 캐시 적재 (`cachedAllWords`), 이후 `getAll()` / `getByFilter()` / `getById()` / `findByWord()` / `getStats()` / `getTodayReviewedCount()`가 DB 브릿지 왕복 없이 메모리에서 즉시 반환.
    - 모든 쓰기 메서드(`create`, `update`, `updateStar`, `moveToFolder`, `moveUnassignedToFolder`, `recordReview`, `recordSwipeOutcome`, `delete`, `importWords`)와 `SqliteFolderRepository.delete` 완료 시 캐시를 동기 패치하고 `revision++` (SQLite 쓰기 실패 시 롤백/무효화).
  - `WebWordRepository`:
    - 이미 메모리 배열(`this.words`) 보유 → `getAll()` 시 매번 복사+정렬하지 않고 `createdAt DESC` 정렬 상태를 유지하며 쓰기마다 `revision++`.
- **화면 스킵 조건 (자정 버그 방지):**
  - `useHomeStats`, `useReaderList`, `VocabScreen`은 마지막 로드 시점의 `(wordRevision, folderRevision, localDateKey, dailyGoal, bestRushScore)`를 기억.
  - 탭 복귀(`useFocusEffect`) 시 **모든 키가 동일하면 재계산/리렌더 완전 스킵 (0ms)**.
  - 날짜(`YYYY-MM-DD`)가 바뀌었거나 데이터가 1건이라도 변하면 즉시 재계산.

### 3.5 FSRS 단기 캐싱 & 홈 1-Pass 집계 (`WordScheduler.ts`, `useHomeStats.ts`)
- **`WordScheduler.ts`:**
  - `getRetrievability(word, now)`: `word.id + lastReviewedAt + fsrsStability + fsrsState + 10분 버킷(Math.floor(now / 600_000))` 키로 결과 캐싱 (`Map`, 상한 4,000건 초과 시 clear).
  - `ts-fsrs` 계산 결과와 **100% 동일**하면서 반복 호출 비용을 90%+ 절감.
- **`useHomeStats.ts`:**
  - `getStats()`, `getTodayReviewedCount()`, `getAll()` 3회 중복 조회 → `getAll()` 1회 결과에서 `stats`, `todayReviewed`, `dueCount`, `longTermCount`, `star1~3` 풀, `reviewCounts`를 **단일 루프(1-pass)**로 동시 계산.

### 3.6 읽기 탭 문단 사전 토큰화 캐시 (`WordMatcher.ts`, `useReaderList.ts`)
- **`WordMatcher.ts`:**
  - `tokenizeParagraph`에서 가장 비싼 단계인 **문장 경계 분석(`getSentenceBounds`) + 정규식 단어 분리(`wordRegex`) + 각 단어의 `generateLemmaCandidates`**는 아티클 원문(`p.en`)에만 의존하고 내 단어장과 무관하다.
  - 이를 `WeakMap` / `Map<string, PreParsedParagraph>`에 1회만 캐싱!
  - 이후 `countArticleWordMatches` 및 `tokenizeParagraph`는 캐시된 `RawChunk[]`와 사전 계산된 `lemmas[]`를 O(1) `Map.get()`으로만 대조.
- **`useReaderList.ts`:**
  - `wordRevision`과 `readIds`가 변하지 않았으면 30편 매칭 결과(`items`)를 그대로 재사용 (2회차 탭 진입 **<1ms**).

### 3.7 렌더링 격리 (`RushGameScreen`, `VocabScreen`, `FolderDetailScreen`)
- **게임모드 (`useRushGame.ts` + `RushGameScreen.tsx`):**
  - 기존 `50ms` `setInterval` → `remainingMs` state 제거.
  - `roundStartAt` + `limitMs`를 노출하고, 훅 내부에는 **단 2개의 `setTimeout`**만 유지:
    1. 위험 구간 진입 (`limitMs * 0.68` ≈ 4.76초): `isDangerTime = true` (1회)
    2. 시간 초과 (`limitMs` = 7.0초): `handleMiss('timeout')` (1회)
  - 화면의 `7.0s` 숫자 표시만 초소형 독립 컴포넌트 `<RushTimerText />`로 분리 (자체 `100ms` 인터벌).
  - 결과: 7초 동안 `RushGameScreen` 본체(1,185줄) 리렌더 **140회 → 1회**.
- **단어장 & 폴더 상세 (`VocabScreen.tsx`, `FolderDetailScreen.tsx`):**
  - 검색 입력(`query`)에 **120ms 디바운스** 적용 (빠른 타이핑 시 불필요한 중간 검색/리렌더 제거).
  - 단어 행 컴포넌트를 `React.memo`로 분리하고 `FlatList`에 `initialNumToRender={12}`, `maxToRenderPerBatch={10}`, `windowSize={5}`, `removeClippedSubviews={Platform.OS === 'android'}` 적용.

---

## 4. 변경 예정 파일 목록

| 단계 | 파일 | 주요 변경 |
| :-: | :--- | :--- |
| 1 | `app.json`, `public/sw.js`, `src/infrastructure/articles/LocalArticleRepository.ts` | 부팅 3초 블로킹 제거, SW 자산 분리 캐싱, 아티클 지연 로드 |
| 2 | `src/infrastructure/database/sqliteClient.ts` | SQLite 성능 PRAGMA + 인덱스 추가 |
| 3 | `src/domain/ports/WordRepository.ts`, `FolderRepository.ts`, `SqliteWordRepository.ts`, `SqliteFolderRepository.ts`, `WebWordRepository.ts`, `WebFolderRepository.ts` | 인메모리 캐시 + `revision` 카운터 + Web 150ms 디바운스 & `pagehide` 즉시 flush |
| 4 | `src/domain/services/WordScheduler.ts`, `src/features/home/useHomeStats.ts` | `getRetrievability` 단기 캐시 + 홈 1-pass 통합 집계 + revision/날짜 스킵 |
| 5 | `src/domain/services/WordMatcher.ts`, `src/features/reader/useReaderList.ts` | 아티클 문단 사전 파싱 캐시 + `revision` 스킵 |
| 6 | `src/features/rush/useRushGame.ts`, `src/features/rush/RushGameScreen.tsx` | 50ms 전체 리렌더 제거 + `<RushTimerText />` 격리 |
| 7 | `src/features/vocab/VocabScreen.tsx`, `src/features/vocab/FolderDetailScreen.tsx` | 검색 120ms 디바운스 + `React.memo` 행 + `FlatList` 튜닝 |

---

## 5. 구현 후 검증 체크리스트 (부작용 제로 확인)

- [ ] **데이터 정합성:** 단어 추가·수정·삭제·별표 변경·폴더 이동·미분류 전체 이동·폴더 삭제·JSON 백업 복원 직후 홈/단어장/폴더/읽기 탭의 모든 숫자가 즉시 일치하는가?
- [ ] **Web 데이터 보존:** 스와이프 직후 탭을 닫거나 새로고침(`F5`)했을 때 방금 스와이프한 기록이 유실되지 않는가?
- [ ] **자정 경과:** 날짜가 바뀐 뒤 홈으로 돌아왔을 때 `오늘 학습 수`와 `최근 60 중 30` 스냅샷이 정상 갱신되는가?
- [ ] **읽기 매칭 동일성:** 단일어·굴절형·다어 숙어(`come forward`, `dry up` 등) 매칭 수와 하이라이트가 기존과 100% 동일한가?
- [ ] **게임모드 타이머 정확성:** 7.0초 카운트다운, 2.2초 미만 인주색 맥동 전환, 0.0초 타임아웃 판정, 정답 직후 타이머 리셋 및 점수 스피드 보너스가 정확히 일치하는가?
- [ ] **PWA 업데이트 안정성:** 새 배포 후 접속 시 흰 화면 없이 정상 로드되며 재방문 시 캐시에서 즉시 뜨는가?

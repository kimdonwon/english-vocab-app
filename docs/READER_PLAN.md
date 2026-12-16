# My Vocab App — v2.2 비즈니스 실무 읽기 탭 (`READER`) 설계 및 구현 계획

> **작성일:** 2026-12-15  
> **목적:** 단어장 암기(FSRS 플래시카드 · WORD RUSH)의 고질적 한계인 **문맥 활용력(실제 글에서 읽고 이해하는 힘)** 을 정면으로 보완한다.  
> 내가 등록한 1,027개 영단어가 자연스럽게 녹아든 **회사 실무 영어 글 30편(A4 30장 분량, 편당 3~5분)** 을 앱에 내장하고, 글을 읽으며 **모르는 단어를 1탭해 한국어 뜻을 확인 → 원형 기반 스마트 중복 체크 → 방금 읽던 문장을 예문으로 자동 첨부해 내 단어장에 즉시 추가**하는 학습 선순환을 완성한다.  
> **배포 제약:** 순수 TypeScript + 정적 JSON 에셋 + 기존 Expo/RN 스택만 사용하므로 **네이티브 `.apk` 재빌드 없이 OTA 업데이트 + GitHub Pages Web PWA 100% 호환**된다.

---

## 1. 콘텐츠 기획: A4 30장 분량 (5개 카테고리 × 6편 = 30편)

### 1.1 분량 및 데이터 품질 기준
- **편당 분량:** 약 **320 ~ 420 영단어** (A4 1장 기준 · 성인 L2 학습자가 모르는 단어를 눌러가며 정독 시 **3~5분 소요**), 4~5개 문단 구성.
- **내 단어장 최대 활용:** `assets/data/initial_words.json`(1,027개)의 어휘를 30개 편에 골고루 배정해 **편당 20~30개 이상의 내 단어**가 자연스럽게 등장하도록 작성한다.
- **새 단어 수집용 내장 사전 (`glossary`):** 내 단어장에 없는 실무 핵심 어휘도 편당 **15~25개 이상 한국어 뜻과 함께 `glossary`에 미리 수록**해, 오프라인에서도 모르는 단어를 눌렀을 때 **0.01초 만에 정확한 한국어 뜻**이 뜨도록 한다.
- **문단별 한국어 해석 (`paragraphs[].ko`):** 각 영어 문단과 1:1 대응하는 자연스러운 한국어 번역을 함께 수록해, 전체 또는 문단 단위로 접기/펼치기가 가능하게 한다.

### 1.2 5개 실무 카테고리 × 6편 (총 30편 목차)

| 카테고리 ID | 카테고리명 | 시그널 컬러 | 편수 | 실무 시나리오 6편 |
| :--- | :--- | :--- | :--- | :--- |
| `EMAIL` | **이메일 · 협업 요청** | `accent` (코발트) | 6편 | 01. 일정 변경 및 협업 요청 · 02. 외부 벤더 견적/계약 확인 · 03. 타 부서 데이터/리소스 요청 · 04. 신규 기능 릴리스 공지 · 05. 고객사 문의 및 사과 회신 · 06. 온보딩/인수인계 안내 메일 |
| `MEETING` | **회의 · 의사결정** | `primary` (카본) | 6편 | 07. 주간 스프린트 킥오프 회의록 · 08. 아키텍처 기술 의사결정(ADR) 논의 · 09. 우선순위 조율 및 트레이드오프 · 10. 디자인·개발 스펙 합의 미팅 · 11. 분기 로드맵 리뷰 회의 · 12. 프로젝트 회고(Retrospective) 정리 |
| `PROJECT` | **프로젝트 · 일정 관리** | `starActive` (앰버) | 6편 | 13. 마일스톤 지연 리스크 공유 · 14. 스코프 변경(Scope Creep) 대응안 · 15. 런칭 전 체크리스트 및 Go/No-Go · 16. QA 버그 트리아지 리포트 · 17. 의존성 병목 해소 계획 · 18. 분기 OKR 중간 점검 리포트 |
| `INCIDENT` | **장애 대응 · 트러블슈팅** | `danger` (버밀리온) | 6편 | 19. 프로덕션 긴급 장애 상황 전파 · 20. 장애 사후 분석(Postmortem) 보고서 · 21. API 지연/성능 병목 원인 분석 · 22. 보안 취약점 패치 및 대응 공지 · 23. 데이터 마이그레이션 롤백 리포트 · 24. 모니터링 알림 개선 및 재발 방지책 |
| `REVIEW` | **성과 보고 · 리뷰** | `success` (에메랄드) | 6편 | 25. 코드 리뷰 피드백 및 리팩토링 제안 · 26. A/B 테스트 결과 분석 리포트 · 27. 월간 서비스 KPI 및 지표 보고 · 28. 기술 부채 해소 제안서(RFC) · 29. 사용자 피드백 기반 UX 개선안 · 30. 반기 성과 요약 및 다음 분기 목표 |

---

## 2. 기술 스택 & 아키텍처 설계 (`DESIGN.md` 단방향 의존성 준수)

기존 `App (Routing) → Features (Screen + Hook) → Domain (Model + Service + Port) ← Infrastructure` 계층 구조를 그대로 따른다.

### 2.1 신규 디렉터리 및 파일 구성

```text
assets/
└── data/
    └── business_articles.json             # 30편 회사 실무 아티클 + 문단별 한글 해석 + glossary

src/
├── domain/
│   ├── models/
│   │   └── Article.ts                     # Article, ArticleCategory, ArticleParagraph, WordLookupResult
│   ├── ports/
│   │   ├── ArticleRepository.ts           # 아티클 목록/상세 조회 + 읽음 상태 저장/조회 규약
│   │   └── ArticleGenerator.ts            # [미래 확장용] 추후 AI(Gemini/OpenAI) 실시간 글 생성 포트
│   └── services/
│       └── WordMatcher.ts                 # 순수 TS 본문 토크나이저, 숙어 우선 매칭, 원형 추정 중복 체크
├── infrastructure/
│   ├── articles/
│   │   ├── LocalArticleRepository.ts      # business_articles.json 로드 + SettingsService 읽음 상태 영속화
│   │   └── ManualArticleGeneratorStub.ts  # 초기 스텁 (추후 AI 어댑터로 교체 가능)
│   └── dictionary/
│       └── FreeDictionaryLookup.ts        # glossary 미수록 일반 단어용 무료 사전 API(dictionaryapi.dev) 폴백
├── features/
│   └── reader/
│       ├── useReaderList.ts               # 아티클 목록, 카테고리/안읽음 필터, 실시간 내 단어 매칭 카운트
│       ├── useArticleReader.ts            # 본문 토큰화, 단어 탭 조회, 스마트 중복 체크, 원탭 DB 등록, TTS
│       ├── ReaderListScreen.tsx           # 읽기 탭 메인 화면 (아티클 인덱스 목록)
│       ├── ArticleReaderScreen.tsx        # 풀스크린 정독 리더 (3색 밑줄, 문단 TTS, 해석 토글)
│       └── WordLookupSheet.tsx            # 단어 탭 바텀 시트 (중복 감지 / 뜻 확인 / 예문 자동첨부 원탭 추가)
└── app/
    ├── (tabs)/
    │   ├── _layout.tsx                    # 4탭 플로팅 캡슐 독 (학습 / 단어장 / 읽기 / 설정) + [+] 오브
    │   └── reader.tsx                     # 읽기 탭 라우트
    └── reader/
        └── [id].tsx                       # 아티클 상세 정독 라우트 (풀스크린 스택)
```

### 2.2 핵심 기술 요소 4가지

1. **고속 인메모리 토크나이저 & 스마트 중복 체크 (`WordMatcher.ts` — 외부 NLP 의존성 0):**
   - **인덱싱 (`buildWordLookupIndex(words)`):** 앱의 내 단어장(`Word[]`)을 소문자/정규화 키 기반의 `Map<string, Word>`(단일 단어 맵 + 2~4어절 숙어 맵)으로 1회 구축 (`O(N)`).
   - **숙어 우선 매칭:** 본문을 스캔할 때 249개 다어 숙어(`dry up`, `come forward`, `take ... into account` 등)를 먼저 탐지하고, `WordScheduler`의 불규칙 동사 변화표(`IRREGULAR_VERB_FORMS`)를 공유해 굴절형 숙어(`dried up`, `came forward`)까지 정확히 매칭한다.
   - **원형 추정 중복 체크 (`findDuplicateWord`):**
     - 글 속 단어(`mitigated`, `delays`, `bottlenecks`, `applied`)를 탭하면 ① 정확 일치 → ② 소유격/구두점 제거 → ③ `-s / -es / -ies(→y) / -ed / -ied(→y) / -d / -ing / -er / -est` 어미 후보 생성 + 불규칙 동사 역매핑(`came → come`, `stood → stand` 등)으로 내 DB와 대조한다.
     - 이미 등록된 원형이 발견되면 **`"원형 'mitigate'가 이미 단어장에 있습니다"`** 로 명확히 안내해 중복 등록을 원천 차단한다.
2. **자연스러운 인라인 단어 탭 렌더링 (React Native 중첩 `<Text>`):**
   - 단어를 `<View flexWrap>` 칩으로 쪼개지 않고, 문단 내부에 **중첩 `<Text onPress={...}>`** 를 사용해 실제 기사/책처럼 매끄러운 줄바꿈과 가독성을 유지하면서도 모든 개별 단어에 정확한 1탭 이벤트를 바인딩한다.
3. **3단 폴백 뜻 조회 (`WordLookup` 파이프라인):**
   - **1순위 — 내 단어장 DB:** 이미 등록된 단어면 내 DB 뜻·예문·FSRS 기억 강도·별점을 즉시 표시 (`이미 등록됨`).
   - **2순위 — 아티클 내장 `glossary`:** 글 생성 시 수록한 정확한 **한국어 뜻 + 문맥 품사**를 오프라인에서 0.01초 만에 표시.
   - **3순위 — 무료 사전 API 폴백 (`FreeDictionaryLookup.ts`):** `glossary`에도 없는 일반 단어를 눌렀을 때만 `dictionaryapi.dev`에서 발음기호/영문 뜻을 3초 타임아웃으로 보조 조회하고, 오프라인이면 바로 뜻을 직접 입력해 저장할 수 있게 처리.
4. **SQLite 스키마 마이그레이션 불필요 (읽음 상태 저장):**
   - 읽은 글 목록(`read_article_ids: string[]`)은 기존 `SettingsService`의 KV 저장소(`app_settings` 테이블 / Web `localStorage`)에 JSON 문자열로 저장하므로 DB 스키마 버전 변경 없이 안전하게 동작한다.

---

## 3. UI/UX 설계 (`VOCA // INDEX` 디자인 시스템 100% 통일)

현재 앱의 **`VOCA // INDEX` (`Archival Paper` 라이트 / `Obsidian Studio` 다크 · 카본 잉크 · 1px 웜 헤어라인 · 점선 절취선 · 모노스페이스 메타)** 스타일을 그대로 계승한다.

### 3.1 전역 하단 네비게이션: `Split Floating Capsule Dock` 4탭 개편 (360px 짤림 방지)

기존 3탭(가로 아이콘+텍스트)에 `읽기` 탭을 추가하면서 `360px` 소형 스마트폰에서도 단 1px도 짤리지 않도록 **세로 2단 컴팩트 탭 아이템**으로 정교화한다.

- **폭 계산 검증 (`360px` 화면 기준):**
  - 가용 폭 `360 - 32(좌우 마진) = 328px` → 우측 `+` Orb(`52px`) + 간격(`8px`) 제외 시 캡슐 폭 = **`268px`**.
  - 4개 탭 각 폭 `~64px` (`≥ 48px` 최소 터치 타겟 충족!), 캡슐 높이 `60px`.
  - 각 탭 내부: `flexDirection: 'column'` (상단 `18px` 아이콘 + 하단 `10px` 1단어 라벨: `학습` / `단어장` / `읽기` / `설정`).

```text
  ┌────────────────────────────────────────────┐
  │               (Screen Content)             │
  │  ╭────────────────────────────╮  ╭──────╮  │
  │  │  ⚡    📚   [ 📖 ]    ⚙   │  │  ＋  │  │  ← 캡슐 높이 60px, 4탭 세로 2단
  │  │ 학습  단어장  읽기    설정  │  │      │  │     360px 폭에서도 짤림 0%
  │  ╰────────────────────────────╯  ╰──────╯  │
  └────────────────────────────────────────────┘
```

### 3.2 읽기 탭 목록 화면 (`ReaderListScreen`)

```text
  ┌────────────────────────────────────────────┐
  │  읽기                         04 / 30 READ │  ← 에디토리얼 헤더 + 모노스페이스 진척도
  ├────────────────────────────────────────────┤
  │  [전체] [이메일] [회의] [프로젝트] [장애]   │  ← 가로 스크롤 카테고리 칩
  │  ○ 안 읽은 글만 보기                        │  ← 컴팩트 필터 토글
  ├────────────────────────────────────────────┤
  │  ╭──────────────────────────────────────╮  │
  │  │▌ DOC.01 · EMAIL · 4 MIN       ✓ READ │  │  ← 좌측 4px 카테고리 스파인 바
  │  │▌ Rescheduling the Q3 API Migration   │  │  ← 영문 제목 (볼드)
  │  │▌ 3분기 API 마이그레이션 일정 조율 메일 │  │  ← 한국어 부제
  │  │▌ - - - - - - - - - - - - - - - - - - │  │  ← 점선 절취선
  │  │▌ 내 단어 26개 포함   ● 취약 ★3 4개    │  │  ← 실시간 내 DB 매칭 통계
  │  ╰──────────────────────────────────────╯  │
  │  ╭──────────────────────────────────────╮  │
  │  │▌ DOC.02 · INCIDENT · 5 MIN           │  │
  │  │▌ Checkout Latency Spike Postmortem   │  │
  │  │▌ 결제 지연 장애 사후 분석 보고서       │  │
  │  │▌ - - - - - - - - - - - - - - - - - - │  │
  │  │▌ 내 단어 24개 포함   ● 취약 ★3 2개    │  │
  │  ╰──────────────────────────────────────╯  │
  └────────────────────────────────────────────┘
```

### 3.3 풀스크린 정독 리더 (`ArticleReaderScreen`)

```text
  ┌────────────────────────────────────────────┐
  │  (←)  DOC.01 · 4 MIN    [🔊] [해석] [✓읽음]│  ← 상단 미니멀 액션 바
  ├────────────────────────────────────────────┤
  │  ╭──────────────────────────────────────╮  │  ← 에디토리얼 티켓 통합형 헤더
  │  │  EMAIL · COLLABORATION               │  │    (제목 + 범례 + 학습/RUSH 통합)
  │  │  Rescheduling the Q3 API Migration   │  │
  │  │  3분기 API 마이그레이션 일정 조율 메일 │  │
  │  │  ● 내 단어 26 · ● ★3 4 · 탭=뜻·추가  │  │  ← flexWrap 적용 (360px 안전)
  │  │  - - - - - - - - - - - - - - - - - - │  │  ← 점선 절취선
  │  │  [ ▶ 이 글 단어 학습 26 ]  [ ⚡RUSH ]│  │  ← 높이 44px 슬림 2버튼
  │  ╰──────────────────────────────────────╯  │
  │  [P1]                                (🔊)  │  ← 문단 번호 + 문단별 TTS
  │  Hi team, we need to postpone the rollout  │  ← 인라인 단어 탭 가능!
  │  due to an unexpected bottleneck in our    │    · postpone (코발트 밑줄 = 내 단어)
  │  staging pipeline. Several critical ...    │    · bottleneck (일반 = 탭 시 뜻+추가)
  │  (해석 ON 시 아래 샌드 틴트 한국어 박스 전개)│    · critical (버밀리온 밑줄 = ★3)
  │                                            │
  │  [ ✓ 이 글 다 읽었어요 ]  [ 다음 글 → ]     │  ← 하단 완료 CTA (SafeArea 적용)
  └────────────────────────────────────────────┘
```

### 3.3.1 아티클 내 단어 학습 & 게임 연동 (`articleId` 기반 동적 필터)
- URL에 단어 ID 목록을 하드코딩하지 않고 **`articleId` 파라미터만** `/study` 및 `/rush`로 전달한다.
- `useStudySession` / `useRushGame`이 `WordMatcher.extractMatchedWordsFromArticle(article, allWords)`를 통해 **방금 읽은 글에 등장한 내 단어장 단어들만 동적으로 추출**해 출제 풀을 구성한다. (글 읽는 중 새로 추가한 단어도 즉시 포함, `RUSH` 미끼는 전체 단어장에서 선별해 품질 유지)

### 3.4 단어 탭 팝업 시트 (`WordLookupSheet`)

본문에서 단어를 1탭하면 `Modal` 바텀 시트(`useSafeBottomOffset` 적용)가 올라온다.

- **케이스 A — 이미 내 단어장에 있는 단어 (원형/숙어 중복 감지):**
  - 상단 배지: `✓ ALREADY IN VOCAB` (굴절형 매칭 시 `mitigated → 'mitigate' 등록됨` 안내)
  - 영단어 + `AudioPulseButton` + `MemorySignalBars` (현재 FSRS 기억 강도) + `StarRating` (즉시 별점 변경 가능)
  - 내 단어장 뜻 + 기존 예문 표시
  - 하단 버튼: `[단어 수정 화면 열기]` (중복 등록 차단)
- **케이스 B — 미등록 새 단어 (원탭 수집):**
  - 상단 배지: `+ NEW WORD · 중복 없음`
  - 표제어 입력(원형 자동 제안, 필요 시 수정 가능) + `AudioPulseButton`
  - 한국어 뜻(아티클 `glossary` 자동 채움 / 없으면 무료 사전 조회 또는 직접 입력)
  - **문맥 예문 자동 첨부 미리보기:** 방금 읽던 해당 문장의 영어(`exampleEn`) + 한국어(`exampleKo`)를 자동으로 세팅!
  - 폴더 선택 칩(기본 `비즈니스 읽기` 폴더 자동 생성·선택 또는 기존 폴더 선택) + 별점(`★1~3`)
  - 하단 메인 CTA: **`[ + 단어장에 바로 추가 ]`** → 저장 즉시 시트가 닫히며 본문 해당 단어에 **코발트 밑줄이 실시간 반영**된다!

---

## 4. `Article` JSON 데이터 스키마

```ts
export type ArticleCategory = 'EMAIL' | 'MEETING' | 'PROJECT' | 'INCIDENT' | 'REVIEW';

export interface ArticleParagraph {
  en: string; // 영어 문단 (약 70~95단어, 3~5문장)
  ko: string; // 자연스러운 한국어 해석
}

export interface GlossaryEntry {
  lemma: string;   // 원형 표제어 (예: "bottleneck")
  meaning: string; // 한국어 뜻 (예: "[명사] 병목 현상, 정체 구간")
}

export interface Article {
  id: string;                            // "doc-01" ~ "doc-30"
  number: number;                        // 1 ~ 30
  category: ArticleCategory;
  titleEn: string;
  titleKo: string;
  contextMeta: string;                   // 예: "FROM: PM → BACKEND TEAM"
  readMinutes: number;                   // 3 | 4 | 5
  paragraphs: ArticleParagraph[];        // 4~5개 문단 (총 320~420단어)
  glossary: Record<string, GlossaryEntry>; // 소문자 키 -> 원형 & 한국어 뜻
}
```

---

## 5. 단계별 구현 로드맵 & 검증 계획

| 단계 | 작업 내용 | 주요 파일 | 검증 기준 |
| :--- | :--- | :--- | :--- |
| **Phase 1: 30편 아티클 작성 & 데이터 검증** | `initial_words.json` 1,027개 단어를 30편에 분산 배정해 5카테고리×6편(편당 320~420단어, 문단 한글 해석, 한국어 `glossary`) 작성 | `assets/data/business_articles.json`, 검증 스크립트 | 30편 완비, 편당 300~450단어 확인, 전체 내 단어 커버리지 집계, JSON 파싱/스키마 오류 0건 |
| **Phase 2: Domain & Infrastructure** | `Article` 모델, `WordMatcher`(토크나이저·숙어/불규칙 원형 중복 체크), `ArticleRepository`·`ArticleGenerator` 포트, `LocalArticleRepository`, `FreeDictionaryLookup`, `SettingsService` 읽음 상태 저장 | `src/domain/models/Article.ts`, `src/domain/services/WordMatcher.ts`, `src/domain/ports/Article*.ts`, `src/infrastructure/articles/*`, `src/infrastructure/dictionary/*`, `SettingsService*` | `WordMatcher` 단위 테스트 통과(단수/복수/과거형/진행형/숙어 중복 감지 정확도 검증) |
| **Phase 3: 4탭 플로팅 독 & Reader UI** | `FloatingDockTabBar` 4탭 세로 2단 개편, `ReaderListScreen`, `ArticleReaderScreen`(3색 밑줄·TTS·해석 토글), `WordLookupSheet`(중복 감지·예문 자동첨부 원탭 등록), 라우트 연결 | `FloatingDockTabBar.tsx`, `(tabs)/_layout.tsx`, `(tabs)/reader.tsx`, `reader/[id].tsx`, `src/features/reader/*` | 360px 소형 화면 하단 독 짤림 0%, 단어 탭→중복 체크→추가 후 본문 밑줄 즉시 갱신 확인 |
| **Phase 4: 최종 검증 & 배포** | `npm run typecheck`, `npx expo export -p web`, 작업 메모리(`docs/memory/`) 기록, `main` 푸시 | 전체 프로젝트 | 타입 오류 0건, 웹 번들링 통과, GitHub Pages + EAS OTA 자동 배포 트리거 |

---

## 8. 후속 고도화 (v2.2.1 · 2026-12-16)
1. **형태소 오매칭 제거 (`WordMatcher.ts`)**: `generateLemmaCandidates`에서 `-er`/`-est` 무조건 제거 로직을 삭제하여 `adapter → adapt`, `drawer → draw` 같은 파생 명사 오매칭 차단.
2. **아티클 학습 문맥 예문 연동 (`WordMatcher.ts` / `useStudySession.ts` / `FlashcardView.tsx` / `StudyScreen.tsx`)**: 아티클 내 학습 진입 시 `extractArticleWordsWithContext`로 각 단어가 등장한 본문 문장(`sentenceEn`, `sentenceKo`)을 함께 추출해 카드 뒷면 `IN THIS ARTICLE` 박스로 우선 노출하고 `[예문]` TTS에서도 해당 문장을 재생하도록 개선.

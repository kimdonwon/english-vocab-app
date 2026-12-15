개인용 영단어 플래시카드 앱 개발 디자인 문서 (Final v1.6 · v2.0 UI 리디자인 계획 반영)

1. 프로젝트 개요 및 기술 스택

목적: 개인 학습용 Android 영단어 암기 앱. 60fps의 부드러운 카드 넘김 UX, 망각곡선 기반 지능형 랜덤 출제, 그리고 추후 기능 확장(AI 자동 예문 등) 및 디자인 리뉴얼이 용이한 계층형 아키텍처 구축.

타겟 플랫폼: Android 전용 (Google Play 심사 없이 EAS Build를 통한 단독 .apk 설치)

기술 스택:

Core: React Native (Expo SDK), TypeScript

Navigation: Expo Router (파일 기반 라우팅)

Local DB: expo-sqlite (단일 로컬 데이터베이스 + 초기 JSON 자동 적재)

TTS: expo-speech (Android 내장 TTS 엔진 연동)

Gesture/Animation: react-native-gesture-handler + react-native-reanimated (네이티브 UI 스레드 60fps 카드 덱 인터랙션)

Backup: expo-file-system, expo-sharing, expo-document-picker (JSON 백업/복원)

VCS / CI: Git & GitHub (기능 단위 브랜치 관리 및 추후 EAS 자동 빌드 연동 대비)

2. 아키텍처 및 계층 분리 원칙 (디자인 vs 구현)

엄격한 단방향 의존성:
App (Routing) → Features (Screen + Hook) → Domain (Model + Service + Port) ← Infrastructure (SQLite / TTS / AI)

Design-System과 Features의 UI 컴포넌트는 SQLite 쿼리, TTS API, 파일 시스템, 알고리즘 계산을 직접 수행하지 않는다.

Design System 독립성:

색상, 타이포그래피, 여백 토큰(tokens/)과 순수 UI 컴포넌트(components/)를 별도 계층으로 격리하여, 추후 디자인 전면 개편 시 비즈니스 로직 수정 없이 스타일 파일만 교체할 수 있도록 한다.

Headless Logic (Custom Hooks & Domain Services):

화면(Screen)은 렌더링과 제스처 바인딩만 담당하고, 상태 관리와 DB 호출은 커스텀 훅(useStudySession, useWordForm 등)에, 망각곡선 가중치 계산은 순수 도메인 서비스(WordScheduler.ts)에 완전히 격리한다.

Port & Adapter 패턴 (확장 대비):

DB(WordRepository), 음성(TtsService), 자동 예문(ExampleGenerator)을 모두 TypeScript 인터페이스(Port)로 정의하고 구현체(Adapter)를 주입한다.

3. 디렉토리 하이라키 구조

my-vocab-app/
├── .github/                        # [GitHub] 이슈/PR 템플릿 및 추후 EAS 빌드 워크플로우
├── assets/
│   └── data/
│       └── initial_words.json      # [Seed] PDF에서 변환한 초기 단어장 데이터 (1,027개)
├── docs/
│   └── DESIGN.md                   # 본 앱 개발 디자인 문서
├── scripts/
│   └── convert_pdf_to_json.py      # [Tool] 네이버 단어장 PDF -> initial_words.json 변환 스크립트
├── src/
│   ├── app/                        # [Routing] Expo Router 엔트리 (화면 조립 및 DI 주입)
│   │   ├── _layout.tsx             # 루트 레이아웃 (GestureHandlerRootView, SafeArea, DB 초기화)
│   │   ├── +html.tsx               # Web PWA 메타태그 및 manifest 연결
│   │   ├── (tabs)/                 # [Tabs, v1.4] 하단 3탭 네비게이션
│   │   │   ├── _layout.tsx         # 하단 탭 바 (SafeArea 하단 여백 적용: 학습 / 단어장 / 설정)
│   │   │   ├── index.tsx           # 학습 탭 (미니멀 홈)
│   │   │   ├── vocab.tsx           # 단어장 탭 (폴더 2열 그리드 / 전체 단어 + FAB)
│   │   │   └── settings.tsx        # 설정 탭 (일일 목표 / TTS / JSON 백업)
│   │   ├── folders/
│   │   │   └── [id].tsx            # [v1.5] 폴더 상세 (단어·뜻 목록 + 폴더별 학습 시작)
│   │   ├── study.tsx               # 플래시카드 학습 화면 (풀스크린 스택)
│   │   └── words/
│   │       └── form.tsx            # 단어 등록 및 수정 화면 (풀스크린 스택)
│   │
│   ├── design-system/              # [Design] 순수 UI & 디자인 토큰 (로직 의존성 0%)
│   │   ├── tokens/
│   │   │   ├── colors.ts           # 라이트/다크 컬러 팔레트
│   │   │   ├── typography.ts       # 폰트 크기, 굵기, 행간 정의
│   │   │   └── spacing.ts          # 여백, 카드 라운드(BorderRadius), 그림자 정의
│   │   └── components/             # 도메인 로직이 없는 순수 UI 부품
│   │       ├── Button.tsx
│   │       ├── StarRating.tsx      # ★ 1~3점 표시 및 터치 입력 UI
│   │       ├── SwipeableDeck.tsx   # Reanimated 기반 2장 겹침(현재+다음) 카드 덱 컨테이너
│   │       ├── FlashcardView.tsx   # 카드 앞/뒷면 플립(Spring) 및 레이아웃 전용 컴포넌트
│   │       ├── ToggleSwitch.tsx    # '뜻 먼저 보기' 토글 스위치 UI
│   │       └── EmptyState.tsx      # 데이터 없음 안내 UI
│   │
│   ├── features/                   # [Presentation & Logic] 기능별 UI와 상태 훅 분리
│   │   ├── home/
│   │   │   ├── HomeScreen.tsx      # 홈 화면 UI
│   │   │   └── useHomeStats.ts     # 전체 및 별점별 단어 통계 조회 훅
│   │   ├── study/
│   │   │   ├── StudyScreen.tsx     # 학습 화면 UI (SwipeableDeck + FlashcardView 조립)
│   │   │   └── useStudySession.ts  # WordScheduler 연동, 탭 카운팅(중복 방지), TTS 제어 훅
│   │   ├── word-manager/
│   │   │   ├── WordListScreen.tsx  # 단어 목록/검색/삭제 UI
│   │   │   ├── WordFormScreen.tsx  # 단어 등록/수정 폼 UI
│   │   │   └── useWordForm.ts      # 입력 검증, 중복 단어 체크, 저장 로직 훅
│   │   └── settings/
│   │       ├── SettingsScreen.tsx  # 백업/복원/TTS 속도 설정 UI
│   │       └── useBackup.ts        # JSON Export/Import 실행 훅
│   │
│   ├── domain/                     # [Domain] 핵심 엔티티, 순수 알고리즘, 포트 정의
│   │   ├── models/
│   │   │   └── Word.ts             # Word 모델(학습 이력 포함), StarLevel, StudyFilter 타입
│   │   ├── services/
│   │   │   └── WordScheduler.ts    # 망각곡선 기반 가중치 계산 및 다음 랜덤 단어 추출 로직
│   │   └── ports/
│   │       ├── WordRepository.ts   # DB CRUD, 학습 이력 업데이트 및 백업/복원 규약
│   │       ├── TtsService.ts       # 음성 읽기 및 속도 제어 규약
│   │       └── ExampleGenerator.ts # [확장용] 자동 예문 생성 규약
│   │
│   └── infrastructure/             # [Implementation] 외부 라이브러리/OS 실제 구현체
│       ├── database/
│       │   ├── sqliteClient.ts     # expo-sqlite 연결, 마이그레이션, initial_words.json 자동 적재
│       │   └── SqliteWordRepository.ts # WordRepository의 SQLite 구현체
│       ├── speech/
│       │   └── ExpoTtsService.ts   # expo-speech 기반 TTS 구현체
│       ├── ai/
│       │   └── ManualExampleStub.ts # 초기 더미 구현체 (추후 LLM API 구현체로 교체)
│       └── backup/
│           └── FileBackupService.ts # 로컬 JSON 파일 내보내기/불러오기 구현체
│
├── app.json                        # Expo 앱 설정 (Android 패키지명, 아이콘, 스플래시)
├── eas.json                        # EAS Build 설정 (Android APK 추출용 preview 프로필)
├── package.json
├── tsconfig.json
└── .gitignore                      # node_modules, .expo, dist, *.apk, .env* 등 제외


4. 데이터 모델 및 SQLite 스키마 설계

4.1 Domain Entity (src/domain/models/Word.ts)

export type StarLevel = 1 | 2 | 3;

export interface Folder {
  id: string;                     // UUID v4
  name: string;                   // 폴더명 (예: "Day 01", "토익 필수")
  createdAt: number;              // 생성 시각 (Unix ms)
  updatedAt: number;              // 수정 시각 (Unix ms)
}

export interface Word {
  id: string;                     // UUID v4
  folderId: string | null;        // 소속 폴더 ID (미분류는 null)
  word: string;                   // 영어 단어 또는 숙어
  meaning: string;                // 한국어 뜻 (다중 뜻은 줄바꿈 \n 구분)
  exampleEn: string;              // 영어 예문
  exampleKo: string;              // 예문 한국어 해석 (선택)
  star: StarLevel;                // 중요도/난이도 (기본값: 1)
  exampleSource: 'manual' | 'ai'; // 추후 AI 자동 예문 구분용
  reviewCount: number;            // 암기 완료(오른쪽 스와이프) 누적 횟수 (기본값: 0)
  lapseCount: number;             // 모름(왼쪽 스와이프) 누적 횟수 (기본값: 0)
  lastReviewedAt: number | null;  // 마지막으로 확인한 시각 (Unix ms)
  nextReviewAt: number | null;    // 망각곡선 기반 다음 권장 복습 시각 (Unix ms)
  createdAt: number;              // 생성 시각 (Unix ms)
  updatedAt: number;              // 수정 시각 (Unix ms)
}

export type StudyMode = 'NORMAL' | 'MEANING_FIRST' | 'CLOZE';

export type StudyOrder = 'WEIGHTED_RANDOM' | 'LATEST';

export interface SessionHistoryItem {
  wordId: string;
  word: string;
  meaning: string;
  star: StarLevel;
  outcome: 'left' | 'right';
  reviewedAt: number;
}

export interface DailyProgress {
  todayReviewed: number;
  dailyGoal: number;
}

export type StudyFilter = 'ALL_RANDOM' | 'STAR_1' | 'STAR_2' | 'STAR_3';

export interface WordStats {
  total: number;
  star1: number;
  star2: number;
  star3: number;
}


4.2 SQLite 데이터베이스 스키마 (src/infrastructure/database/sqliteClient.ts)

마이그레이션 전략: PRAGMA user_version을 활용하여 앱 업데이트로 스키마 변경 시 기존 사용자 데이터를 보존한다.
- v1 → v2: `ALTER TABLE words ADD COLUMN lapse_count INTEGER NOT NULL DEFAULT 0;`
- v2 → v3 (v1.3): `folders` 테이블 생성, `ALTER TABLE words ADD COLUMN folder_id TEXT DEFAULT NULL;`, `idx_words_folder` 인덱스 생성. 기존에 `folders`가 비어 있고 단어가 존재하는 경우 기존 단어들을 **30개씩 자동 분할**하여 `Day 01` ~ `Day 35` 폴더를 생성·할당한다. (Web `localStorage`도 동일 규칙으로 자동 마이그레이션)

초기 데이터 적재(Seeding): 앱 최초 실행 시 words 테이블이 비어 있으면(COUNT(*) === 0), assets/data/initial_words.json(1,027개)을 30개씩 분할한 기본 폴더(`Day 01` ~ `Day 35`)와 함께 트랜잭션(withTransactionAsync)으로 일괄 삽입한다. (initial_words.json에 없는 학습 이력 필드 review_count, lapse_count, last_reviewed_at, next_review_at은 각각 0, 0, NULL, NULL 기본값으로 초기화된다.)

PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS words (
  id TEXT PRIMARY KEY NOT NULL,
  folder_id TEXT DEFAULT NULL,
  word TEXT NOT NULL,
  meaning TEXT NOT NULL,
  example_en TEXT NOT NULL DEFAULT '',
  example_ko TEXT NOT NULL DEFAULT '',
  star INTEGER NOT NULL DEFAULT 1 CHECK (star IN (1, 2, 3)),
  example_source TEXT NOT NULL DEFAULT 'manual',
  review_count INTEGER NOT NULL DEFAULT 0,
  lapse_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at INTEGER DEFAULT NULL,
  next_review_at INTEGER DEFAULT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_words_folder ON words(folder_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
); -- tts_rate, auto_tts, daily_goal 저장

CREATE INDEX IF NOT EXISTS idx_words_star ON words(star);
CREATE INDEX IF NOT EXISTS idx_words_word ON words(word COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_words_next_review ON words(next_review_at);


5. 망각곡선 기반 가중치 랜덤 출제 알고리즘 (WordScheduler.ts)

기계적인 순서 노출을 피하면서도 망각 시점에 도달한 단어를 자연스럽게 복습할 수 있도록 에빙하우스 망각곡선 변형 가중치 랜덤(Weighted Random) 방식을 채택한다.

5.1 누적 확인 횟수별 권장 복습 주기

단어를 탭하여 뜻과 예문을 확인할 때마다 reviewCount가 1 증가하며, 다음 권장 복습 시점(nextReviewAt)이 아래와 같이 갱신된다.

reviewCount === 0 (미학습): 즉시 출제 대상

reviewCount === 1: 1일 뒤

reviewCount === 2: 3일 뒤 (핵심 2~3일 복습 구간)

reviewCount === 3: 7일 뒤

reviewCount === 4: 14일 뒤

reviewCount >= 5: 30일 뒤

5.2 출제 가중치 계산 공식 (하이브리드 랜덤, v1.6)

특정 단어에만 과도하게 쏠려 반복 출제되는 현상을 막기 위해, 매 카드 추출 시 **35% 확률로 순수 균등 랜덤(Uniform Random)**, **65% 확률로 망각곡선 가중치 랜덤**을 혼합한다.

또한 연속 반복 방지를 위해 제외 대상(`recentHistoryIds`)을 **최대 15개(소규모 풀은 전체의 60%)** 로 확대한다. (단, 왼쪽 스와이프 `다시 보기` 재출제는 5~8장 뒤 1회 우선 허용)

$$W = W_{\text{base}} \times W_{\text{curve}} \times W_{\text{star}}$$

$W_{\text{base}}$: 기본 가중치 1.0

$W_{\text{curve}}$ (망각곡선 시점 계수 — 완만한 0.2~3.0 범위):

방금 본 단어 (오늘 이미 암기 완료): 0.2 (쿨타임 적용)

목표 복습일 미도달: 0.5

한 번도 안 본 새 단어 (reviewCount === 0): 1.5

목표 복습일 임박/도달 (nextReviewAt ±12시간 이내): 2.2

목표 복습일 초과 또는 오늘 오답(다시 보기): 3.0 (최우선 복습)

$W_{\text{star}}$ (별점 보정 계수 — ALL_RANDOM 모드 시 적용):

★1: 1.0 / ★2: 1.5 / ★3: 2.5

5.3 좌/우 스와이프 분기 · 세션 내 재출제 · Leech 자동 승급 (v1.2)

- 오른쪽 스와이프 (암기 완료): reviewCount + 1, lastReviewedAt = now, nextReviewAt을 1/3/7/14/30일 주기로 연장.
- 왼쪽 스와이프 (모름 / 다시 보기): reviewCount를 0으로 초기화, lapseCount + 1, nextReviewAt = now로 설정하며, 현재 세션 큐에서 5~10장 뒤에 반드시 재출제(단기 재인출)되도록 예약.
- Leech 자동 승급: lapseCount >= 3에 도달한 취약 단어는 자동으로 star = 3으로 승급해 집중 복습 대상에 편입한다.

5.4 학습 순서 모드 (StudyOrder, v1.3)

- WEIGHTED_RANDOM (망각곡선 랜덤): 기존 가중치 랜덤 알고리즘(5.1~5.3)으로 출제.
- LATEST (최신 등록순): `createdAt DESC` 기준으로 가장 최근에 등록한 단어부터 순차 출제한다. 좌/우 스와이프 평가 및 세션 내 재출제(5~8장 뒤) 규칙은 동일하게 적용되며, 마지막 단어까지 학습하면 처음부터 자연스럽게 순환한다.

6. 화면별 UI · 인터랙션 · 로직 상세 명세

6.1 하단 3탭 네비게이션 및 미니멀 홈 (v1.4 ~ v1.6 / v2.0 리디자인 예정)

> **v2.0 UI/UX 전면 리디자인 & 게임 모드 반영:** 기존 파란색 대시보드 스타일을 폐기하고, 아날로그 색인 카드 + 정밀 계기판 감성의 **`VOCA // INDEX`** 컨셉(플로팅 캡슐 독 + 전 탭 공통 `+` 단어 추가 오브, 20-도트 매트릭스 목표, 홈 라이브 프리뷰 티켓, 5칸 기억 강도 바, 스탬프 스와이프, Blind Peek 뜻 가리기) 및 **`TRUE / FAKE RUSH` (5초 진위 스와이프 서바이벌 게임 모드)** 를 구현했다. 상세 설계와 유저 플로우는 [docs/UI_REDESIGN_V2.md](./UI_REDESIGN_V2.md)를 기준으로 한다.

정보 과밀을 방지하고 "1화면 = 1목적"을 지키기 위해 하단 탭 바 3개(`학습`, `단어장`, `설정`)로 역할을 분리한다.

- **학습 탭 (`HomeScreen` + `useHomeStats`):**
  - 스크롤 없이 한 화면에 들어오는 미니멀 레이아웃.
  - 상단: 타이틀 + 전체 등록 단어 수 + `+ 단어 추가` 버튼 (v1.6 hotfix 반영), 컴팩트한 오늘의 복습 목표 카드(`오늘 X / Y개` 진척도 바).
  - 중앙: 대상 필터 칩 1줄(`전체` · `★1` · `★2` · `★3`) + 큼직한 메인 CTA 버튼 1개(`학습 시작하기`).
  - 하단: 1탭 전환 옵션 알약(Pill) 2개 (`모드: 영→한 / 한→영 / 예문 빈칸`, `순서: 망각곡선 랜덤 / 최신 등록순`).
- **단어장 탭 (`VocabScreen`):**
  - 상단 세그먼트 전환: `[폴더 (N)]` | `[전체 단어 (M)]`.
  - 폴더 뷰: `Day 01` ~ `Day 35`를 깔끔한 **2열 카드 그리드**로 배치, 카드 탭 시 **폴더 상세 화면(`folders/[id]`)** 으로 이동해 폴더 내 단어·뜻 목록을 먼저 확인하고 **`[이 폴더 학습하기]`** 버튼으로 학습을 시작한다. (v1.5)
  - 전체 단어 뷰: 검색창 + 별점/폴더 필터 칩 + 가상화 리스트 (`flex: 1` 스크롤 보장).
  - 우측 하단 `+` 플로팅 버튼(FAB): 폴더 뷰에서는 새 폴더 생성, 전체 단어 뷰에서는 새 단어 등록.
- **설정 탭 (`SettingsScreen`):**
  - 일일 복습 목표(`10/20/30/50개`), Auto-TTS, TTS 속도, JSON 백업/복원.

6.2 플래시카드 학습 화면 (StudyScreen + SwipeableDeck + useStudySession)

부드러운 카드 덱 인터랙션 (SwipeableDeck):

Gesture.Pan()과 useSharedValue를 이용해 안드로이드 UI 스레드에서 60fps로 카드 이동·회전(Tilt)을 처리한다.

2장 겹침 구조: 현재 카드 바로 뒤에 알고리즘이 미리 뽑아둔 다음 카드를 살짝 축소(scale: 0.94) 및 반투명(opacity: 0.8) 상태로 배치한다. 현재 카드를 좌우로 밀면 뒤의 카드가 탄성 있게(withSpring) 커지며 올라온다.

스와이프 임계값(화면 너비의 25% 이동 또는 빠른 플릭 속도)을 넘기면 카드가 화면 밖으로 자연스럽게 날아가며 다음 카드로 전환된다.

위로 스와이프 → 세션 학습 기록 시트 (v1.3):
- 수직 위로 스와이프(`translationY < -70` 또는 빠른 상향 플릭, 수평 이동보다 수직 이동이 뚜렷할 때) 시 현재 세션에서 학습한 단어 목록(`SessionHistorySheet`)이 바텀 시트로 올라온다.
- 각 항목에는 단어, 뜻, `암기 완료`/`다시 보기` 결과 배지, 별점이 표시되며, 특정 단어를 탭하면 시트가 닫히고 즉시 해당 단어로 카드가 전환된다(`jumpToWord`).

학습 화면 레이아웃 개편 (v1.3):
- 상단 바: 닫기(`✕`) 버튼과 진행률 카운터(및 폴더명 표시)만 간결하게 유지한다.
- 하단 영역: 기존 `[다시 보기] / [정답] / [암기 완료]` 버튼 3종을 제거(탭·스와이프로 조작 통일)하고, 우측 상단에 있던 `StarRating (★ 1~3)`을 하단 중앙에 큼직하게 배치한다. 하단 끝에 위로 스와이프 힌트(탭으로도 열기 가능)를 표시한다.

탭 인터랙션 및 카운팅 규칙 (FlashcardView + useStudySession):

카드를 **꾹 누르고 있는 동안(`Press-and-Hold`)** 독립된 2-레이어 간 부드러운 크로스페이드(240ms)로 뜻과 예문이 표시되고, **손을 떼면** 다시 앞면으로 복귀한다.

일반 모드 (뜻 먼저 보기 OFF): 앞면(영어 단어 + 🔊 발음) → 탭 시 뒷면(한국어 뜻 + 영어 예문 + 🔊 예문 + 예문 해석).

역방향 모드 (뜻 먼저 보기 ON): 앞면(한국어 뜻만 노출, 스포일러 방지를 위해 TTS 숨김) → 탭 시 뒷면(영어 단어 + 🔊 발음 + 영어 예문 + 🔊 예문 + 예문 해석).

예문 빈칸 모드 (Cloze ON, v1.2): 예문(`exampleEn`)이 있는 단어에 한해 앞면에 예문 속 표제어를 `[ ____ ]` 빈칸으로 가려 문맥 추론을 유도하고, 탭 시 정답 단어 + 한국어 뜻 + 전체 예문·해석을 공개한다. (예문이 없는 단어는 일반 모드로 자동 폴백)

자동 발음 재생 (Auto-TTS, v1.2): 설정에서 활성화 시 정방향/Cloze 카드가 새로 등장할 때(또는 역방향 뒷면이 열릴 때) 자동으로 `tts.speak()`를 호출한다.

학습 카운팅 & 스와이프 규칙: 카드를 오른쪽(암기 완료) 또는 왼쪽(모름)으로 스와이프한 결과에 따라 `WordScheduler` 5.3 규칙을 DB에 기록한다. (한 세션 내 동일 카드가 중복 카운팅되지 않도록 방어하되, 왼쪽 스와이프로 재출제된 카드는 재평가 가능)

카드가 넘어갈 때마다 isFlipped = false 초기화 및 재생 중인 TTS 즉시 중단(tts.stop()).

상단 StarRating 터치 시 즉시 DB에 반영(updateStar)하고 메모리 내 상태 동기화.

6.3 단어 등록/수정 화면 (WordFormScreen + useWordForm)

UI 구성:

입력 폼: 영어 단어 (필수), 한국어 뜻 (필수), 영어 예문 (선택), 예문 해석 (선택), 소속 폴더 선택 (v1.3), 초기 별점 (1~3) 버튼.

[미래 확장 슬롯]: 영어 단어 입력칸 옆에 [✨ 예문 자동 생성] 버튼 영역 예약 (ExampleGenerator.isAvailable()이 false인 초기 버전에서는 숨김 처리).

로직 (useWordForm):

저장 전 공백 정리(trim) 및 동일 철자 중복 등록 경고 체크. 수정 모드(id 존재 시)에서는 기존 데이터 바인딩 후 UPDATE.

6.4 백업 및 설정 화면 (SettingsScreen + useBackup)

JSON 내보내기 / 가져오기: 전체 folders 및 words 데이터(소속 폴더, 별점 및 망각곡선 학습 이력 포함)를 .json 파일로 내보내거나 불러와 기기 변경 시 데이터를 완벽히 복원. (구버전 `Word[]` 배열 포맷도 하위 호환 지원)

TTS 설정: 0.8x / 1.0x / 1.2x 속도 선택, 테스트 재생, 및 자동 발음 재생(Auto-TTS) ON/OFF 토글.

일일 복습 목표 설정 (Daily Goal, v1.2): 하루 목표 단어 수(10 / 20 / 30 / 50개) 선택.

7. 추후 '자동 예문 생성' 확장 로드맵

src/domain/ports/ExampleGenerator.ts 인터페이스 유지:

export interface GeneratedExample {
  exampleEn: string;
  exampleKo: string;
}
export interface ExampleGenerator {
  isAvailable(): boolean;
  generate(word: string, meaning?: string): Promise<GeneratedExample>;
}


1차 개발: ManualExampleStub (isAvailable() => false)을 연결하여 완성.

2차 업데이트:

- LLM API(Gemini/OpenAI 등)를 호출하는 AiExampleGenerator 구현체를 작성하고, 루트 DI 설정에서 구현체만 교체하면 화면 코드 수정 없이 자동 예문 버튼이 즉시 활성화된다.

- 카메라/이미지 단어 등록 (선택 확장): expo-image-picker로 촬영/선택한 이미지에서 @react-native-ml-kit/text-recognition(온디바이스 OCR, EAS Build 필요) 또는 Vision LLM API로 단어를 추출하고, ExampleGenerator와 연동해 뜻·예문을 자동 입력한다.

8. GitHub 연동 및 개인 배포 워크플로우

8.1 GitHub 저장소 관리 규칙

저장소 구성: GitHub Private Repository 생성 (my-vocab-app).

.gitignore 필수 항목: node_modules/, .expo/, dist/, *.apk, *.jks, .env* (추후 AI API 키 유출 방지).

브랜치 전략 (1인 개발 최적화):

main: 언제든 APK 빌드가 가능한 안정 버전

feat/*: 기능 단위 개발 브랜치 (feat/db-setup, feat/scheduler, feat/swipeable-deck, feat/tts) → 테스트 완료 후 main에 병합.

8.2 Android 단독 설치 및 업데이트

최초 설치용 APK 생성:

eas.json의 preview 프로필에 "android": { "buildType": "apk" } 설정 후 eas build -p android --profile preview 실행.

생성된 QR코드로 개인 Android 기기에 .apk 직접 다운로드 및 설치.

기능/디자인 수정 반영:

UI나 TypeScript 로직(망각곡선 가중치 튜닝 포함) 수정 시 npx eas update 실행으로 APK 재설치 없이 자동 업데이트 적용.

네이티브 모듈 추가 시에만 APK 재빌드 후 덮어쓰기 설치 (로컬 SQLite 데이터 유지됨).
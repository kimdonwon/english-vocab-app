# My Vocab App — v2.1 학습 엔진 고도화 & 카드 인터랙션 수정 계획

> **작성일:** 2026-12-15  
> **목적:**
> 1. 학습 카드 `Press-and-Hold`가 꾹 누르는 도중 풀리는 버그와 **예문 듣기 불가 문제**를 구조적으로 해결한다.
> 2. 인지심리학·제2언어 습득론(SLA) 검증 원리를 우리 앱의 실제 데이터(예문 82.6%, 숙어 24.2%)와 한 손 UX에 맞게 선별 적용한다:
>    - **문맥 빈칸(`CLOZE`) 단계별 힌트 + 불규칙 숙어 마스킹 보강**
>    - **`TRUE / FAKE RUSH` 복습 단어 유창성 필터 + 평균 반응 속도 지표**
>    - **2버튼 스와이프 유지형 `FSRS` (`ts-fsrs`) 망각곡선 엔진 전환 + 홈 장기 기억 정착 지표**
> **배포 제약:** 순수 TypeScript(`ts-fsrs`) 및 JS 레벨 변경만 포함하므로 **네이티브 `.apk` 재빌드 없이 OTA 업데이트 + Web PWA 자동 배포**로 100% 반영 가능하다.

---

## 1. [버그 수정 & UX 해결] 학습 카드 `Press-and-Hold` 풀림 + 예문 듣기 불가

### 1.1 꾹 누르는데도 앞면으로 돌아가는 버그 원인 분석

현재 [SwipeableDeck.tsx](../src/design-system/components/SwipeableDeck.tsx)와 [FlashcardView.tsx](../src/design-system/components/FlashcardView.tsx) 구조에서 2가지 원인이 겹쳐 발생한다.

1. **`Gesture.Pan`과 내부 `Pressable`의 터치 제어권 충돌 (주원인):**
   - `SwipeableDeck`의 `Gesture.Pan().minDistance(10)`이 내부 `Pressable`(`onPressIn` / `onPressOut`)을 감싸고 있다.
   - 스마트폰 엄지로 카드를 꾹 누르고 있으면 손가락 피부가 눌리거나 미세하게 떨리면서 **10px 이상** 쉽게 이동한다. 이 순간 `Pan` 제스처가 활성화되어 터치 제어권을 가로채고, 내부 `Pressable`은 강제로 `onPressOut`을 발생시켜 즉시 앞면(영어 단어)으로 되돌아간다.
2. **모바일 웹/PWA에서의 롱프레스 `pointercancel`:**
   - 모바일 Chrome/Safari에서 카드를 0.4초 이상 꾹 누르면 브라우저가 텍스트 선택(`user-select`) 또는 컨텍스트 메뉴(`touch-callout`)를 시도하면서 터치 이벤트를 취소(`onPressOut`)시켜 버린다.

### 1.2 구조적 해결 방안

1. **터치 제스처 충돌 원천 차단 (`SwipeableDeck` + `FlashcardView` 통합 제어):**
   - `Pressable`의 불안정한 `onPressIn`/`onPressOut` 대신 `react-native-gesture-handler`의 **`Gesture.Pan()`에 `activeOffsetX([-20, 20])` 및 `activeOffsetY([-28, 28])`** 을 적용해 미세 흔들림으로 `Pan`이 가로채는 현상을 차단한다.
   - 홀드 감지는 **`Gesture.LongPress().minDuration(90).maxDistance(28)`** + `Gesture.Simultaneous`로 구성한다:
     - `minDuration(90)` 덕분에 카드 내부 버튼(발음/힌트 등)을 짧게 탭할 때 뒷면이 깜빡이는 오작동을 방지한다.
     - `maxDistance(28)` 덕분에 엄지가 28px 이내로 살짝 떨려도 절대 풀리지 않으며, 의도적으로 좌우 스와이프(`Pan` 활성화)를 시작할 때만 홀드를 해제한다.
2. **모바일 웹/PWA 롱프레스 방어:**
   - 카드 컨테이너 및 텍스트에 웹 전용 `userSelect: 'none'`, `WebkitUserSelect: 'none'`, `WebkitTouchCallout: 'none'` 및 `onContextMenu={(e) => e.preventDefault()}`를 적용해 브라우저가 홀드를 가로채는 현상을 차단한다.

### 1.3 "손을 떼면 사라져서 예문을 못 듣는 문제" 해결 방안 (이중 해법)

`Press-and-Hold`(꾹 누르는 동안 뜻·예문 보기, 떼면 앞면 복귀) 손맛은 그대로 지키면서, 예문 발음을 편하게 들을 수 있도록 **2가지 보완 장치**를 함께 제공한다.

```text
  ┌────────────────────────────────────────────┐
  │  (✕)      DAY 01 · 012 / 030       [📌고정] │  ← ① 긴 예문 스크롤/정독 시에만 1탭 고정
  │  ━━━━━░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░   │
  │                                            │
  │  ╭──────────────────────────────────────╮  │
  │  │  (꾹 누르는 동안 뜻·예문 부드럽게 표시) │  │
  │  │  (손을 떼면 다시 영어 단어 앞면 복귀)   │  │
  │  ╰──────────────────────────────────────╯  │
  │                                            │
  │    (🔊 단어)  ╭─────────────╮  (🔊 예문)    │  ← ② 하단 엄지 바에 [🔊 예문] 상시 배치!
  │              │  ★   ★   ☆  │              │     손을 뗀 상태에서도 원탭으로 예문 재생
  │              ╰─────────────╯              │
  │         ━━━  SESSION LOG (11) ▲  ━━━       │
  └────────────────────────────────────────────┘
```

1. **하단 엄지 바에 `[🔊 단어]` · `[🔊 예문]` 전용 원형 버튼 상시 배치 (핵심 해법):**
   - 카드 밖(하단 별점 트레이 좌/우)에 `[🔊 단어]`와 `[🔊 예문]` 버튼을 배치한다.
   - 사용자는 **카드를 누르지 않고 손을 뗀 상태에서도 한 손 엄지로 원탭해 예문 발음을 즉시 들을 수 있다.** (예문이 없는 단어에서는 `[🔊 예문]` 버튼을 비활성/흐리게 표시, 역방향 `한→영` 앞면에서는 스포일러 방지를 위해 숨김)
2. **우측 상단 `[📌 고정]` 미니 토글 (보조 해법):**
   - 기본은 `OFF` (기존 `Press-and-Hold` 동작 100% 유지).
   - 예문이 길어 스크롤해야 하거나 천천히 정독하고 싶을 때만 `[📌]`을 1탭하면 뒷면이 고정되고, 다음 카드로 스와이프하면 자동으로 `OFF`로 복귀한다.

---

## 2. [적용 항목 1] 학습 효율 고도화 (`Cloze` 힌트 · `RUSH` 유창성 · 실력 지표)

### 2.1 `CLOZE` (문맥 빈칸 추론) 단계별 점진적 힌트 + 불규칙 마스킹 보강

- **근거:** 우리 시드 데이터 1,027개 중 848개(82.6%)가 예문·해석을 보유하고 있으며 현재 마스킹 성공률은 96.1%(815개)이다. Cloze에 단계별 힌트(Diminishing-cues)를 결합하면 문맥 활용력과 장기 기억 정착률이 크게 향상된다.
- **3단계 점진적 힌트 UX (`CLOZE` 모드 전용):**
  - **0단계 (기본 앞면):** 예문 빈칸 `We need to [ ______ ] the latency.` + 하단 한국어 예문 해석(선택 토글) + `[💡 힌트 보기 (1/2)]` 버튼.
  - **1단계 (힌트 1탭 — 형태 단서):** 빈칸이 **첫 글자 + 글자 수 마스킹**으로 변경 → `We need to [ m _ _ _ _ _ _ _ ] the latency.` (숙어는 각 단어 첫 글자 노출).
  - **2단계 (힌트 2탭 — 의미 단서):** 빈칸 아래에 **한국어 핵심 뜻** 배지 노출 (`완화하다`).
  - **정답 확인 (카드 꾹 누르기):** 기존과 동일하게 `Press-and-Hold`로 정답 영단어 + 전체 예문 + 해석 확인.
- **불규칙 과거형·숙어 마스킹 보강 (`WordScheduler.maskWordInExample`):**
  - 현재 실패하는 33건(`dry up → dried up`, `come forward → came forward`, `stand to → stood to`, `be bound to do → am bound to` 등)을 커버하기 위해 주요 불규칙 동사 변화표(`be/am/is/are/was/were`, `come/came`, `go/went`, `stand/stood`, `take/took`, `make/made`, `give/gave`, `break/broke`, `dry/dried` 등) 기반의 구동사 첫 동사 유연 매칭을 추가해 마스킹 성공률을 **96.1% → 99% 수준**으로 끌어올린다.

### 2.2 `TRUE / FAKE RUSH` 유창성(Fluency) · 콤보 연출 · 원래 뜻 피드백 대폭 강화

- **근거:** 모르는 단어를 찍기 게임으로 만들지 않고 이미 학습한 단어의 **순간 인출 속도(Fluency)** 를 단련하는 동시에, 게임 중 **확실한 콤보 타격감**과 **`FAKE`/오답 시 실제 뜻 학습 각인**을 모두 챙긴다.
- **변경 사항 4가지:**
  1. **출제 범위 토글 (유창성 필터 — `RushGameScreen` 상단 1탭 칩):**
     - 홈 화면 복잡도를 늘리지 않고, 게임 화면 내부 상단에서 **`[전체]` / `[복습단어]` (`reviewCount >= 1`)** 를 1탭으로 즉시 전환 (복습 단어가 4개 미만이면 안내 후 `전체`로 자동 폴백).
  2. **평균 반응 속도 지표 (`AVG SPEED`):**
     - 정답 라운드별 반응 시간(`elapsedMs`)을 누적해 결과 리포트(`RushResultView`)에 **`평균 반응 속도 (예: 1.42s)`** 표시.
  3. **강력한 콤보 타격감 & 시각 연출 (논블로킹 오버레이 — 흐름 끊김 0%):**
     - **플로팅 점수 & 콤보 팝업:** 정답 즉시 카드 위 독립 오버레이에서 **`+150` / `5 COMBO! x2` / `FEVER!! x4`** 가 탄성 있게 튀어 오르며(`scale 0.6→1.18→1.0`, `translateY 0→-40`, `650ms`) 페이드 아웃 (기존에는 다음 라운드 전환 시 즉시 덮어씌워져 효과가 보이지 않던 버그 수정).
     - **HUD 펀치 바운스 & 플래시 링:** 정답 시 상단 점수와 콤보 배지가 `scale 1→1.25→1`로 튀어 오르고, 카드 외곽에 에메랄드(FEVER 시 버밀리온) 순간 글로우 플래시.
     - **티어 승급 컷인 배지:** `5 / 10 / 20` 콤보 돌파 시 **`SPEED UP · x2` / `x3` / `FEVER MODE x4`** 강조 펄스 표시.
  4. **`FAKE` 정답 & 오답 시 원래 뜻(Real Meaning) 확실한 학습 노출:**
     - **`FAKE` 문제를 맞췄을 때 (논블로킹 정답 리마인드 토스트):** 게임 진행을 멈추지 않고 카드 상단에 **`✓ FAKE 적중 · relentless = 수그러들지 않는, 끈질긴`** 토스트를 `3.0초`간 띄워, 방금 가짜를 골라낸 단어의 진짜 뜻을 자연스럽게 습득하도록 함. (도중에 오답 오버레이가 열리면 토스트 즉시 해제하여 겹침 방지)
     - **틀렸거나 시간 초과(`wrong`/`timeout`)했을 때 (전용 정답 비교 오버레이):**
       - 카드 위에 선명한 오버레이로 **① 판정 이유(`실제는 TRUE` / `방금 뜻은 가짜 FAKE` / `시간 초과`) + ② 영단어 + 🔊 발음 버튼 + ③ 원래 진짜 뜻** 을 큼직하게 표시.
       - **자동으로 넘어가지 않고 사용자가 직접 `[다음 라운드 계속]`(또는 `[결과 보기]`) / 오버레이를 탭할 때까지 멈춰** 여유 있게 뜻을 읽고 발음을 들은 뒤 진행하도록 설계.

### 2.3 홈 실력 지표 강화 & 취약 단어 발화 넛지

- **홈 `TODAY'S PULSE` 장기 기억 정착 지표:**
  - 의미 없는 XP/출석 배지 대신, 실제 실력 지표인 **`장기 기억 정착 N개`** (`FSRS Stability ≥ 21일`, FSRS 전환 전/초기에는 `reviewCount >= 4`)를 `TODAY'S PULSE` 카드 하단 메타 바에 표시한다.
- **`★3` / `LEECH` 카드 발화 마이크로 넛지 (Production Effect):**
  - 마이크 STT 권한·호환성 피로 없이 산출 효과의 장점만 취하기 위해, `star === 3` 또는 `lapseCount >= 3` 카드 상단에 작은 **`"소리 내어 1회 읽기 추천"`** 마이크로 배지를 표시한다.

---

## 3. [적용 항목 3] 2버튼 스와이프 유지형 `FSRS` (`ts-fsrs`) 엔진 전환

### 3.1 설계 원칙
- **패키지 버전 고정 (`ts-fsrs@^5.4.2`):** `ts-fsrs@6.x`는 `Node >= 24`를 요구하므로 GitHub Actions(`node-version: 20`) 호환을 위해 안정 버전 **`ts-fsrs@5.4.2`** 를 명시 설치한다.
- **`enable_short_term: false` 설정:** 세션 내 단기 재출제(5~8장 뒤)는 이미 `useStudySession`이 전담하므로, FSRS 인스턴스는 `fsrs({ request_retention: 0.9, enable_short_term: false })`로 구성해 일(day) 단위 장기 기억 스케줄링에 집중하고 `learning_steps` 상태 불일치를 방지한다.
- **한 손 조작성 100% 보존:** 사용자 입력은 지금처럼 **왼쪽 스와이프 = `Rating.Again`**, **오른쪽 스와이프 = `Rating.Good`** 2단계만 유지한다.
- **쏠림 방지 하이브리드 유지:** 순수 FSRS만 쓰면 복습 예정(Due) 단어만 지나치게 반복될 수 있으므로, **75% FSRS 기반 우선 출제(현재 인출 확률 `Retrievability`가 낮을수록 높은 가중치) + 25% 순수 균등 랜덤** 하이브리드를 유지하고 최근 출제 제외 창(최대 15개)도 그대로 유지한다.

### 3.2 데이터 모델 & 마이그레이션 설계 (기존 학습 기록 100% 보존)

#### A. `Word` 도메인 모델 확장 (`src/domain/models/Word.ts`)
기존 필드(`reviewCount`, `lapseCount`, `lastReviewedAt`, `nextReviewAt`)는 하위 호환과 UI 통계를 위해 유지하고, FSRS 상태 필드 4개를 추가한다.

```ts
export type FsrsState = 0 | 1 | 2 | 3; // 0: New, 1: Learning, 2: Review, 3: Relearning

export interface Word {
  // ...기존 필드 유지...
  fsrsStability: number;      // 기억 안정성 S (일 단위, 기본값 0)
  fsrsDifficulty: number;     // 카드 난이도 D (1~10, 기본값 0 -> 최초 평가 시 초기화)
  fsrsState: FsrsState;       // FSRS 상태 (기본값 0: New)
  fsrsScheduledDays: number;  // 직전 예약 간격(일, 기본값 0)
}
```

#### B. SQLite `v3 → v4` 마이그레이션 (`sqliteClient.ts`) & Web `localStorage` 자동 보정
- `PRAGMA user_version = 4`:
  ```sql
  ALTER TABLE words ADD COLUMN fsrs_stability REAL NOT NULL DEFAULT 0;
  ALTER TABLE words ADD COLUMN fsrs_difficulty REAL NOT NULL DEFAULT 0;
  ALTER TABLE words ADD COLUMN fsrs_state INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE words ADD COLUMN fsrs_scheduled_days INTEGER NOT NULL DEFAULT 0;
  ```
- **기존 학습 이력 자동 시드 변환 (데이터 손실 0%):**
  - 이미 복습 이력이 있는 단어(`review_count > 0`이고 `fsrs_state === 0`)는 기존 `review_count`에 맞춰 합리적인 초기 FSRS 값을 자동 세팅한다:
    - `reviewCount === 1` → `stability: 1.5, difficulty: 5.0, state: 2`
    - `reviewCount === 2` → `stability: 4.0, difficulty: 4.8, state: 2`
    - `reviewCount === 3` → `stability: 9.0, difficulty: 4.5, state: 2`
    - `reviewCount === 4` → `stability: 16.0, difficulty: 4.2, state: 2`
    - `reviewCount >= 5` → `stability: 30.0, difficulty: 4.0, state: 2`
    - `lapseCount > 0`이면 `difficulty = Math.min(9.5, difficulty + lapseCount * 0.6)` 보정.
- **JSON 백업/복원 하위 호환:** 구버전 JSON 백업(FSRS 필드 없음)을 복원할 때도 위 변환 함수를 자동 적용해 기존 백업 파일과 100% 호환된다.

### 3.3 FSRS 가중치 & 시각화 연동
1. **출제 우선순위 (`WordScheduler.ts`):**
   - `ts-fsrs`의 `forgetting_curve(elapsedDays, stability)`로 **지금 이 순간의 인출 확률 `R` (`0.0 ~ 1.0`)** 을 실시간 계산한다.
   - `W_curve` 매핑:
     - 오늘 이미 `Good` 처리한 카드: `0.15` (쿨타임)
     - `Relearning` / 오늘 오답 카드: `3.2` (최우선)
     - `New` (미학습): `1.4`
     - `Review` 카드: `R <= 0.85` → `3.0`, `R <= 0.92` → `2.2`, `R > 0.92` → `0.45` (망각 직전 카드 정확 저격!)
2. **UI 시각화 업그레이드 (`MemorySignalBars.tsx`):**
   - 기존 `reviewCount` 0~5 단순 횟수 대신 **`fsrsStability` 기반 5단계 기억 강도 바** 표시:
     - 0칸: 미학습 (`S = 0`)
     - 1칸: 단기 (`S < 2일`)
     - 2칸: 형성 (`2 ≤ S < 7일`)
     - 3칸: 안정 (`7 ≤ S < 21일`)
     - 4칸: 장기 (`21 ≤ S < 60일`)
     - 5칸: 완전 정착 (`S ≥ 60일`, 에메랄드 풀 점등)
   - 홈 화면 `TODAY'S PULSE`에는 **`장기 기억 (21일+) N개`** 카운터를 노출한다.

---

## 4. 단계별 구현 로드맵 & 검증 계획

| 단계 | 작업 내용 | 주요 파일 | 검증 기준 |
| :--- | :--- | :--- | :--- |
| **Step 1: 카드 홀드 버그 & 예문 TTS 해결** | `SwipeableDeck` 제스처 충돌 제거(`minDistance`/LongPress 분리 + 웹 롱프레스 방어), 하단 `[🔊 단어]`/`[🔊 예문]` 버튼 + 상단 `[📌 고정]` 토글 | `SwipeableDeck.tsx`, `FlashcardView.tsx`, `StudyScreen.tsx` | 꾹 누르기 중 풀림 0%, 손 뗀 상태에서 예문 TTS 즉시 재생, 핀 고정 시 스크롤 정상 |
| **Step 2: `FSRS` (`ts-fsrs@^5.4.2`) 엔진 & DB v4** | `ts-fsrs@5.4.2` 설치, `Word`·`SwipeOutcomeInput` 확장, SQLite v4/Web/백업(`FileBackupService`, `WebBackupService`) 자동 마이그레이션, `WordScheduler.ts` FSRS 2-rating(`enable_short_term: false`) 전환, `MemorySignalBars` & 홈 장기 기억 지표 연동 | `Word.ts`, `WordRepository.ts`, `sqliteClient.ts`, `SqliteWordRepository.ts`, `WebWordRepository.ts`, `FileBackupService.ts`, `WebBackupService.ts`, `WordScheduler.ts`, `MemorySignalBars.tsx`, `HomeScreen.tsx` | `WordScheduler` 단위 테스트 통과(오답 시 완전 리셋 방지·지연 복습 보너스 검증), 기존 백업 호환 |
| **Step 3: `CLOZE` 힌트 & `RUSH` 유창성·연출** | `maskWordInExample` 불규칙 숙어 보강, `CLOZE` 2단계 힌트 UI, `★3`/Leech 발화 넛지, `RUSH` 복습단어 필터 + `평균 반응 속도` + **콤보 플로팅/바운스/플래시 연출 + `FAKE` 적중 시 원래 뜻 토스트 + 오답 정답 비교 오버레이(`2.4초`/탭 스킵)** | `WordScheduler.ts`, `FlashcardView.tsx`, `StudyScreen.tsx`, `useRushGame.ts`, `RushGameScreen.tsx` | Cloze 마스킹률 ~99%, 콤보 연출/원래 뜻 노출 동작 확인, `npm run typecheck`, `npx expo export -p web` 통과 후 `main` 푸시 |

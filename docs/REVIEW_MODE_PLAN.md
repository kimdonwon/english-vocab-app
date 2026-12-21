# 복습 전용 모드 (`REVIEW ONLY`) 설계서

> **작성일:** 2026-12-21  
> **목적:** 기존 학습 모드(`전체 / ★1~3`, `망각곡선 랜덤 / 최신 등록순`, `영→한 / 한→영 / 예문 빈칸`, `WORD RUSH`)는 **그대로 유지**하면서, 새 단어 유입으로 인해 기존에 외웠던 단어가 묻히는 문제를 해결하기 위해 **새 단어 0개 · 이미 학습한 단어 전용 복습 모드**를 추가한다.

---

## 1. 배경 및 원인
- 기존 `WordScheduler.getCurveWeight()`에서:
  - 새 단어(`fsrsState === 0 && reviewCount === 0`)의 가중치는 `1.4`
  - 학습 완료(`Good`) 단어는 당일 `0.15`, 이후 안정 구간에서 `0.45`
- 전체 단어장(1,000개+) 중 미학습 단어 비중이 높을 때 기존 가중 랜덤만 사용하면 새 단어 확률이 압도적으로 높아진다.
- **해결 원칙:** 기존 스케줄러 로직은 1줄도 수정하지 않고, 별도의 복습 전용 큐(`buildReviewQueue`)와 진입 시트(`ReviewSheet`)를 추가한다.

---

## 2. 복습 범위 (`ReviewScope`) 4종

> 공통 필터: `isWordReviewed(w) || isWordDueForReview(w)` — **한 번도 학습하지 않은 새 단어 0개 보장**.

| 범위 | 라벨 | 대상 및 정렬 기준 | 용도 |
| :--- | :--- | :--- | :--- |
| `SMART` (기본) | **스마트 통합 복습** | `1순위: DUE` → `2순위: RECENT(3일)` → `3순위: OLDEST` (중복 제거) | 버튼 한 번으로 긴급·최근·오래된 복습을 끊김 없이 연결 |
| `DUE` | **망각 임박 복습** | 오답/재학습(`fsrsState === 3` 등) 및 `nextReviewAt <= now`, 인출 확률(`R`) 낮은 순 | 매일 정석 망각곡선 복습 |
| `OLDEST` | **오래된 순 회독** | 학습 이력 전체, `lastReviewedAt` 오름차순 | 잊혀가는 예전 단어 전체 회독 |
| `RECENT` | **최근 3일 리마인드** | 최근 72시간 내 학습 단어, `lastReviewedAt` 내림차순 | 출근길 학습 단어 퇴근길 리마인드 |

---

## 3. UI 및 라우팅 구조 (안 A)
- **홈 화면 (`HomeScreen.tsx`)**:
  - 기존 하단 학습 티켓 및 `WORD RUSH` 배너 유지 (`WORD RUSH` 안내 문구 `5초 → 7초` 정합성 수정 포함).
  - 상단 `TODAY'S PULSE` 카드의 **`망각 임박 N` 배지**, **`GOAL CLEAR · 복습` 배지**, 하단 **`복습 전용` 필 버튼**을 탭하면 `ReviewSheet` 바텀시트가 열림.
- **복습 선택 시트 (`ReviewSheet.tsx`)**:
  - 4가지 `ReviewScope` 카드와 각 단어 수 표시.
  - 카드 모드(`영 → 한` / `한 → 영` / `예문 빈칸`) 선택 후 `[복습 시작하기]` → `/study?filter=ALL_RANDOM&mode=...&order=LATEST&reviewScope=...&folderName=...`.
- **학습 화면 (`useStudySession.ts` / `StudyScreen.tsx` / `FlashcardView.tsx`)**:
  - `reviewScope` 전달 시 `WordScheduler.buildReviewQueue(allWords, reviewScope)` 순서대로 1회독 (왼쪽 스와이프 `Again` 재출제는 기존과 동일하게 5~8장 뒤 재등장).
  - 카드 상단 메타 줄에 `metaTag`로 마지막 학습 시점(`오늘 학습` / `어제` / `N일 전`) 표시.
  - 기존 FSRS 기록(`evaluateSwipe`, `recordSwipeOutcome`) 및 `TODAY'S PULSE` 집계는 그대로 연동.

---

## 4. 변경 파일 목록
- `src/domain/models/Word.ts` (`ReviewScope` 타입 추가)
- `src/domain/services/WordScheduler.ts` (`isWordReviewed`, `isWordDueForReview`, `getReviewCounts`, `buildReviewQueue` 추가)
- `src/features/home/useHomeStats.ts` (`reviewCounts` 집계 및 반환)
- `src/features/home/ReviewSheet.tsx` (신규 바텀시트)
- `src/features/home/HomeScreen.tsx` (복습 전용 진입 버튼/배지 + `ReviewSheet` 연결 + `WORD RUSH` `7초` 문구 수정)
- `src/app/(tabs)/index.tsx` (`onStartReview` 라우팅 연결)
- `src/app/study.tsx` (`reviewScope` 파라미터 파싱)
- `src/features/study/useStudySession.ts` (`reviewScope` 큐 로드 및 순차 회독)
- `src/features/study/StudyScreen.tsx` (`reviewScope` empty state, `metaTag` 마지막 학습일 표시)
- `src/design-system/components/FlashcardView.tsx` (optional `metaTag` 배지 렌더링)

---
name: vocab-app-context
description: >-
  My Vocab App 프로젝트의 아키텍처 규칙, PDF 단어장 파싱, EAS Build/OTA 자동 업데이트
  워크플로우, 그리고 일자별 작업 메모리(docs/memory/) 위치를 안내하는 워크스페이스 스킬.
  이 프로젝트에서 기능 추가, 버그 수정, 빌드/배포를 진행할 때 사용한다.
---

# My Vocab App 프로젝트 컨텍스트 & 메모리

## 1. 핵심 설계 원칙 (`docs/DESIGN.md`)
- **단방향 의존성:** `App (Routing)` → `Features (Screen + Hook)` → `Domain (Model + Service + Port)` ← `Infrastructure (SQLite / TTS / AI / Backup)`
- `src/design-system/`은 도메인/DB/TTS 로직에 의존하지 않는 순수 UI와 토큰만 유지한다.
- 망각곡선 가중치 랜덤 로직은 `src/domain/services/WordScheduler.ts`에 격리한다.
- 외부 기능(`WordRepository`, `TtsService`, `ExampleGenerator`, `BackupService`)은 반드시 포트 인터페이스를 통해 DI 주입한다.

## 2. 데이터 & 빌드 규칙
- **초기 시드:** `scripts/convert_pdf_to_json.py`가 `영어 단어장.pdf`를 파싱해 `assets/data/initial_words.json`을 생성하며, 앱 최초 실행 시 `words` 테이블이 비어 있을 때만 1회 적재된다.
- **패키지 설치 주의:** `react-dom` peer dependency 충돌 방지를 위해 `.npmrc`(`legacy-peer-deps=true`)를 유지한다.
- **OTA 자동 업데이트:** `main` 브랜치 push 시 `.github/workflows/eas-update.yml`이 `preview` 채널로 `eas update`를 배포한다. 네이티브 모듈 추가 시에만 `.apk` 재빌드가 필요하다.

## 3. 작업 메모리 & 디자인 계획 (Work Logs & Plans)
일자별 작업 기록은 `docs/memory/YYYY-MM-DD.md`에 저장한다.
- 최신 기록: [docs/memory/2026-12-15.md](../../../docs/memory/2026-12-15.md)
- 이전 기록: [docs/memory/2026-12-13.md](../../../docs/memory/2026-12-13.md)
- 아이콘·UI 고도화 계획 (v1.2): [docs/ICON_AND_UI_PLAN.md](../../../docs/ICON_AND_UI_PLAN.md)
- **v2.0 UI/UX 전면 리디자인 마스터 플랜 (`VOCA // INDEX`):** [docs/UI_REDESIGN_V2.md](../../../docs/UI_REDESIGN_V2.md)
- **v2.1 학습 엔진(`FSRS`) · `CLOZE`/`RUSH` 고도화 & 홀드 버그 수정 계획:** [docs/V2_1_PLAN.md](../../../docs/V2_1_PLAN.md)
- **v2.2 비즈니스 실무 읽기 탭 (`READER`, 30편 아티클 · 4탭 독) 계획:** [docs/READER_PLAN.md](../../../docs/READER_PLAN.md)

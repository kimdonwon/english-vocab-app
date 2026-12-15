# 아이콘 및 UI 고도화 계획 (My Vocab App)

## 1. 목적
- 기본 Expo 템플릿 아이콘(`assets/*.png`)을 앱 전용 심볼로 교체하고,
- 앱 내부 이모지/유니코드 기호(`★`, `🔊`, `✕`, `←`)를 `@expo/vector-icons` (`Ionicons`) 기반 벡터 아이콘으로 통일하여 기기별 폰트 차이 없이 일관된 UI 완성도를 확보한다.

---

## 2. 앱 아이콘 & 스플래시 컨셉 후보 (4종)

공통 색상 기준:
- **Primary Blue:** `#2563EB`
- **Accent Gold (별점):** `#F59E0B`
- **Dark Navy:** `#0F172A`
- **Card White:** `#FFFFFF`

| 후보 | 컨셉명 | 형태 설명 | 장점 |
| :--- | :--- | :--- | :--- |
| **안 1 (추천)** | **겹쳐진 카드 2장 + 별(`★`)** | `#2563EB` 배경 위 살짝 기울어져 겹친 흰색 카드 2장 + 우측 상단 `#F59E0B` 별 포인트 | 앱 핵심 기능(2장 스와이프 덱 + 별점 학습)을 직관적으로 표현 |
| **안 2** | **미니멀 모노그램 `V` 카드** | 블루/네이비 배경 위 흰색 카드 실루엣 + 기하학적 `V` 심볼 | 가장 단순하여 작은 해상도에서도 가독성 최상 |
| **안 3** | **단어장 책 + 북마크 리본** | 둥근 모서리 책 실루엣 + 우측 상단 골드 북마크 리본 1줄 | 단어장 앱 정체성이 한눈에 드러남 |
| **안 4** | **카드 + TTS 사운드 웨이브** | 흰색 카드 위 소리 파동 호(arc) 2개 | 플래시카드 + 영어 발음 듣기(TTS) 강조 |

### Android Adaptive Icon & 스플래시 규격
- `assets/icon.png` (1024×1024)
- `assets/android-icon-foreground.png` (1024×1024, 투명 배경, 중앙 66% 안전 영역 내 배치)
- `assets/android-icon-background.png` (1024×1024, 단색 `#2563EB` 또는 어울리는 배경)
- `assets/android-icon-monochrome.png` (1024×1024, 단색 실루엣)
- `assets/splash-icon.png` (중앙 심볼, `app.json` `splash.backgroundColor` 동기화)

---

## 3. 앱 내부 UI 벡터 아이콘 교체 매핑 (`@expo/vector-icons` / `Ionicons`)

| 대상 파일 | 기존 표기 | 교체할 `Ionicons` 이름 |
| :--- | :--- | :--- |
| `src/design-system/components/StarRating.tsx` | `★` | `star`, `star-outline` |
| `src/design-system/components/FlashcardView.tsx` | `🔊 발음 듣기`, `🔊 예문 듣기` | `volume-high-outline` |
| `src/features/study/StudyScreen.tsx` | `✕`, `다음 카드 →` | `close`, `arrow-forward` |
| `src/features/home/HomeScreen.tsx` | `★`, `+ 새 단어 등록`, 목록, 설정 | `star`, `add-circle-outline`, `book-outline`, `settings-outline` |
| `src/features/word-manager/WordListScreen.tsx` | `← 뒤로`, `🔊`, `삭제`, 검색 | `chevron-back`, `volume-high-outline`, `trash-outline`, `search` |
| `src/features/settings/SettingsScreen.tsx` | `← 뒤로`, `🔊 테스트 재생` | `chevron-back`, `volume-high-outline` |

---

## 4. 배포 반영 구분
- **앱 내부 UI 아이콘 (3장):** TypeScript/JS 코드 수정이므로 `.apk` 재빌드 없이 **GitHub `main` push → EAS Update(OTA)** 로 즉시 반영 가능. (v1.2 완료)
- **앱 홈 화면 아이콘 · 스플래시 (2장):** 네이티브 리소스(`assets/*.png`, `app.json`) 변경이므로 **EAS Build (`.apk` 재빌드)** 후 1회 덮어쓰기 설치 필요. (안 2 `V` 카드 모노그램으로 1차 생성 완료)

---

## 5. v2.0 UI/UX 전면 리디자인 확장 계획 (`VOCA // INDEX`)
- 기존 파란색(`#2563EB`) + 1px 회색 테두리 기반 v1.x UI를 전면 탈피하여, **Warm Paper & Carbon Ink + Signal Accents** 기반의 독창적 디자인(`VOCA // INDEX`)으로 개편하는 상세 계획을 수립했다.
- 전체 컬러·타이포 토큰, 4대 핵심 유저 플로우, 플로팅 캡슐 독 + 전 탭 `+` 오브, 도트 매트릭스 목표, 라이브 프리뷰 티켓, 기억 강도 시그널 바, Blind Peek 등은 [docs/UI_REDESIGN_V2.md](./UI_REDESIGN_V2.md)에 상세히 문서화되어 있다.
- 추후 `.apk` 재빌드 시 앱 아이콘 역시 `#141413` 카본 블랙 + `#FFFDF9` 인덱스 카드 + `#FF4D2D` 버밀리온 코너 도트 테마로 동기화 예정.

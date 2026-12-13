import json
import re
import sys
import time
import uuid
from pathlib import Path
from pypdf import PdfReader


def clean_headword(raw: str) -> str:
    """발음기호 [...], 음절 구분자(·, |), 동음이의어 숫자 등을 제거해 순수 표제어를 반환한다."""
    word = re.sub(r"\[.*?\]", "", raw).strip()
    word = word.replace("·", "").replace("|", "").replace("⇄", " ")
    word = re.sub(r"\d+$", "", word)
    word = re.sub(r"\s+", " ", word).strip()
    return word


def parse_naver_vocab_pdf(pdf_path: Path, output_json_path: Path) -> None:
    """네이버 단어장 PDF를 파싱하여 앱 초기 적재용 JSON 파일로 저장한다."""
    if not pdf_path.exists():
        print(f"오류: PDF 파일을 찾을 수 없습니다 -> {pdf_path.resolve()}")
        sys.exit(1)

    reader = PdfReader(str(pdf_path))
    full_lines: list[str] = []

    for page in reader.pages:
        text = page.extract_text(extraction_mode="layout")
        if not text:
            continue
        for line in text.splitlines():
            line = re.sub(r"\s+", " ", line.replace("☐", "")).strip()
            if not line or line == "영어 단어장" or line == "|":
                continue
            full_lines.append(line)

    entries: list[dict] = []
    current: dict | None = None
    state = "IDLE"  # IDLE, HEADWORD, MEANING, EX_EN, EX_KO

    headword_with_phonetic = re.compile(r"^([A-Za-z][A-Za-z\s\-'·/()]+?)\s+\[([^\]]+)\]$")
    meaning_pattern = re.compile(r"^(\d+)\.\s*(.+)$")
    first_meaning_pattern = re.compile(r"^1\.\s*(.+)$")
    korean_pattern = re.compile(r"[가-힣]")

    def flush_current() -> None:
        if current and current["word"] and current["meanings"]:
            now = int(time.time() * 1000)
            entries.append(
                {
                    "id": str(uuid.uuid4()),
                    "word": current["word"],
                    "meaning": "\n".join(current["meanings"]),
                    "exampleEn": current["exampleEn"],
                    "exampleKo": current["exampleKo"],
                    "star": 1,
                    "exampleSource": "manual",
                    "createdAt": now,
                    "updatedAt": now,
                }
            )

    for i, line in enumerate(full_lines):
        # 1) 표제어 + 발음기호 매칭 (예: "en·deav·or [indévər,en-]")
        m_hw = headword_with_phonetic.match(line)
        if m_hw and not meaning_pattern.match(line):
            flush_current()
            current = {
                "word": clean_headword(m_hw.group(1)),
                "meanings": [],
                "exampleEn": "",
                "exampleKo": "",
            }
            state = "HEADWORD"
            continue

        # 2) 발음기호 없는 표제어 (다음 줄이 "1. "으로 시작하는 경우)
        if (
            i + 1 < len(full_lines)
            and first_meaning_pattern.match(full_lines[i + 1])
            and not meaning_pattern.match(line)
            and not korean_pattern.search(line)
            and len(line) < 50
        ):
            flush_current()
            current = {
                "word": clean_headword(line),
                "meanings": [],
                "exampleEn": "",
                "exampleKo": "",
            }
            state = "HEADWORD"
            continue

        if not current:
            continue

        # 3) 뜻 항목 매칭 ("1. [동사] ...")
        m_mean = meaning_pattern.match(line)
        if m_mean:
            current["meanings"].append(f"{m_mean.group(1)}. {m_mean.group(2)}")
            state = "MEANING"
            continue

        # 4) 예문(영어/한글) 추출 (대표 예문 1쌍 우선 저장)
        if not korean_pattern.search(line):
            if not current["exampleEn"]:
                current["exampleEn"] = line
                state = "EX_EN"
            elif state == "EX_EN" and not current["exampleKo"]:
                current["exampleEn"] += " " + line
        else:
            if state == "EX_EN" and not current["exampleKo"]:
                current["exampleKo"] = line
                state = "EX_KO"
            elif state == "EX_KO" and len(current["meanings"]) == 1:
                current["exampleKo"] += " " + line

    flush_current()

    output_json_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_json_path, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)

    suspect_words = [e["word"] for e in entries if " " in e["word"] or "-" in e["word"]]
    print(f"변환 완료: 총 {len(entries)}개 단어 -> {output_json_path}")
    if suspect_words:
        print(f"공백/하이픈 포함 표제어 ({len(suspect_words)}개) — 숙어 또는 띄어쓰기 오인식 확인 필요:")
        for w in suspect_words[:30]:
            print(f"  - {w}")
        if len(suspect_words) > 30:
            print(f"  ... 외 {len(suspect_words) - 30}개")


if __name__ == "__main__":
    project_root = Path(__file__).resolve().parent.parent
    pdf_arg = Path(sys.argv[1]) if len(sys.argv) > 1 else project_root / "영어 단어장.pdf"
    out_arg = Path(sys.argv[2]) if len(sys.argv) > 2 else project_root / "assets" / "data" / "initial_words.json"
    parse_naver_vocab_pdf(pdf_arg, out_arg)

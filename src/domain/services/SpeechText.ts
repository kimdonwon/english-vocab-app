const ABBREV_REGEX = /\b(?:Mr|Mrs|Ms|Dr|Prof|Jr|Sr|St|vs|etc|e\.g|i\.e|Inc|Ltd|Co|U\.S|U\.K)\.$/i;

/**
 * 긴 문단을 자연스러운 억양과 웹 Chrome 15초 끊김 방지를 위해 문장 단위로 분할한다.
 */
export function splitTextIntoSentences(rawText: string): string[] {
  const trimmed = rawText.replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return [];
  }
  // 짧은 단어나 구는 분할 없이 그대로 반환
  if (trimmed.length < 90 && !/[.!?]\s+/.test(trimmed)) {
    return [trimmed];
  }

  const parts = trimmed.split(/(?<=[.!?]["'”’]?)\s+/);
  const sentences: string[] = [];

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    if (
      sentences.length > 0 &&
      ABBREV_REGEX.test(sentences[sentences.length - 1])
    ) {
      sentences[sentences.length - 1] = `${sentences[sentences.length - 1]} ${part}`;
    } else {
      sentences.push(part);
    }
  }

  return sentences.length > 0 ? sentences : [trimmed];
}

export interface VoiceCandidate {
  name: string;
  lang: string;
  identifier?: string;
  quality?: string;
}

/**
 * 플랫폼 내장 영어 음성 중 가장 자연스러운(뉴럴/Natural/Enhanced/Premium) 음성에 높은 점수를 부여한다.
 */
export function scoreEnglishVoice(voice: VoiceCandidate): number {
  const lang = (voice.lang || '').toLowerCase().replace('_', '-');
  if (!lang.startsWith('en')) {
    return -1;
  }

  const name = (voice.name || '').toLowerCase();
  const id = (voice.identifier || '').toLowerCase();
  const quality = (voice.quality || '').toLowerCase();
  const combined = `${name} ${id}`;

  let score = 0;

  // 로캘 우선순위: en-US > en-GB > 기타 영어
  if (lang === 'en-us') score += 40;
  else if (lang === 'en-gb') score += 26;
  else score += 10;

  // 고품질 뉴럴/향상 키워드
  if (quality === 'enhanced' || quality === 'premium') score += 60;
  if (combined.includes('natural')) score += 65;
  if (combined.includes('neural')) score += 65;
  if (combined.includes('premium')) score += 55;
  if (combined.includes('enhanced')) score += 50;
  if (combined.includes('wavenet')) score += 50;
  if (combined.includes('network')) score += 38;

  // 플랫폼별 대표 고품질 영어 보이스 가산점
  if (name.includes('google us english')) score += 42;
  else if (name.includes('google uk english')) score += 30;
  if (/\b(aria|jenny|andrew|ava|brian|emma|guy|sonia|samantha|allison|nicky|zoe)\b/.test(name)) {
    score += 22;
  }

  // Android TTS 기본 고음질 프로파일 패턴 (예: en-us-x-tpf-network, en-us-x-sfg-local)
  if (/en-us-x-(tpf|tpc|iol|sfg)/.test(id)) {
    score += 20;
  }

  // 노벨티/저품질 음성 감점
  if (/(novelty|bells|boing|bubbles|zarvox|whisper|trinoids|fred|albert|bad news|good news|compact)/.test(combined)) {
    score -= 100;
  }

  return score;
}

import { StarLevel, Word } from '../../domain/models/Word';
import { BackupService } from '../../domain/ports/BackupService';

function normalizeWord(raw: unknown, fallbackNow: number): Word | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const word = typeof obj.word === 'string' ? obj.word.trim() : '';
  const meaning = typeof obj.meaning === 'string' ? obj.meaning.trim() : '';
  if (!word || !meaning) {
    return null;
  }

  const rawStar = obj.star;
  const star: StarLevel = rawStar === 2 || rawStar === 3 ? rawStar : 1;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `${fallbackNow}-${Math.random()}`,
    word,
    meaning,
    exampleEn: typeof obj.exampleEn === 'string' ? obj.exampleEn.trim() : '',
    exampleKo: typeof obj.exampleKo === 'string' ? obj.exampleKo.trim() : '',
    star,
    exampleSource: obj.exampleSource === 'ai' ? 'ai' : 'manual',
    reviewCount:
      typeof obj.reviewCount === 'number' && Number.isFinite(obj.reviewCount) && obj.reviewCount >= 0
        ? Math.floor(obj.reviewCount)
        : 0,
    lapseCount:
      typeof obj.lapseCount === 'number' && Number.isFinite(obj.lapseCount) && obj.lapseCount >= 0
        ? Math.floor(obj.lapseCount)
        : 0,
    lastReviewedAt:
      typeof obj.lastReviewedAt === 'number' && Number.isFinite(obj.lastReviewedAt)
        ? obj.lastReviewedAt
        : null,
    nextReviewAt:
      typeof obj.nextReviewAt === 'number' && Number.isFinite(obj.nextReviewAt)
        ? obj.nextReviewAt
        : null,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : fallbackNow,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : fallbackNow,
  };
}

export class WebBackupService implements BackupService {
  async exportWords(words: Word[]): Promise<{ fileUri: string; count: number }> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `my-vocab-backup-${timestamp}.json`;
    const blob = new Blob([JSON.stringify(words, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return { fileUri: filename, count: words.length };
  }

  async pickBackupWords(): Promise<Word[] | null> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        try {
          const text = await file.text();
          const parsed: unknown = JSON.parse(text);
          const list: unknown[] = Array.isArray(parsed)
            ? parsed
            : parsed && typeof parsed === 'object' && Array.isArray((parsed as { words?: unknown[] }).words)
            ? (parsed as { words: unknown[] }).words
            : [];
          const now = Date.now();
          const normalized: Word[] = [];
          for (const item of list) {
            const w = normalizeWord(item, now);
            if (w) normalized.push(w);
          }
          resolve(normalized);
        } catch (err) {
          reject(err);
        }
      };
      input.click();
    });
  }
}

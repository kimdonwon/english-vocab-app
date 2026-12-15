import { Folder, FsrsState, StarLevel, Word } from '../../domain/models/Word';
import { BackupPayload, BackupService } from '../../domain/ports/BackupService';
import { seedFsrsFromCounts } from '../../domain/services/WordScheduler';

function normalizeFolder(raw: unknown, fallbackNow: number): Folder | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `${fallbackNow}-${Math.random()}`,
    name,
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

  const reviewCount =
    typeof obj.reviewCount === 'number' && Number.isFinite(obj.reviewCount) && obj.reviewCount >= 0
      ? Math.floor(obj.reviewCount)
      : 0;
  const lapseCount =
    typeof obj.lapseCount === 'number' && Number.isFinite(obj.lapseCount) && obj.lapseCount >= 0
      ? Math.floor(obj.lapseCount)
      : 0;

  const hasFsrs =
    typeof obj.fsrsStability === 'number' &&
    Number.isFinite(obj.fsrsStability) &&
    typeof obj.fsrsState === 'number';
  const fallbackFsrs = seedFsrsFromCounts(reviewCount, lapseCount);
  const rawState = obj.fsrsState;
  const fsrsState: FsrsState =
    rawState === 1 || rawState === 2 || rawState === 3 ? rawState : 0;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `${fallbackNow}-${Math.random()}`,
    folderId: typeof obj.folderId === 'string' && obj.folderId.trim() ? obj.folderId.trim() : null,
    word,
    meaning,
    exampleEn: typeof obj.exampleEn === 'string' ? obj.exampleEn.trim() : '',
    exampleKo: typeof obj.exampleKo === 'string' ? obj.exampleKo.trim() : '',
    star,
    exampleSource: obj.exampleSource === 'ai' ? 'ai' : 'manual',
    reviewCount,
    lapseCount,
    lastReviewedAt:
      typeof obj.lastReviewedAt === 'number' && Number.isFinite(obj.lastReviewedAt)
        ? obj.lastReviewedAt
        : null,
    nextReviewAt:
      typeof obj.nextReviewAt === 'number' && Number.isFinite(obj.nextReviewAt)
        ? obj.nextReviewAt
        : null,
    fsrsStability: hasFsrs ? (obj.fsrsStability as number) : fallbackFsrs.fsrsStability,
    fsrsDifficulty:
      hasFsrs && typeof obj.fsrsDifficulty === 'number' && Number.isFinite(obj.fsrsDifficulty)
        ? obj.fsrsDifficulty
        : fallbackFsrs.fsrsDifficulty,
    fsrsState: hasFsrs ? fsrsState : fallbackFsrs.fsrsState,
    fsrsScheduledDays:
      hasFsrs && typeof obj.fsrsScheduledDays === 'number' && Number.isFinite(obj.fsrsScheduledDays)
        ? Math.max(0, Math.floor(obj.fsrsScheduledDays))
        : fallbackFsrs.fsrsScheduledDays,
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
  async exportBackup(payload: BackupPayload): Promise<{ fileUri: string; count: number }> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `my-vocab-backup-${timestamp}.json`;
    const blob = new Blob(
      [JSON.stringify({ version: 2, folders: payload.folders, words: payload.words }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return { fileUri: filename, count: payload.words.length };
  }

  async pickBackupPayload(): Promise<BackupPayload | null> {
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
          const rawWords: unknown[] = Array.isArray(parsed)
            ? parsed
            : parsed && typeof parsed === 'object' && Array.isArray((parsed as { words?: unknown[] }).words)
            ? (parsed as { words: unknown[] }).words
            : [];
          const rawFolders: unknown[] =
            parsed && typeof parsed === 'object' && Array.isArray((parsed as { folders?: unknown[] }).folders)
              ? (parsed as { folders: unknown[] }).folders
              : [];

          const now = Date.now();
          const words = rawWords.map((w) => normalizeWord(w, now)).filter((w): w is Word => w !== null);
          const folders = rawFolders
            .map((f) => normalizeFolder(f, now))
            .filter((f): f is Folder => f !== null);
          resolve({ folders, words });
        } catch (err) {
          reject(err);
        }
      };
      input.click();
    });
  }
}

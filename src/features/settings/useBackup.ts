import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { BackupService } from '../../domain/ports/BackupService';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { ImportMode, WordRepository } from '../../domain/ports/WordRepository';

function notify(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export function useBackup(
  wordRepository: WordRepository,
  folderRepository: FolderRepository,
  backupService: BackupService
) {
  const [busy, setBusy] = useState(false);

  const exportBackup = useCallback(async () => {
    setBusy(true);
    try {
      const [words, folderData] = await Promise.all([
        wordRepository.getAll(),
        folderRepository.getAllWithCounts(),
      ]);
      if (words.length === 0) {
        notify('백업 불가', '내보낼 단어가 없습니다.');
        return;
      }
      const folders = folderData.folders.map(({ wordCount: _wc, ...rest }) => rest);
      const { count } = await backupService.exportBackup({ folders, words });
      notify(
        '내보내기 완료',
        `폴더 ${folders.length}개, 단어 ${count.toLocaleString()}개를 JSON으로 내보냈습니다.`
      );
    } catch (error) {
      notify(
        '내보내기 실패',
        error instanceof Error ? error.message : '파일 생성 중 오류가 발생했습니다.'
      );
    } finally {
      setBusy(false);
    }
  }, [wordRepository, folderRepository, backupService]);

  const importBackup = useCallback(
    async (mode: ImportMode) => {
      setBusy(true);
      try {
        const picked = await backupService.pickBackupPayload();
        if (!picked) {
          return;
        }
        if (picked.words.length === 0) {
          notify('가져오기 실패', '선택한 JSON 파일에 유효한 단어가 없습니다.');
          return;
        }
        if (picked.folders.length > 0) {
          await folderRepository.importFolders(picked.folders, mode);
        }
        const result = await wordRepository.importWords(picked.words, mode);
        notify(
          '가져오기 완료',
          `반영: ${result.imported.toLocaleString()}개 / 건너뜀: ${result.skipped.toLocaleString()}개`
        );
      } catch (error) {
        notify(
          '가져오기 실패',
          error instanceof Error ? error.message : 'JSON 파일을 읽는 중 오류가 발생했습니다.'
        );
      } finally {
        setBusy(false);
      }
    },
    [wordRepository, folderRepository, backupService]
  );

  return {
    busy,
    exportBackup,
    importBackup,
  };
}

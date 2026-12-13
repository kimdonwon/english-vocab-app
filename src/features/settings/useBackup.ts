import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { BackupService } from '../../domain/ports/BackupService';
import { ImportMode, WordRepository } from '../../domain/ports/WordRepository';

export function useBackup(
  wordRepository: WordRepository,
  backupService: BackupService
) {
  const [busy, setBusy] = useState(false);

  const exportBackup = useCallback(async () => {
    setBusy(true);
    try {
      const words = await wordRepository.getAll();
      if (words.length === 0) {
        Alert.alert('백업 불가', '내보낼 단어가 없습니다.');
        return;
      }
      const { count } = await backupService.exportWords(words);
      Alert.alert('내보내기 준비 완료', `총 ${count.toLocaleString()}개 단어를 JSON으로 내보냈습니다.`);
    } catch (error) {
      Alert.alert(
        '내보내기 실패',
        error instanceof Error ? error.message : '파일 생성 중 오류가 발생했습니다.'
      );
    } finally {
      setBusy(false);
    }
  }, [wordRepository, backupService]);

  const importBackup = useCallback(
    async (mode: ImportMode) => {
      setBusy(true);
      try {
        const picked = await backupService.pickBackupWords();
        if (!picked) {
          return;
        }
        if (picked.length === 0) {
          Alert.alert('가져오기 실패', '선택한 JSON 파일에 유효한 단어가 없습니다.');
          return;
        }
        const result = await wordRepository.importWords(picked, mode);
        Alert.alert(
          '가져오기 완료',
          `반영: ${result.imported.toLocaleString()}개 / 건너뜀: ${result.skipped.toLocaleString()}개`
        );
      } catch (error) {
        Alert.alert(
          '가져오기 실패',
          error instanceof Error ? error.message : 'JSON 파일을 읽는 중 오류가 발생했습니다.'
        );
      } finally {
        setBusy(false);
      }
    },
    [wordRepository, backupService]
  );

  return {
    busy,
    exportBackup,
    importBackup,
  };
}

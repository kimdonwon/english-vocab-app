import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { UNASSIGNED_FOLDER_FILTER } from '../../domain/ports/WordRepository';
import { FolderDetailScreen } from '../../features/vocab/FolderDetailScreen';
import { useAppServices } from '../_layout';

export default function FolderDetailRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const { wordRepository, folderRepository, ttsService } = useAppServices();

  const folderId = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';
  const folderName =
    (Array.isArray(params.name) ? params.name[0] : params.name) ?? '폴더';

  return (
    <FolderDetailScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      ttsService={ttsService}
      folderId={folderId}
      folderName={folderName}
      onBack={() => router.back()}
      onAddWordInFolder={() =>
        router.push({
          pathname: '/words/form',
          params:
            folderId && folderId !== UNASSIGNED_FOLDER_FILTER
              ? { folderId }
              : undefined,
        })
      }
      onEditWord={(wordId) =>
        router.push({
          pathname: '/words/form',
          params: { id: wordId },
        })
      }
      onStartStudy={(mode, order) =>
        router.push({
          pathname: '/study',
          params: {
            filter: 'ALL_RANDOM',
            mode,
            order,
            folderId,
            folderName,
          },
        })
      }
      onStartRush={() =>
        router.push({
          pathname: '/rush',
          params: {
            filter: 'ALL_RANDOM',
            folderId,
            folderName,
          },
        })
      }
    />
  );
}

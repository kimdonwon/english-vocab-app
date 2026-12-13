import { useRouter } from 'expo-router';
import React from 'react';
import { VocabScreen } from '../../features/vocab/VocabScreen';
import { useAppServices } from '../_layout';

export default function VocabTabRoute() {
  const router = useRouter();
  const { wordRepository, folderRepository, ttsService } = useAppServices();

  return (
    <VocabScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      ttsService={ttsService}
      onAddWord={() => router.push('/words/form')}
      onEditWord={(id) =>
        router.push({
          pathname: '/words/form',
          params: { id },
        })
      }
      onStartFolderStudy={(folderId, folderName, mode, order) =>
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
    />
  );
}

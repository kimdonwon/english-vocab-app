import { useRouter } from 'expo-router';
import React from 'react';
import { WordListScreen } from '../../features/word-manager/WordListScreen';
import { useAppServices } from '../_layout';

export default function WordListRoute() {
  const router = useRouter();
  const { wordRepository, folderRepository, ttsService } = useAppServices();

  return (
    <WordListScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      ttsService={ttsService}
      onBack={() => router.back()}
      onAddWord={() => router.push('/words/form')}
      onEditWord={(id) =>
        router.push({
          pathname: '/words/form',
          params: { id },
        })
      }
    />
  );
}

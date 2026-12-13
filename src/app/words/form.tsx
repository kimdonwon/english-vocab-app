import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { WordFormScreen } from '../../features/word-manager/WordFormScreen';
import { useAppServices } from '../_layout';

export default function WordFormRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { wordRepository, folderRepository, exampleGenerator } = useAppServices();

  const editWordId = Array.isArray(params.id) ? params.id[0] : params.id;

  return (
    <WordFormScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      exampleGenerator={exampleGenerator}
      editWordId={editWordId}
      onClose={() => router.back()}
    />
  );
}

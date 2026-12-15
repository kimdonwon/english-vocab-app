import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { WordFormScreen } from '../../features/word-manager/WordFormScreen';
import { useAppServices } from '../_layout';

export default function WordFormRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; folderId?: string }>();
  const { wordRepository, folderRepository, exampleGenerator, dictionaryService } =
    useAppServices();

  const editWordId = Array.isArray(params.id) ? params.id[0] : params.id;
  const defaultFolderId = Array.isArray(params.folderId)
    ? params.folderId[0]
    : params.folderId;

  return (
    <WordFormScreen
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      exampleGenerator={exampleGenerator}
      dictionaryService={dictionaryService}
      editWordId={editWordId}
      defaultFolderId={defaultFolderId}
      onClose={() => router.back()}
    />
  );
}

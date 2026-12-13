import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StudyMode, StudyOrder } from '../domain/models/Word';
import { FoldersScreen } from '../features/folders/FoldersScreen';
import { useAppServices } from './_layout';

function parseMode(raw?: string | string[]): StudyMode {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'MEANING_FIRST' || val === 'CLOZE') return val;
  return 'NORMAL';
}

function parseOrder(raw?: string | string[]): StudyOrder {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'LATEST') return 'LATEST';
  return 'WEIGHTED_RANDOM';
}

export default function FoldersRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; order?: string }>();
  const { folderRepository } = useAppServices();

  return (
    <FoldersScreen
      folderRepository={folderRepository}
      initialMode={parseMode(params.mode)}
      initialOrder={parseOrder(params.order)}
      onBack={() => router.back()}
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

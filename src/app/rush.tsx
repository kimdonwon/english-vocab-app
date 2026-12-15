import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter } from '../domain/models/Word';
import { RushGameScreen } from '../features/rush/RushGameScreen';
import { useAppServices } from './_layout';

const VALID_FILTERS: readonly StudyFilter[] = [
  'ALL_RANDOM',
  'STAR_1',
  'STAR_2',
  'STAR_3',
];

function parseFilter(raw: string | string[] | undefined): StudyFilter {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value && (VALID_FILTERS as readonly string[]).includes(value)) {
    return value as StudyFilter;
  }
  return 'ALL_RANDOM';
}

export default function RushRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    filter?: string;
    folderId?: string;
    folderName?: string;
  }>();
  const { wordRepository, ttsService, settingsService } = useAppServices();

  const filter = parseFilter(params.filter);
  const folderId = Array.isArray(params.folderId) ? params.folderId[0] : params.folderId;
  const folderName = Array.isArray(params.folderName) ? params.folderName[0] : params.folderName;

  return (
    <RushGameScreen
      wordRepository={wordRepository}
      ttsService={ttsService}
      settingsService={settingsService}
      filter={filter}
      folderId={folderId}
      folderName={folderName}
      onClose={() => router.back()}
    />
  );
}

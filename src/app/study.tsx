import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter } from '../domain/models/Word';
import { StudyScreen } from '../features/study/StudyScreen';
import { useAppServices } from './_layout';

function parseFilter(raw?: string | string[]): StudyFilter {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'STAR_1' || val === 'STAR_2' || val === 'STAR_3') {
    return val;
  }
  return 'ALL_RANDOM';
}

export default function StudyRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string; meaningFirst?: string }>();
  const { wordRepository, ttsService } = useAppServices();

  const filter = parseFilter(params.filter);
  const isMeaningFirst = params.meaningFirst === '1';

  return (
    <StudyScreen
      wordRepository={wordRepository}
      ttsService={ttsService}
      filter={filter}
      isMeaningFirst={isMeaningFirst}
      onClose={() => router.back()}
    />
  );
}

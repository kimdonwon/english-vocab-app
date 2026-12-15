import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { StudyFilter, StudyMode, StudyOrder } from '../domain/models/Word';
import { StudyScreen } from '../features/study/StudyScreen';
import { useAppServices } from './_layout';

function parseFilter(raw?: string | string[]): StudyFilter {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'STAR_1' || val === 'STAR_2' || val === 'STAR_3') {
    return val;
  }
  return 'ALL_RANDOM';
}

function parseMode(raw?: string | string[]): StudyMode {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'MEANING_FIRST' || val === 'CLOZE') {
    return val;
  }
  return 'NORMAL';
}

function parseOrder(raw?: string | string[]): StudyOrder {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'LATEST') {
    return 'LATEST';
  }
  return 'WEIGHTED_RANDOM';
}

export default function StudyRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    filter?: string;
    mode?: string;
    order?: string;
    folderId?: string;
    folderName?: string;
    articleId?: string;
    initialWordId?: string;
  }>();
  const { wordRepository, articleRepository, ttsService, settingsService } = useAppServices();

  const filter = parseFilter(params.filter);
  const mode = parseMode(params.mode);
  const order = parseOrder(params.order);
  const folderId = Array.isArray(params.folderId) ? params.folderId[0] : params.folderId;
  const folderName = Array.isArray(params.folderName)
    ? params.folderName[0]
    : params.folderName;
  const articleId = Array.isArray(params.articleId) ? params.articleId[0] : params.articleId;
  const initialWordId = Array.isArray(params.initialWordId)
    ? params.initialWordId[0]
    : params.initialWordId;

  return (
    <StudyScreen
      wordRepository={wordRepository}
      articleRepository={articleRepository}
      ttsService={ttsService}
      settingsService={settingsService}
      filter={filter}
      mode={mode}
      order={order}
      folderId={folderId}
      folderName={folderName}
      articleId={articleId}
      initialWordId={initialWordId}
      onClose={() => router.back()}
    />
  );
}

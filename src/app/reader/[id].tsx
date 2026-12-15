import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ArticleReaderScreen } from '../../features/reader/ArticleReaderScreen';
import { useAppServices } from '../_layout';

export default function ArticleReaderRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const {
    articleRepository,
    wordRepository,
    folderRepository,
    dictionaryService,
    ttsService,
  } = useAppServices();

  const articleId = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';

  return (
    <ArticleReaderScreen
      articleId={articleId}
      articleRepository={articleRepository}
      wordRepository={wordRepository}
      folderRepository={folderRepository}
      dictionaryService={dictionaryService}
      ttsService={ttsService}
      onBack={() => router.back()}
      onOpenArticle={(nextId) =>
        router.replace({
          pathname: '/reader/[id]',
          params: { id: nextId },
        })
      }
      onOpenEditWord={(wordId) =>
        router.push({
          pathname: '/words/form',
          params: { id: wordId },
        })
      }
      onStartArticleStudy={(id, label) =>
        router.push({
          pathname: '/study',
          params: {
            filter: 'ALL_RANDOM',
            mode: 'NORMAL',
            order: 'WEIGHTED_RANDOM',
            articleId: id,
            folderName: label,
          },
        })
      }
      onStartArticleRush={(id, label) =>
        router.push({
          pathname: '/rush',
          params: {
            filter: 'ALL_RANDOM',
            articleId: id,
            folderName: label,
          },
        })
      }
    />
  );
}

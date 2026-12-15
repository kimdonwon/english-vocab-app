import { useRouter } from 'expo-router';
import React from 'react';
import { ReaderListScreen } from '../../features/reader/ReaderListScreen';
import { useAppServices } from '../_layout';

export default function ReaderTabRoute() {
  const router = useRouter();
  const { articleRepository, wordRepository } = useAppServices();

  return (
    <ReaderListScreen
      articleRepository={articleRepository}
      wordRepository={wordRepository}
      onOpenArticle={(articleId) =>
        router.push({
          pathname: '/reader/[id]',
          params: { id: articleId },
        })
      }
    />
  );
}

import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Article, ArticleCategory, ArticleMatchSummary } from '../../domain/models/Article';
import { Word } from '../../domain/models/Word';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { WordRepository } from '../../domain/ports/WordRepository';
import {
  buildWordLookupIndex,
  countArticleWordMatches,
} from '../../domain/services/WordMatcher';

export interface ArticleListItem {
  article: Article;
  isRead: boolean;
  summary: ArticleMatchSummary;
}

export function useReaderList(
  articleRepository: ArticleRepository,
  wordRepository: WordRepository
) {
  const [words, setWords] = useState<Word[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => articleRepository.getReadArticleIds());
  const [selectedCategory, setSelectedCategory] = useState<ArticleCategory | 'ALL'>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const allWords = await wordRepository.getAll();
      setWords(allWords);
      setReadIds(articleRepository.getReadArticleIds());
    } finally {
      setLoading(false);
    }
  }, [articleRepository, wordRepository]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const articles = useMemo(() => articleRepository.getAll(), [articleRepository]);

  const items: ArticleListItem[] = useMemo(() => {
    const index = buildWordLookupIndex(words);
    const readSet = new Set(readIds);
    return articles.map((article) => ({
      article,
      isRead: readSet.has(article.id),
      summary: countArticleWordMatches(article, index),
    }));
  }, [articles, words, readIds]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== 'ALL' && item.article.category !== selectedCategory) {
        return false;
      }
      if (unreadOnly && item.isRead) {
        return false;
      }
      return true;
    });
  }, [items, selectedCategory, unreadOnly]);

  return {
    loading,
    totalCount: articles.length,
    readCount: readIds.length,
    selectedCategory,
    setSelectedCategory,
    unreadOnly,
    setUnreadOnly,
    items: filteredItems,
  };
}

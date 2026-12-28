import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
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

  const lastWordRevRef = useRef<number>(-1);

  const loadData = useCallback(async () => {
    try {
      const nextReadIds = articleRepository.getReadArticleIds();
      setReadIds((prev) => {
        if (
          prev.length === nextReadIds.length &&
          prev.every((id, idx) => id === nextReadIds[idx])
        ) {
          return prev;
        }
        return nextReadIds;
      });

      const currentRev = wordRepository.getRevision();
      if (lastWordRevRef.current === currentRev) {
        return;
      }

      const allWords = await wordRepository.getAll();
      lastWordRevRef.current = currentRev;
      setWords(allWords);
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

  // 단어장이 변할 때만 30편 매칭 요약 재집계 (읽음 체크 변경 시 재연산 없음)
  const summaryByArticleId = useMemo(() => {
    const index = buildWordLookupIndex(words);
    const map = new Map<string, ArticleMatchSummary>();
    for (const article of articles) {
      map.set(article.id, countArticleWordMatches(article, index));
    }
    return map;
  }, [articles, words]);

  const items: ArticleListItem[] = useMemo(() => {
    const readSet = new Set(readIds);
    return articles.map((article) => ({
      article,
      isRead: readSet.has(article.id),
      summary: summaryByArticleId.get(article.id) ?? {
        matchedWordCount: 0,
        priorityWordCount: 0,
      },
    }));
  }, [articles, summaryByArticleId, readIds]);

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

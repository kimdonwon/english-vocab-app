import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Article,
  GlossaryEntry,
  ParagraphToken,
} from '../../domain/models/Article';
import { Folder, StarLevel, Word } from '../../domain/models/Word';
import { ArticleRepository } from '../../domain/ports/ArticleRepository';
import { DictionaryService } from '../../domain/ports/DictionaryService';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import {
  buildWordLookupIndex,
  findDuplicateWord,
  generateLemmaCandidates,
  suggestLemma,
  tokenizeParagraph,
} from '../../domain/services/WordMatcher';

export interface LookupTargetState {
  surfaceText: string;
  sentenceEn: string;
  sentenceKo: string;
  matchedWord: Word | null;
  matchType: 'exact' | 'lemma' | null;
  suggestedWord: string;
  suggestedMeaning: string;
  englishFallbackDefs: string[];
  phonetic?: string;
  lookingUpDict: boolean;
}

const DEFAULT_READER_FOLDER_NAME = '비즈니스 읽기';

function findGlossaryEntry(
  surface: string,
  glossary: Record<string, GlossaryEntry>
): GlossaryEntry | null {
  const directKey = surface.trim().toLowerCase().replace(/\s+/g, ' ');
  if (glossary[directKey]) return glossary[directKey];

  const cands = generateLemmaCandidates(directKey);
  for (const c of cands) {
    if (glossary[c]) return glossary[c];
  }
  return null;
}

export function useArticleReader(
  articleId: string,
  articleRepository: ArticleRepository,
  wordRepository: WordRepository,
  folderRepository: FolderRepository,
  dictionaryService: DictionaryService,
  ttsService: TtsService
) {
  const [words, setWords] = useState<Word[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isRead, setIsRead] = useState(() => articleRepository.isRead(articleId));
  const [showTranslations, setShowTranslations] = useState(false);
  const [lookupTarget, setLookupTarget] = useState<LookupTargetState | null>(null);
  const [savingWord, setSavingWord] = useState(false);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);
  const lookupReqIdRef = useRef(0);

  const allArticles = useMemo(() => articleRepository.getAll(), [articleRepository]);
  const article: Article | null = useMemo(
    () => articleRepository.getById(articleId),
    [articleRepository, articleId]
  );

  const nextArticleId: string | null = useMemo(() => {
    if (!article) return null;
    const idx = allArticles.findIndex((a) => a.id === article.id);
    if (idx === -1 || idx + 1 >= allArticles.length) return null;
    return allArticles[idx + 1].id;
  }, [allArticles, article]);

  const loadWorkspace = useCallback(async () => {
    const [allWords, folderRes] = await Promise.all([
      wordRepository.getAll(),
      folderRepository.getAllWithCounts(),
    ]);
    setWords(allWords);
    setFolders(folderRes.folders);
    setIsRead(articleRepository.isRead(articleId));
  }, [articleId, articleRepository, folderRepository, wordRepository]);

  useEffect(() => {
    setActiveAudioKey(null);
    void loadWorkspace();
    return () => {
      ttsService.stop();
    };
  }, [loadWorkspace, ttsService]);

  const wordIndex = useMemo(() => buildWordLookupIndex(words), [words]);

  const tokenizedParagraphs: ParagraphToken[][] = useMemo(() => {
    if (!article) return [];
    return article.paragraphs.map((p) => tokenizeParagraph(p.en, p.ko, wordIndex));
  }, [article, wordIndex]);

  const { matchedWordCount, priorityWordCount } = useMemo(() => {
    const matchedIds = new Set<string>();
    const priorityIds = new Set<string>();
    for (const tokens of tokenizedParagraphs) {
      for (const t of tokens) {
        if (t.matchedWord) {
          matchedIds.add(t.matchedWord.id);
          if (t.matchedWord.star === 3 || t.matchedWord.lapseCount >= 3) {
            priorityIds.add(t.matchedWord.id);
          }
        }
      }
    }
    return {
      matchedWordCount: matchedIds.size,
      priorityWordCount: priorityIds.size,
    };
  }, [tokenizedParagraphs]);

  const toggleRead = useCallback(() => {
    if (!article) return;
    const next = !isRead;
    articleRepository.setRead(article.id, next);
    setIsRead(next);
  }, [article, articleRepository, isRead]);

  const markAsRead = useCallback(() => {
    if (!article || isRead) return;
    articleRepository.setRead(article.id, true);
    setIsRead(true);
  }, [article, articleRepository, isRead]);

  const stopAudio = useCallback(() => {
    ttsService.stop();
    setActiveAudioKey(null);
  }, [ttsService]);

  const speakText = useCallback(
    (text: string, audioKey?: string) => {
      if (audioKey && activeAudioKey === audioKey) {
        ttsService.stop();
        setActiveAudioKey(null);
        return;
      }
      setActiveAudioKey(audioKey ?? null);
      ttsService.speak(
        text,
        undefined,
        audioKey
          ? () => {
              setActiveAudioKey((cur) => (cur === audioKey ? null : cur));
            }
          : undefined
      );
    },
    [activeAudioKey, ttsService]
  );

  const speakFullArticle = useCallback(() => {
    if (!article) return;
    if (activeAudioKey === 'FULL') {
      ttsService.stop();
      setActiveAudioKey(null);
      return;
    }
    const full = article.paragraphs.map((p) => p.en).join(' ');
    setActiveAudioKey('FULL');
    ttsService.speak(full, undefined, () => {
      setActiveAudioKey((cur) => (cur === 'FULL' ? null : cur));
    });
  }, [activeAudioKey, article, ttsService]);

  const openWordLookup = useCallback(
    (token: ParagraphToken) => {
      if (!article || !token.isWord) return;

      lookupReqIdRef.current += 1;
      const myReqId = lookupReqIdRef.current;

      const dup = findDuplicateWord(token.text, wordIndex);
      if (dup) {
        setLookupTarget({
          surfaceText: token.text,
          sentenceEn: token.sentenceEn,
          sentenceKo: token.sentenceKo,
          matchedWord: dup.matchedWord,
          matchType: dup.matchType,
          suggestedWord: dup.matchedWord.word,
          suggestedMeaning: dup.matchedWord.meaning,
          englishFallbackDefs: [],
          lookingUpDict: false,
        });
        return;
      }

      const glossaryHit = findGlossaryEntry(token.text, article.glossary ?? {});
      const lemma = suggestLemma(token.text, article.glossary);

      setLookupTarget({
        surfaceText: token.text,
        sentenceEn: token.sentenceEn,
        sentenceKo: token.sentenceKo,
        matchedWord: null,
        matchType: null,
        suggestedWord: lemma,
        suggestedMeaning: glossaryHit?.meaning ?? '',
        englishFallbackDefs: [],
        lookingUpDict: !glossaryHit,
      });

      if (!glossaryHit) {
        void dictionaryService
          .lookup(lemma, { contextSentence: token.sentenceEn })
          .then((res) => {
            if (lookupReqIdRef.current !== myReqId) return;
            setLookupTarget((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                phonetic: res?.phonetic,
                suggestedMeaning: res?.formattedMeaning || prev.suggestedMeaning,
                englishFallbackDefs: res?.englishDefinitions ?? [],
                lookingUpDict: false,
              };
            });
          });
      }
    },
    [article, dictionaryService, wordIndex]
  );

  const closeLookup = useCallback(() => {
    lookupReqIdRef.current += 1;
    setLookupTarget(null);
  }, []);

  const updateExistingStar = useCallback(
    async (wordId: string, nextStar: StarLevel) => {
      await wordRepository.updateStar(wordId, nextStar);
      setWords((prev) => prev.map((w) => (w.id === wordId ? { ...w, star: nextStar } : w)));
      setLookupTarget((prev) =>
        prev && prev.matchedWord?.id === wordId
          ? { ...prev, matchedWord: { ...prev.matchedWord, star: nextStar } }
          : prev
      );
    },
    [wordRepository]
  );

  const saveNewWord = useCallback(
    async (params: {
      word: string;
      meaning: string;
      exampleEn: string;
      exampleKo: string;
      star: StarLevel;
      folderId: string | null;
    }): Promise<{ ok: boolean; error?: string }> => {
      const trimmedWord = params.word.trim();
      const trimmedMeaning = params.meaning.trim();
      if (!trimmedWord || !trimmedMeaning) {
        return { ok: false, error: '영어 단어와 한국어 뜻을 모두 입력해 주세요.' };
      }

      setSavingWord(true);
      try {
        // 최종 중복 검사 (정확 일치 + 원형 추정)
        const dup = findDuplicateWord(trimmedWord, wordIndex);
        if (dup) {
          return {
            ok: false,
            error: `이미 단어장에 "${dup.matchedWord.word}"(으)로 등록되어 있습니다.`,
          };
        }
        const exactDb = await wordRepository.findByWord(trimmedWord);
        if (exactDb) {
          return {
            ok: false,
            error: `이미 단어장에 "${exactDb.word}"(으)로 등록되어 있습니다.`,
          };
        }

        let targetFolderId = params.folderId;
        if (targetFolderId === '__AUTO_READER__') {
          const existing = folders.find((f) => f.name === DEFAULT_READER_FOLDER_NAME);
          if (existing) {
            targetFolderId = existing.id;
          } else {
            const createdFolder = await folderRepository.create(DEFAULT_READER_FOLDER_NAME);
            setFolders((prev) => [...prev, createdFolder]);
            targetFolderId = createdFolder.id;
          }
        }

        const created = await wordRepository.create({
          word: trimmedWord,
          meaning: trimmedMeaning,
          exampleEn: params.exampleEn.trim(),
          exampleKo: params.exampleKo.trim(),
          star: params.star,
          folderId: targetFolderId,
          exampleSource: 'manual',
        });

        setWords((prev) => [created, ...prev]);
        setLookupTarget(null);
        return { ok: true };
      } finally {
        setSavingWord(false);
      }
    },
    [folderRepository, folders, wordIndex, wordRepository]
  );

  return {
    article,
    nextArticleId,
    folders,
    isRead,
    showTranslations,
    setShowTranslations,
    tokenizedParagraphs,
    matchedWordCount,
    priorityWordCount,
    lookupTarget,
    savingWord,
    activeAudioKey,
    toggleRead,
    markAsRead,
    stopAudio,
    speakText,
    speakFullArticle,
    openWordLookup,
    closeLookup,
    updateExistingStar,
    saveNewWord,
  };
}

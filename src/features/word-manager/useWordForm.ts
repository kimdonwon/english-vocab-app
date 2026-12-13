import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { FolderWithCount, StarLevel } from '../../domain/models/Word';
import { ExampleGenerator } from '../../domain/ports/ExampleGenerator';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { WordRepository } from '../../domain/ports/WordRepository';

export interface UseWordFormParams {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  exampleGenerator: ExampleGenerator;
  editWordId?: string;
  defaultFolderId?: string;
  onSaved: () => void;
}

export function useWordForm({
  wordRepository,
  folderRepository,
  exampleGenerator,
  editWordId,
  defaultFolderId,
  onSaved,
}: UseWordFormParams) {
  const isEditMode = Boolean(editWordId);

  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [exampleEn, setExampleEn] = useState('');
  const [exampleKo, setExampleKo] = useState('');
  const [star, setStar] = useState<StarLevel>(1);
  const [folderId, setFolderId] = useState<string | null>(defaultFolderId ?? null);
  const [folders, setFolders] = useState<FolderWithCount[]>([]);
  const [exampleSource, setExampleSource] = useState<'manual' | 'ai'>('manual');

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [generatingExample, setGeneratingExample] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canGenerateExample = exampleGenerator.isAvailable();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const folderRes = await folderRepository.getAllWithCounts();
        if (!active) return;
        setFolders(folderRes.folders);

        if (!editWordId) {
          return;
        }
        const existing = await wordRepository.getById(editWordId);
        if (!active) return;
        if (existing) {
          setWord(existing.word);
          setMeaning(existing.meaning);
          setExampleEn(existing.exampleEn);
          setExampleKo(existing.exampleKo);
          setStar(existing.star);
          setFolderId(existing.folderId);
          setExampleSource(existing.exampleSource);
        } else {
          setErrorMessage('수정할 단어를 찾을 수 없습니다.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [editWordId, wordRepository, folderRepository]);

  const performSave = useCallback(async () => {
    setSaving(true);
    try {
      if (editWordId) {
        await wordRepository.update(editWordId, {
          word: word.trim(),
          meaning: meaning.trim(),
          exampleEn: exampleEn.trim(),
          exampleKo: exampleKo.trim(),
          star,
          folderId,
          exampleSource,
        });
      } else {
        await wordRepository.create({
          word: word.trim(),
          meaning: meaning.trim(),
          exampleEn: exampleEn.trim(),
          exampleKo: exampleKo.trim(),
          star,
          folderId,
          exampleSource,
        });
      }
      onSaved();
    } catch {
      setErrorMessage('저장 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }, [editWordId, word, meaning, exampleEn, exampleKo, star, folderId, exampleSource, wordRepository, onSaved]);

  const handleSubmit = useCallback(async () => {
    setErrorMessage(null);
    const trimmedWord = word.trim();
    const trimmedMeaning = meaning.trim();

    if (!trimmedWord) {
      setErrorMessage('영어 단어를 입력해 주세요.');
      return;
    }
    if (!trimmedMeaning) {
      setErrorMessage('한국어 뜻을 입력해 주세요.');
      return;
    }

    const duplicate = await wordRepository.findByWord(trimmedWord);
    if (duplicate && duplicate.id !== editWordId) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (
          window.confirm(
            `"${duplicate.word}" 단어가 이미 단어장에 등록되어 있습니다. 그래도 저장할까요?`
          )
        ) {
          await performSave();
        }
        return;
      }
      Alert.alert(
        '중복 단어 확인',
        `"${duplicate.word}" 단어가 이미 단어장에 등록되어 있습니다. 그래도 저장할까요?`,
        [
          { text: '취소', style: 'cancel' },
          { text: '그래도 저장', onPress: () => void performSave() },
        ]
      );
      return;
    }

    await performSave();
  }, [word, meaning, editWordId, wordRepository, performSave]);

  const handleGenerateExample = useCallback(async () => {
    if (!canGenerateExample || !word.trim()) return;
    setGeneratingExample(true);
    setErrorMessage(null);
    try {
      const generated = await exampleGenerator.generate(word.trim(), meaning.trim());
      setExampleEn(generated.exampleEn);
      setExampleKo(generated.exampleKo);
      setExampleSource('ai');
    } catch {
      setErrorMessage('자동 예문 생성에 실패했습니다.');
    } finally {
      setGeneratingExample(false);
    }
  }, [canGenerateExample, word, meaning, exampleGenerator]);

  return {
    isEditMode,
    word,
    setWord,
    meaning,
    setMeaning,
    exampleEn,
    setExampleEn,
    exampleKo,
    setExampleKo,
    star,
    setStar,
    folderId,
    setFolderId,
    folders,
    loading,
    saving,
    errorMessage,
    canGenerateExample,
    generatingExample,
    handleSubmit,
    handleGenerateExample,
  };
}

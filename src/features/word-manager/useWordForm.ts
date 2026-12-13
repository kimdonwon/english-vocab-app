import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { StarLevel } from '../../domain/models/Word';
import { ExampleGenerator } from '../../domain/ports/ExampleGenerator';
import { WordRepository } from '../../domain/ports/WordRepository';

export interface UseWordFormParams {
  wordRepository: WordRepository;
  exampleGenerator: ExampleGenerator;
  editWordId?: string;
  onSaved: () => void;
}

export function useWordForm({
  wordRepository,
  exampleGenerator,
  editWordId,
  onSaved,
}: UseWordFormParams) {
  const isEditMode = Boolean(editWordId);

  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [exampleEn, setExampleEn] = useState('');
  const [exampleKo, setExampleKo] = useState('');
  const [star, setStar] = useState<StarLevel>(1);
  const [exampleSource, setExampleSource] = useState<'manual' | 'ai'>('manual');

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [generatingExample, setGeneratingExample] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canGenerateExample = exampleGenerator.isAvailable();

  useEffect(() => {
    if (!editWordId) {
      setLoading(false);
      return;
    }

    let active = true;
    (async () => {
      try {
        const existing = await wordRepository.getById(editWordId);
        if (!active) return;
        if (existing) {
          setWord(existing.word);
          setMeaning(existing.meaning);
          setExampleEn(existing.exampleEn);
          setExampleKo(existing.exampleKo);
          setStar(existing.star);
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
  }, [editWordId, wordRepository]);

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
          exampleSource,
        });
      } else {
        await wordRepository.create({
          word: word.trim(),
          meaning: meaning.trim(),
          exampleEn: exampleEn.trim(),
          exampleKo: exampleKo.trim(),
          star,
          exampleSource,
        });
      }
      onSaved();
    } catch {
      setErrorMessage('저장 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }, [editWordId, word, meaning, exampleEn, exampleKo, star, exampleSource, wordRepository, onSaved]);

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
    loading,
    saving,
    errorMessage,
    canGenerateExample,
    generatingExample,
    handleSubmit,
    handleGenerateExample,
  };
}

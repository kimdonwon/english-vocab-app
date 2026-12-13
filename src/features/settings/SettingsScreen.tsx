import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../design-system/components/Button';
import { ToggleSwitch } from '../../design-system/components/ToggleSwitch';
import { useThemeColors } from '../../design-system/tokens/colors';
import { radius, spacing } from '../../design-system/tokens/spacing';
import { typography } from '../../design-system/tokens/typography';
import { DailyGoalOption } from '../../domain/models/Word';
import { BackupService } from '../../domain/ports/BackupService';
import { FolderRepository } from '../../domain/ports/FolderRepository';
import { SettingsService } from '../../domain/ports/SettingsService';
import { TtsRate, TtsService } from '../../domain/ports/TtsService';
import { WordRepository } from '../../domain/ports/WordRepository';
import { useBackup } from './useBackup';

export interface SettingsScreenProps {
  wordRepository: WordRepository;
  folderRepository: FolderRepository;
  ttsService: TtsService;
  settingsService: SettingsService;
  backupService: BackupService;
  onBack?: () => void;
}

const RATE_OPTIONS: readonly { rate: TtsRate; label: string }[] = [
  { rate: 0.8, label: '0.8x (느리게)' },
  { rate: 1.0, label: '1.0x (보통)' },
  { rate: 1.2, label: '1.2x (빠르게)' },
];

const DAILY_GOAL_OPTIONS: readonly DailyGoalOption[] = [10, 20, 30, 50];

export function SettingsScreen({
  wordRepository,
  folderRepository,
  ttsService,
  settingsService,
  backupService,
  onBack,
}: SettingsScreenProps) {
  const colors = useThemeColors();
  const [rate, setRate] = useState<TtsRate>(() => ttsService.getRate());
  const [autoTts, setAutoTts] = useState<boolean>(() => settingsService.getAutoTts());
  const [dailyGoal, setDailyGoal] = useState<DailyGoalOption>(() =>
    settingsService.getDailyGoal()
  );
  const { busy, exportBackup, importBackup } = useBackup(
    wordRepository,
    folderRepository,
    backupService
  );

  const handleSelectRate = (nextRate: TtsRate) => {
    setRate(nextRate);
    ttsService.setRate(nextRate);
  };

  const handleToggleAutoTts = (next: boolean) => {
    setAutoTts(next);
    settingsService.setAutoTts(next);
  };

  const handleSelectDailyGoal = (goal: DailyGoalOption) => {
    setDailyGoal(goal);
    settingsService.setDailyGoal(goal);
  };

  const handleTestSpeech = () => {
    ttsService.speak('Practice makes perfect. Keep going!', rate);
  };

  return (
    <SafeAreaView
      edges={onBack ? undefined : ['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.headerAction}>
            <Ionicons name="chevron-back" size={20} color={colors.textSecondary} />
            <Text style={[typography.label, { color: colors.textSecondary }]}>뒤로</Text>
          </Pressable>
        ) : null}
        <Text
          style={[
            onBack ? typography.titleMedium : typography.titleLarge,
            { color: colors.textPrimary },
          ]}
        >
          설정
        </Text>
        {onBack ? <View style={{ width: 48 }} /> : null}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* 일일 복습 목표 설정 (v1.2) */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
            일일 복습 목표 (Daily Goal)
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            하루에 복습할 목표 단어 개수를 설정합니다.
          </Text>

          <View style={styles.rateRow}>
            {DAILY_GOAL_OPTIONS.map((opt) => {
              const active = dailyGoal === opt;
              return (
                <Pressable
                  key={opt}
                  onPress={() => handleSelectDailyGoal(opt)}
                  style={[
                    styles.rateButton,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceMuted,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      { color: active ? colors.primaryText : colors.textPrimary },
                    ]}
                  >
                    {opt}개
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 자동 발음 재생 토글 (v1.2) */}
        <ToggleSwitch
          label="자동 발음 재생 (Auto-TTS)"
          description="카드 등장 또는 정답 공개 시 영어 단어를 자동으로 읽어줍니다"
          value={autoTts}
          onValueChange={handleToggleAutoTts}
        />

        {/* TTS 속도 설정 */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
            음성 읽기 (TTS) 속도
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            Android 내장 영어 TTS 엔진의 발음 속도를 조절합니다.
          </Text>

          <View style={styles.rateRow}>
            {RATE_OPTIONS.map((opt) => {
              const active = rate === opt.rate;
              return (
                <Pressable
                  key={opt.rate}
                  onPress={() => handleSelectRate(opt.rate)}
                  style={[
                    styles.rateButton,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceMuted,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.caption,
                      { color: active ? colors.primaryText : colors.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label="테스트 재생"
            variant="secondary"
            leftIcon={<Ionicons name="volume-high-outline" size={18} color={colors.primary} />}
            onPress={handleTestSpeech}
            fullWidth
            style={{ marginTop: spacing.md }}
          />
        </View>

        {/* JSON 백업 및 복원 */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
            JSON 백업 / 복원
          </Text>
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
            별점과 망각곡선 복습 이력을 포함한 전체 단어 데이터를 .json 파일로 백업하거나 복원합니다.
          </Text>

          <View style={styles.backupButtons}>
            <Button
              label="JSON 파일로 내보내기"
              onPress={exportBackup}
              loading={busy}
              fullWidth
            />
            <Button
              label="JSON 가져오기 (중복 제외)"
              variant="outline"
              onPress={() => void importBackup('skip')}
              disabled={busy}
              fullWidth
            />
            <Button
              label="JSON 가져오기 (덮어쓰기)"
              variant="danger"
              onPress={() => void importBackup('overwrite')}
              disabled={busy}
              fullWidth
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  content: {
    padding: spacing.xl,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
  },
  rateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  rateButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  backupButtons: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AudioPulseButton } from '../../design-system/components/AudioPulseButton';
import { Button } from '../../design-system/components/Button';
import { DotMatrixProgress } from '../../design-system/components/DotMatrixProgress';
import { ToggleSwitch } from '../../design-system/components/ToggleSwitch';
import { useThemeColors } from '../../design-system/tokens/colors';
import { useSafeBottomOffset } from '../../design-system/tokens/safeArea';
import {
  cardShadow,
  DOCK_CLEARANCE,
  radius,
  spacing,
} from '../../design-system/tokens/spacing';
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
  { rate: 0.8, label: '0.8x' },
  { rate: 1.0, label: '1.0x' },
  { rate: 1.2, label: '1.2x' },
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
  const bottomOffset = useSafeBottomOffset(8);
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
      <View style={styles.inner}>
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

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: (onBack ? 24 : DOCK_CLEARANCE) + bottomOffset },
          ]}
        >
          {/* STUDY 섹션 */}
          <View style={styles.section}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>STUDY</Text>

            <View
              style={[
                styles.card,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                  일일 복습 목표
                </Text>
                <Text style={[typography.monoNumber, { color: colors.textSecondary }]}>
                  {dailyGoal} / DAY
                </Text>
              </View>
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                홈 화면 도트 매트릭스의 하루 목표 기준을 설정합니다.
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
                          typography.monoNumber,
                          { color: active ? colors.primaryText : colors.textPrimary },
                        ]}
                      >
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.dotPreviewWrap}>
                <DotMatrixProgress current={Math.round(dailyGoal * 0.4)} goal={dailyGoal} />
              </View>
            </View>
          </View>

          {/* AUDIO 섹션 */}
          <View style={styles.section}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>AUDIO</Text>

            <ToggleSwitch
              label="자동 발음 재생 (Auto-TTS)"
              description="카드 등장 또는 정답 공개 시 영어 단어를 자동으로 읽어줍니다"
              value={autoTts}
              onValueChange={handleToggleAutoTts}
            />

            <View
              style={[
                styles.card,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                  음성 읽기 (TTS) 속도
                </Text>
                <AudioPulseButton label="테스트" compact onPress={handleTestSpeech} />
              </View>
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                기기 내장 영어 TTS 엔진의 발음 속도를 조절합니다.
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
                          typography.monoNumber,
                          { color: active ? colors.primaryText : colors.textPrimary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* DATA 섹션 */}
          <View style={styles.section}>
            <Text style={[typography.monoMeta, { color: colors.textTertiary }]}>DATA</Text>

            <View
              style={[
                styles.card,
                cardShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>
                JSON 백업 / 복원
              </Text>
              <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                폴더, 별점, 망각곡선 복습 이력을 포함한 전체 데이터를 .json 파일로 백업하거나 복원합니다.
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
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  rateButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  dotPreviewWrap: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  backupButtons: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { radius } from '../tokens/spacing';

export interface DotMatrixProgressProps {
  current: number;
  goal: number;
  goalReached?: boolean;
}

/**
 * 일일 복습 목표를 물리적 도트 매트릭스로 시각화한다.
 * - 목표 10개: 10도트 (1줄)
 * - 목표 20/30/50개: 20도트 (최대 2줄 고정으로 소형 화면 짤림 방지)
 * - 다음 채울 도트 1개는 버밀리온 링으로 표시해 동기 부여
 */
export function DotMatrixProgress({
  current,
  goal,
  goalReached = false,
}: DotMatrixProgressProps) {
  const colors = useThemeColors();
  const totalDots = goal <= 10 ? 10 : 20;
  const ratio = goal > 0 ? Math.min(1, current / goal) : 0;
  const filledCount = Math.min(totalDots, Math.round(ratio * totalDots));
  const rows = totalDots === 10 ? [0] : [0, 1];

  return (
    <View style={styles.matrix}>
      {rows.map((rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {Array.from({ length: 10 }, (_, colIndex) => {
            const idx = rowIndex * 10 + colIndex;
            const isFilled = idx < filledCount;
            const isNext = !goalReached && idx === filledCount;

            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  isFilled
                    ? {
                        backgroundColor: goalReached ? colors.success : colors.primary,
                        borderColor: goalReached ? colors.success : colors.primary,
                      }
                    : isNext
                    ? {
                        backgroundColor: 'transparent',
                        borderColor: colors.danger,
                        borderWidth: 2,
                      }
                    : {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                ]}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  matrix: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
    borderWidth: 1,
  },
});

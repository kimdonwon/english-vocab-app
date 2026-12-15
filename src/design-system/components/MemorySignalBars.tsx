import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { radius } from '../tokens/spacing';
import { typography } from '../tokens/typography';

export interface MemorySignalBarsProps {
  reviewCount: number;
  lapseCount?: number;
}

const BAR_HEIGHTS = [6, 9, 12, 15, 18] as const;

/**
 * 망각곡선 복습 숙련도(reviewCount 0~5+)를 5칸 계기판 시그널 바로 시각화.
 * lapseCount >= 3 (Leech)이면 버밀리온 경고 도트를 함께 점등한다.
 */
export function MemorySignalBars({ reviewCount, lapseCount = 0 }: MemorySignalBarsProps) {
  const colors = useThemeColors();
  const level = Math.max(0, Math.min(5, reviewCount));
  const isLeech = lapseCount >= 3;

  const activeColor =
    level >= 4 ? colors.success : level >= 2 ? colors.starActive : colors.accent;

  return (
    <View style={styles.container}>
      {isLeech ? (
        <View style={[styles.leechPill, { backgroundColor: colors.dangerSoft }]}>
          <View style={[styles.leechDot, { backgroundColor: colors.danger }]} />
          <Text style={[typography.monoMeta, { color: colors.danger, fontSize: 9 }]}>LEECH</Text>
        </View>
      ) : null}

      <View style={styles.barsWrap}>
        {BAR_HEIGHTS.map((height, idx) => {
          const active = idx < level;
          return (
            <View
              key={idx}
              style={[
                styles.bar,
                {
                  height,
                  backgroundColor: active ? activeColor : colors.surfaceMuted,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  leechPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  leechDot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
  },
  barsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2.5,
    height: 18,
  },
  bar: {
    width: 3.5,
    borderRadius: 2,
  },
});

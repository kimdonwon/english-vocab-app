import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '../tokens/colors';
import { radius, spacing } from '../tokens/spacing';
import { typography } from '../tokens/typography';

export interface AudioPulseButtonProps {
  label?: string;
  compact?: boolean;
  onPress: () => void;
}

/**
 * 탭 시 3개 사운드 바가 리듬감 있게 출렁이는 오디오 웨이브 TTS 버튼.
 */
export function AudioPulseButton({
  label = '발음 듣기',
  compact = false,
  onPress,
}: AudioPulseButtonProps) {
  const colors = useThemeColors();
  const bar1 = useSharedValue(1);
  const bar2 = useSharedValue(1);
  const bar3 = useSharedValue(1);

  const triggerPulse = () => {
    bar1.value = withSequence(
      withTiming(1.8, { duration: 120 }),
      withTiming(0.6, { duration: 120 }),
      withTiming(1.4, { duration: 120 }),
      withTiming(1, { duration: 140 })
    );
    bar2.value = withDelay(
      60,
      withSequence(
        withTiming(1.9, { duration: 120 }),
        withTiming(0.5, { duration: 120 }),
        withTiming(1.5, { duration: 120 }),
        withTiming(1, { duration: 140 })
      )
    );
    bar3.value = withDelay(
      120,
      withSequence(
        withTiming(1.7, { duration: 120 }),
        withTiming(0.6, { duration: 120 }),
        withTiming(1.3, { duration: 120 }),
        withTiming(1, { duration: 140 })
      )
    );
  };

  const s1 = useAnimatedStyle(() => ({ transform: [{ scaleY: bar1.value }] }));
  const s2 = useAnimatedStyle(() => ({ transform: [{ scaleY: bar2.value }] }));
  const s3 = useAnimatedStyle(() => ({ transform: [{ scaleY: bar3.value }] }));

  return (
    <Pressable
      onPress={(e) => {
        e.stopPropagation();
        triggerPulse();
        onPress();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        compact ? styles.compactPill : styles.pill,
        {
          backgroundColor: colors.accentSoft,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <View style={styles.bars}>
        <Animated.View style={[styles.barShort, { backgroundColor: colors.accent }, s1]} />
        <Animated.View style={[styles.barTall, { backgroundColor: colors.accent }, s2]} />
        <Animated.View style={[styles.barMid, { backgroundColor: colors.accent }, s3]} />
      </View>
      <Text
        style={[
          compact ? typography.caption : typography.label,
          { color: colors.accent, fontWeight: '700' },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
  },
  compactPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    height: 16,
  },
  barShort: {
    width: 2.5,
    height: 7,
    borderRadius: 2,
  },
  barTall: {
    width: 2.5,
    height: 12,
    borderRadius: 2,
  },
  barMid: {
    width: 2.5,
    height: 9,
    borderRadius: 2,
  },
});

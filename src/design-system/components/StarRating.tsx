import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { spacing } from '../tokens/spacing';

export interface StarRatingProps {
  value: 1 | 2 | 3;
  onChange?: (next: 1 | 2 | 3) => void;
  size?: number;
  readonly?: boolean;
}

const LEVELS: readonly (1 | 2 | 3)[] = [1, 2, 3];

export function StarRating({
  value,
  onChange,
  size = 24,
  readonly = false,
}: StarRatingProps) {
  const colors = useThemeColors();

  return (
    <View style={styles.container}>
      {LEVELS.map((level) => {
        const active = level <= value;
        const starText = (
          <Text
            style={{
              fontSize: size,
              lineHeight: size + 4,
              color: active ? colors.starActive : colors.starInactive,
            }}
          >
            ★
          </Text>
        );

        if (readonly || !onChange) {
          return (
            <View key={level} style={styles.item}>
              {starText}
            </View>
          );
        }

        return (
          <Pressable
            key={level}
            onPress={() => onChange(level)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`별점 ${level}점`}
            style={({ pressed }) => [styles.item, { opacity: pressed ? 0.65 : 1 }]}
          >
            {starText}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  item: {
    paddingHorizontal: 2,
  },
});

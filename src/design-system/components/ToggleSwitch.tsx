import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { radius, spacing } from '../tokens/spacing';
import { typography } from '../tokens/typography';

export interface ToggleSwitchProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}

export function ToggleSwitch({
  label,
  description,
  value,
  onValueChange,
}: ToggleSwitchProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.textWrap}>
        <Text style={[typography.titleSmall, { color: colors.textPrimary }]}>{label}</Text>
        {description ? (
          <Text style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#FFFFFF"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
  },
  textWrap: {
    flex: 1,
  },
});

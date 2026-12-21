import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { radius, spacing } from '../tokens/spacing';
import { typography } from '../tokens/typography';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'accent';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  rightText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  rightText,
  leftIcon,
  rightIcon,
}: ButtonProps) {
  const colors = useThemeColors();

  const backgroundColor =
    variant === 'primary'
      ? colors.primary
      : variant === 'accent'
      ? colors.accentSoft
      : variant === 'secondary'
      ? colors.surfaceMuted
      : variant === 'danger'
      ? colors.dangerSoft
      : 'transparent';

  const textColor =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'accent'
      ? colors.accent
      : variant === 'secondary'
      ? colors.textPrimary
      : variant === 'danger'
      ? colors.danger
      : colors.textPrimary;

  const borderColor =
    variant === 'outline'
      ? colors.border
      : variant === 'danger'
      ? colors.danger
      : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor,
          borderColor,
          borderWidth: variant === 'outline' || variant === 'danger' ? 1 : 0,
          opacity: disabled ? 0.42 : pressed ? 0.82 : 1,
          transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {leftIcon}
          <Text numberOfLines={1} style={[typography.label, { color: textColor }]}>
            {label}
          </Text>
          {rightText ? (
            <Text
              numberOfLines={1}
              style={[typography.monoMeta, { color: textColor, opacity: 0.78 }]}
            >
              {rightText}
            </Text>
          ) : null}
          {rightIcon}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  fullWidth: {
    width: '100%',
  },
});

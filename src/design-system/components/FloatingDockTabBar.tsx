import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { useSafeBottomOffset } from '../tokens/safeArea';
import { spacing } from '../tokens/spacing';

export interface FloatingDockTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<string, { options: { title?: string } }>;
  emitter?: {
    emit: (options: {
      type: 'tabPress' | 'tabLongPress';
      target?: string;
      canPreventDefault?: boolean;
    }) => unknown;
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: {
      type: string;
      target?: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented?: boolean };
    navigate: (name: string, params?: object) => void;
  };
  onPressAdd: () => void;
}

const TAB_LABELS: Record<string, string> = {
  index: '학습',
  vocab: '단어장',
  reader: '읽기',
  settings: '설정',
};

/**
 * SUMI 초슬림 위스퍼 탭 바
 * - 바닥에 녹아드는 1px 헤어라인 + 활성 탭 아래 4px 인주 점(Vermilion Seal Dot)
 * - safe-area 하단 여백을 유지해 모바일 브라우저/안드로이드 제스처 바 짤림 방지
 */
export function FloatingDockTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  navigation,
}: FloatingDockTabBarProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.dockBg,
          borderTopColor: colors.dockBorder,
          paddingBottom: bottomOffset,
          ...(Platform.OS === 'web'
            ? ({ paddingBottom: `max(${bottomOffset}px, env(safe-area-inset-bottom, 8px))` } as object)
            : null),
        },
      ]}
    >
      <View style={styles.innerRow}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const descriptor = descriptors[route.key];
          const label = TAB_LABELS[route.name] ?? descriptor.options.title ?? route.name;

          const onPress = () => {
            const event = emitter
              ? emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                })
              : navigation?.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
            const prevented =
              typeof event === 'object' &&
              event !== null &&
              'defaultPrevented' in event &&
              Boolean((event as { defaultPrevented?: boolean }).defaultPrevented);
            if (!focused && !prevented) {
              if (navigateToTab) {
                navigateToTab(route.key);
              } else {
                navigation?.navigate(route.name, route.params);
              }
            }
          };

          const onLongPress = () => {
            if (emitter) {
              emitter.emit({ type: 'tabLongPress', target: route.key });
            } else {
              navigation?.emit({ type: 'tabLongPress', target: route.key });
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={label}
              style={({ pressed }) => [styles.tabButton, { opacity: pressed ? 0.65 : 1 }]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: focused ? colors.textPrimary : colors.textTertiary,
                    fontWeight: focused ? '700' : '500',
                  },
                ]}
              >
                {label}
              </Text>
              <View
                style={[
                  styles.sealDot,
                  {
                    backgroundColor: focused ? colors.accent : 'transparent',
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Keep unused icon import type-safe if needed later
void Ionicons;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingTop: spacing.xs + 2,
    zIndex: 100,
  },
  innerRow: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: spacing.lg,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  tabLabel: {
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: -0.2,
  },
  sealDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});

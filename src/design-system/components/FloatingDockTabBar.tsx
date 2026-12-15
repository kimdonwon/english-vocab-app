import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../tokens/colors';
import { useSafeBottomOffset } from '../tokens/safeArea';
import { dockShadow, radius, spacing } from '../tokens/spacing';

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

const TAB_META: Record<
  string,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: {
    label: '학습',
    activeIcon: 'flash',
    inactiveIcon: 'flash-outline',
  },
  vocab: {
    label: '단어장',
    activeIcon: 'book',
    inactiveIcon: 'book-outline',
  },
  reader: {
    label: '읽기',
    activeIcon: 'document-text',
    inactiveIcon: 'document-text-outline',
  },
  settings: {
    label: '설정',
    activeIcon: 'settings',
    inactiveIcon: 'settings-outline',
  },
};

export function FloatingDockTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  navigation,
  onPressAdd,
}: FloatingDockTabBarProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(8);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          ...(Platform.OS === 'web'
            ? ({ paddingBottom: 'env(safe-area-inset-bottom, 0px)' } as object)
            : null),
        },
      ]}
    >
      <View style={styles.row}>
        {/* 좌측 플로팅 캡슐 독 (3탭 모두 짧은 라벨 상시 노출) */}
        <View
          style={[
            styles.capsule,
            dockShadow,
            {
              backgroundColor: colors.dockBg,
              borderColor: colors.dockBorder,
            },
          ]}
        >
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const descriptor = descriptors[route.key];
            const meta = TAB_META[route.name] ?? {
              label: descriptor.options.title ?? route.name,
              activeIcon: 'ellipse' as const,
              inactiveIcon: 'ellipse-outline' as const,
            };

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
                emitter.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              } else {
                navigation?.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={meta.label}
                style={({ pressed }) => [
                  styles.tabButton,
                  focused && { backgroundColor: colors.dockActivePill },
                  { opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Ionicons
                  name={focused ? meta.activeIcon : meta.inactiveIcon}
                  size={18}
                  color={focused ? colors.dockActiveText : colors.dockInactiveText}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: focused ? colors.dockActiveText : colors.dockInactiveText,
                      fontWeight: focused ? '700' : '500',
                    },
                  ]}
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 우측 독립 Quick Add Orb (전 탭 공통 1탭 단어 추가) */}
        <Pressable
          onPress={onPressAdd}
          accessibilityRole="button"
          accessibilityLabel="새 단어 추가"
          style={({ pressed }) => [
            styles.addOrb,
            dockShadow,
            {
              backgroundColor: colors.danger,
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          <Ionicons name="add" size={26} color="#FFFDF9" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    zIndex: 100,
  },
  row: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capsule: {
    flex: 1,
    height: 60,
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 3,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.full,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: -0.2,
  },
  addOrb: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

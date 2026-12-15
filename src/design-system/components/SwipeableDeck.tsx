import React, { useEffect } from 'react';
import { Dimensions, Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '../tokens/colors';
import { radius, spacing } from '../tokens/spacing';
import { typography } from '../tokens/typography';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SWIPE_DISTANCE_THRESHOLD = Math.min(SCREEN_WIDTH * 0.24, 110);
const SWIPE_VELOCITY_THRESHOLD = 650;
const SWIPE_UP_DISTANCE_THRESHOLD = 70;
const SWIPE_UP_VELOCITY_THRESHOLD = 650;

export type SwipeDirection = 'left' | 'right';

export interface SwipeableDeckProps {
  cardKey: string;
  currentCard: React.ReactNode;
  nextCard?: React.ReactNode | null;
  onSwipeComplete: (direction: SwipeDirection) => void;
  onSwipeUp?: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
  disabled?: boolean;
  leftLabel?: string;
  rightLabel?: string;
  neutralMode?: boolean;
}

export function SwipeableDeck({
  cardKey,
  currentCard,
  nextCard = null,
  onSwipeComplete,
  onSwipeUp,
  onHoldStart,
  onHoldEnd,
  disabled = false,
  leftLabel = 'AGAIN',
  rightLabel = 'GOT IT',
  neutralMode = false,
}: SwipeableDeckProps) {
  const colors = useThemeColors();
  const rightAccent = neutralMode ? colors.accent : colors.success;
  const rightAccentBg = neutralMode ? colors.accentSoft : colors.successSoft;
  const leftAccent = neutralMode ? colors.accent : colors.danger;
  const leftAccentBg = neutralMode ? colors.accentSoft : colors.dangerSoft;
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isAnimatingOut = useSharedValue(false);
  const isHolding = useSharedValue(false);

  useEffect(() => {
    translateX.value = 0;
    translateY.value = 0;
    isAnimatingOut.value = false;
    isHolding.value = false;
  }, [cardKey, translateX, translateY, isAnimatingOut, isHolding]);

  const panGesture = Gesture.Pan()
    .enabled(!disabled)
    .activeOffsetX([-20, 20])
    .activeOffsetY([-28, 28])
    .onStart(() => {
      if (isHolding.value) {
        isHolding.value = false;
        if (onHoldEnd) runOnJS(onHoldEnd)();
      }
    })
    .onUpdate((event) => {
      if (isAnimatingOut.value) {
        return;
      }
      const isVerticalUp =
        event.translationY < 0 &&
        Math.abs(event.translationY) > Math.abs(event.translationX) * 1.25;

      if (isVerticalUp && onSwipeUp) {
        translateX.value = event.translationX * 0.15;
        translateY.value = Math.max(event.translationY * 0.3, -60);
      } else {
        translateX.value = event.translationX;
        translateY.value = event.translationY * 0.12;
      }
    })
    .onEnd((event) => {
      if (isAnimatingOut.value) {
        return;
      }

      const isVerticalUp =
        Math.abs(event.translationY) > Math.abs(event.translationX) * 1.25 &&
        (event.translationY < -SWIPE_UP_DISTANCE_THRESHOLD ||
          event.velocityY < -SWIPE_UP_VELOCITY_THRESHOLD);

      if (isVerticalUp && onSwipeUp) {
        translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 220 });
        runOnJS(onSwipeUp)();
        return;
      }

      const swipedFarEnough = Math.abs(event.translationX) > SWIPE_DISTANCE_THRESHOLD;
      const flickedFastEnough = Math.abs(event.velocityX) > SWIPE_VELOCITY_THRESHOLD;

      if (swipedFarEnough || flickedFastEnough) {
        isAnimatingOut.value = true;
        const direction: SwipeDirection =
          event.translationX !== 0
            ? event.translationX > 0
              ? 'right'
              : 'left'
            : event.velocityX > 0
            ? 'right'
            : 'left';
        const targetX = direction === 'right' ? SCREEN_WIDTH * 1.35 : -SCREEN_WIDTH * 1.35;

        translateX.value = withTiming(targetX, { duration: 185 }, (finished) => {
          if (finished) {
            runOnJS(onSwipeComplete)(direction);
          }
        });
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    });

  const holdGesture = Gesture.LongPress()
    .enabled(!disabled && Boolean(onHoldStart))
    .minDuration(90)
    .maxDistance(28)
    .onStart(() => {
      if (isAnimatingOut.value) return;
      isHolding.value = true;
      if (onHoldStart) runOnJS(onHoldStart)();
    })
    .onFinalize(() => {
      if (isHolding.value) {
        isHolding.value = false;
        if (onHoldEnd) runOnJS(onHoldEnd)();
      }
    });

  const composedGesture = Gesture.Simultaneous(panGesture, holdGesture);

  const topCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-11, 0, 11],
      Extrapolation.CLAMP
    );
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const nextCardStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      Math.abs(translateX.value),
      [0, SWIPE_DISTANCE_THRESHOLD * 1.2],
      [0, 1],
      Extrapolation.CLAMP
    );
    const scale = 0.94 + progress * 0.06;
    const opacity = 0.78 + progress * 0.22;
    const offsetY = (1 - progress) * 14;

    return {
      opacity,
      transform: [{ scale }, { translateY: offsetY }],
    };
  });

  /** 오른쪽 스와이프: 에메랄드 테두리 글로우 + 회전 고무 도장 스탬프 */
  const rightGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateX.value,
      [16, SWIPE_DISTANCE_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP
    ),
  }));

  const rightStampStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [18, SWIPE_DISTANCE_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      translateX.value,
      [18, SWIPE_DISTANCE_THRESHOLD],
      [0.82, 1],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ rotate: '-13deg' }, { scale }],
    };
  });

  /** 왼쪽 스와이프: 버밀리온 테두리 글로우 + 회전 고무 도장 스탬프 */
  const leftGlowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateX.value,
      [-SWIPE_DISTANCE_THRESHOLD, -16],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));

  const leftStampStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateX.value,
      [-SWIPE_DISTANCE_THRESHOLD, -18],
      [1, 0],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      translateX.value,
      [-SWIPE_DISTANCE_THRESHOLD, -18],
      [1, 0.82],
      Extrapolation.CLAMP
    );
    return {
      opacity,
      transform: [{ rotate: '13deg' }, { scale }],
    };
  });

  return (
    <View style={styles.container}>
      {nextCard ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.cardLayer, styles.backLayer, nextCardStyle]}
        >
          {nextCard}
        </Animated.View>
      ) : null}

      <GestureDetector gesture={composedGesture}>
        <Animated.View
          key={cardKey}
          style={[
            styles.cardLayer,
            topCardStyle,
            Platform.OS === 'web'
              ? ({
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                  WebkitTouchCallout: 'none',
                } as object)
              : null,
          ]}
          {...(Platform.OS === 'web'
            ? ({ onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault() } as object)
            : {})}
        >
          {currentCard}

          {/* 테두리 컬러 글로우 오버레이 */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glowOverlay,
              { borderColor: rightAccent, backgroundColor: `${rightAccent}10` },
              rightGlowStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glowOverlay,
              { borderColor: leftAccent, backgroundColor: `${leftAccent}10` },
              leftGlowStyle,
            ]}
          />

          {/* 중앙 상단 전용 아날로그 고무 도장 스탬프 (헤더와 겹침 없음) */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.stampBase,
              styles.rightStamp,
              { backgroundColor: rightAccentBg, borderColor: rightAccent },
              rightStampStyle,
            ]}
          >
            <Text style={[typography.monoNumber, styles.stampText, { color: rightAccent }]}>
              {rightLabel}
            </Text>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.stampBase,
              styles.leftStamp,
              { backgroundColor: leftAccentBg, borderColor: leftAccent },
              leftStampStyle,
            ]}
          >
            <Text style={[typography.monoNumber, styles.stampText, { color: leftAccent }]}>
              {leftLabel}
            </Text>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  cardLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  backLayer: {
    zIndex: 0,
  },
  glowOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.xl,
    borderWidth: 2.5,
  },
  stampBase: {
    position: 'absolute',
    top: 66,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 2.5,
  },
  rightStamp: {
    left: spacing.xl,
  },
  leftStamp: {
    right: spacing.xl,
  },
  stampText: {
    fontSize: 15,
    letterSpacing: 1.5,
    fontWeight: '800',
  },
});

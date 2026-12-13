import React, { useEffect } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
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
const SWIPE_DISTANCE_THRESHOLD = SCREEN_WIDTH * 0.25;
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
  disabled?: boolean;
  leftLabel?: string;
  rightLabel?: string;
}

export function SwipeableDeck({
  cardKey,
  currentCard,
  nextCard = null,
  onSwipeComplete,
  onSwipeUp,
  disabled = false,
  leftLabel = '다시 보기',
  rightLabel = '암기 완료',
}: SwipeableDeckProps) {
  const colors = useThemeColors();
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isAnimatingOut = useSharedValue(false);

  useEffect(() => {
    translateX.value = 0;
    translateY.value = 0;
    isAnimatingOut.value = false;
  }, [cardKey, translateX, translateY, isAnimatingOut]);

  const panGesture = Gesture.Pan()
    .enabled(!disabled)
    .minDistance(10)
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

        translateX.value = withTiming(targetX, { duration: 190 }, (finished) => {
          if (finished) {
            runOnJS(onSwipeComplete)(direction);
          }
        });
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    });

  const topCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(
      translateX.value,
      [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
      [-12, 0, 12],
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
    const opacity = 0.8 + progress * 0.2;
    const offsetY = (1 - progress) * 12;

    return {
      opacity,
      transform: [{ scale }, { translateY: offsetY }],
    };
  });

  const rightBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateX.value,
      [20, SWIPE_DISTANCE_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP
    ),
  }));

  const leftBadgeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      translateX.value,
      [-SWIPE_DISTANCE_THRESHOLD, -20],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));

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

      <GestureDetector gesture={panGesture}>
        <Animated.View key={cardKey} style={[styles.cardLayer, topCardStyle]}>
          {currentCard}

          <Animated.View
            pointerEvents="none"
            style={[
              styles.swipeBadge,
              styles.rightBadge,
              { backgroundColor: colors.successSoft, borderColor: colors.success },
              rightBadgeStyle,
            ]}
          >
            <Text style={[typography.label, { color: colors.success }]}>{rightLabel}</Text>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.swipeBadge,
              styles.leftBadge,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              leftBadgeStyle,
            ]}
          >
            <Text style={[typography.label, { color: colors.danger }]}>{leftLabel}</Text>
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
  swipeBadge: {
    position: 'absolute',
    top: spacing.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
  rightBadge: {
    left: spacing.xl,
  },
  leftBadge: {
    right: spacing.xl,
  },
});

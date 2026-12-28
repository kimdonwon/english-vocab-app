import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '../tokens/colors';
import { useSafeBottomOffset } from '../tokens/safeArea';
import { radius, spacing } from '../tokens/spacing';

export interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  maxHeightRatio?: `${number}%`;
  children: React.ReactNode;
}

let sheetSerial = 0;

/**
 * 공통 바텀시트 모달 (Web PWA + Android + iOS 통합)
 * - Reanimated GPU/UI 스레드 애니메이션(translateY + opacity)으로 오픈/클로즈 프레임 드랍 제거
 * - visible true 전환 시 정확히 1회만 애니메이션 시작 (mounted 의존성 중복 트리거 방지)
 * - 상단 핸들 바를 아래로 드래그하면 시트와 뒷배경 투명도가 실시간 연동되며 자연스럽게 닫힘
 * - Android BackHandler / Web history.pushState로 뒤로가기 시 앱 종료 대신 시트만 닫힘
 */
export function BottomSheetModal({
  visible,
  onClose,
  maxHeightRatio = '86%',
  children,
}: BottomSheetModalProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(12);
  const screenHeight = Dimensions.get('window').height || 720;

  const [mounted, setMounted] = useState(visible);
  const translateY = useSharedValue(screenHeight);
  const backdropBase = useSharedValue(0);

  const onCloseRef = useRef(onClose);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const sheetIdRef = useRef<number>(0);
  const isClosingRef = useRef(false);
  const wasVisibleRef = useRef(false);

  onCloseRef.current = onClose;

  const finishClose = useCallback(
    (notifyParent: boolean) => {
      setMounted(false);
      isClosingRef.current = false;
      if (notifyParent) {
        onCloseRef.current();
      }
    },
    []
  );

  const runOpenAnimation = useCallback(() => {
    isClosingRef.current = false;
    cancelAnimation(translateY);
    cancelAnimation(backdropBase);

    const startOffset = Math.min(screenHeight * 0.45, 420);
    translateY.value = startOffset;
    backdropBase.value = 0;

    backdropBase.value = withTiming(1, {
      duration: 210,
      easing: Easing.out(Easing.cubic),
    });
    translateY.value = withTiming(0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [backdropBase, screenHeight, translateY]);

  const runCloseAnimation = useCallback(
    (notifyParent: boolean) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      cancelAnimation(translateY);
      cancelAnimation(backdropBase);

      const exitOffset = Math.min(screenHeight * 0.55, 500);
      backdropBase.value = withTiming(0, {
        duration: 165,
        easing: Easing.out(Easing.quad),
      });
      translateY.value = withTiming(
        exitOffset,
        {
          duration: 185,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(finishClose)(notifyParent);
          }
        }
      );
    },
    [backdropBase, finishClose, screenHeight, translateY]
  );

  // 1) visible -> mounted 동기화
  useEffect(() => {
    if (visible) {
      wasVisibleRef.current = true;
      isClosingRef.current = false;
      setMounted(true);
    } else if (wasVisibleRef.current) {
      wasVisibleRef.current = false;
      runCloseAnimation(false);
    }
  }, [visible, runCloseAnimation]);

  // 2) 실제 Modal/Animated.View가 마운트된 직후 정확히 1회만 오픈 애니메이션 실행
  useEffect(() => {
    if (!mounted || !visible) return;
    const rafId = requestAnimationFrame(() => {
      runOpenAnimation();
    });
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [mounted, visible, runOpenAnimation]);

  // Web 브라우저 / Android 뒤로가기 방어
  useEffect(() => {
    if (!visible) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      sheetSerial += 1;
      const myId = sheetSerial;
      sheetIdRef.current = myId;
      closedByPopStateRef.current = false;

      const openedHref = window.location.href;
      window.history.pushState({ __vocabSheetId: myId }, '');
      pushedHistoryRef.current = true;

      const handlePopState = () => {
        if (pushedHistoryRef.current) {
          pushedHistoryRef.current = false;
          closedByPopStateRef.current = true;
          onCloseRef.current();
        }
      };

      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('popstate', handlePopState);
        const shouldCheckBack =
          pushedHistoryRef.current && !closedByPopStateRef.current;
        pushedHistoryRef.current = false;
        closedByPopStateRef.current = false;

        if (shouldCheckBack) {
          const savedSheetId = myId;
          // onClose() 직후 router.push()가 연속 호출되면 동기 history.back()이
          // 방금 이동한 화면을 홈으로 되돌리는 문제를 방지하기 위해 한 틱 뒤 상태 확인
          window.setTimeout(() => {
            const stateNow = window.history.state as { __vocabSheetId?: number } | null;
            if (
              stateNow?.__vocabSheetId === savedSheetId &&
              window.location.href === openedHref
            ) {
              window.history.back();
            }
          }, 80);
        }
      };
    }

    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        runCloseAnimation(true);
        return true;
      });
      return () => sub.remove();
    }

    return undefined;
  }, [visible, runCloseAnimation]);

  const handleDismissRequest = useCallback(() => {
    runCloseAnimation(true);
  }, [runCloseAnimation]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 2,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          translateY.value = gesture.dy;
        } else {
          translateY.value = gesture.dy * 0.12;
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy >= 70 || gesture.vy >= 0.5) {
          runCloseAnimation(true);
        } else {
          translateY.value = withTiming(0, {
            duration: 180,
            easing: Easing.out(Easing.cubic),
          });
        }
      },
      onPanResponderTerminate: () => {
        translateY.value = withTiming(0, {
          duration: 180,
          easing: Easing.out(Easing.cubic),
        });
      },
    })
  ).current;

  const backdropStyle = useAnimatedStyle(() => {
    const dragFade = interpolate(
      translateY.value,
      [0, 280],
      [1, 0],
      Extrapolation.CLAMP
    );
    return {
      opacity: backdropBase.value * dragFade,
    };
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleDismissRequest}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          style={[
            styles.backdropOverlay,
            backdropStyle,
            Platform.OS === 'web'
              ? ({ willChange: 'opacity' } as object)
              : null,
          ]}
        >
          <Pressable style={styles.dismissArea} onPress={handleDismissRequest} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: maxHeightRatio,
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: bottomOffset,
            },
            sheetStyle,
            Platform.OS === 'web'
              ? ({ willChange: 'transform' } as object)
              : null,
          ]}
        >
          {/* 상단 드래그 핸들 바 영역 */}
          <View
            {...panResponder.panHandlers}
            style={[
              styles.handleTouchArea,
              Platform.OS === 'web'
                ? ({
                    touchAction: 'none',
                    cursor: 'grab',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  } as object)
                : null,
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>

          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.44)',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  handleTouchArea: {
    width: '100%',
    minHeight: 44,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: radius.full,
  },
});

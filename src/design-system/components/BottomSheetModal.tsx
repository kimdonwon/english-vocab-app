import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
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
 * - Modal 기본 animationType="none" + 단일 translateY/backdropOpacity 통합 애니메이션 (이중 슬라이드/깜빡임 0%)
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
  const translateY = useRef(new Animated.Value(screenHeight)).current;
  const backdropBase = useRef(new Animated.Value(0)).current;

  const onCloseRef = useRef(onClose);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const sheetIdRef = useRef<number>(0);
  const isClosingRef = useRef(false);

  onCloseRef.current = onClose;

  const useNative = Platform.OS !== 'web';

  const runOpenAnimation = useCallback(() => {
    isClosingRef.current = false;
    translateY.setValue(screenHeight * 0.55);
    backdropBase.setValue(0);
    Animated.parallel([
      Animated.timing(backdropBase, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 26,
        stiffness: 260,
        mass: 0.9,
        useNativeDriver: useNative,
      }),
    ]).start();
  }, [backdropBase, screenHeight, translateY, useNative]);

  const runCloseAnimation = useCallback(
    (notifyParent: boolean) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      Animated.parallel([
        Animated.timing(backdropBase, {
          toValue: 0,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: useNative,
        }),
        Animated.timing(translateY, {
          toValue: screenHeight * 0.65,
          duration: 190,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]).start(() => {
        setMounted(false);
        isClosingRef.current = false;
        if (notifyParent) {
          onCloseRef.current();
        }
      });
    },
    [backdropBase, screenHeight, translateY, useNative]
  );

  // visible prop 변화에 따른 단일 마운트/애니메이션 제어
  useEffect(() => {
    if (visible) {
      setMounted(true);
      requestAnimationFrame(() => {
        runOpenAnimation();
      });
    } else if (mounted) {
      runCloseAnimation(false);
    }
  }, [visible, mounted, runOpenAnimation, runCloseAnimation]);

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
          translateY.setValue(gesture.dy);
        } else {
          translateY.setValue(gesture.dy * 0.12);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy >= 70 || gesture.vy >= 0.5) {
          runCloseAnimation(true);
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            damping: 22,
            stiffness: 240,
            useNativeDriver: Platform.OS !== 'web',
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          damping: 22,
          stiffness: 240,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      },
    })
  ).current;

  // 드래그 거리에 연동되는 배경 투명도 (내릴수록 자연스럽게 밝아짐)
  const dragFade = translateY.interpolate({
    inputRange: [0, 280],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const combinedBackdropOpacity = Animated.multiply(backdropBase, dragFade);

  if (!mounted) {
    return null;
  }

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={handleDismissRequest}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View
          style={[
            styles.backdropOverlay,
            { opacity: combinedBackdropOpacity },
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
              transform: [{ translateY }],
            },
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

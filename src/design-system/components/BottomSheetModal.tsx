import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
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
 * 1) Android/Web 브라우저 뒤로가기 시 앱 종료 대신 시트만 닫히도록 history.pushState + BackHandler 처리
 * 2) 상단 핸들 바를 아래로 드래그해 자연스럽게 닫는 PanResponder 제스처 지원
 */
export function BottomSheetModal({
  visible,
  onClose,
  maxHeightRatio = '86%',
  children,
}: BottomSheetModalProps) {
  const colors = useThemeColors();
  const bottomOffset = useSafeBottomOffset(12);
  const translateY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const sheetIdRef = useRef<number>(0);

  onCloseRef.current = onClose;

  // 시트가 다시 열릴 때마다 위치 초기화
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
    }
  }, [visible, translateY]);

  // Web 브라우저 / Android PWA 뒤로가기 방어: 시트 열릴 때 history 엔트리 1개 추가
  useEffect(() => {
    if (!visible) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      sheetSerial += 1;
      const myId = sheetSerial;
      sheetIdRef.current = myId;
      closedByPopStateRef.current = false;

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
        // X 버튼 / 배경 탭 / 드래그로 닫았을 때만 push 했던 history 엔트리 정리
        // (다른 화면으로 이동한 경우 현재 state가 다르므로 back() 하지 않음)
        const currentState = window.history.state as { __vocabSheetId?: number } | null;
        if (
          pushedHistoryRef.current &&
          !closedByPopStateRef.current &&
          currentState?.__vocabSheetId === sheetIdRef.current
        ) {
          pushedHistoryRef.current = false;
          window.history.back();
        }
        closedByPopStateRef.current = false;
      };
    }

    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onCloseRef.current();
        return true;
      });
      return () => sub.remove();
    }

    return undefined;
  }, [visible]);

  const animateDismiss = useCallback(() => {
    const windowHeight = Dimensions.get('window').height || 640;
    Animated.timing(translateY, {
      toValue: windowHeight * 0.6,
      duration: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      onCloseRef.current();
    });
  }, [translateY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy > 0) {
          translateY.setValue(gesture.dy);
        } else {
          // 위로 당길 때는 저항감만 살짝 부여
          translateY.setValue(gesture.dy * 0.15);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy >= 90 || gesture.vy >= 0.7) {
          animateDismiss();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            tension: 120,
            friction: 14,
            useNativeDriver: Platform.OS !== 'web',
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, {
          toValue: 0,
          tension: 120,
          friction: 14,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      },
    })
  ).current;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />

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
          {/* 상단 드래그 핸들 바 영역 (넉넉한 터치 높이) */}
          <View
            {...panResponder.panHandlers}
            style={[
              styles.handleTouchArea,
              Platform.OS === 'web'
                ? ({ touchAction: 'none', cursor: 'grab' } as object)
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
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.44)',
    justifyContent: 'flex-end',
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
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
  },
});

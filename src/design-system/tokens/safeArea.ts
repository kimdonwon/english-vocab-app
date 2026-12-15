import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * 네이티브(Android/iOS 제스처 바) 및 웹/PWA 하단 안전 여백 통합 계산 훅.
 * 플로팅 독, 풀스크린 하단 CTA 바, 바텀 시트에서 공통 사용한다.
 */
export function useSafeBottomOffset(extra = 10): number {
  const insets = useSafeAreaInsets();
  if (Platform.OS === 'web') {
    return Math.max(16, insets.bottom) + extra;
  }
  return Math.max(12, insets.bottom) + extra;
}

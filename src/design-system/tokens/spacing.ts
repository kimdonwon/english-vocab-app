import { ViewStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

/** 절제된 Swiss Editorial × Hardware 라운드 */
export const radius = {
  sm: 8,
  md: 14,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

/** 부드럽고 얕은 확산 그림자 (SUMI 판화 카드) */
export const cardShadow: ViewStyle = {
  shadowColor: '#141311',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.05,
  shadowRadius: 20,
  elevation: 2,
};

/** 플로팅 요소 전용 그림자 */
export const dockShadow: ViewStyle = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.14,
  shadowRadius: 14,
  elevation: 8,
};

/** 탭 화면 하단 위스퍼 바 가림 방지 공통 여백 */
export const DOCK_CLEARANCE = 84;

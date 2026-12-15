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

/** 얕고 단정한 접촉 그림자 */
export const cardShadow: ViewStyle = {
  shadowColor: '#141413',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

/** 플로팅 캡슐 독 / 오브 전용 그림자 */
export const dockShadow: ViewStyle = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.2,
  shadowRadius: 16,
  elevation: 10,
};

/** 탭 화면 하단 플로팅 독 가림 방지 공통 여백 */
export const DOCK_CLEARANCE = 104;

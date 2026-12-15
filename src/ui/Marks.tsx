// 부품 안 작은 표시: 체크, 엑스, 시계, 주인 진성민
// 색을 토큰으로 받으려고 assets SVG 대신 react-native-svg 로 그린다(12.15 결 시안 SVG 와 같은 선).
// 읽기 도구에서는 숨긴다. Svg 에 accessible 을 주면 웹에서 DOM 경고가 나서, 감싼 View 의 aria-hidden 으로 숨긴다
// (RN 은 aria-hidden 을 iOS accessibilityElementsHidden, 안드로이드 no-hide-descendants 로, 웹은 aria-hidden 으로 그린다).

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type Props = { size: number; color: string };

/** 원 안 체크(12.15 결 .ck, 선 3) */
export function CheckMark({ size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** 원 안 엑스(멈춤, 취소) */
export function CrossMark({ size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M7 7l10 10M17 7L7 17" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** 시계(남은 시간 행 아이콘) */
export function ClockMark({ size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17z" fill="none" stroke={color} strokeWidth={2} />
        <Path d="M12 7.5V12l3 2" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// 부품 안 작은 표시: 체크, 엑스, 주인 진성민
// 색을 토큰으로 받으려고 assets SVG 대신 react-native-svg 로 그린다(12.15 결 시안 SVG 와 같은 선).

import Svg, { Path } from 'react-native-svg';

type Props = { size: number; color: string };

/** 원 안 체크(12.15 결 .ck, 선 3) */
export function CheckMark({ size, color }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** 원 안 엑스(멈춤, 취소) */
export function CrossMark({ size, color }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d="M7 7l10 10M17 7L7 17" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

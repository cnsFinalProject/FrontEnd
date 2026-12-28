// 부품 안 작은 표시: 체크, 엑스, 시계, 자물쇠, 눈(비밀번호 보기, 탁유진 12.17 더함), 주인 진성민
// 색을 토큰으로 받으려고 assets SVG 대신 react-native-svg 로 그린다(12.15 결 시안 SVG 와 같은 선).
// 읽기 도구에서는 숨긴다. Svg 에 accessible 을 주면 웹에서 DOM 경고가 나서, 감싼 View 의 aria-hidden 으로 숨긴다
// (RN 은 aria-hidden 을 iOS accessibilityElementsHidden, 안드로이드 no-hide-descendants 로, 웹은 aria-hidden 으로 그린다).

import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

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

/** 점 셋(확인 중인 송금 단계 원, 피그마 F4o 2024:45) */
export function DotsMark({ size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={5} cy={12} r={1.9} fill={color} />
        <Circle cx={12} cy={12} r={1.9} fill={color} />
        <Circle cx={19} cy={12} r={1.9} fill={color} />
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

/** 자물쇠(숫자판 잠김 알약, 12.10 F1i 보내는 중 1649:1322 선 1.8) */
export function LockMark({ size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-7A1.5 1.5 0 0 1 6.5 11z" fill="none" stroke={color} strokeWidth={2.6} />
        <Path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** 눈(비밀번호 보기). 12.10 F10d 1649:677 눈 20x10 선 1.6 + 눈동자 6. off 면 빗금(숨기기) */
export function EyeMark({ size, color, off = false }: Props & { off?: boolean }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M2 12c2.6-4 6-6 10-6s7.4 2 10 6c-2.6 4-6 6-10 6s-7.4-2-10-6z" fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
        <Circle cx={12} cy={12} r={3} fill={color} />
        {off ? <Path d="M4 20L20 4" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

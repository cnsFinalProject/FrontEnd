// 가로 점선 1.5: 회차 원장 줄 사이, 영수증 표 줄 사이(12.18 F5a 2204:103 「점선」 #E2E4D4 w1.5), 주인 진성민(src/ui), 4.5.1 에서 탁유진이 만듦
// RN 의 borderStyle 'dashed' 는 iOS 에서 한쪽 테두리만 점선으로 그리지 못해 react-native-svg 선으로 그린다. 읽기 도구에서는 숨긴다.

import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { styles } from './DashedLine.styles';
import { borderWidth, colors } from './theme';

/** 점 길이와 사이(피그마 점선 기본 모양) */
const DASH = '3 3';

export function DashedLine() {
  return (
    <View aria-hidden style={styles.root}>
      <Svg width="100%" height={borderWidth.pill}>
        <Line x1="0" y1={borderWidth.pill / 2} x2="100%" y2={borderWidth.pill / 2} stroke={colors.ledgerLine} strokeWidth={borderWidth.pill} strokeDasharray={DASH} />
      </Svg>
    </View>
  );
}

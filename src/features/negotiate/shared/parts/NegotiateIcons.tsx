// 협상 화면 행 타일의 작은 그림: 끊긴 고리(연결 끊음), 멈춤(서명 전 그만둠), 다시(남은 역제안). 피그마 1208 F3f 2029:91, 2029:193, 2029:227 의 24 그림, 주인 진성민
// 시계는 src/ui/Marks.tsx ClockMark, 엑스는 connect/shared/parts/ConnectIcons.tsx ClearIcon 을 쓴다. 색은 토큰으로 받고 읽기 도구에서는 숨긴다.

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type Props = { size: number; color: string };

function Icon({ size, color, d }: Props & { d: readonly string[] }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {d.map((path) => (
          <Path key={path} d={path} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

/** 연결 끊음 */
export function UnlinkIcon(props: Props) {
  return <Icon {...props} d={['M9.5 14.5l5-5M8 11l-2.5 2.5a3.5 3.5 0 0 0 5 5L13 16M16 13l2.5-2.5a3.5 3.5 0 0 0-5-5L11 8', 'M4 4l3 3M20 20l-3-3']} />;
}

/** 서명 전 그만둠 */
export function PauseIcon(props: Props) {
  return <Icon {...props} d={['M9 5h6a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z', 'M10 9.5v5M14 9.5v5']} />;
}

/** 다시 보낼 수 있는 남은 역제안 */
export function AgainIcon(props: Props) {
  return <Icon {...props} d={['M19 8.5A7.5 7.5 0 1 0 19.5 14', 'M19.5 3.8v4.9h-4.9']} />;
}

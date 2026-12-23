// 달력 표시 24(12.20 F8b s3 2342:315 날짜 칸 오른쪽), 주인 탁유진(12번). 읽기 도구에서는 숨긴다(Marks.tsx 와 같은 방법)

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export function CalendarMark({ size, color }: { size: number; color: string }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z" fill="none" stroke={color} strokeWidth={2} />
        <Path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

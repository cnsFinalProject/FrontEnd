// 달 넘기기 ‹ ›, 약속 타일 ›: 20 칸, 선 2.17(피그마 F5f 2301:144, 2301:147, 2301:198. 뒤로 아이콘과 같은 길), 주인 탁유진

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { size } from '@/ui/theme';

const PATHS = {
  left: 'M12.5 4.168L6.667 10.001L12.5 15.835',
  right: 'M7.5 4.168L13.333 10.001L7.5 15.835',
} as const;

type Props = { to: keyof typeof PATHS; color: string };

export function CalendarArrow({ to, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size.backIcon} height={size.backIcon} viewBox="0 0 20 20">
        <Path d={PATHS[to]} fill="none" stroke={color} strokeWidth={2.1667} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

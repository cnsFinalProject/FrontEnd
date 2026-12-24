// 차용증 보기 아이콘: 내려받기(⭳), 연필, 닫기(✕). 피그마 F4n 2027:59, 2027:115, 2027:146 선 그림, 주인 진성민
// 색과 크기를 받고 읽기 도구에서는 숨긴다(src/ui/Marks.tsx 와 같은 방식).

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type Props = { size: number; color: string };

function Icon({ size, color, paths }: Props & { paths: string[] }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {paths.map((d) => (
          <Path key={d} d={d} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

export const DownloadMark = (props: Props) => <Icon {...props} paths={['M12 4v10.5M7.5 10.5L12 15l4.5-4.5', 'M5 19.5h14']} />;
export const PencilMark = (props: Props) => <Icon {...props} paths={['M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5z', 'M13.8 7l3.2 3.2']} />;
export const CloseMark = (props: Props) => <Icon {...props} paths={['M6.5 6.5l11 11M17.5 6.5l-11 11']} />;

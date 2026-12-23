// 서명 화면 아이콘: 본인인증, 주계좌(은행), 원문(문서), 경찰(방패), 손서명(연필, F4c s3 s4 s5), 주인 진성민
// 12.15 시안 F4a s4(A2), F4b(A3)의 선 그림 그대로(24, 선 2). 색은 토큰으로 받고 읽기 도구에서는 숨긴다(src/ui/Marks.tsx 와 같은 방식).

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, size } from '@/ui/theme';

function Icon({ paths }: { paths: string[] }) {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        {paths.map((d) => (
          <Path key={d} d={d} fill="none" stroke={colors.action} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

export function IdCardIcon() {
  return (
    <Icon
      paths={[
        'M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z',
        'M9 8.6a2.4 2.4 0 1 1 0 4.8a2.4 2.4 0 0 1 0-4.8z',
        'M5.8 16.2c.7-1.6 1.8-2.3 3.2-2.3s2.5.7 3.2 2.3M14.5 10h4M14.5 13.5h3',
      ]}
    />
  );
}

export function BankIcon() {
  return <Icon paths={['M3.5 9.5L12 4.5l8.5 5M5 19.5h14M6.5 10.5v6.5M10 10.5v6.5M14 10.5v6.5M17.5 10.5v6.5']} />;
}

export function DocumentIcon() {
  return <Icon paths={['M7 3.5h7l4.5 4.5v12.5H7z', 'M14 3.5V8h4.5M9.8 12.5h5.5M9.8 16h4']} />;
}

export function ShieldIcon() {
  return <Icon paths={['M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z', 'M8.8 12l2.3 2.3 4.2-4.6']} />;
}

export function PencilIcon() {
  return <Icon paths={['M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5z', 'M13.8 7l3.2 3.2']} />;
}

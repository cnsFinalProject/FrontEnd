// 7m 행 타일 아이콘 둘: 겹친 네모(함께 바뀌는 약속, 1971:91), 채운 원 체크(수락하고 서명함, 1971:325). 주인 탁유진(18번)
// 색은 토큰으로 받고 읽기 도구에서는 숨긴다(src/ui/Marks.tsx 와 같은 방식).

import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, size } from '@/ui/theme';

/** 앞 네모는 다 보이고, 뒤 네모는 앞 네모에 가린 곳을 그리지 않는다 */
export function TogetherIcon() {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Path
          d="M7 9h5a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3zM10 9V7a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-3"
          fill="none"
          stroke={colors.action}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

export function SignedIcon() {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={10} fill={colors.action} />
        <Path d="M7.6 12.3l3 3L16.5 9.2" fill="none" stroke={colors.surface} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

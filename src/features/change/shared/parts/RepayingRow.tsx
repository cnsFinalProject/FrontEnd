// 판 맨 위 배너 「결과를 기다리는 갚기가 있어요」(7e, 7h 는 수락, 7f 는 보내기가 막힘). 주인 진성민(4.6.5~4.6.7)
// 피그마 1208 프론트 7e b5, 7h a5, 7f a2 의 「상태」. 서버의 pendingRepayment(API-TR-03)가 있는 동안만 보인다.

import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Card } from '@/ui/Card';
import { Row } from '@/ui/Row';
import { colors, size } from '@/ui/theme';

function CoinIcon() {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={8.5} fill="none" stroke={colors.dueText} strokeWidth={2} />
        <Path d="M14.5 9.6c-.5-.8-1.4-1.200-2.500-1.200-1.400 0-2.500.7-2.500 1.800 0 2.500 5 1.200 5 3.700 0 1.100-1.100 1.800-2.500 1.800-1.100 0-2-.4-2.500-1.200M12 6.900v10.200" fill="none" stroke={colors.dueText} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function RepayingRow({ until }: { /** 「수락할」, 「보낼」 */ until: string }) {
  return (
    <Card>
      <Row tone="warn" icon={<CoinIcon />} title="결과를 기다리는 갚기가 있어요" sub={`결과가 나오면 ${until} 수 있어요`} />
    </Card>
  );
}

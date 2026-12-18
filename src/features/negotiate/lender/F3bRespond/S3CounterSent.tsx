// F3b s3 역제안 보냄, 답 기다림, 피그마 1258:3497 구역 3, 빌려주는 사람, 주인 진성민
// 남은 시간 + 「보냄 18:34」, 바뀐 칸(돌려받을 기한, 첫 받는 날 이전 값 줄 긋기), 회차별 금액, 협상 횟수.
// 「홈에서 기다리기」 → 홈, 「보낸 역제안 거두기」 → a6 → API-CTR-16. 하린님이 합의하면 띠 「하린님이 합의했어요」 뒤 서명(F4a).

import { View } from 'react-native';

import type { Offer } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { colors, size } from '@/ui/theme';

import { HomeIcon } from '../../../connect/shared/parts/ConnectIcons';
import { SentPlate } from '../../shared/parts/NegotiatePlates';
import { styles } from './F3bRespond.styles';

type Props = {
  peerName: string;
  offer: Offer;
  previous: Offer | null;
  now: number;
  turnExpiresAt: string | null | undefined;
  counterRemaining: number | null | undefined;
  onHome: () => void;
  onWithdraw: () => void;
  busy: boolean;
};

export function S3CounterSent({ peerName, offer, previous, now, turnExpiresAt, counterRemaining, onHome, onWithdraw, busy }: Props) {
  return (
    <View style={styles.section}>
      <BubbleHeader otter="phone" lead={{ kind: 'person', name: peerName, text: '님에게 보냈어요' }} title="역제안을 보냈어요" />
      <SentPlate role="LENDER" offer={offer} previous={previous} now={now} turnExpiresAt={turnExpiresAt} counterRemaining={counterRemaining} variant="changes" />
      <View style={styles.actions}>
        <Button label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.surface} />} onPress={onHome} />
        <Button kind="text" danger label="보낸 역제안 거두기" onPress={onWithdraw} disabled={busy} />
      </View>
    </View>
  );
}

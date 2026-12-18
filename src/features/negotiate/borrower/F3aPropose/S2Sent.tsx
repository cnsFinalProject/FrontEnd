// F3a s2 제안 보냄, s5 역제안 보냄(답 기다림), 피그마 1258:3078 구역 2, 5, 빌리는 사람, 주인 진성민
// 남은 시간(turnExpiresAt) + 「보냄 18:31」, 보낸 제안 요약(「보낸 1차 제안 / 30만 원 / 4월 30일까지」 + 회차), 협상 횟수(남은 수).
// 「홈에서 기다리기」 → 홈, 「보낸 제안 거두기」(s5 는 「보낸 역제안 거두기」) → a3 / a3b → API-CTR-16.
// 답이 오면 아래 띠(F3aPropose footer) 「도윤님이 역제안을 보냈어요」 / 「도윤님이 합의했어요」. s2 와 s5 는 글만 달라 파일 하나.

import { View } from 'react-native';

import type { Offer } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { colors, size } from '@/ui/theme';

import { HomeIcon } from '../../../connect/shared/parts/ConnectIcons';
import { SentPlate } from '../../shared/parts/NegotiatePlates';
import { styles } from './F3aPropose.styles';

type Props = {
  peerName: string;
  offer: Offer;
  now: number;
  turnExpiresAt: string | null | undefined;
  counterRemaining: number | null | undefined;
  onHome: () => void;
  onWithdraw: () => void;
  busy: boolean;
};

export function S2Sent({ peerName, offer, now, turnExpiresAt, counterRemaining, onHome, onWithdraw, busy }: Props) {
  const counter = offer.round > 1;
  return (
    <View style={styles.section}>
      <BubbleHeader otter="phone" lead={{ kind: 'person', name: peerName, text: '님에게 보냈어요' }} title={counter ? '역제안을 보냈어요' : '제안을 보냈어요'} />
      <SentPlate role="BORROWER" offer={offer} previous={null} now={now} turnExpiresAt={turnExpiresAt} counterRemaining={counterRemaining} variant="summary" />
      <View style={styles.actions}>
        <Button label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.surface} />} onPress={onHome} />
        <Button kind="text" danger label={counter ? '보낸 역제안 거두기' : '보낸 제안 거두기'} onPress={onWithdraw} disabled={busy} />
      </View>
    </View>
  );
}

// F3b s1 1차 제안 받음, s4 3차 제안 받음, 피그마 1258:3497 구역 1, 4, 빌려주는 사람(박도윤), 주인 진성민
// s1: 보낸 말 타일(없으면 숨김), 빌려줄 돈, 돌려받을 기한, 회차별 금액(머리 「3회」), 협상 횟수.
// s4: s1 틀 + 바뀐 칸(돌려받을 기한, 첫 받는 날 이전 값 줄 긋기, 직전 제안은 API-CTR-17).
// 「이 조건으로 합의」 → a2 → API-CTR-18(409 → a9, 503 → a10), 「✎ 역제안」 → s2(남은 수 0 이면 a1), 「거절하기」 → a3 → API-CTR-19 REJECTED,
// 「모르는 사람이에요」 → a5 → API-CTR-19 PEER_DENIED. 「거절하기」는 공통 Button 에 채운 위험 버튼이 없어 흰 버튼 빨강 글자.

import { View } from 'react-native';

import type { Offer } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { colors, size } from '@/ui/theme';

import { PencilIcon } from '../../../connect/shared/parts/ConnectIcons';
import { ReceivedPlate } from '../../shared/parts/NegotiatePlates';
import { styles } from './F3bRespond.styles';

type Props = {
  peerName: string;
  peerCall: string;
  offer: Offer;
  previous: Offer | null;
  counterRemaining: number | null | undefined;
  busy: boolean;
  onAgree: () => void;
  onCounter: () => void;
  onReject: () => void;
  onDeny: () => void;
};

export function S1Received({ peerName, peerCall, offer, previous, counterRemaining, busy, onAgree, onCounter, onReject, onDeny }: Props) {
  return (
    <View style={styles.section}>
      <BubbleHeader otter="chin" lead={{ kind: 'person', name: peerName, text: '님이 보냈어요' }} title={offer.round > 1 ? '다시 제안했어요' : '조건을 보냈어요'} />
      <ReceivedPlate role="LENDER" offer={offer} previous={offer.round > 1 ? previous : null} peerCall={peerCall} counterRemaining={counterRemaining} />
      <View style={styles.actions}>
        <Button label="이 조건으로 합의" onPress={onAgree} disabled={busy} />
        <View style={styles.pair}>
          <View style={styles.half}>
            <Button kind="white" label="역제안" icon={<PencilIcon size={size.icon - 4} color={colors.action} />} onPress={onCounter} disabled={busy} />
          </View>
          <View style={styles.half}>
            <Button kind="white" danger label="거절하기" onPress={onReject} disabled={busy} />
          </View>
        </View>
        <Button kind="text" label="모르는 사람이에요" onPress={onDeny} disabled={busy} />
      </View>
    </View>
  );
}

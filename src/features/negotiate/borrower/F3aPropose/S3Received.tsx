// F3a s3 도윤님 역제안 받음, 피그마 1258:3078 구역 3, 빌리는 사람, 주인 진성민
// 보낸 말 타일(없으면 숨김), 바뀐 칸 이전 값 줄 긋기(갚을 기한, 첫 갚는 날. 직전 제안은 API-CTR-17), 회차별 금액, 협상 횟수.
// 「이 조건으로 합의」 → a4 → API-CTR-18, 「✎ 역제안」 → s4(남은 수 0 이면 「역제안을 5번 다 썼어요」), 「거절하기」 → a5 → API-CTR-19 REJECTED,
// 「모르는 사람이에요」 → a9 → API-CTR-19 PEER_DENIED.
// 피그마 「거절하기」는 빨강 채운 버튼인데 공통 Button 에 채운 위험 버튼이 없어 흰 버튼 빨강 글자로 그린다.

import { View } from 'react-native';

import type { Offer } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { colors, size } from '@/ui/theme';

import { PencilIcon } from '../../../connect/shared/parts/ConnectIcons';
import { ReceivedPlate } from '../../shared/parts/NegotiatePlates';
import { styles } from './F3aPropose.styles';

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

export function S3Received({ peerName, peerCall, offer, previous, counterRemaining, busy, onAgree, onCounter, onReject, onDeny }: Props) {
  return (
    <View style={styles.section}>
      <BubbleHeader otter="chin" lead={{ kind: 'person', name: peerName, text: '님이 보냈어요' }} title="역제안이 왔어요" />
      <ReceivedPlate role="BORROWER" offer={offer} previous={previous} peerCall={peerCall} counterRemaining={counterRemaining} />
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

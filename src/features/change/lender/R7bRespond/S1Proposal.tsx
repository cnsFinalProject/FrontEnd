// 7b s1 제안 보기(피그마 1208 프론트 1898:3227, 머리 말풍선 1953:317): 남은 시간, 바뀔 일정, 보낸 말, 수락과 거절. 빌려준 사람 화면, 주인 진성민(4.6.2)

import { View } from 'react-native';

import { useMyName } from '@/api/sign';
import { messageOf } from '@/domain/bundleReceived';
import { answerQuestion } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import type { ReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedHead, ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { Installment } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';

import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { MessageCard } from '../../shared/parts/ChangeParts';
import { styles } from '../../shared/parts/ChangeParts.styles';

type Props = { data: ReceivedData; installments: readonly Installment[] | undefined; disabled: boolean; onAccept: () => void; onReject: () => void; onBack: () => void };

export function S1Proposal({ data, installments, disabled, onAccept, onReject, onBack }: Props) {
  const { change, call, peerName, limits, now, detail } = data;
  const message = messageOf(change);
  return (
    <ReceivedPage step={RECEIVED_STEP.view} onBack={onBack}>
      <ReceivedHead look="phone" lead={{ kind: 'person', name: peerName, text: '님이 보냈어요' }} title={answerQuestion(change)} limits={limits} />
      <ReceivedPlate>
        <Card>
          <CountdownRow deadline={change.expiresAt} now={now} note="답하지 않으면 지금 일정대로예요" />
        </Card>
        <BeforeAfter change={change} installments={installments} paidWord="받았어요" />
        {message ? <MessageCard label={`${call}이 보낸 말`} name={peerName} text={message} /> : null}
      </ReceivedPlate>
      <BundleNote text={`수락하면 새 차용증에 ${peerCall(useMyName(detail.myRole))}이 먼저 서명해요`} />
      <BundleButtons>
        <Button label="수락하기" onPress={onAccept} disabled={disabled} />
        <View style={styles.under}>
          <Button label="거절하기" kind="text" danger onPress={onReject} disabled={disabled} />
        </View>
      </BundleButtons>
    </ReceivedPage>
  );
}

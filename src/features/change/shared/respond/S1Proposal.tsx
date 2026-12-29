// 제안 보기 s1: 7b(1898:3227), 7e(1946:52), 7h(12.16). 남은 시간, 바뀔 일정, 견준 곳, 내가 남긴 거절 이유, 보낸 말, 수락과 거절. 주인 진성민(4.6.2, 4.6.5, 4.6.7)
// 다시 온 제안(요청 2번째부터)이면 지난 안과 견준 칸을 보인다. 지난 안은 이력(API-CTR-33)에서만 알 수 있어, 못 읽으면 다시 불러오는 줄을 둔다.

import { View } from 'react-native';

import { useMyName } from '@/api/sign';
import { messageOf } from '@/domain/bundleReceived';
import { answerQuestion, changedPlaces, comparedPlaces, offerTitle, REASON_LABEL, resentTitle } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import type { ReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { RECEIVED_STEP, ReceivedHead, ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { ChangeRequest, Installment } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { Row } from '@/ui/Row';

import { BeforeAfter } from '../parts/BeforeAfter';
import { MessageCard } from '../parts/ChangeParts';
import { styles } from '../parts/ChangeParts.styles';
import { PlacesCard } from '../parts/PlacesCard';
import { RepayingRow } from '../parts/RepayingRow';
import type { RespondLook } from './RespondChange';

type Props = {
  data: ReceivedData;
  look: RespondLook;
  installments: readonly Installment[] | undefined;
  /** 같은 변경의 바로 앞 요청. 첫 제안이거나 아직 못 읽었으면 null */
  past: ChangeRequest | null;
  pastFailed: boolean;
  onReadPast: () => void;
  paidWord: string;
  /** 거절 이유 시트가 떠 있음(진행바 2칸) */
  answering: boolean;
  /** 결과를 기다리는 갚기가 있음: 수락만 끈다 */
  repaying: boolean;
  disabled: boolean;
  onAccept: () => void;
  onReject: () => void;
  onBack: () => void;
};

export function S1Proposal({ data, look, installments, past, pastFailed, onReadPast, paidWord, answering, repaying, disabled, onAccept, onReject, onBack }: Props) {
  const { change, call, peerName, limits, now, detail } = data;
  const message = messageOf(change);
  const resent = change.requestNo > 1 && look !== 'answer';
  const title = resent ? resentTitle(past, change) : look === 'offer' ? offerTitle(change) : answerQuestion(change);
  const reason = past?.status === 'REJECTED' && past.rejectReasonCode ? REASON_LABEL[past.rejectReasonCode] : null;
  const said = past?.status === 'REJECTED' ? past.rejectMessage?.trim() || null : null;
  return (
    <ReceivedPage step={answering ? RECEIVED_STEP.answer : RECEIVED_STEP.view} onBack={onBack}>
      <ReceivedHead look="phone" lead={{ kind: 'person', name: peerName, text: resent ? '님이 다시 보냈어요' : '님이 보냈어요' }} title={title} limits={limits} />
      <ReceivedPlate>
        {repaying ? <RepayingRow until="수락할" /> : null}
        <Card>
          <CountdownRow deadline={change.expiresAt} now={now} note="답하지 않으면 지금 일정대로예요" />
        </Card>
        <BeforeAfter change={change} installments={installments} paidWord={paidWord} giving={look === 'offer'} past={resent ? past?.after : undefined}>
          {resent && past ? <PlacesCard title="지난 안에서 바뀐 곳" lines={comparedPlaces(past, change)} /> : null}
          {resent && pastFailed ? (
            <Card>
              <Row title="지난 안을 불러오지 못했어요" sub="눌러서 다시 불러와요" right="chevron" onPress={onReadPast} />
            </Card>
          ) : null}
          {!resent && look === 'offer' ? <PlacesCard title="바뀐 곳" lines={changedPlaces(change)} /> : null}
        </BeforeAfter>
        {resent && (reason || said) ? <MessageCard label="내가 남긴 거절 이유" chip={reason} text={said} /> : null}
        {message ? <MessageCard label={`${call}이 보낸 말`} name={peerName} text={message} /> : null}
      </ReceivedPlate>
      <BundleNote text={`수락하면 새 차용증에 ${peerCall(useMyName(detail.myRole))}이 먼저 서명해요`} />
      <BundleButtons>
        <Button label="수락하기" onPress={onAccept} disabled={disabled || repaying} />
        <View style={styles.under}>
          <Button label="거절하기" kind="text" danger onPress={onReject} disabled={disabled} />
        </View>
      </BundleButtons>
    </ReceivedPage>
  );
}

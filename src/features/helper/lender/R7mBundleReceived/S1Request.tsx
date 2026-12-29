// 7m s1 받은 요청(12.16 1971:53): 남은 시간, 묶음 안내, 회차 칸, 바뀐 곳, 합계, 보낸 말, 수락과 거절. 주인 탁유진(18번)
// 끝난 요청(a5, a8)의 뒤 화면도 이 구역이다. 그때와 답 기한이 이 화면에서 지났을 때는 버튼이 꺼진다.
// 다른 분의 이름, 수, 답은 보이지 않는다.

import { View } from 'react-native';

import { useMyName } from '@/api/sign';
import { answerNote, messageOf, requestBubble } from '@/domain/bundleReceived';
import { peerCall } from '@/domain/contractDetail';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { Row } from '@/ui/Row';

import { BundleButtons, BundleNote } from '../../shared/parts/BundleParts';
import type { ReceivedData } from './hooks/useReceivedData';
import { TogetherIcon } from './parts/ReceivedIcons';
import { RECEIVED_STEP, ReceivedHead, ReceivedPage, ReceivedPlate, RequestSchedule, SentMessage } from './parts/ReceivedParts';
import { styles } from '../../shared/parts/PaperSign.styles';

type Props = {
  data: ReceivedData;
  /** 거절 이유 시트가 열려 있음(진행바 「2 답하기」) */
  answering: boolean;
  onAccept: () => void;
  onReject: () => void;
  onBack: () => void;
};

/** useMyName 이 내 정보를 읽기 전에 주는 값 */
const NAME_UNREAD = '나';

export function S1Request({ data, answering, onAccept, onReject, onBack }: Props) {
  const { change, call, peerName } = data;
  const myName = useMyName(data.detail.myRole);
  const message = messageOf(change);
  const locked = data.view !== 'respond' || data.late || data.sending || data.unread;
  return (
    <ReceivedPage step={answering ? RECEIVED_STEP.answer : RECEIVED_STEP.view} onBack={onBack}>
      <ReceivedHead look="phone" lead={{ kind: 'person', name: peerName, text: '님이 보냈어요' }} title={requestBubble(change)} limits={data.limits} />
      <ReceivedPlate>
        <Card>
          <CountdownRow deadline={change.expiresAt} note="답하지 않으면 지금 일정대로예요" expiredTitle="답 기한이 지났어요" now={data.now} />
        </Card>
        <Card>
          <Row
            icon={<TogetherIcon />}
            title="다른 약속과 함께 바뀌어요"
            sub="모두 수락해야 바뀌고, 한 분이라도 거절하거나 기한이 지나면 모두 원래대로예요. 다른 약속 내용은 보이지 않아요."
          />
        </Card>
        <RequestSchedule change={change} withChanges withTotal />
        {message ? <SentMessage name={peerName} call={call} text={message} /> : null}
      </ReceivedPlate>
      <BundleNote text={answerNote(myName === NAME_UNREAD ? null : peerCall(myName), call)} />
      <BundleButtons>
        <Button label="수락하기" onPress={onAccept} disabled={locked} />
        <View style={styles.under}>
          <Button label="거절하기" kind="text" danger onPress={onReject} disabled={locked} />
        </View>
      </BundleButtons>
    </ReceivedPage>
  );
}

// 7p 빌려준 사람이 일정 바꿔 주기: 7f 로 보낸 뒤의 답 기다림(s1, s4), 거절됨, 서명 기다림, 새 차용증 서명(s6, s7), 완료(s2, s5 = 7d). 피그마 1208 프론트 1994:1108(12.16)
// 빌려준 사람 화면, 주인 진성민(4.6.14). 규칙은 7a 의 보낸 뒤(R7aWaiting)와 같아 useSentChange 를 같이 쓰고, 여기서는 빌려준 사람 글과 모양만 정한다.
// 거절은 알림창 없이 같은 화면의 상태 칸으로 보인다(피그마 7p). 보는 사이 하린님이 서명하면 띠로 알리고, 누르면 서명으로 간다.

import { Text, View } from 'react-native';

import { messageOf, signDueTitle } from '@/domain/bundleReceived';
import type { RejectedResult } from '@/domain/changeRequest';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import { BundleButtons, BundleNote } from '@/features/helper/shared/parts/BundleParts';
import { ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { SignNewPaper } from '@/features/helper/lender/R7mBundleReceived/SignNewPaper';
import { PencilIcon } from '@/features/sign/shared/parts/SignIcons';
import type { ChangeRequest, Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { ClockMark } from '@/ui/Marks';
import { NoticeBar } from '@/ui/NoticeBar';
import { Row, RowPill } from '@/ui/Row';
import { colors, size } from '@/ui/theme';

import { useSentChange } from '../../shared/hooks/useSentChange';
import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { ChangeSheet, MessageCard, SEND_STEPS, SEND_TITLE } from '../../shared/parts/ChangeParts';
import { styles as shared } from '../../shared/parts/ChangeParts.styles';
import { R7dChanged } from '../../shared/R7dChanged';
import { styles } from './R7pLenderChange.styles';
import { R7pRejected } from './R7pRejected';
import { SentHead } from './SentHead';

type Props = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청 */
  detail: Contract;
  change: ChangeRequest;
  /** 거절된 안을 고치러 7f 로 */
  onRevise: (result: RejectedResult) => void;
  /** 약속 상세로 */
  onLeave: () => void;
  onBack: () => void;
};

const at = (iso: string | null | undefined): string | null => {
  const time = parseDeadline(iso);
  return time === null ? null : formatDeadline(time);
};

export function R7pLenderChange({ contractId, detail: first, change: opened, onRevise, onLeave, onBack }: Props) {
  const { data, list, sign, myName, myCall, peerSignedAt, bothSigned, myTurn, signing, openSign, result, resultReading, askWithdraw, home, spec } = useSentChange({ contractId, first, opened, onLeave });
  const { change, detail, view, call, peerName } = data;
  const sheet = <ChangeSheet spec={spec} />;

  if (view === 'applied') return <R7dChanged contractId={contractId} detail={detail} change={change} onBack={onBack} />;
  if (result)
    return (
      <>
        <R7pRejected contractId={contractId} detail={detail} list={list.data} result={result} reading={resultReading} onRevise={onRevise} onLeave={onLeave} onBack={onBack} />
        {sheet}
      </>
    );
  if (signing)
    return (
      <>
        <SignNewPaper
          data={data}
          sign={sign}
          onHome={home}
          onBack={onBack}
          look={{
            page: { title: SEND_TITLE, steps: SEND_STEPS, step: 3 },
            peerWait: '서명 전',
            summary: {
              installments: list.data?.installments,
              title: `${call}이 먼저\n서명했어요\n이제 ${myCall} 차례예요`,
              paidWord: '받았어요',
              giving: true,
              note: `${myCall}이 서명하면 바로 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`,
            },
          }}
        />
        {sheet}
      </>
    );

  const accepted = view !== null && data.section !== 'respond';
  const message = messageOf(change);
  const answeredAt = at(change.answeredAt);
  const signDue = signDueTitle(change.signDueAt);
  return (
    <>
      <ReceivedPage title={SEND_TITLE} steps={SEND_STEPS} step={accepted ? 3 : 2} onBack={onBack}>
        {myTurn ? (
          <View style={shared.notice}>
            <NoticeBar text={`${call}이 수락하고 서명했어요`} onPress={openSign} />
          </View>
        ) : null}
        {bothSigned ? (
          <SentHead pose="phone" name={peerName} lead="님도 서명했어요" title="새 일정으로 바꾸고 있어요" />
        ) : myTurn ? (
          <SentHead pose="phone" name={peerName} lead="님이 서명했어요" title={`이제 ${myCall}\n차례예요`} foot={at(peerSignedAt)} />
        ) : accepted ? (
          <SentHead pose="phone" name={peerName} lead="님이 수락했어요" title={`${call} 서명을 기다려요`} foot={answeredAt && `${answeredAt} 수락`} />
        ) : (
          <SentHead pose="phone" name={peerName} lead="님께 보냈어요" title="답을 기다리고 있어요" foot={at(change.createdAt)} />
        )}
        <ReceivedPlate>
          {accepted ? (
            <>
              {signDue && !bothSigned ? (
                <Card>
                  <Row icon={<ClockMark size={size.icon} color={colors.action} />} title={signDue.replace('까지 ', '까지 두 분이 ')} sub="지나면 일정은 그대로예요" />
                </Card>
              ) : null}
              <Card>
                <Row
                  icon={<PencilIcon />}
                  title={`${peerName} 서명`}
                  sub={peerSignedAt ? (at(peerSignedAt) ?? undefined) : myTurn || bothSigned ? '서명했어요' : '먼저 서명해요'}
                  right={peerSignedAt || myTurn || bothSigned ? 'check' : <Text style={styles.turn}>서명 전</Text>}
                />
              </Card>
              <Card>
                <Row
                  icon={<PencilIcon />}
                  title={`${myName} 서명`}
                  sub={bothSigned ? '서명했어요' : '이어서 서명해요'}
                  right={bothSigned ? 'check' : myTurn ? <RowPill label="내 차례" /> : <Text style={[styles.turn, styles.turnNext]}>다음 차례</Text>}
                />
              </Card>
            </>
          ) : (
            <Card>
              <CountdownRow deadline={change.expiresAt} now={data.now} note="답이 없으면 요청이 끝나요" />
            </Card>
          )}
          <BeforeAfter change={change} installments={list.data?.installments} paidWord="받았어요" giving />
          {message && !accepted ? <MessageCard label="보낸 말" text={message} /> : null}
        </ReceivedPlate>
        {accepted ? myTurn || bothSigned ? null : <BundleNote text={`${call}이 서명하면 알려 드려요`} /> : <BundleNote text={`${call}이 수락하기 전까지는 지금 일정대로예요`} />}
        <BundleButtons>
          <Button label="홈으로" onPress={home} />
          {accepted ? null : (
            <View style={shared.under}>
              <Button label="요청 거두기" kind="text" danger onPress={askWithdraw} disabled={view !== 'respond' || data.sending || data.unread} />
            </View>
          )}
        </BundleButtons>
      </ReceivedPage>
      {sheet}
    </>
  );
}

// 7a 보낸 뒤: 답 기다림(s3) → 새 차용증 서명(s4, s4b, s4c). 피그마 1208 프론트 1886:1863, 도착 띠 1886:1869, s4 1889:1878. 빌린 사람 화면, 주인 진성민(4.6.1)
// 읽기, 거두기, 서명 차례, 알림창은 빌려준 사람의 7p 와 같아 useSentChange 를 쓴다.
// 보는 사이 내 차례가 되면 화면을 바꾸지 않고 띠로 알리고, 누르면 서명으로 간다. 처음부터 내 차례면 바로 서명을 연다.
// 끝난 요청: 거절 a3 → 7c, 답 기한 a4, 내가 거둠 → 토스트 뒤 약속 상세, 두 사람 서명이 끝남 → 변경 완료(7d).

import { View } from 'react-native';

import { messageOf } from '@/domain/bundleReceived';
import { rejectedCopy, sentAtText, type RejectedResult } from '@/domain/changeRequest';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { SignNewPaper } from '@/features/helper/lender/R7mBundleReceived/SignNewPaper';
import type { ChangeRequest, Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { NoticeBar } from '@/ui/NoticeBar';

import { useSentChange } from '../../shared/hooks/useSentChange';
import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { CenterHead, ChangeSheet, MessageCard, SEND_STEPS, SEND_TITLE, type DialogSpec } from '../../shared/parts/ChangeParts';
import { styles } from '../../shared/parts/ChangeParts.styles';
import { R7dChanged } from '../../shared/R7dChanged';

/** 가운데 수달 폭(피그마 1886:1863) */
const OTTER_WIDTH = 104;

type Props = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 이 화면이 스스로 다시 읽는다 */
  detail: Contract;
  change: ChangeRequest;
  onRejected: (result: RejectedResult) => void;
  onLeave: () => void;
  onBack: () => void;
};

export function R7aWaiting({ contractId, detail: first, change: opened, onRejected, onLeave, onBack }: Props) {
  const { data, list, sign, myCall, bothSigned, myTurn, signing, openSign, result, resultReading, askWithdraw, home, spec: common } = useSentChange({ contractId, first, opened, onLeave });
  const { change, detail, view, call } = data;
  const spec: DialogSpec | null =
    common ??
    (result && {
      ...rejectedCopy(call, result.reproposeUntil),
      tag: '예외',
      primary: { label: '거절 이유 보기', onPress: () => onRejected(result), busy: resultReading },
      secondary: { label: '닫기', onPress: onLeave },
      onClose: onLeave,
    });
  const sheet = <ChangeSheet spec={spec} />;

  if (view === 'applied') return <R7dChanged contractId={contractId} detail={detail} change={change} onBack={onBack} />;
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
              title: `${call}이 먼저 서명했어요\n이제 ${myCall} 차례예요`,
              paidWord: '냈어요',
              note: `${myCall}이 서명하면 바로 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`,
            },
          }}
        />
        {sheet}
      </>
    );

  const accepted = view !== null && data.section !== 'respond';
  const message = messageOf(change);
  return (
    <>
      <ReceivedPage title={SEND_TITLE} steps={SEND_STEPS} step={2} onBack={onBack}>
        {myTurn ? (
          <View style={styles.notice}>
            <NoticeBar text={`${call}이 수락하고 서명했어요`} onPress={openSign} />
          </View>
        ) : null}
        <CenterHead pose="phone" width={OTTER_WIDTH} title={bothSigned ? '두 사람 서명이 끝났어요' : myTurn ? `${call}이 서명했어요` : accepted ? `${call}이 수락했어요` : `${call} 답을 기다려요`} sub={bothSigned ? '새 일정으로 바꾸고 있어요' : myTurn ? `이제 ${myCall} 차례예요` : accepted ? `${call} 서명이 끝나면 ${myCall} 차례예요` : sentAtText(change.createdAt)} />
        <ReceivedPlate>
          {bothSigned ? null : (
            <Card>
              {accepted ? (
                <CountdownRow deadline={change.signDueAt} now={data.now} note="서명이 끝나지 않으면 지금 일정대로예요" />
              ) : (
                <CountdownRow deadline={change.expiresAt} now={data.now} note="답이 없으면 지금 일정대로예요" />
              )}
            </Card>
          )}
          <BeforeAfter change={change} installments={list.data?.installments} paidWord="냈어요" />
          {message ? <MessageCard label="보낸 말" text={message} /> : null}
        </ReceivedPlate>
        <BundleButtons>
          <Button label="홈으로" onPress={home} />
          {accepted ? null : (
            <View style={styles.under}>
              <Button label="요청 거두기" kind="text" danger onPress={askWithdraw} disabled={view !== 'respond' || data.sending || data.unread} />
            </View>
          )}
        </BundleButtons>
      </ReceivedPage>
      {sheet}
    </>
  );
}

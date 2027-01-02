// F3b 조건 협상, 피그마 1208 프론트 F3b 1258:3497 (긴 화면 1258:29062), 빌려주는 사람(박도윤) 화면, 주인 진성민
// 구역: s1 1차 제안 받음 > s2 역제안 쓰기 > s3 역제안 보냄, 답 기다림 > s4 3차 제안 받음.
// 구역은 서버 상세로 고른다(shared/hooks/negotiateStage.ts): received = s1(1차), s4(3차 이상), s2 는 그 위 화면 안 상태, sent = s3,
// waiting = 하린님 첫 제안 전(F2a s5 와 같은 기다림 글, prep 추천안) 또는 하린님이 거둔 뒤, write = 내가 역제안을 거둔 뒤(F3f s3, 「역제안 다시 쓰기」를 누르면 s2 를 거둔 조건으로).
// 받은 제안에서 남은 역제안이 0 이면 a1 을 한 번 띄우고 「역제안」은 a1 로만 간다(사용자 12.17 결정 1).
// 흐름(띠, 서명으로, 끝남, 실패 알림창)은 shared/hooks/useNegotiateFlow.ts 가 F3a 와 같이 맡는다. 알림창은 F3bRespond.dialogs.tsx.

import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { callName } from '@/domain/people';
import type { Contract } from '@/types';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { F3fWithdrawn } from '../../shared/F3fWithdrawn';
import { counterUsedUp, writeBlockedByCounter } from '../../shared/hooks/negotiateStage';
import { refillTerms } from '../../shared/hooks/offerForm';
import { type RefetchDetail, useNegotiateFlow } from '../../shared/hooks/useNegotiateFlow';
import { useOfferDialog } from '../../shared/hooks/useOfferDialog';
import { CounterLimitNotice } from '../../shared/parts/CounterLimitNotice';
import { WaitingPlate } from '../../shared/parts/NegotiatePlates';
import { UnreadNotice } from '../../shared/parts/UnreadNotice';
import {
  A10AgreeFailed,
  A1CounterUsedUp,
  A2Agree,
  A3Reject,
  A5Disconnect,
  A6Withdraw,
  A8Ended,
  A9Changed,
} from './F3bRespond.dialogs';
import { styles } from './F3bRespond.styles';
import { S1Received } from './S1Received';
import { S2Counter } from './S2Counter';
import { S3CounterSent } from './S3CounterSent';

type Props = {
  contractId: number;
  detail: Contract;
  refetch: RefetchDetail;
  /** 상세를 받은 시각(쿼리 dataUpdatedAt) */
  detailUpdatedAt: number;
  /** 캐시로 들어왔는데 다시 읽기가 실패 */
  entryUnread: boolean;
  /** 들어와서 첫 다시 읽기가 끝날 때까지 바꾸는 동작을 잠금 */
  held: boolean;
  onEnded: () => void;
};

type Dialog = 'usedUp' | 'agree' | 'reject' | 'deny' | 'withdraw';

export function F3bRespond({ contractId, detail, refetch, detailUpdatedAt, entryUnread, held, onEnded }: Props) {
  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const flow = useNegotiateFlow({ contractId, detail, peerCall, onEnded, refetch, detailUpdatedAt, entryUnread, held });
  // 확인 알림창은 연 때의 제안에 묶인다(그사이 제안이 바뀌면 닫힘)
  const { kind: dialog, target, open: setDialog, close } = useOfferDialog<Dialog>(flow.dialogTarget, flow.noticeOpen || held);

  const stage = flow.stage;
  const latest = detail.latestOffer ?? null;
  const remaining = detail.counterRemaining;
  const usedUp = counterUsedUp(remaining);

  // 받은 제안에서 남은 역제안이 0 이면 a1 을 그 제안마다 한 번 연다(그리는 중에, React 「이전 값으로 상태 고치기」)
  const [usedUpShownFor, setUsedUpShownFor] = useState<number | null>(null);
  // 보낸 뒤 「역제안을 더 보낼 수 없어요」가 같은 말을 했으면 그 제안에서는 이어서 또 띄우지 않는다
  const told = flow.problem === 'counterLimit';
  if (flow.shown === 'received' && (usedUp || told) && latest && usedUpShownFor !== latest.offerId) {
    setUsedUpShownFor(latest.offerId);
    if (!told) setDialog('usedUp');
  }

  const onBack = flow.writingCounter ? flow.stopCounter : flow.rewriting ? flow.stopRewrite : flow.arrival ? flow.advance : undefined;

  let footer: ReactNode = undefined;
  if (flow.arrival) {
    const text =
      flow.arrival.kind === 'agreed'
        ? `${peerCall}님이 합의했어요`
        : flow.shown === 'waiting'
          ? `${peerCall}님이 조건을 보냈어요`
          : `${peerCall}님이 다시 제안했어요`;
    footer = <NoticeBar text={text} onPress={flow.advance} progress={flow.arrivalProgress} />;
  }

  const startCounter = () => (usedUp ? setDialog('usedUp') : flow.startCounter());

  let section: ReactNode = null;
  if (flow.shown === 'write' && flow.withdrawn) {
    section = (
      <F3fWithdrawn
        peerName={peerName}
        peerCall={peerCall}
        counter={stage.kind === 'section' && stage.counter}
        counterRemaining={remaining}
        busy={flow.busy}
        onRewrite={flow.startRewrite}
        onHome={flow.goHome}
      />
    );
  } else if (flow.shown === 'received' && latest) {
    section = flow.writingCounter ? (
      <S2Counter
        key={`counter-${latest.offerId}`}
        peerName={peerName}
        peerCall={peerCall}
        flow={flow}
        initial={latest.terms}
        compareTo={latest.terms}
        counterRemaining={remaining}
        onBack={flow.stopCounter}
        onUsedUp={() => setDialog('usedUp')}
      />
    ) : (
      <S1Received
        peerName={peerName}
        peerCall={peerCall}
        offer={latest}
        previous={flow.previous}
        counterRemaining={remaining}
        busy={flow.busy}
        onAgree={() => setDialog('agree')}
        onCounter={startCounter}
        onReject={() => setDialog('reject')}
        onDeny={() => setDialog('deny')}
      />
    );
  } else if ((flow.shown === 'sent' || flow.shown === 'agreed') && flow.sent) {
    section = (
      <S3CounterSent
        peerName={peerName}
        offer={flow.sent.offer}
        previous={flow.sentPrevious}
        now={flow.now}
        turnExpiresAt={flow.shown === 'agreed' ? null : flow.sent.turnExpiresAt}
        counterRemaining={flow.sent.counterRemaining}
        onHome={flow.goHome}
        onWithdraw={() => setDialog('withdraw')}
        busy={flow.busy || flow.arrival !== null}
      />
    );
  } else if (flow.shown === 'write') {
    // 내 역제안을 거둔 뒤나 합의를 푼 뒤: 그 조건으로 다시 쓰기(key 로 새로 시작)
    const initial = refillTerms(latest, 'LENDER');
    section = (
      <S2Counter
        key={`write-${latest?.offerId ?? 0}`}
        peerName={peerName}
        peerCall={peerCall}
        flow={flow}
        initial={initial}
        compareTo={null}
        counterRemaining={remaining}
        onUsedUp={() => setDialog('usedUp')}
        usedUpBlocked={writeBlockedByCounter(stage, remaining)}
      />
    );
  } else if (flow.shown === 'waiting') {
    section = (
      <WaitingPlate
        peerName={peerName}
        peerCall={peerCall}
        peerWithdrew={stage.kind === 'section' && stage.peerWithdrew}
        counterRemaining={remaining}
        onHome={flow.goHome}
      />
    );
  }

  return (
    <Page title="조건 협상" progress={<StepProgress steps={CONNECT_STEPS} current={1} />} onBack={onBack} footer={footer}>
      <View style={styles.body}>{section}</View>

      <A1CounterUsedUp
        visible={dialog === 'usedUp' && flow.shown === 'received'}
        onAgree={() => setDialog('agree')}
        onReject={() => setDialog('reject')}
        onClose={close}
      />
      <A2Agree visible={dialog === 'agree' && flow.shown === 'received'} busy={flow.agreeing} onAgree={() => target && flow.agreeOffer(target, close)} onClose={close} />
      <A3Reject
        visible={dialog === 'reject' && flow.shown === 'received'}
        canRewrite={!usedUp}
        busy={flow.ending}
        onRewrite={() => {
          close();
          startCounter();
        }}
        onReject={() => flow.reject(close)}
        onClose={close}
      />
      <A5Disconnect visible={dialog === 'deny' && flow.shown === 'received'} busy={flow.ending} onDisconnect={() => flow.denyPeer(close)} onClose={close} />
      <A6Withdraw
        visible={dialog === 'withdraw' && flow.shown === 'sent'}
        peerCall={peerCall}
        busy={flow.withdrawing}
        onWithdraw={() => flow.withdrawOffer(close)}
        onClose={close}
      />
      <A9Changed visible={flow.problem === 'conflict'} peerCall={peerCall} busy={flow.reloading} failed={flow.reloadFailed} onReload={flow.reload} onHome={flow.goHome} />
      <UnreadNotice visible={flow.unreadNotice} busy={flow.reloading} onReload={flow.reload} onHome={flow.goHome} />
      <A10AgreeFailed visible={flow.problem === 'unavailable'} busy={flow.agreeing} onRetry={flow.retryAgree} onClose={flow.closeProblem} />
      <CounterLimitNotice visible={flow.problem === 'counterLimit'} busy={flow.reloading} failed={flow.reloadFailed} onReload={flow.reload} onHome={flow.goHome} />
      <A8Ended visible={flow.endedNotice} onShow={flow.showEnded} onHome={flow.goHome} />
    </Page>
  );
}

// F3a 조건 협상, 피그마 1208 프론트 F3a 1258:3078 (긴 화면 1258:26940), 빌리는 사람(이하린) 화면, 주인 진성민
// 구역: s1 조건 쓰기 > s2 제안 보냄, 답 기다림 > s3 도윤님 역제안 받음 > s4 고쳐서 다시 보내기 > s5 역제안 보냄, 답 기다림.
// 구역은 서버 상세로 고른다(shared/hooks/negotiateStage.ts): write = s1(내가 거둔 뒤면 먼저 F3f s3), sent = s2(1차), s5(역제안), received = s3, s4 는 s3 위 화면 안 상태.
// 상대가 거둬 기다리는 중(waiting)은 피그마에 없어 기다림 판(F3b 첫 제안 전과 같은 틀) + 토스트.
// 흐름(띠, 서명으로, 끝남, 실패 알림창)은 shared/hooks/useNegotiateFlow.ts 가 F3b 와 같이 맡는다. 알림창은 F3aPropose.dialogs.tsx.

import type { ReactNode } from 'react';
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
  A3Withdraw,
  A4Agree,
  A5Reject,
  A6Changed,
  A7AgreeFailed,
  A8Ended,
  A9Disconnect,
  CounterUsedUp,
} from './F3aPropose.dialogs';
import { styles } from './F3aPropose.styles';
import { S1Write } from './S1Write';
import { S2Sent } from './S2Sent';
import { S3Received } from './S3Received';
import { S4Counter } from './S4Counter';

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

type Dialog = 'withdraw' | 'agree' | 'reject' | 'deny' | 'usedUp';

export function F3aPropose({ contractId, detail, refetch, detailUpdatedAt, entryUnread, held, onEnded }: Props) {
  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const flow = useNegotiateFlow({ contractId, detail, peerCall, onEnded, refetch, detailUpdatedAt, entryUnread, held });
  // 확인 알림창은 연 때의 제안에 묶인다(그사이 제안이 바뀌면 닫힘)
  const { kind: dialog, target, open: setDialog, close } = useOfferDialog<Dialog>(flow.dialogTarget, flow.noticeOpen || held);

  const stage = flow.stage;
  const latest = detail.latestOffer ?? null;
  const remaining = detail.counterRemaining;
  const counter = stage.kind === 'section' && stage.counter;
  const usedUp = counterUsedUp(remaining);

  const onBack = flow.writingCounter ? flow.stopCounter : flow.rewriting ? flow.stopRewrite : flow.arrival ? flow.advance : undefined;

  let footer: ReactNode = undefined;
  if (flow.arrival) {
    const text = flow.arrival.kind === 'agreed' ? `${peerCall}님이 합의했어요` : `${peerCall}님이 역제안을 보냈어요`;
    footer = <NoticeBar text={text} onPress={flow.advance} progress={flow.arrivalProgress} />;
  }

  const startCounter = () => (usedUp ? setDialog('usedUp') : flow.startCounter());

  let section: ReactNode = null;
  if (flow.shown === 'write' && flow.withdrawn) {
    section = (
      <F3fWithdrawn
        peerName={peerName}
        peerCall={peerCall}
        counter={counter}
        counterRemaining={remaining}
        busy={flow.busy}
        onRewrite={flow.startRewrite}
        onHome={flow.goHome}
      />
    );
  } else if (flow.shown === 'write') {
    // 내가 거둔 제안이나 풀린 합의안이면 그 조건으로 채운다(key 로 새로 시작)
    const initial = refillTerms(latest, 'BORROWER');
    section = (
      <S1Write
        key={`write-${latest?.offerId ?? 0}`}
        peerName={peerName}
        peerCall={peerCall}
        flow={flow}
        initial={initial}
        counter={counter}
        counterRemaining={remaining}
        onUsedUp={() => setDialog('usedUp')}
        usedUpBlocked={writeBlockedByCounter(stage, remaining)}
      />
    );
  } else if ((flow.shown === 'sent' || flow.shown === 'agreed') && flow.sent) {
    section = (
      <S2Sent
        peerName={peerName}
        offer={flow.sent.offer}
        now={flow.now}
        turnExpiresAt={flow.shown === 'agreed' ? null : flow.sent.turnExpiresAt}
        counterRemaining={flow.sent.counterRemaining}
        onHome={flow.goHome}
        onWithdraw={() => setDialog('withdraw')}
        busy={flow.busy || flow.arrival !== null}
      />
    );
  } else if (flow.shown === 'received' && latest) {
    section = flow.writingCounter ? (
      <S4Counter
        key={`counter-${latest.offerId}`}
        peerName={peerName}
        peerCall={peerCall}
        flow={flow}
        base={latest.terms}
        counterRemaining={remaining}
        onUsedUp={() => setDialog('usedUp')}
      />
    ) : (
      <S3Received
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

      <A3Withdraw
        visible={dialog === 'withdraw' && flow.shown === 'sent'}
        counter={(flow.sent?.offer.round ?? 1) > 1}
        peerCall={peerCall}
        busy={flow.withdrawing}
        onWithdraw={() => flow.withdrawOffer(close)}
        onClose={close}
      />
      {latest ? (
        <A4Agree
          visible={dialog === 'agree' && flow.shown === 'received'}
          offer={latest}
          busy={flow.agreeing}
          onAgree={() => target && flow.agreeOffer(target, close)}
          onClose={close}
        />
      ) : null}
      <A5Reject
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
      <A9Disconnect visible={dialog === 'deny' && flow.shown === 'received'} busy={flow.ending} onDisconnect={() => flow.denyPeer(close)} onClose={close} />
      <CounterUsedUp
        visible={dialog === 'usedUp' && flow.shown === 'received'}
        onAgree={() => setDialog('agree')}
        onReject={() => setDialog('reject')}
        onClose={close}
      />
      <A6Changed visible={flow.problem === 'conflict'} busy={flow.reloading} failed={flow.reloadFailed} onReload={flow.reload} onHome={flow.goHome} />
      <UnreadNotice visible={flow.unreadNotice} busy={flow.reloading} onReload={flow.reload} onHome={flow.goHome} />
      <A7AgreeFailed
        visible={flow.problem === 'unavailable'}
        busy={flow.agreeing}
        onRetry={flow.retryAgree}
        onClose={flow.closeProblem}
      />
      <CounterLimitNotice visible={flow.problem === 'counterLimit'} busy={flow.reloading} failed={flow.reloadFailed} onReload={flow.reload} onHome={flow.goHome} />
      <A8Ended visible={flow.endedNotice} onShow={flow.showEnded} onHome={flow.goHome} />
    </Page>
  );
}

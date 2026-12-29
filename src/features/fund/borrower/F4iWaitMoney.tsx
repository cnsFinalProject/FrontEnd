// F4i 돈 받기, 송금 기다림, 피그마 「1208 프론트」 F4i 1258:5285(12.15 A안, 머리 말풍선 12.16), 빌리는 사람(이하린), 주인 진성민(4.4.7)
// 기능: F-TR-03, F-CTR-21, F-CTR-22, F-CTR-23. API: API-CTR-02, API-CTR-24~27.
// s1 보낼 차례 / 보내는 중(DISBURSING) / 취소 요청 받음, s2 내 취소 요청의 답 기다림, s3 차용증, a1~a6, a9. FundRoute 가 5초마다 약속을 다시 읽는다.
// 돈이 도착했는지, 취소됐는지는 서버의 약속 상태로만 안다. 보는 도중 도착하면 F4j, 취소되면 a9. 보내던 돈이 되돌아온 것은 알리지 않는다(F-NTF-08-6, MISSING.md).
// 알림창은 이 화면이 보일 때만 띄운다. 차용증 보기(F4n)도 같은 약속을 읽어, 가려진 채 바뀌면 그 위로 뜰 수 있다.
// 이동: 「홈에서 기다리기」, 앱바 뒤로 → 홈. s3 앱바 뒤로 → s1. 「원문 보기」 → /contract/[id]/sign/document(F4n). a6 → /contract/[id](F5c).

import { useQueryClient } from '@tanstack/react-query';
import { Stack, useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { contractKeys } from '@/api/contract';
import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { Contract } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CrossMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { UnreadNotice } from '../../negotiate/shared/parts/UnreadNotice';
import { DocumentIcon } from '../../sign/shared/parts/SignIcons';
import { AgreeCancel, CancelReceived } from '../shared/CancelAnswer.dialogs';
import { fundStage } from '../shared/hooks/fundStage';
import { DeadlineRow, FundProgress, InIcon, RECEIVE_TITLE, RouteCard } from '../shared/parts/FundTiles';
import { AskCancel, CancelRejected, CancelTooLate, ContractCancelled, WithdrawCancel } from './F4iWaitMoney.dialogs';
import { styles } from './F4iWaitMoney.styles';
import { F4jMoneyReceived } from './F4jMoneyReceived';
import { useWaitCancel } from './hooks/useWaitCancel';
import { WaitPaper } from './parts/WaitPaper';

type Props = {
  contractId: number;
  detail: Contract;
  /** 상세를 받은 시각 */
  updatedAt: number;
  reloading: boolean;
  /** 마지막 다시 읽기가 실패해 화면이 옛것일 수 있음 */
  stale: boolean;
  onReload: () => void;
  onHome: () => void;
};

export function F4iWaitMoney({ contractId, detail, updatedAt, reloading, stale, onReload, onHome }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const go = useNavigateOnce();
  const focused = useIsFocused();
  const stage = fundStage(detail);
  const cancel = useWaitCancel({ contractId, detail, stage, updatedAt });
  const peerCall = `${callName(detail.peer?.name ?? '상대')}님`;
  const amount = detail.latestOffer?.terms.amount;
  const money = amount === undefined ? '돈' : moneyText(amount);
  /** 좁은 화면에서 「30만 / 원을」로 끊기지 않게 */
  const moneyWord = money.replaceAll(' ', '\u{a0}');
  const requestId = detail.pendingCancel?.requestId;

  const [paper, setPaper] = useState(false);
  const [dialog, setDialog] = useState<'ask' | 'withdraw' | 'agree' | null>(null);
  /** a3 을 닫아 둔 요청 번호. 새 요청이 오면 다시 뜬다 */
  const [closedRequest, setClosedRequest] = useState<number | null>(null);
  // 단계나 요청이 바뀌면 열어 둔 알림창과 차용증(s3)을 닫는다. 새 요청이 a3 없이 a4 로 뜨지 않게
  const place = `${stage}:${requestId ?? ''}`;
  const [lastPlace, setLastPlace] = useState(place);
  if (lastPlace !== place) {
    setLastPlace(place);
    setDialog(null);
    setPaper(false);
  }

  // 도착하거나 취소되면 홈 목록과 합계도 새로 읽게 한다
  const over = stage === 'sent' || stage === 'cancelled';
  useEffect(() => {
    if (over) void queryClient.invalidateQueries({ queryKey: contractKeys.all });
  }, [over, queryClient]);

  const params = { id: String(contractId) };
  const goHome = () => go(onHome);
  const toDetail = () => go(() => router.replace({ pathname: '/contract/[id]', params }));
  const toDocument = () => go(() => router.push({ pathname: '/contract/[id]/sign/document', params }));
  const closeDialog = () => setDialog(null);

  // 차용증(s3)이 끈 iOS 밀어서 뒤로를 되돌린다. Stack.Screen 은 사라질 때 옵션을 되돌리지 않는다
  const swipeOn = <Stack.Screen options={{ gestureEnabled: true }} />;
  if (stage === 'sent') {
    return (
      <>
        {swipeOn}
        <F4jMoneyReceived contractId={contractId} money={money} peerCall={peerCall} onPromise={toDetail} onDocument={toDocument} onHome={goHome}>
          <CancelTooLate visible={focused && cancel.tooLate !== null} rejected={cancel.tooLate === 'rejected'} peerCall={peerCall} money={money} onSchedule={toDetail} onClose={cancel.clearNotice} />
        </F4jMoneyReceived>
      </>
    );
  }
  if (paper) return <WaitPaper detail={detail} money={money} peerCall={peerCall} onDocument={toDocument} onBack={() => setPaper(false)} />;

  const cancelled = stage === 'cancelled';
  const off = cancel.sending || cancel.unread;
  const wait = (kind?: 'white') => <Button kind={kind} label="홈에서 기다리기" onPress={goHome} />;
  const deadline = (
    <DeadlineRow
      deadline={detail.disburseDueAt}
      unknown="24시간 안에 보내요"
      sub={`${peerCall}이 안 보내면 자동으로 취소돼요`}
      lateSub="약속이 취소됐는지 확인하고 있어요"
    />
  );
  const route = <RouteCard from={`${peerCall} 주계좌`} to="내 주계좌" label="받을 돈" money={money} />;
  const crossIcon = <CrossMark size={size.icon} color={colors.danger} />;
  let title: string;
  let plate: ReactNode;
  let actions: ReactNode;
  if (cancelled) {
    title = '약속이\n취소됐어요';
    plate = (
      <Card>
        <Row icon={crossIcon} title="약속 취소됨" sub="차용증과 기록은 남아요" />
      </Card>
    );
    actions = <Button label="홈으로" onPress={goHome} />;
  } else if (stage === 'sending') {
    title = `${peerCall}이 ${moneyWord}을\n보내고 있어요`;
    plate = (
      <>
        {route}
        <Card>
          <Row icon={<InIcon />} title="보내는 중이에요" sub="들어오면 바로 알려 드려요" right="wait" />
        </Card>
      </>
    );
    actions = (
      <>
        {wait()}
        <Text style={styles.why}>보내는 중에는 취소 요청을 할 수 없어요</Text>
      </>
    );
  } else if (stage === 'cancelReceived') {
    title = '취소 요청에\n답해 주세요';
    plate = (
      <>
        <Card>
          <Row icon={crossIcon} title={`${peerCall}의 취소 요청`} sub="동의하면 약속이 취소돼요" />
        </Card>
        {deadline}
      </>
    );
    actions = (
      <>
        <Button label="취소 요청에 답하기" onPress={() => setClosedRequest(null)} disabled={off} />
        {wait('white')}
      </>
    );
  } else if (stage === 'cancelAsked') {
    title = '취소 요청에 답을\n기다리고 있어요';
    plate = (
      <>
        <Card>
          <Row icon={crossIcon} title="취소 요청을 보냈어요" sub={`${peerCall} 답을 기다리는 중`} right="wait" />
        </Card>
        {deadline}
      </>
    );
    actions = (
      <>
        {wait()}
        <Button kind="text" label="취소 요청 거두기" onPress={() => setDialog('withdraw')} disabled={off} />
      </>
    );
  } else {
    title = `${peerCall}이 ${moneyWord}을\n보낼 차례예요`;
    plate = (
      <>
        {route}
        {deadline}
        <Card>
          <Row icon={<DocumentIcon />} title="차용증" sub="송금 전에는 보기만 돼요" right="chevron" onPress={() => setPaper(true)} />
        </Card>
      </>
    );
    actions = (
      <>
        {wait()}
        <Button kind="text" danger label="취소 요청하기" onPress={() => setDialog('ask')} disabled={off} />
      </>
    );
  }

  const quiet = focused && !cancel.unread;
  const received = quiet && stage === 'cancelReceived' && !cancel.rejected;
  const act = (kind: 'accept' | 'reject' | 'withdraw') => () => {
    if (requestId !== undefined) cancel.act({ kind, requestId }, closeDialog);
  };
  return (
    <>
      {swipeOn}
      <Page title={RECEIVE_TITLE} progress={<FundProgress />} onBack={goHome}>
        <View style={styles.bubble}>
          <BubbleHeader otter="peek" title={title} />
        </View>
        <View style={styles.plate}>
          <StepCard>{plate}</StepCard>
        </View>
        {stale && !cancelled && !cancel.unread ? (
          <View style={styles.stale}>
            <Text style={styles.why}>최신 내용을 불러오지 못했어요</Text>
            <Button kind="text" label="다시 불러오기" onPress={onReload} />
          </View>
        ) : null}
        <View style={styles.actions}>{actions}</View>
      </Page>
      <AskCancel visible={quiet && stage === 'ready' && dialog === 'ask'} peerCall={peerCall} busy={cancel.sending} onSend={() => cancel.act({ kind: 'request' }, closeDialog)} onClose={closeDialog} />
      <WithdrawCancel visible={quiet && stage === 'cancelAsked' && dialog === 'withdraw'} peerCall={peerCall} busy={cancel.sending} onWithdraw={act('withdraw')} onClose={closeDialog} />
      <CancelReceived
        visible={received && dialog !== 'agree' && closedRequest !== requestId}
        peerCall={peerCall}
        busy={cancel.sending}
        onReject={act('reject')}
        onAgree={() => setDialog('agree')}
        onClose={() => setClosedRequest(requestId ?? null)}
      />
      <AgreeCancel visible={received && dialog === 'agree'} busy={cancel.sending} onAgree={act('accept')} onClose={closeDialog} />
      <CancelRejected visible={quiet && cancel.rejected} peerCall={peerCall} onClose={cancel.clearNotice} />
      <ContractCancelled visible={focused && cancelled} reason={detail.endReason ?? null} onHome={goHome} />
      <UnreadNotice visible={focused && cancel.unread && !cancelled} busy={reloading} onReload={onReload} onHome={goHome} />
    </>
  );
}

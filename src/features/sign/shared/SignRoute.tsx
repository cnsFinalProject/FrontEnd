// 서명 주소 /contract/[id]/sign 의 화면 고르기, 주인 진성민
// 계약 상세(API-CTR-02)를 읽어 고른다. 빌리는 사람은 안전 확인부터 상대 서명 기다림까지 F4h 하나이고, 보는 도중 두 사람 서명이 끝나면
// (s6 에서 기다리던 중이면 「도윤님이 서명했어요」 띠를 3초 보인 뒤) 돈 기다림 /contract/[id]/fund(F4i)로 보내고
// 「차용증을 만들었어요」와 문서번호를 토스트로 알린다(F-CTR-19, concludedToFund).
// 빌려주는 사람은 안전 확인 전이면 F4a, 통과했으면 F4c 원문 읽고 서명, 내 서명 뒤면 상대 서명 기다림,
// 보는 도중 두 사람 서명이 끝나면 체결 화면(concludedHere). 이 둘은 대면 계약(QR)이 F4c s3, s4(F4cSigned), 비대면 계약(초대)이 F4e s1, s2(F4eSignProgress).
// 내가 안전 확인에서 멈췄으면 빌려주는 사람은 F4b, 빌리는 사람은 F4m(본문은 같은 SafetyStopBody).
// 멈춘 약속을 알림함에서 열었으면(?from=inbox) 멈춤 화면의 앱바 뒤로와 안드로이드 뒤로만 알림함이다. 이 주소에서 안전 확인을 하다 멈췄으면 홈.
// 끝났거나 합의가 풀렸으면 협상 주소로, 두 사람 서명 뒤에 주소를 새로 열면 약속 상세로 보낸다(hooks/signStage.ts).
// 합의가 풀린 것이 상대 때문일 때만 「하린님이 합의를 풀었어요」 토스트를 띄운다. 이 기기에서 보던 합의안에 F4c a3 을 보냈으면 말없이 협상 화면으로.
// 누가 풀었는지는 차례로 가리지 않는다. 상대가 풀고 곧바로 제안까지 보내면 차례가 다시 나에게 오기 때문이다.
// 보는 도중 합의안(latestOffer)이 다른 것으로 바뀌면 답과 알림창을 지우고 새 조건으로 처음부터 그리며 「그사이 내용이 바뀌었어요」를 띄운다.
// 안전 확인, 다시 협상, 서명 전 화면은 합의안을 모르면(latestOffer 없음) 무엇에 답하는지 보일 수 없어 「불러오지 못했어요」로 둔다.
// 서명 단계 동안 5초마다 다시 읽는다. 두 사람이 각자 진행해서 내가 답하는 중에도 상대가 그만둘 수 있다.
// 캐시에 남은 상세가 무효화된 값이면 새로 읽기 전에는 그리거나 넘기지 않는다(useEntryGate. 요청 전 상세로 두 주소를 오가지 않게).

import { useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { useContract } from '@/api/contract';
import { useReopenSent, useSignSending, useSignUnread, useStoppedResult } from '@/api/sign';
import { callName } from '@/domain/people';
import { type InboxFrom, useInboxBack } from '@/lib/useInboxBack';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { errorCode } from '../../connect/shared/connectErrors';
import { CONNECT_STEPS } from '../../connect/shared/connectSteps';
import { useEntryGate } from '../../connect/shared/useEntryGate';
import { F4hSafetyToSign } from '../borrower/F4hSafetyToSign/F4hSafetyToSign';
import { F4mSafetyStop } from '../borrower/F4mSafetyStop';
import { F4aSafetyCheck } from '../lender/F4aSafetyCheck';
import { F4bSafetyStop } from '../lender/F4bSafetyStop';
import { F4cReadAndSign } from '../lender/F4cReadAndSign/F4cReadAndSign';
import { F4cSigned } from '../lender/F4cReadAndSign/F4cSigned';
import { F4eSignProgress } from '../lender/F4eSignProgress';
import { toastNewOffer, toastReopened } from './hooks/newOfferToast';
import { concludedHere, concludedToFund, isLiveSignStage, type LiveSignStage, signRedirect, signRefetchInterval, signStage } from './hooks/signStage';
import { PeerEnded } from './parts/PeerEnded';
import type { SignScreenProps } from './signScreen';
import { styles } from './SignRoute.styles';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

const SIGN_TITLE = '서명 전 안전 확인';

const REDIRECT_PATH = { negotiate: '/contract/[id]/negotiate', contract: '/contract/[id]', fund: '/contract/[id]/fund' } as const;

type Props = {
  contractId: number | undefined;
  /** 알림함에서 열었으면 inbox. 멈춤 화면(F4b, F4m)의 뒤로만 바뀐다 */
  from?: InboxFrom;
};

export function SignRoute({ contractId, from }: Props) {
  const router = useRouter();
  const go = useNavigateOnce();
  const focused = useIsFocused();
  const id = contractId ?? 0;
  const contract = useContract(contractId, {
    refetchInterval: (query) => {
      const code = errorCode(query.state.error);
      if (!focused || (code && NOT_FOUND.has(code))) return false;
      return signRefetchInterval(query.state.data);
    },
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다(NegotiateRoute 와 같음)
    networkMode: 'always',
  });
  const gate = useEntryGate(contractId, contract);
  const sending = useSignSending(id);
  const unread = useSignUnread(id, contract.dataUpdatedAt);
  const stoppedResult = useStoppedResult(id);
  const reopenSent = useReopenSent(id);
  const detail = contract.data;
  const loadCode = errorCode(contract.error);
  const missing = contractId === undefined || (loadCode !== undefined && NOT_FOUND.has(loadCode));
  // STOPPED 응답을 받았으면 상세를 다시 읽지 못해도 멈춤 화면을 보인다. 멈춘 협상은 되돌아오지 않는다
  const stage = stoppedResult ? 'stopped' : detail && gate === 'open' ? signStage(detail) : null;

  // 마지막으로 보던 서명 단계 화면. 보는 도중 상대가 끝내면 그 화면을 그대로 둔 채 알림창부터 띄운다(통과한 뒤에 질문을 다시 그리지 않게)
  const [seen, setSeen] = useState<LiveSignStage | null>(null);
  if (stage && isLiveSignStage(stage) && stage !== seen && !missing) setSeen(stage);
  const watching = seen !== null;
  // 마지막으로 보던 서명 단계의 합의안. 풀린 뒤의 상세는 새 제안을 가리킬 수 있어, 보던 동안의 번호를 따로 둔다
  const [seenOffer, setSeenOffer] = useState<number | null>(null);
  const liveOffer = stage && isLiveSignStage(stage) && !missing ? (detail?.latestOffer?.offerId ?? null) : null;
  if (liveOffer !== null && liveOffer !== seenOffer) setSeenOffer(liveOffer);
  // 서명 단계를 보는 도중 합의안이 바뀜. 아래 key 가 답과 알림창을 지우므로 왜 처음부터인지 알린다.
  // 요청 중이면 끝난 뒤에 알린다. 그 요청(멈추기, 약속 취소)이 되지 않았다는 안내가 먼저다(hooks/newOfferToast.ts)
  const shownOffer = useRef<number | null>(null);
  useEffect(() => {
    if (!focused || sending || liveOffer === null) return;
    if (shownOffer.current !== null && shownOffer.current !== liveOffer) toastNewOffer();
    shownOffer.current = liveOffer;
  }, [focused, sending, liveOffer]);

  const endedByMe = detail?.endedByRole != null && detail.endedByRole === detail.myRole;
  // 서명 단계를 보는 도중 두 사람 서명이 끝남(내가 둘째로 서명했거나 기다리는 동안 상대가 서명). 체결 화면이 있는 빌려주는 사람(F4c s4, F4e s2)만 그리고, 빌리는 사람은 돈 기다림으로
  const concluded = concludedHere(detail);
  const redirect = stage && !missing ? signRedirect(stage, { watching, endedByMe, concluded, toFund: concludedToFund(detail) }) : null;
  const peerName = detail?.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  // 보던 합의안에 이 기기가 다시 협상(API-CTR-21)을 보냈으면 내가 푼 것, 아니면 상대가 푼 것
  const reopenedByMe = seenOffer !== null && reopenSent === seenOffer;
  const reopened = watching && stage === 'negotiating' && !reopenedByMe;
  // 기다리던 중(F4h s6) 상대가 서명했으면 띠를 다 보일 때까지 넘기지 않는다. 내가 둘째로 서명했으면 바로 넘긴다
  const [arrivalShown, setArrivalShown] = useState(false);
  const arriving = redirect === 'fund' && seen === 'waitPeer' && !arrivalShown;
  const endArrival = useCallback(() => setArrivalShown(true), []);
  const contractNo = detail?.contractNo ?? undefined;
  useEffect(() => {
    if (!focused || !redirect || arriving || contractId === undefined || (reopened && sending)) return;
    if (reopened) toastReopened(peerCall);
    if (redirect === 'fund') toast('차용증을 만들었어요', { sub: contractNo && `문서번호 ${contractNo}` });
    router.replace({ pathname: REDIRECT_PATH[redirect], params: { id: String(contractId) } });
  }, [focused, redirect, arriving, reopened, sending, peerCall, contractNo, contractId, router]);

  const goHome = () => router.dismissTo('/(tabs)/home');
  const stoppedFromInbox = stage === 'stopped' && !missing && !watching && from === 'inbox';
  const toInbox = useInboxBack(stoppedFromInbox, go);
  const progress = <StepProgress steps={CONNECT_STEPS} current={2} />;

  if (missing) {
    return (
      <Page title={SIGN_TITLE} progress={progress} onBack={goHome}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="홈으로" onPress={goHome} />
        </View>
      </Page>
    );
  }
  if (stage === 'stopped') {
    const Stop = detail?.myRole === 'BORROWER' ? F4mSafetyStop : F4bSafetyStop;
    return <Stop peerCall={peerCall} helpLines={stoppedResult?.helpLines} onHome={goHome} onBack={stoppedFromInbox ? toInbox : goHome} />;
  }
  const noOffer = (stage === 'safety' || stage === 'sign') && !detail?.latestOffer;
  if (!detail || !stage || noOffer || (redirect && !arriving)) {
    const failed = !redirect && (noOffer || (detail ? gate === 'failed' : contract.isError));
    // 앞 화면이 있으면 그리로(Page 기본값), 주소로 바로 열어 없으면 홈으로. 그러지 않으면 계속 읽지 못할 때 나갈 길이 없다
    return (
      <Page title={SIGN_TITLE} progress={progress} onBack={router.canGoBack() ? undefined : goHome}>
        <View style={styles.message}>
          {failed ? (
            <>
              <Text style={styles.messageTitle}>불러오지 못했어요</Text>
              <Button label="다시 불러오기" onPress={() => void contract.refetch()} busy={contract.isFetching} />
            </>
          ) : (
            <Text style={styles.messageText}>불러오는 중이에요</Text>
          )}
        </View>
      </Page>
    );
  }
  const ended = stage === 'ended';
  const shown = ended || arriving ? seen : stage;
  const props: SignScreenProps = {
    contractId: id,
    detail,
    sending,
    unread,
    ended,
    reloading: contract.isFetching,
    onReload: () => void contract.refetch(),
    onHome: goHome,
  };
  // 다시 합의해 원문이 바뀌면 답, 펼친 원문, 알림창을 처음부터
  const offerKey = detail.latestOffer?.offerId ?? 0;
  let screen: ReactNode;
  if (detail.myRole === 'BORROWER') screen = <F4hSafetyToSign key={offerKey} {...props} stage={shown === 'sign' || shown === 'waitPeer' ? shown : 'safety'} onArrived={arriving ? endArrival : undefined} />;
  else if (shown === 'sign') screen = <F4cReadAndSign key={offerKey} {...props} />;
  else if (shown === 'waitPeer' || shown === 'after') {
    const Signed = detail.method === 'QR' ? F4cSigned : F4eSignProgress;
    screen = <Signed key={offerKey} {...props} phase={shown === 'after' ? 'done' : 'wait'} />;
  } else screen = <F4aSafetyCheck key={offerKey} {...props} />;
  return (
    <>
      {screen}
      <PeerEnded
        visible={ended}
        onShow={() => go(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id: String(id) } }))}
        onHome={goHome}
      />
    </>
  );
}

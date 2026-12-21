// 서명 주소 /contract/[id]/sign 의 화면 고르기, 주인 진성민
// 계약 상세(API-CTR-02)를 읽어: 안전 확인 전이면 F4a(빌려주는 사람), 내가 안전 확인에서 멈췄으면 F4b, 그 밖(F4c, F4e, F4h, F4m)은 아직 자리 표시.
// 끝났거나 합의가 풀렸으면 협상 주소로, 두 사람 서명 뒤면 약속 상세로 보낸다(hooks/signStage.ts).
// 서명 단계 동안 5초마다 다시 읽는다. 두 사람이 각자 진행해서 내가 답하는 중에도 상대가 그만둘 수 있다.
// 캐시에 남은 상세가 무효화된 값이면 새로 읽기 전에는 그리거나 넘기지 않는다(useEntryGate. 요청 전 상세로 두 주소를 오가지 않게).

import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useContract } from '@/api/contract';
import { useSignSending, useSignUnread, useStoppedResult } from '@/api/sign';
import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { callName } from '@/domain/people';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';

import { errorCode } from '../../connect/shared/connectErrors';
import { CONNECT_STEPS } from '../../connect/shared/connectSteps';
import { useEntryGate } from '../../connect/shared/useEntryGate';
import { F4aSafetyCheck } from '../lender/F4aSafetyCheck/F4aSafetyCheck';
import { F4bSafetyStop } from '../lender/F4bSafetyStop';
import { signRedirect, signRefetchInterval, signStage } from './hooks/signStage';
import { styles } from './SignRoute.styles';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

const SIGN_TITLE = '서명 전 안전 확인';

export function SignRoute({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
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
  const detail = contract.data;
  const loadCode = errorCode(contract.error);
  const missing = contractId === undefined || (loadCode !== undefined && NOT_FOUND.has(loadCode));
  // STOPPED 응답을 받았으면 상세를 다시 읽지 못해도 멈춤 화면을 보인다. 멈춘 협상은 되돌아오지 않는다
  const stage = stoppedResult ? 'stopped' : detail && gate === 'open' ? signStage(detail) : null;

  // F4a 를 보고 있었는지. 보는 도중 상대가 끝내면 알림창부터 띄운다(그리는 중에 한 번)
  const [watching, setWatching] = useState(false);
  if (!watching && stage === 'safety' && !missing && detail?.myRole === 'LENDER') setWatching(true);

  const endedByMe = detail?.endedByRole != null && detail.endedByRole === detail.myRole;
  const redirect = stage && !missing ? signRedirect(stage, { watching, endedByMe }) : null;
  const peerName = detail?.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const reopened = watching && stage === 'negotiating';
  useEffect(() => {
    if (!focused || !redirect || contractId === undefined) return;
    if (reopened) toast(`${peerCall}님이 합의를 풀었어요`, { sub: '조건을 다시 정한 뒤 서명해요' });
    router.replace({ pathname: redirect === 'negotiate' ? '/contract/[id]/negotiate' : '/contract/[id]', params: { id: String(contractId) } });
  }, [focused, redirect, reopened, peerCall, contractId, router]);

  const goHome = () => router.dismissTo('/(tabs)/home');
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
  if (stage === 'stopped') return <F4bSafetyStop peerCall={peerCall} helpLines={stoppedResult?.helpLines} onHome={goHome} />;
  if (!detail || !stage || redirect) {
    const failed = !redirect && (detail ? gate === 'failed' : contract.isError);
    return (
      <Page title={SIGN_TITLE} progress={progress}>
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
  if (detail.myRole === 'BORROWER') return <ScreenPlaceholder title="F4h 안전 확인부터 서명까지" owner="진성민" />;
  if (stage === 'sign') return <ScreenPlaceholder title="F4c 원문 읽고 서명" owner="진성민" />;
  if (stage === 'waitPeer') return <ScreenPlaceholder title="F4e 서명 진행" owner="진성민" />;
  return (
    <F4aSafetyCheck
      // 다시 합의해 원문이 바뀌면 답을 처음부터 다시 묻는다
      key={detail.latestOffer?.offerId ?? 0}
      contractId={id}
      detail={detail}
      sending={sending}
      unread={unread}
      ended={stage === 'ended'}
      reloading={contract.isFetching}
      onReload={() => void contract.refetch()}
      onHome={goHome}
    />
  );
}

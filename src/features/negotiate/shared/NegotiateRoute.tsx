// 협상 주소 /contract/[id]/negotiate 의 화면 고르기, 주인 진성민
// 계약 상세(API-CTR-02)를 읽어: 협상 중이면 내 역할로 F3a(빌리는 사람) 또는 F3b(빌려주는 사람), 끝났으면 끝남 틀,
// 합의됨(SIGNING)이면 서명(F3a, F3b 가 띠 뒤에 보냄), 아직 연결 단계면 연결 화면, 그 뒤 단계면 약속 상세로 보낸다(docs/structure.md 10절).
// 내 차례가 아닌 동안(WAIT_OFFER)만 5초마다 다시 읽는다(실시간 RT-06, 07 전, src/api/MISSING.md). 화면이 보이지 않거나 없는 약속(404, 403)이면 멈춘다.
// 처음 읽은 상태가 끝남이면 바로 끝남 틀(F3c, F3d, F3f), 보는 도중 끝나면 F3a, F3b 가 a8 을 띄우고 「끝난 이유 보기」로 끝남 틀로 바꾼다(mode).
// 내가 거절하거나 「모르는 사람이에요」로 끊으면 a8 없이 바로 끝남 틀(F2e 로 보내지 않음, 12.17 결정 5).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { contractKeys, useContract } from '@/api/contract';
import { callName } from '@/domain/people';
import type { InboxFrom } from '@/lib/useInboxBack';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../connect/shared/connectSteps';
import { errorCode } from '../../connect/shared/connectErrors';
import { entryHeld, entryNeedsRead, entryReadFailed } from '../../connect/shared/entryRead';
import { F3aPropose } from '../borrower/F3aPropose/F3aPropose';
import { F3bRespond } from '../lender/F3bRespond/F3bRespond';
import { F3cIEnded } from './F3cIEnded';
import { F3dPeerEnded } from './F3dPeerEnded';
import { F3fEndedReason } from './F3fEndedReason';
import { endedView } from './hooks/endedView';
import { negotiateRefetchInterval, negotiateStage } from './hooks/negotiateStage';
import { styles } from './NegotiateRoute.styles';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

type Mode = 'live' | 'ended';

/** 끝남 틀의 진입 파일. 어느 것인지는 endedView 표가 고른다 */
const ENDED = { F3c: F3cIEnded, F3d: F3dPeerEnded, F3f: F3fEndedReason };

type Props = {
  contractId: number | undefined;
  /** 알림함에서 열었으면 inbox. 협상 종료(EndedFrame)와 내 안전 멈춤(F4b, F4m)의 뒤로만 바뀐다 */
  from?: InboxFrom;
};

export function NegotiateRoute({ contractId, from }: Props) {
  const router = useRouter();
  const focused = useIsFocused();
  // 들어온 순간 캐시 상세가 마지막 읽기에 실패했거나 무효화된 값인지(다시 읽기가 시작되기 전에 붙잡음)
  const queryClient = useQueryClient();
  const [needsRead] = useState(() => entryNeedsRead(queryClient.getQueryState(contractKeys.detail(contractId ?? 0))));
  const contract = useContract(contractId, {
    refetchInterval: (query) => {
      if (!focused) return false;
      const code = errorCode(query.state.error);
      if (code && NOT_FOUND.has(code)) return false;
      return negotiateRefetchInterval(query.state.data);
    },
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다. 기본값이면 멈춘 채 「다시 불러오기」가 끝나지 않는다
    networkMode: 'always',
  });
  const detail = contract.data;
  // 들어올 때 캐시에 남아 있던 상세의 시각(없으면 0)
  const [entryUpdatedAt] = useState(contract.dataUpdatedAt);
  const entryUnread = entryReadFailed({
    entryUpdatedAt,
    dataUpdatedAt: contract.dataUpdatedAt,
    isError: contract.isError,
    isFetching: contract.isFetching,
  });
  const held = entryHeld({ needsRead, entryUpdatedAt, dataUpdatedAt: contract.dataUpdatedAt, isFetching: contract.isFetching });
  const stage = detail ? negotiateStage(detail) : null;
  // 방금 연결됐는데 캐시에는 연결 전 상세가 남아 있을 수 있다(F2c 받기는 상세를 기다리지 않음). 새로 읽기 전에는 연결 화면으로 되돌리지 않는다.
  // 그 밖의 단계는 앞으로만 가서 옛 상세로 넘겨도 된다
  const waitsRead = stage?.kind === 'connecting' && (held || entryUnread);

  // 처음 읽은 상태로 틀을 정한다(그리는 중에 한 번, React 「이전 값으로 상태 고치기」)
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode === null && stage && !waitsRead) setMode(stage.kind === 'ended' ? 'ended' : 'live');
  const showEnded = useCallback(() => setMode('ended'), []);

  // 협상 화면이 아닌 단계면 맞는 주소로(보일 때만, 한 번)
  const redirect = waitsRead
    ? null
    : stage?.kind === 'connecting'
      ? stage.to
      : stage?.kind === 'elsewhere'
        ? 'contract'
        : stage?.kind === 'ended' && stage.mySafetyStop
          ? 'sign'
          : null;
  // 멈춘 약속만 알림함에서 열었다는 값을 서명 주소로 넘긴다(그 화면의 뒤로가 알림함)
  const stopped = stage?.kind === 'ended' && stage.mySafetyStop;
  useEffect(() => {
    if (!focused || !redirect || contractId === undefined) return;
    const id = String(contractId);
    if (redirect === 'qr') router.replace({ pathname: '/connect/qr', params: { contractId: id } });
    else if (redirect === 'scan') router.replace({ pathname: '/connect/scan', params: { contractId: id } });
    else if (redirect === 'invite') router.replace({ pathname: '/connect/invite', params: { contractId: id } });
    else if (redirect === 'sign') router.replace({ pathname: '/contract/[id]/sign', params: stopped && from ? { id, from } : { id } });
    else router.replace({ pathname: '/contract/[id]', params: { id } });
  }, [focused, redirect, contractId, stopped, from, router]);

  const goHome = () => router.dismissTo('/(tabs)/home');
  const progress = <StepProgress steps={CONNECT_STEPS} current={1} />;
  const loadCode = errorCode(contract.error);
  if (contractId === undefined || (loadCode && NOT_FOUND.has(loadCode))) {
    return (
      <Page title="조건 협상" progress={progress} onBack={goHome}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="홈으로" onPress={goHome} />
        </View>
      </Page>
    );
  }
  if (!detail || !stage || mode === null || redirect || waitsRead) {
    // 앞 화면이 있으면 그리로(Page 기본값), 주소로 바로 열어 없으면 홈으로. 그러지 않으면 계속 읽지 못할 때 나갈 길이 없다
    return (
      <Page title="조건 협상" progress={progress} onBack={router.canGoBack() ? undefined : goHome}>
        <View style={styles.message}>
          {(contract.isError && !detail) || (waitsRead && !held) ? (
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
  if (mode === 'ended' && stage.kind === 'ended') {
    // F3f(이유별), F3c(내가 끝냄), F3d(이유 숨김). 내 안전 멈춤은 위에서 서명 쪽으로 보냄(view null)
    const peerName = detail.peer?.name ?? '상대';
    const view = endedView({
      endReason: detail.endReason,
      endedByRole: detail.endedByRole,
      turnRole: detail.turnRole,
      latestOffer: detail.latestOffer,
      myRole: detail.myRole,
      endedAt: detail.endedAt,
      peerName,
      peerCall: callName(peerName),
    });
    if (view) {
      const Ended = ENDED[view.screen];
      return <Ended contractId={contractId} view={view} offersPurgeAt={detail.offersPurgeAt} from={from} />;
    }
  }
  const role = detail.myRole === 'BORROWER' ? F3aPropose : F3bRespond;
  const Screen = role;
  return <Screen contractId={contractId} detail={detail} refetch={contract.refetch} detailUpdatedAt={contract.dataUpdatedAt} entryUnread={entryUnread} held={held} onEnded={showEnded} />;
}

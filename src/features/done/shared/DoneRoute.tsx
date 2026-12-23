// 주소 /contract/[id]/done 의 화면 고르기, 주인 탁유진(13번, 결정 1, 18)
// 약속(API-CTR-02)을 읽고, 완납이면 회차(API-TR-03)까지 읽어 고른다(domain/closed doneScreen):
// - ?view=paid 이고 완납(COMPLETED)이며 살아 있는 회차가 2개 이상 → F9c 완납(빌려준 사람 F9cPaidOffLender, 빌린 사람 F9cPaidOffBorrower)
// - 그 밖의 완납, 취소(CANCEL_AGREED, UNSENT_24H), 협상 종료(ENDED) → F9e 끝난 약속 상세
// - 연결 단계에서 끊긴 취소(CONNECT_*, INVITE_*) → 홈으로(끝난 약속이 아님, 결정 18)
// - 아직 진행 중인 약속 → 약속 상세 주소로(그 주소가 맞는 화면을 고른다)
// 약속 상세로 보내는 것은 이 화면을 연 뒤 약속 읽기가 한 번 끝난 다음에만 한다(캐시의 옛 「상환 중」 약속으로 보내지 않게, PR #83 코드래빗).
//   그래서 캐시가 새것이어도 열 때 꼭 다시 읽고(refetchOnMount always), 그동안 빈 틀을 그린다. 읽지 못하면 캐시대로 약속 상세로 간다
//   (그 화면이 실패를 다룬다). 완납, 취소, 협상 종료는 더 바뀌지 않는 상태라 기다리지 않고 캐시로 바로 그린다.
// 완납 약속의 회차도 열 때 꼭 다시 읽는다. 캐시에 아직 안 낸 회차가 있으면(다른 기기에서 마지막 회차를 갚기 전에 읽은 것) 그 옛 값으로
//   그리지 않고 새로 읽을 때까지 빈 틀, 읽지 못하면 a1. 모두 낸 캐시는 바로 그린다. 새로 읽었는데도 안 낸 회차가 있으면(서버가 늦음)
//   그대로 그리고 useClosedData 가 한도 안에서 다시 읽는다(PR #83).
// 약속과 회차 다시 읽기가 「볼 수 없음」으로 끝나면 a2 이고, 그 뒤 인터넷 끊김 같은 다른 오류가 와도 새로 읽어 성공할 때까지 옛 내용을 되살리지 않는다
//   (hooks/useSeenRead, 문서 목록과 두 문서도 같음, PR #83 코드래빗). RoleRoute 는 다른 화면도 쓰므로 여기서 먼저 가른다.
// 바꿔 가는 것은 화면이 보일 때만 한 번(replace). 그동안 빈 틀을 그린다. 인터넷이 끊겨도 읽기를 시작해 a1 까지 간다(networkMode always).

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { contractKeys, useContract, useInstallments } from '@/api/contract';
import { doneScreen, unpaidLeft } from '@/domain/closed';
import type { Contract } from '@/types';
import { RoleRoute, type RoleFallbackProps } from '@/ui/RoleRoute';

import { F9cPaidOffBorrower } from '../borrower/F9cPaidOffBorrower';
import { F9cPaidOffLender } from '../lender/F9cPaidOffLender';
import { ClosedFallback, PAID_BORROWER_HEADER } from './ClosedFallback';
import { F9eClosedDetail } from './F9eClosedDetail';
import { goBackOrHome } from './hooks/useClosedLinks';
import { useSeenRead } from './hooks/useSeenRead';

type View = 'paid' | undefined;

function FallbackFor(view: View) {
  return function Fallback(props: RoleFallbackProps) {
    return <ClosedFallback {...props} screen={view === 'paid' ? 'F9c' : 'F9e'} onBack={goBackOrHome} />;
  };
}
const PAID_FALLBACK = FallbackFor('paid');
const DETAIL_FALLBACK = FallbackFor(undefined);

/** 이 주소에서 그리지 않는 약속: 빈 틀을 그리며 다른 주소로 바꿔 간다. 보일 때만, 한 번 */
function Redirect({ to, view }: { to: 'home' | { contractId: number }; view: View }) {
  const focused = useIsFocused();
  const target = to === 'home' ? null : to.contractId;
  useEffect(() => {
    if (!focused) return;
    if (target === null) router.replace('/(tabs)/home');
    else router.replace({ pathname: '/contract/[id]', params: { id: String(target) } });
  }, [focused, target]);
  return <ClosedFallback screen={view === 'paid' ? 'F9c' : 'F9e'} error={null} onRetry={() => undefined} retrying={false} onBack={goBackOrHome} />;
}

function Chooser({ contract, view }: { contract: Contract; view: View }) {
  const client = useQueryClient();
  const completed = contract.status === 'COMPLETED';
  // 이 화면을 열 때 캐시에 있던 회차를 읽은 때. 그 뒤 새로 읽으면 달라진다
  const [cachedAt] = useState(() => client.getQueryState(contractKeys.installments(contract.contractId))?.dataUpdatedAt ?? 0);
  const installments = useInstallments(completed ? contract.contractId : undefined, { networkMode: 'always', refetchOnMount: 'always' });
  const { denied } = useSeenRead(installments, contractKeys.installments(contract.contractId));
  const old = installments.data !== undefined && installments.dataUpdatedAt === cachedAt && unpaidLeft(installments.data.installments);
  // F9e 는 회차가 없으면 스스로 빈 틀과 a1 을 그린다(문서 목록을 같이 읽음). F9c 는 고르는 데 회차가 있어야 한다
  if (completed && (denied || old || (view === 'paid' && !installments.data))) {
    return (
      <ClosedFallback
        screen={view === 'paid' ? 'F9c' : 'F9e'}
        error={denied ?? (installments.isError ? installments.error : null)}
        onRetry={() => void installments.refetch()}
        retrying={installments.isFetching}
        header={view === 'paid' && contract.me === 'borrower' ? PAID_BORROWER_HEADER : undefined}
        onBack={goBackOrHome}
      />
    );
  }
  const screen = doneScreen(view, contract.status, contract.endReason, installments.data?.installments);
  if (screen === 'home') return <Redirect to="home" view={view} />;
  if (screen === 'active') return <Redirect to={{ contractId: contract.contractId }} view={view} />;
  if (screen === 'paid') return contract.me === 'lender' ? <F9cPaidOffLender contract={contract} /> : <F9cPaidOffBorrower contract={contract} />;
  return <F9eClosedDetail contract={contract} />;
}

// RoleRoute 에 넘기는 화면은 모듈에 한 번만 만든다(그릴 때마다 새로 만들면 화면 상태가 매번 처음으로 돌아간다)
const PaidChooser = ({ contract }: { contract: Contract }) => <Chooser contract={contract} view="paid" />;
const DetailChooser = ({ contract }: { contract: Contract }) => <Chooser contract={contract} view={undefined} />;

export function DoneRoute({ contractId, view }: { contractId: number | undefined; view: View }) {
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  const Screen = view === 'paid' ? PaidChooser : DetailChooser;
  const fallback = view === 'paid' ? PAID_FALLBACK : DETAIL_FALLBACK;
  const { denied } = useSeenRead(query, contractKeys.detail(contractId ?? 0));
  // 연 뒤 첫 읽기가 끝나기 전의 「진행 중」은 캐시의 옛 값일 수 있다
  const active = query.data !== undefined && doneScreen(view, query.data.status, query.data.endReason, undefined) === 'active';
  if (denied || (active && !query.isFetchedAfterMount)) {
    const Fallback = fallback;
    return <Fallback error={denied} onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  }
  return <RoleRoute query={query} lender={Screen} borrower={Screen} fallback={fallback} />;
}

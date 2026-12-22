// 주소 /contract/[id]/done 의 화면 고르기, 주인 탁유진(13번, 결정 1, 18)
// 약속(API-CTR-02)을 읽고, 완납이면 회차(API-TR-03)까지 읽어 고른다(domain/closed doneScreen):
// - ?view=paid 이고 완납(COMPLETED)이며 살아 있는 회차가 2개 이상 → F9c 완납(빌려준 사람 F9cPaidOffLender, 빌린 사람 F9cPaidOffBorrower)
// - 그 밖의 완납, 취소(CANCEL_AGREED, UNSENT_24H), 협상 종료(ENDED) → F9e 끝난 약속 상세
// - 연결 단계에서 끊긴 취소(CONNECT_*, INVITE_*) → 홈으로(끝난 약속이 아님, 결정 18)
// - 아직 진행 중인 약속 → 약속 상세 주소로(그 주소가 맞는 화면을 고른다)
// 바꿔 가는 것은 화면이 보일 때만 한 번(replace). 그동안 빈 틀을 그린다. 인터넷이 끊겨도 읽기를 시작해 a1 까지 간다(networkMode always).

import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { useContract, useInstallments } from '@/api/contract';
import { doneScreen } from '@/domain/closed';
import type { Contract } from '@/types';
import { RoleRoute, type RoleFallbackProps } from '@/ui/RoleRoute';

import { F9cPaidOffBorrower } from '../borrower/F9cPaidOffBorrower';
import { F9cPaidOffLender } from '../lender/F9cPaidOffLender';
import { ClosedFallback } from './ClosedFallback';
import { F9eClosedDetail } from './F9eClosedDetail';

type View = 'paid' | undefined;

function FallbackFor(view: View) {
  return function Fallback(props: RoleFallbackProps) {
    return <ClosedFallback {...props} screen={view === 'paid' ? 'F9c' : 'F9e'} />;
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
  return <ClosedFallback screen={view === 'paid' ? 'F9c' : 'F9e'} error={null} onRetry={() => undefined} retrying={false} />;
}

function Chooser({ contract, view }: { contract: Contract; view: View }) {
  const needList = contract.status === 'COMPLETED' && view === 'paid';
  const installments = useInstallments(needList ? contract.contractId : undefined, { networkMode: 'always' });
  if (needList && !installments.data) {
    return (
      <ClosedFallback
        screen="F9c"
        error={installments.isError ? installments.error : null}
        onRetry={() => void installments.refetch()}
        retrying={installments.isFetching}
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
  const query = useContract(contractId, { networkMode: 'always' });
  const Screen = view === 'paid' ? PaidChooser : DetailChooser;
  return <RoleRoute query={query} lender={Screen} borrower={Screen} fallback={view === 'paid' ? PAID_FALLBACK : DETAIL_FALLBACK} />;
}

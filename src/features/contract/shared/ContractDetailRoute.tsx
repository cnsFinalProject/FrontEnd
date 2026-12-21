// 약속 상세 주소 /contract/[id] 의 화면 고르기, 주인 탁유진
// 약속(API-CTR-02)을 읽어 상환 중이면 내 역할로 F5a(빌려준 사람) 또는 F5c(빌린 사람)를 그린다(RoleRoute).
// 상환 중이 아니면 그 단계 주소로 보낸다(협상, 서명, 송금, 끝난 약속, domain/contractDetail detailElsewhere). 보일 때만, 한 번.
// 인터넷이 끊겨도 읽기를 시작해 실패 안내(a1)까지 간다(networkMode always). 불러오는 중, 실패, 볼 수 없음은 DetailFallback.
// 다시 읽기가 볼 수 없음(403, 404)으로 끝나면 예전 data 의 단계로 넘기지 않는다(RoleRoute 가 a2 를 그린다).

import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { useContract } from '@/api/contract';
import { cannotSeeError } from '@/domain/cannotSee';
import { detailElsewhere, type DetailElsewhere } from '@/domain/contractDetail';
import { RoleRoute } from '@/ui/RoleRoute';

import { F5cBorrowerDetail } from '../borrower/F5cBorrowerDetail';
import { F5aLenderDetail } from '../lender/F5aLenderDetail';
import { DetailFallback } from './DetailFallback';

const PATH = {
  negotiate: '/contract/[id]/negotiate',
  sign: '/contract/[id]/sign',
  fund: '/contract/[id]/fund',
  done: '/contract/[id]/done',
} as const satisfies Record<DetailElsewhere, string>;

/** 다른 주소로 넘기는 동안 그리는 빈 틀 */
function Moving() {
  return <DetailFallback error={null} onRetry={() => undefined} retrying={false} />;
}

export function ContractDetailRoute({ contractId }: { contractId: number | undefined }) {
  const focused = useIsFocused();
  const query = useContract(contractId, { networkMode: 'always' });
  const blocked = query.isError && cannotSeeError(query.error);
  const elsewhere = query.data && !blocked ? detailElsewhere(query.data.status) : null;

  useEffect(() => {
    if (!focused || !elsewhere || contractId === undefined) return;
    router.replace({ pathname: PATH[elsewhere], params: { id: String(contractId) } });
  }, [focused, elsewhere, contractId]);

  if (elsewhere) return <Moving />;
  return <RoleRoute query={query} lender={F5aLenderDetail} borrower={F5cBorrowerDetail} fallback={DetailFallback} />;
}

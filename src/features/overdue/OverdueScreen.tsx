// 주소 /contract/[id]/overdue 의 화면 고르기, 주인 탁유진(12번)
// 약속(API-CTR-02)을 읽어 빌린 사람이면 F8b 연체 안내, 빌려준 사람이면 F8d 사정 알림 받기를 그린다(RoleRoute).
// 인터넷이 끊겨도 읽기를 시작해 실패 안내(a3)까지 간다(networkMode always). 불러오는 중, 실패, 볼 수 없음은 약속 상세 빈 틀과 알림창(DetailFallback).
// devState 는 개발 모드 목업 상황(api/repay setOverdueDevState, docs/frontend.md 목록). 실제 빌드는 무시한다.

import { useEffect } from 'react';

import { useContract } from '@/api/contract';
import { setOverdueDevState } from '@/api/repay';
import { RoleRoute, type RoleFallbackProps } from '@/ui/RoleRoute';

import { DetailFallback } from '../contract/shared/DetailFallback';
import { F8bOverdueNotice } from './borrower/F8bOverdueNotice/F8bOverdueNotice';
import { F8dReasonReceived } from './lender/F8dReasonReceived';
import { OverdueDevContext } from './shared/OverdueDevContext';

/** 역할을 아직 모를 때(주소로 바로 엶) 앱바 제목. 약속 상세에서 들어오면 약속이 이미 있어 바로 그 역할의 화면이다 */
const LOADING_TITLE = '연체 안내';

function Fallback(props: RoleFallbackProps) {
  return <DetailFallback {...props} title={LOADING_TITLE} />;
}

export function OverdueScreen({ contractId, devState }: { contractId: number | undefined; devState?: string }) {
  // 목업 상황은 첫 읽기 전에 정한다(이 효과가 아래 읽기보다 먼저 돈다)
  useEffect(() => {
    setOverdueDevState(devState, contractId);
  }, [devState, contractId]);
  const query = useContract(contractId, { networkMode: 'always' });
  return (
    <OverdueDevContext.Provider value={devState}>
      <RoleRoute query={query} lender={F8dReasonReceived} borrower={F8bOverdueNotice} fallback={Fallback} />
    </OverdueDevContext.Provider>
  );
}

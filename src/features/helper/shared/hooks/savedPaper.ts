// 서명이 저장된 것을 안 새 차용증 적어 두기(domain/changeSigned SavedPaper). 7m 과 묶음 서명, 7k 가 같이 쓴다. 주인 탁유진(27번)
// 서버가 저장했다고 답했는데(성공, 옛 이름 ALREADY_SIGNED) 약속 상세가 늦어 아직 「내 차례」일 때만 쓰인다. 쿼리 저장소에만 있어 로그아웃하면 같이 지워진다. 인증 번호와 지문은 적지 않는다.

import type { QueryClient } from '@tanstack/react-query';

import { contractKeys } from '@/api/contract';
import { signKeys } from '@/api/sign';
import { acceptanceOf, type Acceptance, type SavedPaper } from '@/domain/changeSigned';
import type { Contract } from '@/types';

export const savedPaperOf = (client: QueryClient, contractId: number): SavedPaper | null => client.getQueryData<SavedPaper>(signKeys.saved(contractId)) ?? null;

/** 저장소의 가장 새 상세에서 새 차용증을 만든 수락. 수락된 요청이 없으면 null */
export function acceptanceNow(client: QueryClient, contractId: number): Acceptance | null {
  const change = client.getQueryData<Contract>(contractKeys.detail(contractId))?.pendingChange;
  return change?.status === 'ACCEPTED' ? acceptanceOf(change) : null;
}

/**
 * 서명을 보낼 때의 판과 수락으로 적는다. 응답 뒤에 읽은 상세의 것으로 적으면, 그사이 다시 수락된 새 장을 서명한 것으로 잘못 본다.
 * 수락한 때를 모르면 적지 않는다(새 서명을 막는 것보다 서버에 다시 확인하는 쪽이 안전하다)
 */
export function markPaperSaved(client: QueryClient, { contractId, version, changeId, answeredAt }: Acceptance & { contractId: number; version: number }): void {
  if (answeredAt !== null) client.setQueryData<SavedPaper>(signKeys.saved(contractId), { version, changeId, answeredAt });
}

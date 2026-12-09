// 약속(contract) API · 주인: 진성민
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.5 「API 목록」 탭.
//   API-CONTRACT-02 GET /api/contracts            약속 목록·검색 (scope=ACTIVE 홈, CLOSED 끝난 약속)
//   API-CONTRACT-03 GET /api/contracts/{contractId} 약속 상세 (상환 원장은 API-PAYMENT-03 이 따로 준다)
// 응답 모양이 src/types 의 Contract 와 다르다. 아래 TODO(명세) 자리에서 변환한다.

import { useQuery } from '@tanstack/react-query';

import { apiError, USE_MOCK } from '@/api/client';
import { mockCall, mockFail } from '@/api/mock';
import { contractFixtures, OVERDUE_DUE_DATE, postponeRequest } from '@/api/mock/fixtures/contract';
import type { DevFlags } from '@/store/devState';
import type { Contract } from '@/types';

/** 실제 API 응답 → 앱 타입 변환 함수가 아직 없을 때 */
function notImplemented(api: string): never {
  throw apiError('NOT_IMPLEMENTED', `${api} 실제 응답 변환이 아직 없어요. EXPO_PUBLIC_USE_MOCK=1 로 실행하세요.`);
}

/** devState 스위치를 목업 약속에 반영한다 */
function applyFlags(contract: Contract, flags: DevFlags): Contract {
  let next = contract;
  if (flags.overdue) {
    // 이번 회차(due)를 오늘(MOCK_TODAY) 전날이 기한인 연체 회차로 바꾼다
    next = {
      ...next,
      status: 'overdue',
      installments: next.installments.map((item) =>
        item.status === 'due' ? { ...item, status: 'overdue', dueDate: OVERDUE_DUE_DATE } : item,
      ),
    };
  }
  if (flags.changeQuotaUsedUp) {
    next = { ...next, change: { ...next.change, used: next.change.limit } };
  }
  if (flags.rejected || flags.expired) {
    // 분업 문서 4절 타입에는 「마지막으로 끝난 요청」 칸이 없어서 거절·만료된 요청도 change.pending 에 넣는다.
    // 화면은 pending.status 가 'pending' 일 때만 열린 요청으로 본다. 칸 이름은 [types] PR 로 정한다.
    next = {
      ...next,
      change: { ...next.change, pending: { ...postponeRequest, status: flags.rejected ? 'rejected' : 'expired' } },
    };
  }
  return next;
}

export async function getContract(id: string): Promise<Contract> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      const found = contractFixtures.find((contract) => contract.id === id);
      if (!found) return mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
      return applyFlags(found, flags);
    });
  }
  // API-CONTRACT-03 GET /api/contracts/{contractId}
  // TODO(명세): 응답은 { contractId(integer), docNo, method, status(CONNECTING…ENDED), myRole(LENDER|BORROWER),
  //   counterpart, terms, signatures, funding, openChangeRequest, nextAction, stateVersion } 이고 회차가 없다.
  //   회차(installments)는 API-PAYMENT-03 GET /api/contracts/{contractId}/ledger 로 받아 합친다.
  //   toContract(detail, ledger) 변환 함수를 만들기 전까지는 실제 호출을 막는다(응답을 Contract 로 속이지 않는다).
  //   변환 함수를 만들면: request<ContractDetail>(`/api/contracts/${encodeURIComponent(id)}`)
  throw notImplemented('API-CONTRACT-03');
}

/** ACTIVE = 홈(진행 중), CLOSED = 끝난 약속(F9d) */
export type ContractScope = 'ACTIVE' | 'CLOSED';

export async function listContracts(scope: ContractScope = 'ACTIVE'): Promise<Contract[]> {
  if (USE_MOCK) {
    // TODO(진성민): CLOSED 목업(끝난 약속)은 F9d 를 만들 때 fixture 를 더한다
    return mockCall((flags) =>
      flags.emptyList || scope === 'CLOSED' ? [] : contractFixtures.map((contract) => applyFlags(contract, flags)),
    );
  }
  // API-CONTRACT-02 GET /api/contracts?scope=ACTIVE
  // TODO(명세): 응답은 { items: ContractCard[], nextCursor } 이다. 금액 합계는 API-PAYMENT-01 GET /api/me/summary 와
  //   contractId 로 합친다. ContractCard → Contract(카드에 필요한 필드만) 변환 함수 자리.
  //   변환 함수를 만들면: request<ContractListResponse>('/api/contracts', { query: { scope } })
  throw notImplemented(`API-CONTRACT-02 scope=${scope}`);
}

export const contractKeys = {
  all: ['contracts'] as const,
  list: (scope: ContractScope) => ['contracts', 'list', scope] as const,
  detail: (id: string) => ['contracts', 'detail', id] as const,
};

export function useContract(id: string | undefined) {
  return useQuery({
    queryKey: contractKeys.detail(id ?? ''),
    queryFn: () => getContract(id as string),
    enabled: Boolean(id),
  });
}

export function useContracts(scope: ContractScope = 'ACTIVE') {
  return useQuery({
    queryKey: contractKeys.list(scope),
    queryFn: () => listContracts(scope),
  });
}

// 상환(trade) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-TR-01 GET /me/summary   홈 금액 요약 (받을 돈, 갚을 돈 합계, 계약마다 남은 돈, 다음 상환, 연체, 회차)
// 갚기(F6), 연체(F8) API 는 그 화면 작업 때 이 파일에 더한다.

import { keepPreviousData, useQueries } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { contractKeys, listContracts, mockInstallmentList } from '@/api/contract';
import { mockCall } from '@/api/mock';
import { BORROWER_CONTRACT_ID, contractFixtures, MOCK_TODAY } from '@/api/mock/fixtures/contract';
import { buildSummary, type SummarySource } from '@/api/mock/fixtures/repay';
import { kstDateOf } from '@/domain/dates';
import type { MeSummary } from '@/types';

/** API-TR-01 홈 금액 요약. includeCompleted 면 완납한 계약도 남은 돈 0 으로 준다 */
export async function getSummary(includeCompleted = false): Promise<MeSummary> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (flags.emptyList) return buildSummary([], includeCompleted);
      // 홈 목록(listContracts 목업)과 같은 약속: 로그인한 박도윤 쪽만(42 = 이하린 쪽은 뺌)
      const sources: SummarySource[] = contractFixtures
        .filter((contract) => contract.contractId !== BORROWER_CONTRACT_ID)
        .flatMap((contract) => {
          const list = mockInstallmentList(contract.contractId, flags);
          return list ? [{ contractId: contract.contractId, myRole: contract.myRole, status: contract.status, list }] : [];
        });
      return buildSummary(sources, includeCompleted);
    });
  }
  return request<MeSummary>('/me/summary', { query: { includeCompleted } });
}

/**
 * 「오늘」(한국 날짜 'YYYY-MM-DD'). 홈 상태 알약의 D-N 을 센다.
 * 목업 회차는 2027-02-19 기준 이야기라서 목업에서는 그 날을 오늘로 쓴다(fixtures/contract.ts MOCK_TODAY)
 */
export function appToday(now = Date.now()): string {
  return USE_MOCK ? MOCK_TODAY : kstDateOf(now);
}

/** 약속이 바뀌면(갚기, 변경, 서명) contractKeys.all 무효화로 요약도 같이 새로 읽게 contracts 아래에 둔다 */
export const repayKeys = {
  summary: (includeCompleted: boolean) => [...contractKeys.all, 'summary', includeCompleted] as const,
};

/**
 * 홈(F1e, F1f)이 쓰는 두 가지: 계약 카드 목록(API-CTR-01, scope ACTIVE)과 금액 요약(API-TR-01).
 * 둘 다 와야 카드를 그린다(남은 돈과 회차 막대는 요약에만 있다).
 * 기본값(online)은 오프라인이면 요청을 시작하지 않고 멈춰 「불러오는 중」에 갇힌다. always 로 두면 바로 보내고
 * 오프라인은 NETWORK_ERROR 로 끝나 다시 시도 화면을 띄운다(목업은 그대로 끝남).
 * 「완납 포함」을 바꾸는 동안은 앞 결과를 그대로 보여 준다(placeholderData). 화면 전체가 다시 「불러오는 중」이 되지 않게.
 * enabled 를 끄면 새로 읽지 않는다(F10f 가 탈퇴한 뒤 캐시를 비웠을 때 지운 토큰으로 다시 읽지 않게).
 */
export function useHomeData(includeCompleted: boolean, enabled = true) {
  const [list, summary] = useQueries({
    queries: [
      {
        queryKey: contractKeys.list('ACTIVE', { includeCompleted }),
        queryFn: () => listContracts('ACTIVE', { includeCompleted }),
        enabled,
        networkMode: 'always' as const,
        placeholderData: keepPreviousData,
      },
      {
        queryKey: repayKeys.summary(includeCompleted),
        queryFn: () => getSummary(includeCompleted),
        enabled,
        networkMode: 'always' as const,
        placeholderData: keepPreviousData,
      },
    ],
  });
  return { list, summary };
}

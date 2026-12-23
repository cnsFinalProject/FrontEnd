// 상환(trade) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-TR-01 GET  /me/summary                        홈 금액 요약 (받을 돈, 갚을 돈 합계, 계약마다 남은 돈, 다음 상환, 연체, 회차)
//   API-TR-02 GET  /me/calendar                       상환 캘린더 한 달 (날마다 약속 회차, F5f)
//   API-TR-04 POST /installments/{installmentId}/repay 갚기 요청 (헤더 Idempotency-Key, 본문 approvalToken + 회차 금액, 202 transferId)
//   API-TR-05 GET  /transfers/{transferId}             송금 상태 (대여 송금과 갚기 한 건. 처리 중, 확인 중, 완료, 실패와 이유)
// 갚기 요청과 송금 상태는 쿼리 캐시에 넣지 않고 화면이 바로 부른다(승인 토큰과 요청번호가 요청 기록에 남지 않게, 10번 F6a).
// 백엔드에는 아직 TR-04, TR-05 가 없다(src/api/MISSING.md). 연체(F8) API 는 그 화면 작업 때 이 파일에 더한다.

import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';

import { API_BASE_URL, request, USE_MOCK } from '@/api/client';
import { contractKeys, listContracts, mockInstallmentList } from '@/api/contract';
import { mockCall } from '@/api/mock';
import { buildCalendar, type CalendarSource } from '@/api/mock/fixtures/calendar';
import { BORROWER_CONTRACT_ID, contractFixtures, MOCK_TODAY } from '@/api/mock/fixtures/contract';
import { buildSummary, type SummarySource } from '@/api/mock/fixtures/repay';
import { mockRepay, mockTransfer, repayStoryToday, setMockRepayScenario, withMockRepays } from '@/api/mock/fixtures/repayStory';
import { kstDateOf } from '@/domain/dates';
import { sendToSecureBase } from '@/lib/secureTransport';
import { useDevState } from '@/store/devState';
import type { ContractListResponse, MeCalendar, MeSummary, RepayAccepted, RepayRequest, TransferStatus } from '@/types';

/** API-TR-01 홈 금액 요약. includeCompleted 면 완납한 계약도 남은 돈 0 으로 준다 */
export async function getSummary(includeCompleted = false): Promise<MeSummary> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (flags.emptyList) return buildSummary([], includeCompleted);
      // 홈 목록(listContracts 목업)과 같은 약속: 로그인한 박도윤 쪽만(42 = 이하린 쪽은 뺌).
      // 회차는 회차 읽기 목업(getInstallments)과 같이 이번 세션의 갚기 결과를 얹는다(withMockRepays, PR #69 코드래빗)
      const sources: SummarySource[] = contractFixtures
        .filter((contract) => contract.contractId !== BORROWER_CONTRACT_ID)
        .flatMap((contract) => {
          const list = withMockRepays(contract.contractId, mockInstallmentList(contract.contractId, flags));
          return list ? [{ contractId: contract.contractId, myRole: contract.myRole, status: contract.status, list }] : [];
        });
      return buildSummary(sources, includeCompleted);
    });
  }
  return request<MeSummary>('/me/summary', { query: { includeCompleted } });
}

/** API-TR-02 상환 캘린더 한 달. month 는 'YYYY-MM'. 오류: VALIDATION_FAILED */
export async function getCalendar(month: string): Promise<MeCalendar> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (flags.emptyList) return buildCalendar([], month, MOCK_TODAY);
      // 홈 요약과 같은 약속, 같은 회차(이번 세션 갚기 결과 포함). 아직 회차가 없는 약속은 뺀다
      const sources: CalendarSource[] = contractFixtures
        .filter((contract) => contract.contractId !== BORROWER_CONTRACT_ID && contract.status === 'REPAYING')
        .flatMap((contract) => {
          const list = withMockRepays(contract.contractId, mockInstallmentList(contract.contractId, flags));
          return list && contract.peer ? [{ contractId: contract.contractId, myRole: contract.myRole, peerName: contract.peer.name, list }] : [];
        });
      return buildCalendar(sources, month, MOCK_TODAY);
    });
  }
  return request<MeCalendar>('/me/calendar', { query: { month } });
}

/**
 * 「오늘」(한국 날짜 'YYYY-MM-DD'). 홈 상태 알약의 D-N 을 센다.
 * 목업 회차는 2027-03-01 기준 이야기라서 목업에서는 그 날을 오늘로 쓴다(fixtures/contract.ts MOCK_TODAY).
 * 약속 번호를 주면 그 약속의 목업 오늘(갚기 이야기 약속 F6a 1046 은 2027-03-05 등, fixtures/repayStory.ts). 실제 서버면 번호와 상관없이 오늘
 */
export function appToday(now = Date.now(), contractId?: number): string {
  if (!USE_MOCK) return kstDateOf(now);
  return (contractId === undefined ? null : repayStoryToday(contractId)) ?? MOCK_TODAY;
}

/**
 * API-TR-04 갚기 요청. 202 면 transferId 를 받고 결과는 getTransfer 로 확인한다.
 * idempotencyKey 는 이 시도의 요청번호(src/lib/requestKey.ts). 결과를 모르면 같은 번호, 같은 본문으로만 다시 보낸다(domain/repayFlow).
 * 본문의 금액은 그 회차의 서버 금액 그대로, 승인 토큰은 화면 메모리에만 둔다. 승인 토큰이 든 요청이라 PIN 과 같이 https 로만 보낸다.
 * 오류: ROLE_NOT_ALLOWED, PIN_APPROVAL_INVALID, AMOUNT_MISMATCH, REPAYMENT_IN_PROGRESS(details.transferId), INSTALLMENT_NOT_PAYABLE,
 * INSTALLMENT_NOT_DUE(details.dueDate), INSUFFICIENT_BALANCE, DAILY_LIMIT_EXCEEDED, BANK_MAINTENANCE, SAME_ACCOUNT, UPSTREAM_UNAVAILABLE
 */
export async function repayInstallment(installmentId: number, body: RepayRequest, idempotencyKey: string): Promise<RepayAccepted> {
  if (USE_MOCK) {
    return mockCall((flags) => mockRepay(flags, installmentId, body, idempotencyKey, (contractId) => mockInstallmentList(contractId, flags)));
  }
  return sendToSecureBase(API_BASE_URL, __DEV__, () =>
    request<RepayAccepted>(`/installments/${encodeURIComponent(String(installmentId))}/repay`, {
      method: 'POST',
      body,
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  );
}

/**
 * 개발 모드 목업에서만: 갚기 주소의 ?devState= 값으로 다음 갚기 요청이 어떻게 끝날지 고른다(fixtures/repayStory.ts REPAY_SCENARIOS).
 * 「a2」는 PIN 잠김 스위치를 켠다. 값이 없거나 모르는 값이면 정상(done). 실제 서버나 실제 빌드면 아무것도 하지 않는다
 */
export function setRepayDevState(value: string | undefined): void {
  if (!USE_MOCK || !__DEV__) return;
  if (value === 'a2') useDevState.setState({ pinLocked: true });
  setMockRepayScenario(value === 'a2' ? null : (value ?? null));
}

/** API-TR-05 송금 상태(대여 송금과 갚기 한 건). TRANSFER_NOT_FOUND(404), NOT_PARTY(403) */
export async function getTransfer(transferId: number): Promise<TransferStatus> {
  if (USE_MOCK) return mockCall((flags) => mockTransfer(flags, transferId));
  return request<TransferStatus>(`/transfers/${encodeURIComponent(String(transferId))}`);
}

/** 약속이 바뀌면(갚기, 변경, 서명) contractKeys.all 무효화로 요약도 같이 새로 읽게 contracts 아래에 둔다 */
export const repayKeys = {
  summary: (includeCompleted: boolean) => [...contractKeys.all, 'summary', includeCompleted] as const,
  calendar: (month: string) => [...contractKeys.all, 'calendar', month] as const,
};

/**
 * 상환 캘린더 한 달(F5f). 달마다 따로 담아 앞 달 값이 새 달에 섞이지 않는다(placeholderData 를 쓰지 않음).
 * 언제나 오래된 값으로 봐서(staleTime 0) 읽어 둔 달로 돌아가면 그대로 보이며 다시 읽는다. networkMode 는 홈과 같은 까닭으로 always
 */
export function useCalendar(month: string) {
  return useQuery({
    queryKey: repayKeys.calendar(month),
    queryFn: () => getCalendar(month),
    networkMode: 'always',
    staleTime: 0,
  });
}

const oneShotIds = (list: ContractListResponse): ReadonlySet<number> =>
  new Set(list.items.filter((card) => card.installmentCount === 1).map((card) => card.contractId));

/**
 * 회차가 하나뿐인 약속 번호(F5f 가 회차 이름을 뺄 때). 캘린더 응답에 회차 수가 없어 약속 목록(API-CTR-01)으로 안다.
 * 홈의 「완납 포함」 목록과 같은 캐시. 못 읽으면 undefined 이고 화면은 회차 이름을 그대로 쓴다
 */
export function useOneShotContracts(): ReadonlySet<number> | undefined {
  return useQuery({
    queryKey: contractKeys.list('ACTIVE', { includeCompleted: true }),
    queryFn: () => listContracts('ACTIVE', { includeCompleted: true }),
    networkMode: 'always',
    select: oneShotIds,
  }).data;
}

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

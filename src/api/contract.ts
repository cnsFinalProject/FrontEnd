// 약속(contract) API · 주인: 진성민
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-01 GET /me/contracts                            계약 목록 (scope=ACTIVE 홈, CLOSED 끝난 약속)
//   API-CTR-02 GET /contracts/{contractId}                  계약 상세 (상태, myRole, myAction, version, 상대, 열린 요청, 남은 횟수)
//   API-TR-03  GET /contracts/{contractId}/installments     상환 회차 (약속 상세 F5a, F5c 가 같이 부른다)
//              다 낸 회차의 영수증 번호가 비어 있으면 API-DOC-02(src/api/document.ts)도 읽어 채운다
// 받을 돈, 갚을 돈 합계는 API-TR-01 GET /me/summary 를 contractId 로 합친다(홈, 탁유진).

import { keepPreviousData, useInfiniteQuery, type UseQueryOptions, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { getContractDocuments } from '@/api/document';
import { mockCall, mockFail } from '@/api/mock';
import { getConnectContract, isConnectContract, isUnjoinedInvite, listConnectContracts } from '@/api/mock/fixtures/connect';
import { getNegotiateContract, isNegotiateContract, negotiatedInstallments, peekNegotiateContract } from '@/api/mock/fixtures/negotiate';
import { receivedStoryContract, receivedStoryList } from '@/api/mock/fixtures/bundleReceived';
import { withMockChanges } from '@/api/mock/fixtures/change';
import { changeStoryContract, changeStoryList } from '@/api/mock/fixtures/changeStory';
import { helperStoryContract, helperStoryList } from '@/api/mock/fixtures/helper';
import { overdueStoryContract, overdueStoryList } from '@/api/mock/fixtures/overdue';
import { mockPaidOffStories, repayStoryContract, repayStoryList, withMockRepays } from '@/api/mock/fixtures/repayStory';
import {
  baseInstallmentList,
  BORROWER_CONTRACT_ID,
  confirmingRepayment,
  contractFixtures,
  homeInstallmentLists,
  isStoryContract,
  MOCK_TODAY,
  postponeRequestFor,
  storyDueDate,
} from '@/api/mock/fixtures/contract';
import {
  CLOSED_TODAY,
  closedStoryCards,
  closedStoryContract,
  closedStoryInstallments,
  closedStoryPage,
  closedScenario,
  isClosedStoryContract,
  isClosedStoryDocument,
  setClosedScenario,
  type ClosedScenario,
} from '@/api/mock/fixtures/closedStory';
import { receiptsPending } from '@/domain/closed';
import { withReceiptIds } from '@/domain/contractDetail';
import type { DevFlags } from '@/store/devState';
import {
  toRole,
  type Contract,
  type ContractCard,
  type ContractDetail,
  type ClosedType,
  type ContractListResponse,
  type Installment,
  type InstallmentList,
  type MyAction,
} from '@/types';

/** 서버 상세에 앱 역할(me)을 붙인다. 역할 주소(RoleRoute)가 contract.me 로 화면을 고른다 */
export function toContract(detail: ContractDetail): Contract {
  return { ...detail, me: toRole(detail.myRole) };
}

/** 상환 중 목업 약속에 devState 스위치를 반영한다 */
function applyFlags(detail: ContractDetail, flags: DevFlags): ContractDetail {
  let next = detail;
  if (flags.changePending) {
    // 연체, 오늘 갚는 날, 갚기 확인 중도 켜져 있으면 요청의 before 2-2회차 기한도 회차 목록(getInstallments)과 같은 날로 맞춘다
    const pendingChange = postponeRequestFor(mockDueState(flags));
    next = { ...next, pendingChange, changeLimits: next.changeLimits && { ...next.changeLimits, requestsInCurrent: 1 } };
  } else if (flags.rejected) {
    // 거절된 요청은 열린 요청이 아니다(pendingChange = null). 같은 변경 안에서 요청 1번을 쓴 것으로 센다.
    // 거절 이유는 API-CTR-33 변경 이력(fixtures 의 rejectedRequest)에서 읽는다
    next = { ...next, pendingChange: null, changeLimits: next.changeLimits && { ...next.changeLimits, requestsInCurrent: 1 } };
  }
  // 「만료됨」은 그 변경이 끝나(ENDED) 상세에는 바뀌는 칸이 없다. 만료된 요청은 API-CTR-33 변경 이력(expiredRequest)에서 읽는다
  if (flags.changeQuotaUsedUp && next.changeLimits) {
    next = { ...next, changeLimits: { ...next.changeLimits, changesUsed: next.changeLimits.changesMax } };
  }
  return { ...next, myAction: mockRepayingAction(next, flags) };
}

/**
 * 목업의 지금 할 일. 명세 v0.6.41 코드 정의 순서 SIGN_CHANGE > RESPOND_CHANGE > REPAY > WAIT_CHANGE > WAIT_REPAYMENT.
 * REPAY 는 기한이 온(연체 포함) 안 낸 회차가 있는 빌린 사람만. 결과를 기다리는 갚기가 있으면 목업은 REPAY 를 주지 않는다
 */
function mockRepayingAction(detail: ContractDetail, flags: DevFlags): MyAction {
  const change = detail.pendingChange;
  if (change?.status === 'ACCEPTED') return 'SIGN_CHANGE';
  if (change && change.requesterRole !== detail.myRole) return 'RESPOND_CHANGE';
  if (detail.myRole === 'BORROWER' && mockDueState(flags) !== 'none' && !flags.repayConfirming) return 'REPAY';
  return change ? 'WAIT_CHANGE' : 'WAIT_REPAYMENT';
}

/** 기본 이야기 2-2회차 모습: 어제가 기한(연체 1일) > 오늘이 기한 > 3/5 예정. 「갚기 확인 중」은 오늘 낸 것이라 오늘이 기한으로 본다 */
function mockDueState(flags: DevFlags): 'overdue' | 'today' | 'none' {
  if (flags.overdue) return 'overdue';
  return flags.repayDueToday || flags.repayConfirming ? 'today' : 'none';
}

/** 「볼 수 없는 약속」 스위치: 기본 이야기 약속을 남의 약속처럼 막는다 */
function mockNotParty(contractId: number, flags: DevFlags): boolean {
  return flags.notParty && isStoryContract(contractId);
}

/** 목업 상세 하나. 이번 세션에 보낸 변경 요청(fixtures/change.ts, F5d 도우미)을 얹는다. 보낸 요청이 없으면 그대로 */
export function findMockContract(contractId: number, flags: DevFlags): ContractDetail | null {
  const found = baseMockContract(contractId, flags);
  return found ? withMockChanges(found) : null;
}

function baseMockContract(contractId: number, flags: DevFlags): ContractDetail | null {
  const fixture = contractFixtures.find((contract) => contract.contractId === contractId);
  // 스위치는 기본 이야기 약속(42, 1042)에만 건다. 홈 이야기 약속(1043~1045)은 늘 같은 모습
  if (fixture) return isStoryContract(contractId) ? applyFlags(fixture, flags) : fixture;
  // 연체 이야기 약속(F8b 1049 = 갚기 이야기 F6g b2 와 같은 약속, F8d 1061 = 박도윤 쪽, 탁유진 12번). 연체 목업 상황과 스위치를 얹는다
  const overdueStory = overdueStoryContract(contractId, flags);
  if (overdueStory) return overdueStory;
  // 갚기 이야기 약속(F6a 1046, F6g 1047~1049, 탁유진 10번). 홈 목록에는 없고 주소로만 연다
  const repayStory = repayStoryContract(contractId);
  if (repayStory) return repayStory;
  // 도우미 이야기 약속(F5d 1071, 1072, 탁유진 15번). 홈 목록에는 없고 도우미 탭이나 주소로만 연다
  const helperStory = helperStoryContract(contractId);
  if (helperStory) return helperStory;
  // 묶음 조정 요청을 받은 약속(7m 1081, 탁유진 18번). 홈 목록에는 없고 주소로만 연다
  const receivedStory = receivedStoryContract(contractId);
  if (receivedStory) return receivedStory;
  // 갚는 중 변경 이야기(7a, 7c 1091, 7b 1092). 홈 목록에는 없고 주소로만 연다
  const changeStory = changeStoryContract(contractId);
  if (changeStory) return changeStory;
  // 끝난 약속 목업(F9c, F9d, F9e 1301~1307, 탁유진 13번). 홈 목록에는 없고 끝난 약속 목록과 주소로 연다
  const closed = closedStoryContract(contractId);
  if (closed) return closed;
  // 협상(F3) 목업: 시작 번호(3001~), 협상 목업으로 옮겨 온 계약, 연결 목업의 협상 중 계약. 실제 시계를 쓴다
  const negotiating = getNegotiateContract(contractId, flags);
  if (negotiating) return negotiating;
  // 연결 단계(F2) 목업. 연결 목업은 실제 시계를 쓴다
  return getConnectContract(contractId, flags);
}

/** API-CTR-02 계약 상세 */
export async function getContract(contractId: number): Promise<Contract> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (mockNotParty(contractId, flags) || isUnjoinedInvite(contractId)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      const found = findMockContract(contractId, flags);
      if (!found) return mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
      return toContract(found);
    });
  }
  const detail = await request<ContractDetail>(`/contracts/${encodeURIComponent(String(contractId))}`);
  return toContract(detail);
}

/** ACTIVE = 홈(연결 대기부터 상환 중까지), CLOSED = 끝난 약속(F9d) */
export type ContractScope = 'ACTIVE' | 'CLOSED';

/**
 * 상환 중 목업의 마지막 변경 시각. 목업 오늘(MOCK_TODAY 2027-03-01) 한국 10시.
 * 상세의 joinedAt(연결된 시각, 2026-11-19)은 카드의 updatedAt 이 아니라서 쓰지 않는다
 */
const MOCK_UPDATED_AT = `${MOCK_TODAY}T01:00:00Z`;

/** 목업 카드. 상환 중이면 그 약속의 원금과 회차 수, 합의 전후(서명 대기 등)면 마지막 제안 금액 */
function toMockCard(detail: ContractDetail, updatedAt: string, flags: DevFlags): ContractCard {
  const repaying = detail.status === 'REPAYING';
  const list = repaying ? (homeInstallmentLists[detail.contractId] ?? negotiatedInstallments(detail.contractId, flags) ?? baseInstallmentList) : null;
  const offer = detail.latestOffer?.terms ?? null;
  return {
    contractId: detail.contractId,
    contractNo: detail.contractNo,
    status: detail.status,
    endReason: detail.endReason,
    myRole: detail.myRole,
    // 초대를 보낸 뒤 상대가 받기 전에는 이름 일부(Peer.name 규칙)
    peerName: detail.peer?.name ?? null,
    amount: list ? list.principal : (offer?.amount ?? null),
    paidTotal: null,
    installmentCount: list ? list.installments.length : (offer?.installments.length ?? null),
    myAction: detail.myAction,
    changePending: detail.pendingChange !== null,
    updatedAt,
    closedAt: detail.closedAt ?? null,
  };
}

/** API-CTR-01 의 나머지 조건. CLOSED 검색 조건(closedType, peerLoginId, from, to)은 13번 F9d 에서 더함(탁유진) */
export type ContractListQuery = {
  /** ACTIVE 에서 완납한 계약도 함께 보기. 기본 false */
  includeCompleted?: boolean;
  /** CLOSED 에서 PAID_OFF(완납), CANCELLED_OR_ENDED(취소와 협상 종료). 없으면 전체 */
  closedType?: ClosedType;
  /** CLOSED 에서 상대 아이디로 찾기(@ 없이) */
  peerLoginId?: string;
  /** CLOSED 에서 끝난 날(closedAt) 기준 기간 'YYYY-MM-DD'. 둘 다 포함 */
  from?: string;
  to?: string;
  /** 앞 응답의 nextCursor */
  cursor?: string;
  size?: number;
};

/** 끝난 약속 목록(F9d)에서 고르는 조건 */
export type ClosedFilter = Pick<ContractListQuery, 'closedType' | 'peerLoginId' | 'from' | 'to'>;

/** API-CTR-01 계약 목록 */
export async function listContracts(scope: ContractScope = 'ACTIVE', query: ContractListQuery = {}): Promise<ContractListResponse> {
  if (USE_MOCK) {
    // CLOSED 는 끝난 약속 목업(src/api/mock/fixtures/closedStory.ts, 13번 F9d)을 조건으로 거르고 cursor, size 대로 나눈다
    // ACTIVE 는 한 쪽뿐이라 cursor, size 를 보지 않고 nextCursor 는 null. 완납 목업이 없어 includeCompleted 도 결과가 같다
    return mockCall((flags) => {
      const items = flags.emptyList
        ? []
        : scope === 'CLOSED'
          ? closedStoryCards({ closedType: query.closedType, peerLoginId: query.peerLoginId, from: query.from, to: query.to }, mockPaidOffStories())
          : [
              // 홈은 로그인한 박도윤 쪽 약속만. 42(이하린 쪽)는 상세 주소로만 연다
              ...contractFixtures
                .filter((contract) => contract.contractId !== BORROWER_CONTRACT_ID)
                .map((contract) => toMockCard(findMockContract(contract.contractId, flags) ?? contract, MOCK_UPDATED_AT, flags)),
              // 협상 목업으로 옮겨 온 계약은 그쪽 상태로(협상 시작 번호 3001~ 은 주소로만 연다)
              ...listConnectContracts(flags).map(({ detail, updatedAt }) =>
                toMockCard(peekNegotiateContract(detail.contractId, flags) ?? detail, updatedAt, flags),
              ),
            ];
      return scope === 'CLOSED' ? closedStoryPage(items, query) : { items, nextCursor: null, totalCount: items.length };
    });
  }
  const { includeCompleted, closedType, peerLoginId, from, to, cursor, size } = query;
  return request<ContractListResponse>('/me/contracts', { query: { scope, includeCompleted, closedType, peerLoginId, from, to, cursor, size } });
}

const EMPTY_INSTALLMENTS: InstallmentList = { principal: 0, paid: 0, remaining: 0, installments: [], pendingRepayment: null, disbursedAt: null };

/**
 * 목업 회차(스위치 반영). 회차가 없는 약속(연결, 협상, 서명 단계)은 빈 회차, 모르는 번호는 null.
 * 홈 금액 요약 목업(src/api/repay.ts, API-TR-01)도 이 값으로 만든다
 */
export function mockInstallmentList(contractId: number, flags: DevFlags): InstallmentList | null {
  const overdueStory = overdueStoryList(contractId, flags);
  if (overdueStory) return overdueStory;
  const repayStory = repayStoryList(contractId);
  if (repayStory) return repayStory;
  const helperStory = helperStoryList(contractId);
  if (helperStory) return helperStory;
  const receivedStory = receivedStoryList(contractId);
  if (receivedStory) return receivedStory;
  const changeStory = changeStoryList(contractId);
  if (changeStory) return changeStory;
  const home = homeInstallmentLists[contractId];
  if (home) return home;
  // 끝난 약속 목업(F9c, F9e, 13번)
  const closed = closedStoryInstallments(contractId);
  if (closed) return closed;
  // 대여 송금이 도착한 협상 목업 계약(F4f 4021 등)
  const funded = negotiatedInstallments(contractId, flags);
  if (funded) return funded;
  if (!isStoryContract(contractId)) {
    // 연결, 협상 단계 계약은 아직 회차가 없다. 명세에 이때의 응답이 없어 빈 회차로 둔다(src/api/MISSING.md)
    const known =
      isConnectContract(contractId) || isNegotiateContract(contractId) || contractFixtures.some((contract) => contract.contractId === contractId);
    return known ? { ...EMPTY_INSTALLMENTS } : null;
  }
  const due = mockDueState(flags);
  if (due === 'none') return baseInstallmentList;
  // 연체는 다음 회차(2-2)를 어제가 기한인 OVERDUE 회차로, 오늘 갚는 날은 기한을 오늘로.
  // 갚을 수 있는 건 빌린 사람만이고, 결과를 기다리는 갚기가 있으면 아무도 갚을 수 없다(명세 Installment.payable)
  const payable = contractId === BORROWER_CONTRACT_ID && !flags.repayConfirming;
  const dueDate = storyDueDate(due);
  const dueItem = due === 'overdue' ? { status: 'OVERDUE' as const, dueDate, overdueDays: 1, payable } : { dueDate, payable };
  return {
    ...baseInstallmentList,
    installments: baseInstallmentList.installments.map((item) => (item.label === '2-2' ? { ...item, ...dueItem } : item)),
    pendingRepayment: flags.repayConfirming ? { ...confirmingRepayment, contractId } : null,
  };
}

/**
 * 회차의 영수증 번호를 채우려고 문서 목록을 기다리는 한도. 회차를 다시 읽는 간격(3초)보다 짧게 두어,
 * 문서 서비스가 늦어도 회차를 다시 읽거나 갚기 결과를 확인하는(useRepayFlow) 일이 2초 넘게는 밀리지 않게 한다. 못 채운 번호는 다음 읽기가 채운다
 */
export const RECEIPT_FILL_LIMIT_MS = 2_000;

/**
 * receiptDocumentId 는 문서 서비스만 아는 값이라 API-TR-03 응답에 없다(명세 v0.6.88, 최다인님 12-29). 다 낸 회차의 번호가 비어 있을 때만
 * 문서 목록(API-DOC-02)을 읽어 채운다. 문서 읽기가 실패하거나 한도를 넘으면 회차를 받은 그대로 준다(회차 화면이 문서 때문에 막히지 않게).
 * timeoutMs 는 요청 하나의 한도라, 그 사이 토큰 재발급까지 걸려도 넘지 않게 전체 시간도 같은 한도로 잰다
 */
async function fillReceiptIds(contractId: number, items: Installment[]): Promise<Installment[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Installment[]>((resolve) => {
    timer = setTimeout(() => resolve(items), RECEIPT_FILL_LIMIT_MS);
  });
  const filled = getContractDocuments(contractId, { timeoutMs: RECEIPT_FILL_LIMIT_MS })
    .then((documents) => withReceiptIds(items, documents.items))
    .catch(() => items);
  try {
    return await Promise.race([filled, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** API-TR-03 상환 회차. 대체된 회차(SUPERSEDED)는 기본으로 빼고 준다. 다 낸 회차의 영수증 번호는 앱이 문서 목록에서 채운다(fillReceiptIds) */
export async function getInstallments(contractId: number): Promise<InstallmentList> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (mockNotParty(contractId, flags)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      // 이번 세션에 앱으로 갚은 결과(src/api/mock/fixtures/repayStory.ts)를 얹는다. 갚기 전에는 그대로
      return withMockRepays(contractId, mockInstallmentList(contractId, flags)) ?? mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
    });
  }
  const list = await request<InstallmentList>(`/contracts/${encodeURIComponent(String(contractId))}/installments`);
  return receiptsPending(list.installments) ? { ...list, installments: await fillReceiptIds(contractId, list.installments) } : list;
}

export const contractKeys = {
  all: ['contracts'] as const,
  /** 모든 계약 목록(범위, 조건 상관없이) */
  lists: ['contracts', 'list'] as const,
  /** 한 범위의 모든 목록(조건 상관없이). 아래 list 와 closedPages 를 다 가리킨다 */
  listsOf: (scope: ContractScope) => ['contracts', 'list', scope] as const,
  list: (scope: ContractScope, query: ContractListQuery = {}) => ['contracts', 'list', scope, query] as const,
  /** 쪽을 이어 읽는 끝난 약속 목록(F9d). 데이터 모양이 달라 list 와 열쇠를 나눈다 */
  closedPages: ['contracts', 'list', 'CLOSED', 'pages'] as const,
  closedPagesOf: (filter: ClosedFilter = {}) => ['contracts', 'list', 'CLOSED', 'pages', filter] as const,
  detail: (contractId: number) => ['contracts', 'detail', contractId] as const,
  installments: (contractId: number) => ['contracts', 'installments', contractId] as const,
};

/** 주소 파라미터(문자열)를 계약 번호로. 1 이상의 안전한 정수가 아니면(0, 앞자리 0, 너무 큰 수 포함) undefined */
export function parseContractId(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^[1-9]\d*$/.test(raw)) return undefined;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : undefined;
}

/** useContract 선택 인자. 기존 호출(인자 없음)은 그대로 */
export type UseContractOptions = Pick<
  UseQueryOptions<Contract, Error, Contract, ReturnType<typeof contractKeys.detail>>,
  'refetchInterval' | 'networkMode' | 'refetchOnMount'
>;

/**
 * API-CTR-02 계약 상세. options.refetchInterval 을 주면 그 간격으로 다시 읽는다(실시간 소식이 끊길 때 대비, F2a 연결 단계).
 * 함수로 주면 지금 상세(query.state.data)를 보고 간격을 정한다. 화면이 떠나면(쿼리 비활성) 멈추고, 앱이 백그라운드면
 * app/_layout.tsx 가 AppState 를 focusManager 에 이어 주어 멈춘다(refetchIntervalInBackground 기본 false). 웹은 탭이 숨으면 멈춘다.
 * refetchOnMount 'always' 는 들어올 때 캐시가 새것이어도 꼭 다시 읽는다(영수증 F6f 가 약속 완납을 새로 보게, useInstallments 와 같다)
 */
export function useContract(contractId: number | undefined, options: UseContractOptions = {}) {
  return useQuery({
    queryKey: contractKeys.detail(contractId ?? 0),
    queryFn: () => getContract(contractId as number),
    enabled: contractId !== undefined,
    refetchInterval: options.refetchInterval,
    networkMode: options.networkMode,
    refetchOnMount: options.refetchOnMount,
  });
}

export function useContracts(scope: ContractScope = 'ACTIVE', query: ContractListQuery = {}) {
  return useQuery({
    queryKey: contractKeys.list(scope, query),
    queryFn: () => listContracts(scope, query),
  });
}

/** useInstallments 선택 인자. 기존 호출(인자 없음)은 그대로 */
export type UseInstallmentsOptions = Pick<
  UseQueryOptions<InstallmentList, Error, InstallmentList, ReturnType<typeof contractKeys.installments>>,
  'refetchInterval' | 'networkMode' | 'refetchOnMount'
>;

/**
 * API-TR-03 상환 회차. options 는 useContract 와 같다(갚기 확인 중이면 결과가 나올 때까지 다시 읽기, 실시간 소식이 끊길 때 대비).
 * refetchOnMount 'always' 는 들어올 때 캐시가 새것이어도 꼭 다시 읽는다(갚은 돈 들어옴 F5b, F6e)
 */
export function useInstallments(contractId: number | undefined, options: UseInstallmentsOptions = {}) {
  return useQuery({
    queryKey: contractKeys.installments(contractId ?? 0),
    queryFn: () => getInstallments(contractId as number),
    enabled: contractId !== undefined,
    refetchInterval: options.refetchInterval,
    networkMode: options.networkMode,
    refetchOnMount: options.refetchOnMount,
  });
}

// ─── 끝난 약속 (F9c, F9d, F9e, 탁유진 13번) ──────────────

/** 끝난 약속 목록(F9d)의 오늘 'YYYY-MM-DD'. 기간 칩(「3개월」)이 이날을 끝 날짜로 채운다. 목업은 이야기 오늘(2027-03-31), 실제는 한국 날짜 */
export function closedListToday(now: number = Date.now()): string {
  return USE_MOCK ? CLOSED_TODAY : new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** 주소 값 ?devState= 로 목업 상황을 고르는 끝난 약속 화면 */
export type ClosedDevScreen = 'F9c' | 'F9d' | 'F9e';

/** 개발 모드 주소 ?devState= 값을 끝난 약속 목업 상황으로(화면마다 피그마 상태 이름) */
const CLOSED_DEV_STATES: Readonly<Record<ClosedDevScreen, Readonly<Record<string, ClosedScenario>>>> = {
  F9c: { b1: 'pdfGenerating', b2: 'docsMaking', a1: 'pdfFailed', a2: 'loadFail', docFail: 'docFail', half: 'certMaking', late: 'docsLate', receipt: 'receiptLate' },
  F9d: { a1: 'loadFail', b3: 'empty' },
  F9e: {
    b4: 'pdfGenerating',
    b5: 'pdfFailed',
    a1: 'loadFail',
    a2: 'notParty',
    recent: 'endedRecent',
    making: 'docsMaking',
    docFail: 'docFail',
    half: 'certMaking',
    late: 'docsLate',
    receipt: 'receiptLate',
  },
};

/**
 * 그 주소의 목업 상황(개발 모드 목업에서만). 값이 없거나 모르는 값이면 정본(normal).
 * 개발 모드가 아니면(실제 빌드, 테스트) null(테스트는 setClosedScenario 로 직접 고른다)
 */
export function closedDevScenario(screen: ClosedDevScreen, devState: string | undefined): ClosedScenario | null {
  if (!USE_MOCK || !__DEV__) return null;
  return (devState && CLOSED_DEV_STATES[screen][devState]) || 'normal';
}

/** 끝난 약속 화면이 열릴 때 목업 상황을 고른다(features/done useClosedDevState 가 부름). 앞 상황과 달라졌으면 true */
export function setClosedDevState(screen: ClosedDevScreen, devState: string | undefined): boolean {
  const next = closedDevScenario(screen, devState);
  if (next === null) return false;
  const changed = next !== closedScenario();
  setClosedScenario(next);
  return changed;
}

/** 지금 목업이 그 주소의 상황인지 */
export function isClosedDevStateOn(screen: ClosedDevScreen, devState: string | undefined): boolean {
  return closedDevScenario(screen, devState) === closedScenario();
}

/**
 * 끝난 약속 목업(1301~1307)에서 읽는 쿼리인지: 약속, 회차, 문서 목록, 문서, 끝난 약속 목록(contractKeys, documentKeys, closedDocumentKeys 모양).
 * 목업 상황이 바뀌면 이 캐시만 비운다(홈과 다른 약속의 캐시는 그대로)
 */
export function isClosedMockKey(key: readonly unknown[]): boolean {
  const [area, kind, id] = key;
  if (area === 'contracts') return kind === 'list' ? id === 'CLOSED' : (kind === 'detail' || kind === 'installments') && isClosedStoryContract(Number(id));
  if (area !== 'documents') return false;
  if (kind === 'contract' || kind === 'signed') return isClosedStoryContract(Number(id));
  return (kind === 'detail' || kind === 'payoff' || kind === 'certificate') && isClosedStoryDocument(Number(id));
}

/**
 * 끝난 약속 목록(F9d, API-CTR-01 scope=CLOSED). 다음 쪽은 fetchNextPage 로 잇고, 다시 읽으면 읽어 둔 쪽을 모두 새로 읽는다.
 * 찾기, 기간, 상태를 바꾸면 첫 쪽부터 읽고, 새 결과가 오기 전에는 앞 결과를 그대로 둔다(목록이 깜빡이지 않게).
 * 조건 없는 목록은 내 정보(F10a)가 읽어 둔 첫 쪽(list)이 있으면 그것부터 그린다. 아직 읽은 적 없을 때만 쓰고, 화면이 뒤에서 새로 읽는다(useRereadClosedLists).
 * 인터넷이 끊겨도 읽기를 시작해 실패 안내(a1)까지 간다(networkMode always)
 */
export function useClosedContracts(filter: ClosedFilter = {}) {
  const client = useQueryClient();
  const everything = Object.values(filter).every((value) => value === undefined);
  const known = () => (everything ? client.getQueryState<ContractListResponse>(contractKeys.list('CLOSED')) : undefined);
  return useInfiniteQuery({
    queryKey: contractKeys.closedPagesOf(filter),
    queryFn: ({ pageParam }) => listContracts('CLOSED', { ...filter, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialData: () => {
      const first = known()?.data;
      return first && { pages: [first], pageParams: [undefined] };
    },
    initialDataUpdatedAt: () => known()?.dataUpdatedAt,
    placeholderData: keepPreviousData,
    networkMode: 'always',
  });
}

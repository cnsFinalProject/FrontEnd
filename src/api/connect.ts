// 상대 연결(F2a~F2d) API · 주인: 진성민
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
// 화면 번호는 피그마 「1208 프론트」 F2a~F2e(12.10 반영본)와 기능명세 F-CTR-04~09 화면 열 기준이다.
//   API-CTR-04  POST /join                                  계약 생성(QR 열기 F2a s2, 아이디로 초대 F2b a2 「보낼까요?」)
//   API-CTR-05  POST /contracts/{contractId}/qr             QR 갱신(30초마다, F2a s2, useQrToken)
//   API-CTR-06  POST /join/{token}                          QR 스캔(F2d s1)
//   API-CTR-07  POST /contracts/{contractId}/confirm        상대 확인, 찍은 사람이 먼저(F2d s2 「맞아요」)
//   API-CTR-08  POST /contracts/{contractId}/approve        연결 승인, 띄운 사람(F2a s4 「맞아요」)
//   API-CTR-09  POST /contracts/{contractId}/reject         연결 거절 「아니에요」 확인창(F2a a3, F2d a2) → F2e
//   API-CTR-10  POST /contracts/{contractId}/cancel         연결 끊기 확인창(F2a a4, F2d a4) → F2e, QR 닫기(F2a s2), 보낸 초대 거두기(F2b a3).
//                                                            body version(API-CTR-02 의 값). 그사이 상대가 찍었으면 409 VERSION_CONFLICT (v0.6.30)
//   API-CTR-11  GET  /join/invitee?loginId=                 초대 대상 조회(F2b s1)
//   API-CTR-12  GET  /contracts/{contractId}/invite         초대 조회, 초대받은 사람만(F2c s2)
//   API-CTR-13  POST /contracts/{contractId}/invite/accept  초대 수락(F2c s2 「맞아요, 시작할게요」)
//   API-CTR-14  POST /contracts/{contractId}/invite/decline 초대 거절(F2c a3 「이 초대를 거절할까요?」)
// 연결 중 상태(상대 이름, 차례, 끝난 이유)는 API-CTR-02 getContract(src/api/contract.ts)로 다시 읽는다.
// 상대가 끊어서 끝난 연결(CONNECT_REJECTED, CONNECT_CANCELLED)은 F2a a2, F2d a3 「연결이 끊겼어요」, 내가 끊은 뒤는 F2e 「연결 안 됨」.
// 상태를 바꾸는 함수는 아래 use… 훅으로 부르면 성공, 실패 모두(onSettled) 뒤 계약 상세, 목록, 받은 초대를 다시 읽는다.
// 단 초대 수락, 거절이 성공하면 그 초대를 「받거나 거절함」으로 표시하고(src/api/connectRefresh.ts), 그 초대 조회는 그 뒤로 다시 읽지 않는다.
// 다시 부르면 INVALID_STATE(409)라 F2c s3 이 오류로 바뀌기 때문이다. useInvite 가 표시된 초대를 꺼 두어(enabled false, 비활성)
// 다시 마운트, 창 포커스, 나중의 connectKeys 무효화에서도 부르지 않고, 받아 둔 초대 값은 화면을 떠나도 캐시에 남긴다.
// 남은 값은 받거나 거절하기 전의 것이라, 화면(F2c)은 useInviteHandled 로 표시를 보고 그 뒤는 계약 상세(API-CTR-02)로 그린다.
// 다시 읽기 전에 하던 조회를 먼저 멈춘다. 요청 전 상태를 받던 첫 조회가 요청 뒤 상태를 덮지 않게 하려는 것이다.
// 실시간 알림 RT-01~05 를 받을 때도 contractKeys 와 connectKeys 를 무효화한다(실시간 연결은 아직 없음). 표시된 초대는 이때도 다시 읽지 않는다.

import { type QueryClient, type QueryKey, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { request, USE_MOCK } from '@/api/client';
import { contractKeys } from '@/api/contract';
import {
  inviteQueryEnabled,
  isInviteHandled,
  qrRefreshDelay,
  qrStaleTime,
  qrRetryDelay,
  qrShouldRetry,
  type QrView,
  refreshAfterConnectChange,
  settledHandledInvite,
  subscribeInviteHandled,
  withSkew,
} from '@/api/connectRefresh';
import { mockCall } from '@/api/mock';
import * as store from '@/api/mock/fixtures/connect';
import { sessionGeneration } from '@/lib/session';
import type {
  CancelConnectResult,
  ConnectedResult,
  DeclineInviteResult,
  Invite,
  Invitee,
  JoinRequest,
  JoinResponse,
  PeerConfirmResult,
  QrToken,
  RejectConnectResult,
  ScanResult,
} from '@/types';

const contractPath = (contractId: number, action: string) => `/contracts/${encodeURIComponent(String(contractId))}/${action}`;

/** API-CTR-04 계약 생성. 주계좌가 없으면 ONBOARDING_INCOMPLETE(403, details.nextStep) → F2a a0 */
export async function createJoin(body: JoinRequest): Promise<JoinResponse> {
  if (USE_MOCK) return mockCall((flags) => store.createJoin(body, flags));
  return request<JoinResponse>('/join', { method: 'POST', body });
}

/** API-CTR-05 QR 갱신. 3분이 지나면 JOIN_EXPIRED → F2a a1 */
export async function refreshQr(contractId: number): Promise<QrToken> {
  if (USE_MOCK) return mockCall((flags) => store.refreshQr(contractId, flags));
  return request<QrToken>(contractPath(contractId, 'qr'), { method: 'POST' });
}

/** API-CTR-06 QR 스캔. JOIN_EXPIRED, JOIN_ALREADY_USED, SELF_SCAN → F2d a1 */
export async function scanQr(token: string): Promise<ScanResult> {
  if (USE_MOCK) return mockCall((flags) => store.scanQr(token, flags));
  return request<ScanResult>(`/join/${encodeURIComponent(token)}`, { method: 'POST' });
}

/** API-CTR-07 상대 확인(찍은 사람이 「맞아요」) */
export async function confirmPeer(contractId: number): Promise<PeerConfirmResult> {
  if (USE_MOCK) return mockCall((flags) => store.confirmPeer(contractId, flags));
  return request<PeerConfirmResult>(contractPath(contractId, 'confirm'), { method: 'POST', body: { answer: 'YES' } });
}

/** API-CTR-08 연결 승인(띄운 사람이 「맞아요」). 찍은 사람이 먼저 답한 뒤에만 받는다 */
export async function approveConnect(contractId: number): Promise<ConnectedResult> {
  if (USE_MOCK) return mockCall((flags) => store.approveConnect(contractId, flags));
  return request<ConnectedResult>(contractPath(contractId, 'approve'), { method: 'POST', body: { answer: 'YES' } });
}

/** API-CTR-09 연결 거절(상대 확인에서 내 차례에 「아니에요」). 내 차례가 아니면 INVALID_STATE */
export async function rejectConnect(contractId: number): Promise<RejectConnectResult> {
  if (USE_MOCK) return mockCall((flags) => store.rejectConnect(contractId, flags));
  return request<RejectConnectResult>(contractPath(contractId, 'reject'), { method: 'POST' });
}

/** API-CTR-10 연결 끊기 요청. version 은 방금 읽은 상세(API-CTR-02)의 값 */
export type CancelConnectRequest = { contractId: number; version: number };

/**
 * API-CTR-10 연결 끊기, QR 닫기(WAITING_PEER), 또는 상대가 수락하기 전까지 보낸 초대 거두기(열어 본 것은 상관없음).
 * 서버가 version 을 대조해 그사이 상대가 움직였으면(QR 을 찍음 등) VERSION_CONFLICT(409)로 막는다. 화면은 상세를 다시 읽고 구역을 다시 고른다
 */
export async function cancelConnect({ contractId, version }: CancelConnectRequest): Promise<CancelConnectResult> {
  if (USE_MOCK) return mockCall((flags) => store.cancelConnect(contractId, flags, Date.now(), version));
  return request<CancelConnectResult>(contractPath(contractId, 'cancel'), { method: 'POST', body: { version } });
}

/** API-CTR-11 초대 대상 조회. 아이디는 @ 없이. INVITEE_NOT_FOUND → F2b a1, SELF_INVITE → F2b a1b */
export async function findInvitee(loginId: string): Promise<Invitee> {
  if (USE_MOCK) return mockCall((flags) => store.findInvitee(loginId, flags));
  // 명세가 아이디를 query 로 받는다. 개인정보 규칙과 맞는지 백엔드 확인 중(src/api/MISSING.md)
  return request<Invitee>('/join/invitee', { query: { loginId } });
}

/** API-CTR-12 초대 조회. NOT_INVITEE(403) → F2c a2, INVITE_EXPIRED(410) → F2c a1, INVITE_WITHDRAWN(410) → F2c a4 */
export async function getInvite(contractId: number): Promise<Invite> {
  if (USE_MOCK) return mockCall((flags) => store.getInvite(contractId, flags));
  return request<Invite>(contractPath(contractId, 'invite'));
}

/** API-CTR-13 초대 수락(「맞아요, 시작할게요」). 받으면 바로 협상, 차례는 빌리는 사람 */
export async function acceptInvite(contractId: number): Promise<ConnectedResult> {
  if (USE_MOCK) return mockCall((flags) => store.acceptInvite(contractId, flags));
  return request<ConnectedResult>(contractPath(contractId, 'invite/accept'), { method: 'POST' });
}

/** API-CTR-14 초대 거절(「제 상대가 아니에요」). 응답은 status 만 */
export async function declineInvite(contractId: number): Promise<DeclineInviteResult> {
  if (USE_MOCK) return mockCall((flags) => store.declineInvite(contractId, flags));
  return request<DeclineInviteResult>(contractPath(contractId, 'invite/decline'), { method: 'POST' });
}

export const connectKeys = {
  all: ['connect'] as const,
  invite: (contractId: number) => ['connect', 'invite', contractId] as const,
  /** 띄운 QR 값(F2a s2). 첫 값은 useCreateJoin 이 응답을 받은 순간 넣는다(seedQrToken) */
  qr: (contractId: number) => ['connect', 'qr', contractId] as const,
  /** 찍기 응답(F2d, API-CTR-06). useScanQr 가 넣고 useScanResult 가 읽는다. 다시 부르는 API 가 없어 캐시에만 있다 */
  scan: (contractId: number) => ['connect', 'scan', contractId] as const,
};

/** 계약 생성(API-CTR-04) 응답의 첫 QR 값을 캐시에 넣는다. 그러면 s2 가 열릴 때 refreshQr 를 한 번 덜 부른다 */
export function seedQrToken(queryClient: QueryClient, join: JoinResponse, receivedAt = Date.now()): void {
  if (!join.token || !join.tokenExpiresAt) return;
  const qr: QrToken = { token: join.token, tokenExpiresAt: join.tokenExpiresAt, expiresAt: join.expiresAt };
  queryClient.setQueryData<QrView>(connectKeys.qr(join.contractId), withSkew(qr, receivedAt));
}

/**
 * 띄운 QR 값(F2a s2, API-CTR-05). 값마다 서버 시계와 폰 시계의 차이(skew)를 붙여(connectRefresh.ts withSkew),
 * 새로 받는 때(값의 끝 2초 전)와 화면의 3분 막대를 서버 시계로 잰다(F-CTR-05). 폰 시계가 어긋나도 30초마다 한 번만 부른다.
 * 앱이 백그라운드에 있던 동안 받을 때를 지나쳤으면, 돌아왔을 때(포커스) 받은 시각 기준으로 낡았는지(qrStaleTime) 보고 바로 받는다.
 * 첫 값이 캐시에 없으면(주소로 다시 열기, 새로고침) 바로 refreshQr 로 받는다. 토큰은 주소에 넣지 않는다(AGENTS.md 5).
 * enabled 는 화면이 「기다리는 중(WAITING_PEER)」이고 화면에 보일 때만 켠다. 상대가 찍으면 끄고 더 받지 않는다(F-CTR-05 「한 번 찍힌 QR은 바로 버린다」).
 * 실패하면 1, 2, 4초 뒤 3번까지 다시 해 보고(끝난 연결 JOIN_EXPIRED, 상태 바뀜 INVALID_STATE 는 바로 실패), 그래도 실패하면 멈춘다.
 * 화면이 「다시 받기」(refetch)로 다시 부른다. 3분이 지나면 JOIN_EXPIRED → 화면이 계약 상세를 다시 읽어 a1 을 연다
 */
export function useQrToken(contractId: number | undefined, options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const key = connectKeys.qr(contractId ?? 0);
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const qr = await refreshQr(contractId as number);
      return withSkew(qr, Date.now(), queryClient.getQueryData<QrView>(key)?.skew);
    },
    enabled: (options?.enabled ?? true) && contractId !== undefined,
    // 받은 시각 기준(TanStack 규칙). 새로 받을 때가 되면 0 이 된다
    staleTime: (query) => (query.state.data ? qrStaleTime(query.state.data, query.state.dataUpdatedAt, Date.now()) : 0),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data || query.state.status === 'error') return false;
      return qrRefreshDelay(data.tokenExpiresAt, Date.now() + data.skew);
    },
    // 포커스가 돌아오면 새로 받을 때가 지난 값(낡음)만 바로 다시 받는다
    refetchOnWindowFocus: true,
    retry: qrShouldRetry,
    retryDelay: qrRetryDelay,
  });
}

/**
 * 초대 대상 조회(F2b s1 「찾기」, API-CTR-11). 조회지만 누를 때만 부르므로 mutation 으로 둔다(이름과 휴대폰 일부가 쿼리 캐시에 남지 않게).
 * 계약을 바꾸지 않아 다시 읽을 것이 없다. networkMode always: 인터넷이 끊겨도 바로 실패로 끝낸다.
 * 늦게 온 앞 결과는 화면이 버린다(hooks/inviteForm.ts)
 */
export function useFindInvitee() {
  return useMutation({ mutationFn: findInvitee, networkMode: 'always', gcTime: 0 });
}

export type UseInviteOptions = {
  enabled?: boolean;
  /** 다시 읽기 간격. F2c s2 는 보이는 동안 3초마다 읽어 만료와 거둠을 알아챈다 */
  refetchInterval?: number | false | ((query: { state: { error: unknown } }) => number | false);
};

/**
 * 받은 초대(F2c). 초대받은 아이디로 로그인한 뒤에만 부른다(F-CTR-08). options.enabled 로 화면이 더 끌 수 있다.
 * 이 기기에서 이 초대를 받거나 거절한 뒤(useAcceptInvite, useDeclineInvite 성공)에는 enabled 가 false 가 되어 다시 부르지 않고,
 * 받아 둔 값은 화면을 떠나 오래 지나도(기본 gcTime 5분) 지우지 않는다(gcTime Infinity). 다만 처리하기 전의 값이라 그대로 s2 를 그리면 안 되고,
 * 화면은 useInviteHandled 로 보고 계약 상세(API-CTR-02)로 구역을 고른다. 다른 초대 번호는 따로 부른다.
 * 표시는 DEV 패널 「연결 목업 처음으로」나 removeQueries, clear 로 쿼리를 직접 지울 때 풀린다
 */
export function useInvite(contractId: number | undefined, options?: UseInviteOptions) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: connectKeys.invite(contractId ?? 0),
    queryFn: () => getInvite(contractId as number),
    enabled: inviteQueryEnabled(queryClient, (options?.enabled ?? true) && contractId !== undefined),
    // 만료와 거둔 초대(410), 다른 계정(403)은 다시 불러도 같은 답이라 재시도하지 않는다
    retry: false,
    refetchInterval: options?.refetchInterval,
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다(멈춘 채 「다시 불러오기」가 끝나지 않게)
    networkMode: 'always',
  });
}

/** 이 기기에서 이 초대를 받거나 거절했는지(connectRefresh.ts). 표시는 요청이 끝날 때 붙고 그때 화면도 바로 다시 그려진다 */
export function useInviteHandled(contractId: number): boolean {
  const queryClient = useQueryClient();
  const handled = () => isInviteHandled(queryClient, connectKeys.invite(contractId));
  return useSyncExternalStore(subscribeInviteHandled, handled, handled);
}

const INVITE_REPLY_KEY = ['connect', 'inviteReply'] as const;

/**
 * 이 초대의 받기나 거절이 도는 중인지(끝나고 받은 초대를 다시 읽을 때까지). 보낸 화면을 나갔다 다시 열어도 참이라 또 보내지 않게 잠근다(F2c).
 * 로그아웃, 로그인은 queryClient.clear 로 요청 기록도 지우므로 앞 계정의 요청이 다음 계정을 잠그지 않는다
 */
export function useInviteReplying(contractId: number): boolean {
  return useIsMutating({ mutationKey: INVITE_REPLY_KEY, predicate: (mutation) => mutation.state.variables === contractId }) > 0;
}

/**
 * 연결 상태를 바꾸는 요청의 공통 훅. 성공하면 계약 상세와 목록(contractKeys.all), 받은 초대(connectKeys.all)를 다시 읽는다.
 * 실패해도 다시 읽는다: INVALID_STATE, VERSION_CONFLICT 는 「GET 다시 하고 화면을 고름」이 명세 규칙이다.
 * networkMode always: 인터넷이 끊겨도 바로 보내 NETWORK_ERROR 로 끝낸다. 기본값(online)이면 멈춰 있다가 연결될 때 저절로 확인이나 끊기가 나간다.
 * handledInvite 를 주면 성공했을 때 그 초대를 받거나 거절했다고 표시하고, 그 초대 조회만 빼고 다시 읽는다(src/api/connectRefresh.ts).
 * 이때(F2c)는 받은 초대만 다시 읽기를 기다리고, 홈 목록과 금액 요약은 기다리지 않는다(답이 늦으면 뒤로와 실패 안내가 멈춰서).
 * 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 늦게 온 응답으로 표시하거나 다시 읽지 않는다(user.ts 와 같게).
 * 토큰 재발급(API-USR-12)을 만들 때 이 번호를 올리면 받기에 성공해도 표시가 붙지 않는다. 올리지 않는다(src/lib/session.ts sessionGeneration)
 */
function useConnectMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  handledInvite?: (variables: TVariables) => QueryKey,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: handledInvite ? INVITE_REPLY_KEY : undefined,
    mutationFn,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSettled: (_data, error, variables, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      return refreshAfterConnectChange(
        queryClient,
        [contractKeys.all, connectKeys.all],
        settledHandledInvite(error, variables, handledInvite),
        handledInvite ? [connectKeys.all] : undefined,
      );
    },
  });
}

/** F2a s2, F2b a2 */
export function useCreateJoin() {
  const queryClient = useQueryClient();
  // QR 첫 값은 응답을 받은 그 순간의 시각으로 캐시에 넣는다(서버 시계 어림, connectRefresh.ts qrClockSkew).
  // 화면의 onSuccess 는 훅의 다시 읽기(onSettled)를 기다린 뒤에 불려 그 시각이 늦어지므로 여기서 넣는다
  return useConnectMutation(async (body: JoinRequest) => {
    const sentIn = sessionGeneration();
    const join = await createJoin(body);
    // 그사이 계정이 바뀌었으면 앞 계정의 QR 을 남기지 않는다
    if (sentIn === sessionGeneration()) seedQrToken(queryClient, join, Date.now());
    return join;
  });
}
/** 이 기기에서 찍은 응답 + 응답을 받은 폰 시각(receivedAt, 찍은 뒤 붙잡기를 서버 시계 joinedAt 대신 폰 시계로 재려고) */
export type ScanView = ScanResult & { receivedAt: number };

/**
 * F2d s1 찍기. 응답(상대 이름, 휴대폰 일부, 내 주계좌, 찍은 시각)을 받은 순간 그 폰 시각과 함께 connectKeys.scan 에 넣는다.
 * 상세(API-CTR-02)에는 내 주계좌가 없어서, s2 「내 주계좌」는 useMe 를 먼저 쓰고 아직 못 읽었을 때 이 값으로 그린다. 토큰은 넣지 않는다
 */
export function useScanQr() {
  const queryClient = useQueryClient();
  return useConnectMutation(async (token: string) => {
    const sentIn = sessionGeneration();
    const result = await scanQr(token);
    // 그사이 계정이 바뀌었으면 앞 계정이 본 상대 이름, 주계좌를 남기지 않는다
    if (sentIn === sessionGeneration()) {
      queryClient.setQueryData<ScanView>(connectKeys.scan(result.contractId), { ...result, receivedAt: Date.now() });
    }
    return result;
  });
}

/**
 * 이 기기에서 찍은 응답(useScanQr 가 넣은 값). 서버에 다시 묻지 않는다(enabled false, 무효화에도 다시 부르지 않음).
 * 화면이 보는 동안은 지우지 않고, 앱을 새로 열면 없다
 */
export function useScanResult(contractId: number | undefined) {
  const queryClient = useQueryClient();
  const key = connectKeys.scan(contractId ?? 0);
  return useQuery({
    queryKey: key,
    queryFn: () => queryClient.getQueryData<ScanView>(key) ?? null,
    enabled: false,
    staleTime: Infinity,
  });
}
/** F2d s2 */
export const useConfirmPeer = () => useConnectMutation(confirmPeer);
/** F2a s4 */
export const useApproveConnect = () => useConnectMutation(approveConnect);
/** F2a a3, F2d a2 */
export const useRejectConnect = () => useConnectMutation(rejectConnect);
/** F2a a4, F2d a4, F2b a3 */
export const useCancelConnect = () => useConnectMutation(cancelConnect);
/** F2c s2 */
export const useAcceptInvite = () => useConnectMutation(acceptInvite, connectKeys.invite);
/** F2c a3 */
export const useDeclineInvite = () => useConnectMutation(declineInvite, connectKeys.invite);

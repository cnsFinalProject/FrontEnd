// 연결 훅(src/api/connect.ts)이 요청을 마친 뒤 다시 읽을 것, 받거나 거절한 초대 표시 · 주인: 진성민
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { hashKey, QueryObserver, type QueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * 받거나 거절한 초대 조회(connectKeys.invite)의 queryHash. QueryClient 마다 따로 둔다.
 * 그 초대를 다시 부르면 INVALID_STATE(409)라, 표시된 초대 조회는 useInvite 가 꺼 둔다(inviteQueryEnabled).
 * 표시한 초대 조회는 gcTime 을 Infinity 로 바꿔 화면을 떠나 오래 지나도(기본 5분) 받아 둔 값과 표시가 함께 남는다(keepInviteData).
 * 그래서 쿼리가 캐시에서 지워지는 것은 removeQueries, clear 로 직접 지울 때뿐이고, 그때만 표시도 지운다.
 * 받아 둔 값이 없는데 꺼 두면 화면이 계속 로딩이라서다
 */
const handledInvites = new WeakMap<QueryClient, Set<string>>();

function handledSet(queryClient: QueryClient): Set<string> {
  let handled = handledInvites.get(queryClient);
  if (!handled) {
    const created = new Set<string>();
    queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'removed') created.delete(event.query.queryHash);
    });
    handledInvites.set(queryClient, created);
    handled = created;
  }
  return handled;
}

/**
 * 표시한 초대 조회가 gc 로 지워지지 않게 gcTime 을 Infinity 로 바꾼다. gcTime 은 큰 값이 남아 화면이 다시 붙어도 줄지 않는다.
 * 화면이 이미 떠나 지우기가 잡혀 있으면, 잠깐 붙였다 떼어 새 gcTime 으로 다시 잡는다(Infinity 라 잡지 않음).
 * 받아 둔 값이 없으면(첫 GET 이 끝나기 전에 수락이 성공) 화면은 수락 응답으로 F2c s3 을 그린다
 */
function keepInviteData(queryClient: QueryClient, inviteKey: QueryKey): void {
  const query = queryClient.getQueryCache().find({ queryKey: inviteKey, exact: true });
  if (!query) return;
  query.setOptions({ ...query.options, gcTime: Infinity });
  if (query.getObserversCount() === 0) {
    const observer = new QueryObserver(queryClient, {
      queryKey: inviteKey,
      queryFn: query.options.queryFn,
      gcTime: Infinity,
      enabled: false,
    });
    observer.subscribe(() => undefined)();
  }
}

/** 초대 수락, 거절이 성공했다고 표시한다. 이 뒤로 그 초대 조회는 다시 부르지 않고, 받아 둔 값은 캐시에 남긴다 */
export function markInviteHandled(queryClient: QueryClient, inviteKey: QueryKey): void {
  handledSet(queryClient).add(hashKey(inviteKey));
  keepInviteData(queryClient, inviteKey);
}

export function isInviteHandled(queryClient: QueryClient, inviteKey: QueryKey): boolean {
  return handledInvites.get(queryClient)?.has(hashKey(inviteKey)) ?? false;
}

/** 받거나 거절한 표시를 모두 지운다. DEV 패널 「연결 목업 처음으로」가 목업과 함께 부른다 */
export function clearHandledInvites(queryClient: QueryClient): void {
  handledInvites.get(queryClient)?.clear();
}

/**
 * useInvite 의 enabled. 표시된 초대 조회는 false 라 쿼리가 비활성(inactive)이 되어, TanStack Query v5 가
 * 다시 마운트(refetchOnMount), 창 포커스(refetchOnWindowFocus), 무효화(refetchType 'active')에서 다시 부르지 않는다.
 * 꺼져 있어도 받아 둔 값이 있으면 화면은 그 값을 그린다(status 'success').
 * 함수라서 화면이 다시 그려지기 전에도 바로 적용된다
 */
export function inviteQueryEnabled(queryClient: QueryClient, enabled: boolean) {
  return (query: { queryHash: string }): boolean =>
    enabled && !(handledInvites.get(queryClient)?.has(query.queryHash) ?? false);
}

/** 요청이 끝난 뒤 빼고 다시 읽을 초대 조회. 성공했을 때만 주고, 실패하면 초대도 다시 읽는다(INVALID_STATE 는 GET 다시) */
export function settledHandledInvite<TVariables>(
  error: unknown,
  variables: TVariables,
  handledInvite?: (variables: TVariables) => QueryKey,
): QueryKey | undefined {
  return error === null && handledInvite ? handledInvite(variables) : undefined;
}

/**
 * keys 아래 쿼리를 무효화해 다시 읽는다. handledInvite 를 주면 그 초대를 받거나 거절했다고 표시하고(markInviteHandled),
 * 하던 요청도 멈추고, 이번 무효화에서도 뺀다. 같은 화면(F2c s3 연결됨)이 409 오류로 바뀌지 않게 하려는 것이다.
 * 무효화 전에 keys 아래 하던 요청을 먼저 멈춘다. 받아 둔 값이 없는 첫 조회는 무효화가 하던 요청을 그대로 기다려,
 * 요청 전 상태(WAITING_PEER 등)가 캐시에 남기 때문이다. 멈추면 무효화가 새로 부른다.
 * removeQueries 는 쓰지 않는다. 화면이 아직 그 쿼리를 보고 있으면 다음 렌더에서 새로 만들어 다시 부른다
 */
export async function refreshAfterConnectChange(
  queryClient: QueryClient,
  keys: readonly QueryKey[],
  handledInvite?: QueryKey,
): Promise<void> {
  const skipHash = handledInvite ? hashKey(handledInvite) : undefined;
  if (handledInvite) {
    markInviteHandled(queryClient, handledInvite);
    await queryClient.cancelQueries({ queryKey: handledInvite, exact: true });
  }
  const refreshed = (queryKey: QueryKey) => ({
    queryKey,
    predicate: (query: { queryHash: string }) => query.queryHash !== skipHash,
  });
  await Promise.all(keys.map((queryKey) => queryClient.cancelQueries(refreshed(queryKey))));
  await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries(refreshed(queryKey))));
}

/** QR 값을 새로 받는 때: 서버가 준 값의 끝(tokenExpiresAt) 몇 초 전. 찍는 사람이 끝나 가는 값을 찍지 않게 */
export const QR_REFRESH_LEAD_MS = 2_000;
/** 다시 받기 간격의 바닥. 시계가 어긋나거나 이미 지난 값이어도 쉬지 않고 부르지 않게 */
export const QR_REFRESH_MIN_MS = 1_000;

/**
 * 지금 QR 값을 언제 새로 받을지(밀리초 뒤). tokenExpiresAt 2초 전, 이미 지났거나 읽을 수 없는 값이면 바닥 1초.
 * useQrToken(src/api/connect.ts)의 refetchInterval, staleTime 이 쓴다
 */
export function qrRefreshDelay(tokenExpiresAt: string | null | undefined, now: number): number {
  const end = tokenExpiresAt ? Date.parse(tokenExpiresAt) : NaN;
  if (Number.isNaN(end)) return QR_REFRESH_MIN_MS;
  return Math.max(QR_REFRESH_MIN_MS, end - QR_REFRESH_LEAD_MS - now);
}

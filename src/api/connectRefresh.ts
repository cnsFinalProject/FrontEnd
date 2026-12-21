// 연결 훅(src/api/connect.ts)이 요청을 마친 뒤 다시 읽을 것, 받거나 거절한 초대 표시 · 주인: 진성민
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { hashKey, QueryObserver, type QueryClient, type QueryKey } from '@tanstack/react-query';

import type { QrToken } from '../types/index.ts';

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
  handledListeners.forEach((listener) => listener());
}

const handledListeners = new Set<() => void>();

/** 표시가 붙는 순간을 듣는다(useInviteHandled). 앞 화면에서 보낸 받기가 끝났을 때 다시 연 화면의 버튼을 바로 치우려고 */
export function subscribeInviteHandled(listener: () => void): () => void {
  handledListeners.add(listener);
  return () => {
    handledListeners.delete(listener);
  };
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
 * removeQueries 는 쓰지 않는다. 화면이 아직 그 쿼리를 보고 있으면 다음 렌더에서 새로 만들어 다시 부른다.
 * waitFor 를 주면 모두 다시 읽되 그 키만 기다린다. 화면 아래에 떠 있는 홈 목록의 답이 늦어도 요청이 끝난 것으로 된다(F2c)
 */
export async function refreshAfterConnectChange(
  queryClient: QueryClient,
  keys: readonly QueryKey[],
  handledInvite?: QueryKey,
  waitFor: readonly QueryKey[] = keys,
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
  const reads = keys.map((queryKey) => ({ queryKey, done: queryClient.invalidateQueries(refreshed(queryKey)) }));
  const waits = new Set(waitFor.map((queryKey) => hashKey(queryKey)));
  await Promise.all(reads.filter(({ queryKey }) => waits.has(hashKey(queryKey))).map(({ done }) => done));
}

/**
 * 요청이 끝난 때(settledAt) 뒤로 queryKey 를 새로 읽지 못했으면 화면에 남은 값을 받은 시각, 읽었으면 null.
 * 무효화는 다시 읽기가 실패하거나(오류) 멈춰도(오프라인) 조용히 끝나므로, 받은 시각으로 본다
 */
export function unreadSince(queryClient: QueryClient, queryKey: QueryKey, settledAt: number): number | null {
  const updatedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
  return updatedAt < settledAt ? updatedAt : null;
}

/** QR 값 한 개의 유효 시간 30초(API-CTR-05) */
export const QR_TOKEN_TTL_MS = 30_000;
/** QR 값을 새로 받는 때: 서버가 준 값의 끝(tokenExpiresAt) 몇 초 전. 찍는 사람이 끝나 가는 값을 찍지 않게 */
export const QR_REFRESH_LEAD_MS = 2_000;
/** 다시 받기 간격의 바닥. 시계가 어긋나거나 이미 지난 값이어도 쉬지 않고 부르지 않게 */
export const QR_REFRESH_MIN_MS = 1_000;

/** 화면이 쓰는 QR 값: 서버 응답 + 서버 시계와 폰 시계의 차이(skew = 서버 − 폰, 밀리초) */
export type QrView = QrToken & { skew: number };

/**
 * 받은 QR 값으로 서버 시계와 폰 시계의 차이를 어림한다(F-CTR-05 「만료는 서버 시계」).
 * 갓 만든 값의 끝은 「서버가 만든 시각 + 30초」라서, 받은 순간(폰 시계)의 서버 시각 ≈ tokenExpiresAt − 30초.
 * 연결 끝(expiresAt)에 잘린 마지막 값은 30초가 아니라서 어림할 수 없다(null).
 * 오차 방향: 받은 시각은 서버가 만든 뒤 통신 시간(L)만큼 늦으므로, 어림한 서버 시각은 실제보다 L 만큼 이르다.
 * 그래서 값이 실제보다 L 만큼 더 남은 것으로 보여 새로 받기가 L 만큼 늦어진다. 2초 앞당김(QR_REFRESH_LEAD_MS) 안에서 흡수한다(L < 2초).
 * 받은 시각은 응답을 받은 그 순간으로 잡아야 한다(다시 읽기 등 다른 일을 기다린 뒤로 잡으면 그만큼 오차가 커진다)
 */
export function qrClockSkew(qr: Pick<QrToken, 'tokenExpiresAt' | 'expiresAt'>, receivedAt: number): number | null {
  const tokenEnd = Date.parse(qr.tokenExpiresAt);
  const end = Date.parse(qr.expiresAt);
  if (Number.isNaN(tokenEnd) || Number.isNaN(end) || tokenEnd >= end) return null;
  return tokenEnd - QR_TOKEN_TTL_MS - receivedAt;
}

/** 받은 QR 에 시계 차이를 붙인다. 어림할 수 없으면 앞 값의 차이(없으면 0)를 그대로 쓴다 */
export function withSkew(qr: QrToken, receivedAt: number, previousSkew = 0): QrView {
  return { ...qr, skew: qrClockSkew(qr, receivedAt) ?? previousSkew };
}

/** 지금 QR 값을 새로 받을 때까지 남은 밀리초(서버 시계). 이미 지났으면 0 이하 */
export function qrRefreshIn(tokenExpiresAt: string | null | undefined, serverNow: number): number {
  const end = tokenExpiresAt ? Date.parse(tokenExpiresAt) : NaN;
  if (Number.isNaN(end)) return 0;
  return end - QR_REFRESH_LEAD_MS - serverNow;
}

/**
 * useQrToken 의 staleTime. TanStack Query 는 「받은 시각(dataUpdatedAt) + staleTime 이 지나면 낡음」으로 보므로,
 * 지금부터 새로 받을 때까지 남은 시간에 받은 뒤 지난 시간을 더해 받은 시각 기준 값으로 돌려준다.
 * 그래야 포커스가 돌아올 때 새로 받을 때가 된 값만 다시 받는다(받고 몇 초 뒤 포커스마다 다시 받지 않게)
 */
export function qrStaleTime(qr: QrView, dataUpdatedAt: number, now: number): number {
  return Math.max(0, qrRefreshIn(qr.tokenExpiresAt, now + qr.skew)) + Math.max(0, now - dataUpdatedAt);
}

/**
 * 지금 QR 값을 언제 새로 받을지(밀리초 뒤, 서버 시계로 잰 값). tokenExpiresAt 2초 전, 이미 지났거나 읽을 수 없는 값이면 바닥 1초.
 * useQrToken(src/api/connect.ts)의 refetchInterval 이 쓴다
 */
export function qrRefreshDelay(tokenExpiresAt: string | null | undefined, serverNow: number): number {
  return Math.max(QR_REFRESH_MIN_MS, qrRefreshIn(tokenExpiresAt, serverNow));
}

/** QR 받기를 다시 시도하지 않는 오류: 연결이 끝났거나 상태가 바뀐 것은 상세가 알려 준다 */
const QR_NO_RETRY = new Set(['JOIN_EXPIRED', 'INVALID_STATE', 'CONTRACT_NOT_FOUND', 'NOT_PARTY', 'UNAUTHENTICATED', 'SESSION_REPLACED']);

/** QR 받기 실패의 다시 시도: 위 오류가 아니면 3번까지 */
export function qrShouldRetry(failureCount: number, error: unknown): boolean {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : '';
  return !QR_NO_RETRY.has(code) && failureCount < 3;
}

/** 다시 시도 간격 1초, 2초, 4초(최대 8초) */
export function qrRetryDelay(attempt: number): number {
  return Math.min(1_000 * 2 ** attempt, 8_000);
}

// 연결 훅(src/api/connect.ts)이 요청을 마친 뒤 다시 읽을 것, 받거나 거절한 초대 표시 · 주인: 진성민
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * 받거나 거절한 초대 조회(connectKeys.invite)의 queryHash. QueryClient 마다 따로 둔다.
 * 그 초대를 다시 부르면 INVALID_STATE(409)라, 표시된 초대 조회는 useInvite 가 꺼 둔다(inviteQueryEnabled).
 * 캐시에서 그 쿼리가 지워지면(gc, clear) 표시도 지운다. 받아 둔 값이 없는데 꺼 두면 화면이 계속 로딩이라서다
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

/** 초대 수락, 거절이 성공했다고 표시한다. 이 뒤로 그 초대 조회는 다시 부르지 않는다 */
export function markInviteHandled(queryClient: QueryClient, inviteKey: QueryKey): void {
  handledSet(queryClient).add(hashKey(inviteKey));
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

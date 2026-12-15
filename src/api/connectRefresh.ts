// 연결 훅(src/api/connect.ts)이 요청을 마친 뒤 다시 읽을 것 · 주인: 진성민
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query';

/**
 * keys 아래 쿼리를 무효화해 다시 읽는다. handledInvite 를 주면 그 초대 조회만 빼고 하던 요청도 멈춘다.
 * 초대를 받거나 거절한 뒤 그 초대를 다시 부르면 INVALID_STATE(409)라, 같은 화면(F2c s3 연결됨)이 오류로 바뀌지 않게 하려는 것이다.
 * removeQueries 는 쓰지 않는다. 화면이 아직 그 쿼리를 보고 있으면 다음 렌더에서 새로 만들어 다시 부른다
 */
export async function refreshAfterConnectChange(
  queryClient: QueryClient,
  keys: readonly QueryKey[],
  handledInvite?: QueryKey,
): Promise<void> {
  const skipHash = handledInvite ? hashKey(handledInvite) : undefined;
  if (handledInvite) await queryClient.cancelQueries({ queryKey: handledInvite, exact: true });
  await Promise.all(
    keys.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, predicate: (query) => query.queryHash !== skipHash }),
    ),
  );
}

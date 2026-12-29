// 끝난 약속 화면(F9c, F9e)의 읽기가 「볼 수 없음」(domain/cannotSee)으로 끝났을 때 예전 내용을 감추는 규칙 하나, 주인 탁유진(13번, PR #83 코드래빗)
// 약속(DoneRoute, API-CTR-02), 회차(DoneRoute, API-TR-03), 문서 목록(useClosedData, API-DOC-02), 완납 확인서와 증명서(usePaidOffDocs, API-DOC-03)가 같이 쓴다.
// 볼 수 없음이 한 번 오면 그 뒤 다시 읽기가 다른 오류(인터넷 끊김, 5xx)로 끝나도 새로 읽어 성공할 때까지 거부를 풀지 않는다.
// TanStack Query 는 마지막 오류만 남기고 예전 data 를 그대로 두므로, 오류만 보면 NOT_PARTY 다음의 NETWORK_ERROR 에서 옛 내용이 되살아난다.
// 거부된 채 화면을 떠나면 캐시를 지워, 곧 돌아와도 예전 내용을 그리지 않는다. 다른 화면이 아직 쓰는 캐시는 지우지 않는다.
// 볼 수 없음이 온 적 없으면 예전 data 를 그대로 준다(캐시로 바로 그리기, 인터넷이 끊겨도 보이던 화면 유지).

import { hashKey, useQueryClient, type QueryKey, type UseQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { cannotSeeError, contractCannotSeeError } from '@/domain/cannotSee';

/** 이 규칙이 보는 읽기 결과. 오류를 바꿔 넘기는 화면(묶음 서명)도 있어 쓰는 값만 받는다 */
type SeenQuery<T> = Pick<UseQueryResult<T, Error>, 'data' | 'error' | 'dataUpdatedAt'>;

/**
 * 지금 보여도 되는 내용(data)과, 볼 수 없음으로 끝난 오류(denied). 볼 수 없음으로 끝나면 그때 갖고 있던 내용(받은 때 dataUpdatedAt)을
 * 버린 것으로 보고 data 는 undefined, denied 는 새 내용을 받을 때까지 그대로 둔다. 새로 받은 내용은 받은 때가 달라 다시 보인다.
 * 약속 전체를 볼 수 없다는 오류는 그 뒤에 온 「그 문서만 없음」으로 바꾸지 않는다
 */
export function useSeenRead<T>(query: SeenQuery<T>, queryKey: readonly unknown[]): { data: T | undefined; denied: Error | null } {
  const client = useQueryClient();
  const hash = hashKey(queryKey);
  const [saved, setSaved] = useState<{ hash: string; at: number; error: Error } | null>(null);
  const kept = saved?.hash === hash && saved.at === query.dataUpdatedAt ? saved.error : null;
  const fresh = cannotSeeError(query.error) ? query.error : null;
  const denied = fresh && !contractCannotSeeError(kept) ? fresh : kept;
  if (denied && denied !== kept) setSaved({ hash, at: query.dataUpdatedAt, error: denied });

  // 화면을 떠날 때 거부된 채면 캐시를 지운다
  const leaving = useRef<readonly unknown[] | null>(null);
  useEffect(() => {
    leaving.current = denied ? queryKey : null;
  });
  useEffect(
    () => () => {
      const key = leaving.current;
      leaving.current = null;
      // 같이 닫히는 부품이 모두 구독을 끊은 뒤에 본다. 아래 깔린 다른 화면이 쓰는 중이면(active) 그대로 둔다
      if (key) queueMicrotask(() => client.removeQueries({ queryKey: key, exact: true, type: 'inactive' }));
    },
    [client],
  );
  return { data: denied ? undefined : query.data, denied };
}

/**
 * 한꺼번에 읽는 여러 개(useQueries)에 쓰는 같은 규칙: 읽기마다 볼 수 없음으로 끝난 오류(denied)를 차례대로 준다. 없으면 null.
 * 새로 읽혀 받은 때가 달라지면 그 읽기만 풀리고, 떠날 때 거부된 읽기의 캐시만 지운다(탁유진 27번 묶음 서명 더함)
 */
export function useSeenReads(reads: readonly { query: SeenQuery<unknown>; queryKey: QueryKey }[]): (Error | null)[] {
  const client = useQueryClient();
  const [saved, setSaved] = useState<Readonly<Record<string, { at: number; error: Error }>>>({});
  const rows = reads.map(({ query, queryKey }) => {
    const hash = hashKey(queryKey);
    const at = query.dataUpdatedAt;
    const kept = saved[hash]?.at === at ? saved[hash].error : null;
    return { hash, at, queryKey, kept, denied: kept ?? (cannotSeeError(query.error) ? query.error : null) };
  });
  const added = rows.flatMap(({ hash, at, kept, denied }) => (denied && !kept ? [[hash, { at, error: denied }] as const] : []));
  if (added.length > 0) setSaved({ ...saved, ...Object.fromEntries(added) });

  const leaving = useRef<readonly QueryKey[]>([]);
  useEffect(() => {
    leaving.current = rows.flatMap(({ denied, queryKey }) => (denied ? [queryKey] : []));
  });
  useEffect(
    () => () => {
      const keys = leaving.current;
      leaving.current = [];
      if (keys.length > 0) queueMicrotask(() => keys.forEach((queryKey) => client.removeQueries({ queryKey, exact: true, type: 'inactive' })));
    },
    [client],
  );
  return rows.map((row) => row.denied);
}

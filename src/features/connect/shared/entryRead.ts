// 캐시에 남은 계약 상세로 화면에 들어온 순간의 규칙(순수 함수), 연결(F2)과 협상(F3)이 같이 쓴다. 주인 진성민
// 못 읽은 채 나갔다 돌아오면 요청 전 상세가 그대로 그려진다. 첫 다시 읽기가 끝날 때까지 바꾸는 버튼을 잠그고, 실패하면 「불러오지 못했어요」로 바꾼다.
// 협상(한 번 읽고 멈춤)은 entryNeedsRead, entryHeld, entryReadFailed 를, 연결(3초, 5초마다 다시 읽음)은 entryGate 를 쓴다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/**
 * 캐시에 남은 상세로 들어왔는데 다시 읽기가 실패했는지(요청 뒤 못 읽고 나갔다 돌아온 때 포함). entryUpdatedAt = 들어올 때 캐시 상세의 시각(없었으면 0).
 * 들어온 뒤 한 번이라도 읽었으면 아님(5초 다시 읽기가 잠깐 실패한 것은 알리지 않는다)
 */
export function entryReadFailed(input: { entryUpdatedAt: number; dataUpdatedAt: number; isError: boolean; isFetching: boolean }): boolean {
  return input.isError && !input.isFetching && input.entryUpdatedAt > 0 && input.dataUpdatedAt === input.entryUpdatedAt;
}

/**
 * 캐시 상세로 들어온 순간, 새로 읽기 전에는 믿을 수 없는 값인지. 들어온 순간의 쿼리 상태로 한 번만 정한다(다시 읽기가 시작되면 상태가 바뀜).
 * - 마지막 읽기가 실패(status error): 요청은 됐는데 다시 읽지 못하고 나간 때. 실패한 쿼리는 늘 낡은 것(isInvalidated)이라 들어오면 staleTime 과 상관없이 바로 다시 읽는다
 * - 무효화된 성공 캐시(isInvalidated): 요청은 됐는데 새 상세를 아직 받지 못한 요청 전 값이다. 다시 읽는 중에 나갔다 바로 들어온 때(fetching)와,
 *   요청을 보내는 중에 나가 응답 뒤 다시 읽지 않은 때(idle, 보는 화면이 없으면 무효화만 된다) 모두. 들어오면 바로 다시 읽는다.
 *   다른 약속의 요청으로 함께 무효화된 때도 구분할 수 없어 같이 잠근다(읽으면 풀림)
 * 무효화되지 않은 성공 캐시면 아님(staleTime 이 지나 다시 읽는 것 포함)
 */
export function entryNeedsRead(
  state: { data: unknown; status: string; isInvalidated: boolean } | undefined,
): boolean {
  if (!state || state.data === undefined) return false;
  return state.status === 'error' || state.isInvalidated;
}

/**
 * 들어와서 첫 다시 읽기가 끝나기를 기다리며 바꾸는 동작을 잠글지. 새 상세를 받으면(dataUpdatedAt 이 바뀜) 풀리고,
 * 읽기가 실패하면 entryReadFailed 안내가 이어받는다. 읽는 중이 아니면 잠그지 않아 잠긴 채 남지 않는다
 */
export function entryHeld(input: { needsRead: boolean; entryUpdatedAt: number; dataUpdatedAt: number; isFetching: boolean }): boolean {
  return input.needsRead && input.isFetching && input.dataUpdatedAt === input.entryUpdatedAt;
}

/** open = 그대로 씀, held = 첫 다시 읽기를 기다리는 중(바꾸는 버튼 잠금), failed = 첫 다시 읽기가 실패함(「불러오지 못했어요」) */
export type EntryGate = 'open' | 'held' | 'failed';

/** 들어온 순간의 쿼리 상태(useEntryGate 가 한 번만 붙잡음). updatedAt 은 캐시 상세가 없었으면 0 */
export type EntrySnapshot = { needsRead: boolean; updatedAt: number; errorAt: number };

/**
 * 몇 초마다 다시 읽는 화면(F2a, F2b, F2d)의 들어온 뒤 잠금. 새 상세를 받으면 풀린다.
 * 다시 읽는 중에도 앞 실패가 남아 있어서(isError), 들어온 뒤 새로 난 실패(errorUpdatedAt)면 읽는 중이어도 failed 로 둔다.
 * 그러지 않으면 3초마다 안내가 사라지고 옛 버튼이 잠깐씩 열린다
 */
export function entryGate(
  entry: EntrySnapshot,
  now: { dataUpdatedAt: number; errorUpdatedAt: number; isError: boolean; isFetching: boolean },
): EntryGate {
  if (entry.updatedAt === 0 || now.dataUpdatedAt !== entry.updatedAt) return 'open';
  if (now.isError && (!now.isFetching || now.errorUpdatedAt !== entry.errorAt)) return 'failed';
  return entry.needsRead && now.isFetching ? 'held' : 'open';
}

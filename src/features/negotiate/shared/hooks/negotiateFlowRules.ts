// 협상 흐름 훅(useNegotiateFlow)이 그리는 중에 내리는 판정만 뺀 순수 함수, 주인 진성민
// 훅은 렌더 테스트 도구가 없어 직접 시험하지 못하므로, 상태를 고칠지와 알림창을 보일지를 여기서 정하고 테스트한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { EndNegotiationReason, EndNegotiationRequest, Offer } from '../../../../types/index.ts';

export type NegotiateProblem = 'conflict' | 'unavailable' | 'counterLimit' | null;

/** 보낸 제안 구역을 그릴 값(띠가 떠 있는 동안 붙잡아 둠) */
export type SentSnapshot = { offer: Offer; turnExpiresAt: string | null; counterRemaining: number | null };

type SnapshotSource = { turnExpiresAt?: string | null; counterRemaining?: number | null };

/** 서버 상세에서 보낸 제안 구역 값을 만든다. 칸이 빠졌으면(undefined) null 로 */
export function sentSnapshotOf(latest: Offer, detail: SnapshotSource): SentSnapshot {
  return { offer: latest, turnExpiresAt: detail.turnExpiresAt ?? null, counterRemaining: detail.counterRemaining ?? null };
}

/**
 * 붙잡아 둔 보낸 제안 값을 새로 바꿔야 하는지. 마지막 제안이나 답 기한이 바뀌었을 때만.
 * 서버가 turnExpiresAt 칸을 빼고 보내도(undefined) 저장한 null 과 같게 본다. 그러지 않으면 그리는 중에 매번 상태를 고쳐 화면이 멈춘다
 */
export function sentSnapshotStale(snapshot: SentSnapshot | null, latest: Offer, detail: SnapshotSource): boolean {
  if (!snapshot) return true;
  return snapshot.offer.offerId !== latest.offerId || snapshot.turnExpiresAt !== (detail.turnExpiresAt ?? null);
}

/**
 * 보일 실패 알림창. 협상이 끝났으면 409(F3a a6, F3b a9 「다시 불러오기」)와 503(a7, a10 「다시 합의」)은 소용이 없어 거두고
 * a8 「협상이 끝났어요」 하나만 남긴다. 5번 넘김(counterLimit, N2)은 그 자체가 끝난 이유를 보여 주므로 둔다
 */
export function visibleProblem(problem: NegotiateProblem, ended: boolean): NegotiateProblem {
  if (ended && (problem === 'conflict' || problem === 'unavailable')) return null;
  return problem;
}

/** a8 「협상이 끝났어요」: 보는 도중 끝났고, 내가 끝낸 것이 아니고, 닫지 않았고, 다른 알림창이 떠 있지 않을 때(알림창 두 개를 겹쳐 띄우지 않음) */
export function endedNoticeVisible(input: { ended: boolean; endingByMe: boolean; closed: boolean; problem: NegotiateProblem }): boolean {
  return input.ended && !input.endingByMe && !input.closed && visibleProblem(input.problem, input.ended) === null;
}

/** 확인 알림창을 연 때의 대상. 구역(보이는 구역), 마지막 제안, 상세 version 이 모두 그대로일 때만 그 알림창이 맞다 */
export type DialogTarget = { section: string | null; offerId: number | null; version: number };

/**
 * 연 알림창이 아직 같은 제안의 것인지. 여는 동안 상대가 제안을 거두고 새로 보내거나 협상이 끝나면(current null) 닫는다.
 * 그러지 않으면 보지 못한 조건에 합의하거나, 숨었던 거두기 창이 다음 제안에서 다시 열린다
 */
export function dialogStillValid(opened: DialogTarget, current: DialogTarget | null): boolean {
  return (
    current !== null && opened.section === current.section && opened.offerId === current.offerId && opened.version === current.version
  );
}

/** 「다시 합의」(a7, a10)를 보일지. 합의하려던 제안이 아직 답할 마지막 제안일 때만(바뀌었으면 새 조건부터 다시 보게) */
export function agreeRetryValid(triedOfferId: number | null, receivedOfferId: number | null): boolean {
  return triedOfferId !== null && triedOfferId === receivedOfferId;
}

/** 답하던 제안(before)이 다른 제안(after)으로 바로 바뀌었는지. 답하던 중이 아니었으면(null) 아님 */
export function offerReplacedWhileAnswering(before: number | null, after: number | null): boolean {
  return before !== null && after !== null && before !== after;
}

/** 요청 뒤 다시 읽지 못한 상세가 아직 그대로인지(새 상세를 받으면 dataUpdatedAt 이 커져 풀린다) */
export function detailUnread(unreadAt: number | null, dataUpdatedAt: number): boolean {
  return unreadAt !== null && dataUpdatedAt <= unreadAt;
}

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
 * - 요청 뒤 다시 읽는 중에 나갔다 바로 들어옴(무효화된 채 fetching): 아직 요청 전 값이다
 * 마지막 읽기가 성공이면 아님
 */
export function entryNeedsRead(
  state: { data: unknown; status: string; isInvalidated: boolean; fetchStatus: string } | undefined,
): boolean {
  if (!state || state.data === undefined) return false;
  return state.status === 'error' || (state.isInvalidated && state.fetchStatus === 'fetching');
}

/**
 * 들어와서 첫 다시 읽기가 끝나기를 기다리며 바꾸는 동작을 잠글지. 새 상세를 받으면(dataUpdatedAt 이 바뀜) 풀리고,
 * 읽기가 실패하면 entryReadFailed 안내가 이어받는다. 읽는 중이 아니면 잠그지 않아 잠긴 채 남지 않는다
 */
export function entryHeld(input: { needsRead: boolean; entryUpdatedAt: number; dataUpdatedAt: number; isFetching: boolean }): boolean {
  return input.needsRead && input.isFetching && input.dataUpdatedAt === input.entryUpdatedAt;
}

/** 역제안 쓰는 중 앱 뒤로(안드로이드 뒤로, iOS 밀기)를 「고치지 않고 돌아가기」로 바꿀지. 웹, 끝난 협상, 스스로 떠나는 중(「홈으로」)은 아님 */
export function holdsBackWhileWriting(input: { web: boolean; writing: boolean; ended: boolean; leaving: boolean }): boolean {
  return !input.web && input.writing && !input.ended && !input.leaving;
}

/** 「다시 불러오기」를 눌렀을 때 정말 읽을지. 409 뒤 요청 훅이 이미 다시 읽었으면(unread 아님) 닫기만 한다 */
export function reloadNeeded(input: { unread: boolean; failed: boolean }): boolean {
  return input.unread || input.failed;
}

/**
 * 다시 읽은 결과로 할 일. 실패면 알림창과 쓰던 조건을 그대로 두고 실패를 알린다.
 * 성공이면 409 알림창은 닫고 쓰던 역제안도 닫는다. 그 밖(요청 뒤 못 읽음)은 쓰던 것을 남긴다
 */
export function reloadOutcome(read: { isError: boolean; hasData: boolean }, problem: NegotiateProblem): { failed: boolean; closeProblem: boolean; closeWriting: boolean } {
  const failed = read.isError || !read.hasData;
  const closes = !failed && problem === 'conflict';
  return { failed, closeProblem: closes, closeWriting: closes };
}

type AgreeTarget = { offerId: number; version: number };

/**
 * 합의(API-CTR-18)로 보낼 제안. 확인창에서 누르면 창을 연 때 본 제안(confirmed), 「다시 합의」면 못 마친 제안(triedOfferId)이
 * 아직 답할 제안일 때 지금 version 으로. 지금 제안(current)으로 바꿔 보내지 않는다. 보낼 수 없으면 null
 */
export function agreeTarget(
  input: { confirmed: { offerId: number | null; version: number } } | { triedOfferId: number | null },
  current: { receivedOfferId: number | null; version: number },
): AgreeTarget | null {
  if ('confirmed' in input) {
    const { offerId, version } = input.confirmed;
    return offerId === null ? null : { offerId, version };
  }
  if (input.triedOfferId === null || !agreeRetryValid(input.triedOfferId, current.receivedOfferId)) return null;
  return { offerId: input.triedOfferId, version: current.version };
}

/**
 * 협상 끝내기 요청 본문(API-CTR-19). 거절(REJECTED)만 본 상세의 version 을 싣고,
 * 「모르는 사람이에요」(PEER_DENIED)와 서명 전 그만두기(QUIT, F4 에서 씀)는 싣지 않는다
 */
export function endNegotiationBody(reason: EndNegotiationReason, version: number): EndNegotiationRequest {
  return reason === 'REJECTED' ? { reason, version } : { reason };
}

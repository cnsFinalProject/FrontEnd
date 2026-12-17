// 협상 흐름 훅(useNegotiateFlow)이 그리는 중에 내리는 판정만 뺀 순수 함수, 주인 진성민
// 훅은 렌더 테스트 도구가 없어 직접 시험하지 못하므로, 상태를 고칠지와 알림창을 보일지를 여기서 정하고 테스트한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Offer } from '../../../../types/index.ts';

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

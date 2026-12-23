// 취소 요청 넷(API-CTR-24~27)이 실패로 끝났을 때: 다시 읽은 상세로 정말 안 됐는지 보고 토스트 글을 고른다, 주인 진성민(4.4.5)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { CancelRequest, ContractDetail } from '../../../../../types/index.ts';

type Kind = 'request' | 'accept' | 'reject' | 'withdraw';

/** 응답은 못 받았지만 서버에는 닿았는지. 송금이 시작됐으면 요청이 무효가 된 것이라 아니다 */
export function cancelLanded(action: { kind: Kind; requestId?: number }, detail: Pick<ContractDetail, 'status' | 'myRole'> & { pendingCancel: CancelRequest | null }): boolean {
  const open = detail.pendingCancel?.status === 'REQUESTED' ? detail.pendingCancel : null;
  if (action.kind === 'accept') return detail.status === 'CANCELLED';
  if (detail.status !== 'CONCLUDED') return false;
  if (action.kind === 'request') return open?.requesterRole === detail.myRole;
  return open?.requestId !== action.requestId;
}

export function cancelFailTitle(action: { kind: Kind }): string {
  if (action.kind === 'request') return '취소 요청을 보내지 못했어요';
  return action.kind === 'withdraw' ? '취소 요청을 거두지 못했어요' : '취소 요청에 답하지 못했어요';
}

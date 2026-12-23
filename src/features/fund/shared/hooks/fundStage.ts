// 송금 주소(/contract/[id]/fund)의 상세 → 단계(순수 함수), 주인 진성민(4.4.5). 약속 상태와 열린 취소 요청만 본다
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../../types/index.ts';

export type FundStage =
  /** 보낼 수 있음(CONCLUDED) → s1 */
  | 'ready'
  /** 내가 보낸 취소 요청의 답을 기다림 → s1b */
  | 'cancelAsked'
  /** 상대의 취소 요청에 답할 차례 → a7 */
  | 'cancelReceived'
  /** 처리 중(DISBURSING). 반환 보류도 여기다 */
  | 'sending'
  /** 도착해 갚는 중이거나 완납 */
  | 'sent'
  | 'cancelled'
  /** 아직 두 사람 서명 전이거나 협상이 끝남 → 약속 상세 주소가 맞는 화면을 고른다 */
  | 'elsewhere';

export function fundStage(detail: Pick<ContractDetail, 'status' | 'myRole' | 'pendingCancel'>): FundStage {
  switch (detail.status) {
    case 'CONCLUDED':
      if (detail.pendingCancel?.status !== 'REQUESTED') return 'ready';
      return detail.pendingCancel.requesterRole === detail.myRole ? 'cancelAsked' : 'cancelReceived';
    case 'DISBURSING':
      return 'sending';
    case 'REPAYING':
    case 'COMPLETED':
      return 'sent';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'elsewhere';
  }
}

/** 상대나 서버가 언제든 바꿀 수 있는 단계. 이 동안 5초마다 다시 읽는다(실시간 RT-10 전) */
export function isLiveFundStage(stage: FundStage): boolean {
  return stage === 'ready' || stage === 'cancelAsked' || stage === 'cancelReceived' || stage === 'sending';
}

export const FUND_REFETCH_MS = 5_000;

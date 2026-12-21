// 약속 상세(F5a, F5c)가 회차(API-TR-03)를 다시 읽을지 정한다. useDetailData 가 쓴다. 주인 탁유진(4.5.1, PR #61 리뷰)
// 1) 갚기 결과를 기다리는 동안(pendingRepayment REQUESTED, CONFIRMING) 5초마다. 연결이 끊겨 읽기가 실패해도 결과를 알 때까지 계속 읽는다.
// 2) 확인 중이 끝났는데 방금 낸 회차의 영수증 번호(receiptDocumentId)가 아직 비어 있으면 3초마다, 확인 중이 끝난 뒤 10번(약 30초)까지.
//    읽기가 하나라도 실패하면 바로 멈춘다(들어옴 화면 useMoneyInData 의 영수증 기다리기와 같은 한도).
// 화면이 보이지 않거나, 서버가 볼 수 없음(403, 404)으로 답하면 둘 다 멈춘다. 읽기가 실패해도 예전 data 는 남으므로 읽기 결과(read)를 먼저 본다.
// 실시간 알림(4.1.5)이 붙으면 신호 때 다시 읽고, 이 다시 읽기는 끊김 대비로만 남긴다(src/api/MISSING.md 「갚기 확인 중 다시 읽기」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Installment, TransferStatus } from '../../../../types/index.ts';
import { confirmingInstallmentId } from '../../../../domain/contractDetail.ts';

/** 갚기 확인 중 다시 읽기 간격 */
export const CONFIRMING_POLL_MS = 5_000;

/** 확인이 끝난 뒤 영수증 번호를 기다리는 다시 읽기 간격과 횟수 한도(약 30초) */
export const RECEIPT_WAIT_POLL_MS = 3_000;
export const RECEIPT_WAIT_LIMIT = 10;

/** 회차 읽기의 마지막 결과: ok = 읽는 중이거나 읽음, failed = 다시 해 볼 실패, cannotSee = 403, 404 */
export type DetailRead = 'ok' | 'failed' | 'cannotSee';

type WaitSource = Pick<Installment, 'installmentId' | 'status' | 'receiptDocumentId'>;

export type DetailPollInput = {
  focused: boolean;
  read: DetailRead;
  pending: TransferStatus | null | undefined;
  installments: readonly WaitSource[] | undefined;
  /** 확인 중이 끝나 영수증을 기다리는 회차. 없으면 null */
  waitingId: number | null;
  /** 확인 중이 끝난 뒤 회차를 읽은 횟수 */
  tries: number;
};

/** 다 낸 회차인데 영수증 번호가 아직 없다 */
export function receiptMissing(installments: readonly WaitSource[] | undefined, installmentId: number | null): boolean {
  if (installmentId === null) return false;
  const item = installments?.find((each) => each.installmentId === installmentId);
  return item?.status === 'PAID' && item.receiptDocumentId == null;
}

/** 다음 다시 읽기까지 간격(ms). 멈추면 false */
export function detailPollMs(input: DetailPollInput): number | false {
  if (!input.focused || input.read === 'cannotSee') return false;
  if (confirmingInstallmentId(input.pending) !== null) return CONFIRMING_POLL_MS;
  if (input.read === 'failed' || input.tries >= RECEIPT_WAIT_LIMIT) return false;
  return receiptMissing(input.installments, input.waitingId) ? RECEIPT_WAIT_POLL_MS : false;
}

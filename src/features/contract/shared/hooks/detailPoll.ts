// 약속 상세(F5a, F5c)가 회차(API-TR-03)를 다시 읽을지 정한다. useDetailData 가 쓴다. 주인 탁유진(4.5.1, PR #61 리뷰)
// 1) 갚기 결과를 기다리는 동안(pendingRepayment REQUESTED, CONFIRMING) 5초마다. 연결이 끊겨 읽기가 실패해도 결과를 알 때까지 계속 읽는다.
// 2) 확인 중이 끝났는데 방금 낸 회차의 영수증 번호(receiptDocumentId)가 아직 비어 있으면 3초마다, 확인 중이 끝난 뒤 10번(약 30초)까지.
//    읽기가 하나라도 실패하면 바로 멈춘다(들어옴 화면 useMoneyInData 의 영수증 기다리기와 같은 한도).
//    빌린 사람은 갚기 화면(s4)에서 상세로 오면 확인 중이 끝나는 것을 상세가 보지 못하므로, 들어왔을 때 가장 늦게 낸 회차의
//    영수증 번호가 비어 있어도 같은 한도로 기다린다(paidReceiptWaitId, PR #69 진성민).
//    번호가 오거나 한도에 닿거나 읽기가 실패하면 기다리던 회차를 놓아, 같은 화면에서 이어 낸 다음 회차도 기다린다(receiptWaitOver).
// 화면이 보이지 않거나, 서버가 볼 수 없음(403, 404)으로 답하면 둘 다 멈춘다. 읽기가 실패해도 예전 data 는 남으므로 읽기 결과(read)를 먼저 본다.
// 실시간 소식(4.1.5)이 오면 바로 다시 읽고, 이 다시 읽기는 소식이 끊길 때를 대비해 그대로 둔다(src/api/MISSING.md 「갚기 확인 중 다시 읽기」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Installment, Role, TransferStatus } from '../../../../types/index.ts';
import { confirmingInstallmentId } from '../../../../domain/contractDetail.ts';
import { latestPaid } from '../../../../domain/moneyIn.ts';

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

/** 그 회차의 영수증 번호가 생겼다(기다리기가 한도로 끝난 뒤 늦게 와도 문서 목록을 다시 읽는 데 씀) */
export function receiptArrived(installments: readonly WaitSource[] | undefined, installmentId: number): boolean {
  return installments?.find((each) => each.installmentId === installmentId)?.receiptDocumentId != null;
}

/**
 * 영수증 기다리기를 끝내도 되는지: 영수증 번호가 왔거나(그 회차가 더는 「다 냈는데 번호 없음」이 아님), 한도에 닿았거나, 읽기가 실패했다.
 * 끝나면 기다리던 회차를 놓아 같은 화면에서 다음 회차를 기다릴 수 있게 한다(PR #69 코드래빗). 같은 회차는 다시 기다리지 않는다(waited)
 */
export function receiptWaitOver(input: { installments: readonly WaitSource[] | undefined; waitingId: number; tries: number; read: DetailRead }): boolean {
  if (input.read !== 'ok' || input.tries >= RECEIPT_WAIT_LIMIT) return true;
  return !receiptMissing(input.installments, input.waitingId);
}

/** 다음 다시 읽기까지 간격(ms). 멈추면 false */
export function detailPollMs(input: DetailPollInput): number | false {
  if (!input.focused || input.read === 'cannotSee') return false;
  if (confirmingInstallmentId(input.pending) !== null) return CONFIRMING_POLL_MS;
  if (input.read === 'failed' || input.tries >= RECEIPT_WAIT_LIMIT) return false;
  return receiptMissing(input.installments, input.waitingId) ? RECEIPT_WAIT_POLL_MS : false;
}

/**
 * 빌린 사람이 약속 상세를 볼 때 영수증 번호를 기다릴 회차: 가장 늦게 낸(PAID) 회차의 영수증 번호가 아직 없으면 그 회차, 아니면 null.
 * 이미 한 번 기다린 회차(waited)는 다시 기다리지 않는다(한도에 닿은 뒤 같은 회차로 또 읽지 않게). 빌려준 사람은 들어옴 화면(F5b, F6e)이 기다린다
 */
export function paidReceiptWaitId(
  installments: readonly (WaitSource & Pick<Installment, 'label' | 'paidAt'>)[] | undefined,
  role: Role,
  waited: ReadonlySet<number>,
): number | null {
  if (role !== 'borrower' || !installments) return null;
  const paid = latestPaid(installments);
  if (!paid || paid.receiptDocumentId != null || waited.has(paid.installmentId)) return null;
  return paid.installmentId;
}

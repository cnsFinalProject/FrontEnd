// F6f 영수증 화면이 무엇을 그릴지 고른다. 주인 탁유진(4.5.1 리뷰, PR #61)
// 영수증, 빈 틀(읽는 중), a1 불러오지 못함, a2 볼 수 없음(서버가 403, 404 로 답함, 또는 주소가 잘못됨), 「아직 영수증이 없어요」.
// 읽기 가운데 하나라도 볼 수 없음으로 끝나면 예전 data 가 남아 있어도 a2 가 먼저다.
// 캐시의 문서 목록에 그 회차 영수증이 없으면 문서 목록과 회차 목록을 이 화면을 연 뒤 한 번씩 읽고 나서 판단한다(receiptRecheck).
// 그 약속에 있는 회차면 「아직 영수증이 없어요」, 회차 이름이 없거나 그 약속에 없는 회차면 a2(잘못된 주소).
// 대체된 회차(SUPERSEDED)는 회차 목록에 와도 그 약속에 없는 회차와 같이 a2 다(서버가 빼 준다는 보장이 없음).
// 다시 읽기는 인터넷이 끊겨도 실패까지 가서(문서 목록, 회차 목록 모두 networkMode always) a1 을 보인다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import { cannotSeeError } from '../../../domain/cannotSee.ts';

/** 화면이 보는 읽기 하나(TanStack Query 결과에서 쓰는 것만) */
export type GateRead<T = unknown> = {
  data: T | undefined;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  isFetchedAfterMount: boolean;
};

export type ReceiptGateInput = {
  /** 주소의 약속 번호. 잘못된 번호면 undefined */
  contractId: number | undefined;
  /** 주소의 회차 이름(「2-1」) */
  label: string | undefined;
  /** 문서 목록에 그 회차 영수증이 있음 */
  found: boolean;
  /** API-CTR-02 약속(읽히면 약속을 맺은 사람) */
  contract: GateRead;
  /** API-DOC-02 문서 목록 */
  documents: GateRead;
  /** API-TR-03 회차 목록. 대체된 회차(SUPERSEDED)가 와도 없는 회차로 본다 */
  installments: GateRead<{ installments: readonly { label: string; status: string }[] }>;
  /** API-DOC-03 영수증 문서(목록에 있을 때만 읽음) */
  pdf: GateRead;
};

export type ReceiptGate =
  | { kind: 'receipt' }
  /** 빈 틀(읽는 중) */
  | { kind: 'wait' }
  /** a1 불러오지 못함 */
  | { kind: 'failed'; error: unknown }
  /** a2 서버가 볼 수 없다고 답함(403, 404) */
  | { kind: 'cannotSee'; error: unknown }
  /** a2 주소가 잘못됨(약속 번호, 회차 이름이 없거나 그 약속에 없는 회차) */
  | { kind: 'badAddress' }
  /** 약속에 있는 회차인데 영수증이 없음(아직 안 갚은 회차 등) */
  | { kind: 'noReceipt' };

/** 캐시의 목록에 그 회차 영수증이 없다(목록은 읽힘) */
function listMissing(input: ReceiptGateInput): boolean {
  return input.label !== undefined && input.label !== '' && input.documents.data !== undefined && !input.found;
}

export function receiptGate(input: ReceiptGateInput): ReceiptGate {
  const { contractId, label, found, contract, documents, installments, pdf } = input;
  if (contractId === undefined || !label) return { kind: 'badAddress' };
  const blocked = [contract, documents, installments, pdf].find((read) => read.isError && cannotSeeError(read.error));
  if (blocked) return { kind: 'cannotSee', error: blocked.error };
  if (found) {
    if (contract.data !== undefined && pdf.data !== undefined) return { kind: 'receipt' };
    const failed = [contract, documents, pdf].find((read) => read.isError);
    return failed ? { kind: 'failed', error: failed.error } : { kind: 'wait' };
  }
  const missing = listMissing(input);
  // 목록에 없으면 회차 목록도 판단에 쓰므로 그 실패도 a1 이다
  const failed = [contract, documents, ...(missing ? [installments] : [])].find((read) => read.isError);
  if (failed) return { kind: 'failed', error: failed.error };
  // 약속이 읽혀야(약속을 맺은 사람) 판단한다. 목록은 이 화면을 연 뒤 한 번 읽은 것으로 본다
  if (!missing || contract.data === undefined || !documents.isFetchedAfterMount || !installments.isFetchedAfterMount) return { kind: 'wait' };
  if (installments.data === undefined) return { kind: 'wait' };
  const inSchedule = installments.data.installments.some((item) => item.label === label && item.status !== 'SUPERSEDED');
  return inSchedule ? { kind: 'noReceipt' } : { kind: 'badAddress' };
}

/** 목록에 그 회차 영수증이 없을 때 이 화면을 연 뒤 한 번 더 읽을 것. 읽는 중이면 기다린다 */
export function receiptRecheck(input: ReceiptGateInput): { documents: boolean; installments: boolean } {
  if (!listMissing(input)) return { documents: false, installments: false };
  const once = (read: GateRead) => !read.isFetchedAfterMount && !read.isFetching;
  return { documents: once(input.documents), installments: once(input.installments) };
}

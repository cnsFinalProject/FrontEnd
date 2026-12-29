// 묶음의 새 차용증 여러 장에 빌린 사람이 이어서 서명하는 화면(/change-batch/[batchId]/sign)의 판단과 글. 7k(진행 상황)도 같은 판단을 쓴다. 주인 탁유진(27번)
// 상대가 서명했는지는 묶음(API-CTR-37)의 signed 로만, 내가 서명했는지는 약속 상세(API-CTR-02)로만 본다. 두 값은 따로 읽혀 서로 다른 때의 것일 수 있어, 맞지 않으면 모름(null)으로 둔다.
// 피그마에 이 화면만의 그림이 없어 글은 7k 와 7m s4 의 것을 약속 수에 맞춘 것이다(src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeBatch, ChangeBatchItem, ContractDetail } from '../types/index.ts';
import type { ReceivedView, ToastCopy } from './bundleReceived.ts';
import { isSavedPaper, signedByMe, type SavedPaper } from './changeSigned.ts';
import { peerCall } from './contractDetail.ts';
import { contractsWord, peopleWord } from './helper.ts';
import { batchStage, papersWord, WAIT_TITLE } from './helperBundle.ts';

type BatchState = Pick<ChangeBatch, 'status' | 'items'>;

/** 모두 수락하고 상대 서명도 모두 끝남. 이때부터 빌린 사람이 서명한다(수락한 사람이 먼저, 명세 INVALID_STATE, 옛 이름 SIGN_ORDER) */
export const readyToSign = (batch: BatchState | undefined): boolean => batch?.status === 'OPEN' && batchStage(batch.items) === 'all' && batch.items.every((item) => item.signed);

/** 약속 하나의 새 차용증: sign 내 차례, signed 내가 서명함, waiting 아직 내 차례가 아님(수락 취소, 상대 서명 전), applied 바뀜, ended 끝남 */
export type PaperTurn = 'sign' | 'signed' | 'waiting' | 'applied' | 'ended';

/** 한 장을 볼 때 곁들이는 것. saved 이 기기에서 저장된 것을 안 판, old 약속 상세를 읽은 때가 묶음의 「상대가 모두 서명함」을 처음 본 때보다 앞 */
export type TurnSeen = { saved?: SavedPaper | null; old?: boolean };

/**
 * 이 약속의 새 차용증에 내가 할 일. 모르면 null.
 * 상세의 document 가 새 판이면 그 서명 목록이 먼저다. 아니면 할 일(myAction)로 본다. SIGN_CHANGE 는 다른 할 일보다 먼저 오므로(명세 코드 정의),
 * 내 차례가 된 묶음(readyToSign)인데 SIGN_CHANGE 가 아니면 이미 서명한 것이다. 갚는 날이면 WAIT_CHANGE 대신 REPAY 가 온다.
 * 내 차례가 되기 전에도 WAIT_CHANGE 라, 묶음을 못 읽었거나 그 전에 읽은 상세(old)면 서명했다고 하지 않는다.
 * 서버가 저장했다고 답한 판(saved)은 상세가 늦어 아직 SIGN_CHANGE 여도 서명한 것이다
 */
export function paperTurn(batch: BatchState | undefined, batchId: number, detail: Pick<ContractDetail, 'contractId' | 'myRole' | 'myAction' | 'document' | 'pendingChange'> | undefined, paperVersion: number | null, { saved, old = false }: TurnSeen = {}): PaperTurn | null {
  if (batch?.status === 'CONFIRMED') return 'applied';
  if (batch?.status === 'CANCELLED') return 'ended';
  if (!detail) return null;
  if (batch?.items.find((item) => item.contractId === detail.contractId)?.status === 'APPLIED') return 'applied';
  const change = detail.pendingChange;
  if (change?.batchId !== batchId) return null;
  if (change.status !== 'ACCEPTED') return 'waiting';
  const isNew = paperVersion !== null && detail.document?.version === paperVersion;
  if (isNew && signedByMe(detail, paperVersion)) return 'signed';
  if (isSavedPaper(saved, change, paperVersion)) return 'signed';
  if (detail.myAction === 'SIGN_CHANGE') return 'sign';
  if (!batch) return null;
  if (isNew || !readyToSign(batch)) return 'waiting';
  return old ? null : 'signed';
}

/** sign 서명할 것이 남음, signed 모두 서명해 바뀌기를 기다림, wait 상대를 기다림, applied 바뀜, ended 끝남 */
export type BatchSignStage = 'sign' | 'signed' | 'wait' | 'applied' | 'ended';

/** 묶음 전체에서 내가 할 일. 하나라도 모르면 null */
export function batchSignStage(batch: BatchState | undefined, turns: readonly (PaperTurn | null)[]): BatchSignStage | null {
  if (batch?.status === 'CONFIRMED') return 'applied';
  if (batch?.status === 'CANCELLED') return 'ended';
  if (!batch || turns.length === 0) return null;
  if (!readyToSign(batch)) return 'wait';
  if (turns.includes(null)) return null;
  if (turns.includes('waiting')) return 'wait';
  return turns.includes('sign') ? 'sign' : 'signed';
}

export const isSigned = (turn: PaperTurn | null): boolean => turn === 'signed' || turn === 'applied';

/** 서명 실패 뒤 할 일(bundleReceived changeSignFailure)에 넘기는 값. 7m 과 같은 표를 쓴다 */
const AS_VIEW: Readonly<Record<PaperTurn, ReceivedView>> = { sign: 'sign', signed: 'signed', waiting: 'respond', applied: 'applied', ended: 'ended' };
export const viewOfTurn = (turn: PaperTurn | null): ReceivedView | null => turn && AS_VIEW[turn];

// ─── 글 ─────────────────────────────────────────────────

type WaitItem = Pick<ChangeBatchItem, 'status' | 'signed' | 'lenderName'>;

/** 기다리는 분들. 답 전인 분이 있으면 그분들만, 없으면 서명 전인 분들 */
function waitingFor(items: readonly WaitItem[]): { what: 'answer' | 'sign'; who: readonly WaitItem[] } {
  const silent = items.filter((item) => item.status === 'PENDING');
  return silent.length > 0 ? { what: 'answer', who: silent } : { what: 'sign', who: items.filter((item) => !item.signed) };
}

/** 장 목록 말풍선. 내 차례면 남은 장 수(한 장만 서명되고 끊겼으면 남은 장만), 아니면 무엇을 기다리는지(7k 와 같은 말) */
export function signListTitle(stage: BatchSignStage | null, items: readonly WaitItem[], count: number, left: number): string {
  if (stage === null) return WAIT_TITLE.checking;
  if (stage === 'signed' || stage === 'applied') return WAIT_TITLE.changing;
  if (stage === 'wait') {
    const { what, who } = waitingFor(items);
    return who.length === 0 ? WAIT_TITLE.checking : WAIT_TITLE[what];
  }
  if (left > 0 && left < count) return `남은 ${papersWord(left)}에\n서명해 주세요`;
  return count > 1 ? `새 차용증 ${papersWord(count)}에\n서명해 주세요` : '새 차용증에\n서명해 주세요';
}

/** 서명 기한 아래 글 */
export const signDueNote = (count: number): string => `지나면 ${count > 1 ? `${contractsWord(count)} 모두 ` : ''}지금 일정 그대로예요`;

/** 장 목록 아래 안내 */
export const signListNote = (count: number): string => `인증은 한 번만 하면 돼요\n${count > 1 ? `${papersWord(count)} 모두 서명하면` : '서명하면'} 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`;

/** 버튼 위 한 줄. 누구를 기다리는지, 또는 모두 서명했음을 말한다. 말풍선이 이미 다 말했으면(내 차례, 아직 모름) null */
export function signBlockReason(stage: BatchSignStage | null, items: readonly WaitItem[]): string | null {
  if (stage === 'signed' || stage === 'applied') return '모두 서명했어요';
  if (stage !== 'wait') return null;
  const { what, who } = waitingFor(items);
  if (who.length === 0) return null;
  return `${who.length === 1 ? peerCall(who[0].lenderName) : peopleWord(who.length)} ${what === 'answer' ? '답을' : '서명을'} 기다리고 있어요`;
}

/** 원문 읽기 위 글 「원문 1/2, 도윤님」. 한 장이면 번호가 없다 */
export const readingLabel = (index: number, total: number, call: string): string => (total > 1 ? `원문 ${index + 1}/${total}, ${call}` : `${call} 약속`);

/** 본인 확인 화면의 원문 줄 */
export const readPapersTitle = (left: number): string => (left > 1 ? `새 차용증 원문 ${papersWord(left)}` : '새 차용증 원문');

/** 저장되지 않은 장을 말하는 줄: 하나도 안 됐으면 7m 과 같은 글, 일부가 저장됐으면 남은 장만 */
export function unsavedLine(count: number, left: number): string {
  if (left < count) return `${papersWord(count - left)}은 서명했고, 남은 ${papersWord(left)}은 아직이에요.`;
  return '서명이 아직 저장되지 않았어요.';
}

/** 모두 서명해 바뀐 뒤 토스트 */
export const batchSignedToast = (count: number): ToastCopy => ({ message: '새 일정으로 바뀌었어요', sub: count > 1 ? `${contractsWord(count)} 모두 새 차용증이 됐어요` : '새 차용증이 됐어요' });

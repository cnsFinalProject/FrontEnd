// 보낸 묶음의 새 차용증(도우미 이야기 1071, 1072)에 빌린 사람이 서명하는 목업: 서명 전 원문(API-DOC-01)과 서명(API-CTR-22). 주인 탁유진(27번)
// 여기서 나는 이하린(빌린 사람)이다. 요청과 서명은 change.ts 에 두고, 상황(7k-sign-…)은 helper.ts 가 만든다.
// 서버 규칙(명세 API-CTR-22): 상대가 모두 서명한 뒤에만, 한 약속에 한 번, 본인인증 한 건은 같은 묶음 안에서 10분 동안. 모든 약속에 서명해야 함께 바뀐다.
// 시각은 이야기 시각이고 인증 10분만 실제 시계를 쓴다. 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { kstDateOf } from '../../../domain/dates.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ChangeRequest, OriginalDocument, SignResult } from '../../../types/index.ts';
import type { MockPaperSign } from './bundleReceived.ts';
import {
  answerMockChange,
  applyMockBatch,
  hasMockMySignature,
  isMockPeerUnsigned,
  lastMockChange,
  mockBatchContracts,
  mockPaperVersion,
  setMockMySignature,
  undoMockAccept,
} from './change.ts';
import { changePaperBytes, changePaperDocument, paperTime, type PaperFacts } from './changePaper.ts';
import { HELPER_DOYUN_CONTRACT_ID, HELPER_YUNA_CONTRACT_ID, helperConfirming, helperStoryContract, helperStoryList, mockHelperNow, takeOnce } from './helper.ts';
import { mockMyParty } from './original.ts';

const IDENTITY_MS = 10 * 60_000;
/** 정유나의 생년월일(상대 정보에는 가린 값만 있어 원문 종이용으로 따로 둔다) */
const YUNA_BIRTH = '1997-11-02';

/** 이 목업이 맡는 약속인지: 마지막 요청이 묶음으로 보낸 것. 하나만 보낸 요청(b8 → 7a)은 helperPaper.ts 가 맡는다 */
export const isBatchPaperContract = (contractId: number): boolean =>
  (contractId === HELPER_DOYUN_CONTRACT_ID || contractId === HELPER_YUNA_CONTRACT_ID) && (lastMockChange(contractId)?.batchId ?? null) !== null;

/** 서명에 쓴 포트원 인증 번호: 처음 쓴 때와 묶음, 이미 서명한 약속 */
const identities = new Map<string, { at: number; batchId: number; contractIds: number[] }>();

const paperChange = (contractId: number, version: number): ChangeRequest => {
  const change = isBatchPaperContract(contractId) ? lastMockChange(contractId) : null;
  if (change?.status !== 'ACCEPTED' || version !== mockPaperVersion(contractId)) throw apiError('DOCUMENT_NOT_FOUND', '원문이 없어요.', 404);
  return change;
};

function factsOf(contractId: number, version: number): PaperFacts {
  const change = paperChange(contractId, version);
  const detail = helperStoryContract(contractId);
  const list = helperStoryList(contractId);
  if (!detail || !list) throw apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  const root = (detail.contractNo ?? '').split('-').slice(0, 3).join('-');
  const dayOf = (at: string | null | undefined) => kstDateOf(Date.parse(at ?? change.createdAt));
  const peer = detail.peer;
  const lender = contractId === HELPER_DOYUN_CONTRACT_ID ? mockMyParty('LENDER') : { name: peer?.name ?? '', birthDate: YUNA_BIRTH, phoneMasked: peer?.phoneMasked ?? '' };
  return {
    contractId,
    version,
    documentId: 9700 + change.changeId,
    contractNo: `${root}-${version}`,
    oldNo: detail.contractNo ?? '',
    oldSignedOn: dayOf(detail.document?.signatures.map((one) => one.signedAt).sort().at(-1)),
    lentOn: dayOf(list.disbursedAt),
    principal: list.principal,
    lender,
    borrower: mockMyParty('BORROWER'),
    change,
    requestedAt: paperTime(change.createdAt),
    acceptedAt: paperTime(change.answeredAt ?? change.createdAt),
    paid: list.installments.flatMap(({ label, amount, status, paidAt }) => (status === 'PAID' ? [{ label, amount, date: dayOf(paidAt) }] : [])),
  };
}

/** 새 차용증 원문 「PDF」 바이트 */
export const mockBatchPaperBytes = (contractId: number, version: number): Uint8Array => changePaperBytes(factsOf(contractId, version));

/** API-DOC-01 type=ORIGINAL&version=n */
export const mockBatchPaper = (contractId: number, version: number, flags: DevFlags, clock = Date.now()): OriginalDocument => changePaperDocument(factsOf(contractId, version), flags, clock);

const timeout = () => apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
const unavailable = () => apiError('UPSTREAM_UNAVAILABLE', '지금 서명을 저장하지 못했어요. 잠시 뒤 다시 보내 주세요.', 503);
const mismatch = () => apiError('IDENTITY_MISMATCH', '본인 확인이 안 됐어요.', 403);
const refused = (code: string, message: string) => apiError(code, message, 409);

/** API-CTR-22 새 차용증 서명. 서명 스위치는 처음 차용증(fixtures/sign.ts)과 같은 뜻이다 */
export function mockSignBatchPaper(contractId: number, body: MockPaperSign, flags: DevFlags, now = Date.now()): SignResult {
  if (flags.signRequestLost) throw timeout();
  if (flags.signUnavailable) throw unavailable();
  const change = lastMockChange(contractId);
  if (change?.status !== 'ACCEPTED' || change.batchId === null) throw refused('INVALID_STATE', '지금은 서명할 수 없어요.');
  const { batchId, changeId } = change;
  const mates = mockBatchContracts(batchId);
  if (hasMockMySignature(contractId)) throw refused('INVALID_STATE', '이미 서명했어요.');
  // 서명을 보내는 바로 그때 일어난 일(helper.ts 상황)
  if (takeOnce('7k-sign-undo')) undoMockAccept(changeId);
  if (takeOnce('7k-sign-expired')) answerMockChange(changeId, 'EXPIRED', mockHelperNow(), { endReason: 'SIGN_EXPIRED' });
  if (takeOnce('7k-sign-balance')) {
    answerMockChange(changeId, 'EXPIRED', mockHelperNow(), { endReason: 'SCHEDULE_CHANGED' });
    throw refused('SCHEDULE_CHANGED', '그사이 남은 돈이 바뀌었어요.');
  }
  if (lastMockChange(contractId)?.status !== 'ACCEPTED') throw refused('INVALID_STATE', '지금은 서명할 수 없어요.');
  if (mates.some((id) => lastMockChange(id)?.status !== 'ACCEPTED' || isMockPeerUnsigned(id))) throw refused('INVALID_STATE', '상대가 먼저 서명해야 해요.');
  if (helperConfirming(contractId)) {
    const error = refused('REPAYMENT_IN_PROGRESS', '결과를 기다리는 갚기가 있어요.');
    error.details = { transferId: 7212 };
    throw error;
  }
  if (flags.signHashMismatch || body.docHash !== sha256Hex(mockBatchPaperBytes(contractId, body.version))) throw refused('HASH_MISMATCH', '원문이 바뀌었어요. 원문을 다시 열어 주세요.');
  const { identityVerificationId: id } = body;
  const used = identities.get(id);
  const second = mates.some((mate) => hasMockMySignature(mate));
  const late = second && takeOnce('7k-sign-late');
  if (flags.signIdentityMismatch || !id || late || (used && (used.batchId !== batchId || used.contractIds.includes(contractId) || now - used.at > IDENTITY_MS))) throw mismatch();
  if (second && takeOnce('7k-sign-fail')) throw unavailable();
  if (second && takeOnce('7k-sign-lost-none')) throw timeout();
  identities.set(id, { at: used?.at ?? now, batchId, contractIds: [...(used?.contractIds ?? []), contractId] });

  const signature = { role: 'BORROWER' as const, signedAt: mockHelperNow() };
  const contractNo = factsOf(contractId, body.version).contractNo;
  setMockMySignature(contractId, signature);
  if (mates.every((mate) => hasMockMySignature(mate))) applyMockBatch(batchId, signature.signedAt);
  if (flags.signReplyLost || (second && takeOnce('7k-sign-lost'))) throw timeout();
  return { status: 'REPAYING', contractNo, signatures: [{ role: 'LENDER', signedAt: change.answeredAt ?? signature.signedAt }, signature], disburseDueAt: null };
}

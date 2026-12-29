// 도우미가 보낸 단일 요청의 새 차용증 원문과 서명 목업(약속 1071, F5d b8 → 7a s4), 주인 진성민(4.6.1)
// 약속과 사람은 변경 이야기(1091)와 같아 원문 글을 함께 쓰고 요청과 수락 시각만 다르다. 서명하면 새 일정과 새 차용증이 1071 에 적용된다(fixtures/helper.ts).
// 묶음(7k)의 서명은 여기서 맡지 않는다(batchPaper.ts). 다른 약속으로 연 b8(?contractId=)에도 원문이 없다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ChangeRequest, OriginalDocument, SignResult } from '../../../types/index.ts';
import type { MockPaperSign } from './bundleReceived.ts';
import { editMockChange, isMockPeerUnsigned, lastMockChange, mockPaperVersion } from './change.ts';
import { changePaperBytes, changePaperDocument } from './changePaper.ts';
import { paperNo, storyPaperFacts } from './changeStory.ts';
import { HELPER_DOYUN_CONTRACT_ID, helperNewPaper, mockHelperNow } from './helper.ts';

/** 서명에 쓴 포트원 인증 번호. 한 건은 서명 한 번에만 쓴다(API-CTR-22) */
const usedIdentityIds = new Set<string>();

export const isHelperPaper = (contractId: number): boolean => contractId === HELPER_DOYUN_CONTRACT_ID;

function paperChange(contractId: number, version: number): ChangeRequest {
  const change = isHelperPaper(contractId) ? lastMockChange(contractId) : null;
  if (change?.status !== 'ACCEPTED' || change.batchId !== null || version !== mockPaperVersion(contractId)) throw apiError('DOCUMENT_NOT_FOUND', '원문이 없어요.', 404);
  return change;
}

export const mockHelperPaperBytes = (contractId: number, version: number): Uint8Array => changePaperBytes(storyPaperFacts(contractId, version, paperChange(contractId, version)));

/** API-DOC-01 type=ORIGINAL&version=n */
export const mockHelperPaper = (contractId: number, version: number, flags: DevFlags, clock = Date.now()): OriginalDocument =>
  changePaperDocument(storyPaperFacts(contractId, version, paperChange(contractId, version)), flags, clock);

/** API-CTR-22. 빌려준 사람이 먼저 서명했으므로 내 서명으로 바로 새 일정이다. 서명 스위치는 처음 차용증(fixtures/sign.ts)과 같은 뜻 */
export function mockHelperSign(contractId: number, body: MockPaperSign, flags: DevFlags): SignResult {
  if (flags.signRequestLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  if (flags.signUnavailable) throw apiError('UPSTREAM_UNAVAILABLE', '지금 서명을 저장하지 못했어요. 잠시 뒤 다시 보내 주세요.', 503);
  const change = lastMockChange(contractId);
  if (change?.status === 'APPLIED') throw apiError('INVALID_STATE', '이미 서명했어요.', 409);
  if (change?.status !== 'ACCEPTED' || isMockPeerUnsigned(contractId)) throw apiError('INVALID_STATE', '지금은 서명할 수 없어요.', 409);
  if (flags.signHashMismatch || body.docHash !== sha256Hex(mockHelperPaperBytes(contractId, body.version))) throw apiError('HASH_MISMATCH', '원문이 바뀌었어요. 원문을 다시 열어 주세요.', 409);
  if (flags.signIdentityMismatch || !body.identityVerificationId || usedIdentityIds.has(body.identityVerificationId)) throw apiError('IDENTITY_MISMATCH', '본인 확인이 안 됐어요.', 403);
  usedIdentityIds.add(body.identityVerificationId);
  editMockChange(change.changeId, { status: 'APPLIED', appliedAt: mockHelperNow() });
  if (flags.signReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return { status: 'REPAYING', contractNo: paperNo(body.version), signatures: helperNewPaper(contractId)?.signatures ?? [], disburseDueAt: null };
}

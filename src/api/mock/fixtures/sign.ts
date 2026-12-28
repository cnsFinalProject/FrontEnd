// 서명(F4) 목업, 주인 진성민. 안전 확인(API-CTR-20), 다시 협상(API-CTR-21, F4c a3, F4h a4), 서명(API-CTR-22, F4c s5, F4h s4)이 있다.
// 계약 상태는 협상 목업(negotiate.ts)이 들고 있다. 협상에서 합의한 계약과 시작 번호(signSeeds.ts 4001~4007 빌려주는 사람, 4011~4015 빌리는 사람)를 같은 저장소에서 바꾼다.
// 상대가 할 일은 simulateSignPeer 로 한다(DEV 패널). 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { allAnswered, BORROWER_QUESTIONS, hasRenegotiateAnswer, hasStopAnswer, LENDER_QUESTIONS, type SafetyQuestion } from '../../../domain/safetyQuestions.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  ContractDetail,
  DocumentSignature,
  HelpLine,
  PartyRole,
  ReopenRequest,
  ReopenResult,
  SafetyCheckRequest,
  SafetyCheckResult,
  SignConsents,
  SignResult,
} from '../../../types/index.ts';
import { changeStoredContract, ended, getNegotiateContract, reagree } from './negotiate.ts';
import { mockOriginalBytes } from './original.ts';

const HELP_LINES: HelpLine[] = [
  { name: '경찰', number: '112' },
  { name: '금융감독원', number: '1332' },
];

function invalidState(detail: ContractDetail): never {
  throw { ...apiError('INVALID_STATE', '지금 상태에서는 할 수 없어요.', 409), details: { status: detail.status } };
}

/**
 * 안전 확인과 다시 협상이 지금 합의안에 대한 것인지(12.23 이우진 답). 다르면 VERSION_CONFLICT, 없으면 VALIDATION_FAILED.
 * 번호는 상대가 서명해도 바뀌지 않는다(version 을 쓰지 않는 까닭)
 */
function checkOffer(detail: ContractDetail, offerId: number): void {
  if (typeof offerId !== 'number') throw apiError('VALIDATION_FAILED', '합의안 번호가 없어요.', 400);
  if (detail.latestOffer?.offerId !== offerId) throw apiError('VERSION_CONFLICT', '내용이 바뀌었어요. 다시 확인해 주세요.', 409);
}

/** 「합의안 바뀜」 스위치: 요청이 닿기 직전에 새로 합의한 것으로 둔다. 서명 단계가 아니면 그대로 */
function maybeReagree(contractId: number, flags: DevFlags, now: number): void {
  if (!flags.signOfferChanged) return;
  if (getNegotiateContract(contractId, flags, now)?.status === 'SIGNING') reagree(contractId, flags, now);
}

const otherRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

const passed = (detail: ContractDetail): ContractDetail => ({ ...detail, mySafetyCheck: 'PASS', myAction: 'SIGN' });

/** 협상 답 기한(F-CTR-14 하루) */
const TURN_TTL_MS = 24 * 60 * 60_000;

/**
 * 합의를 풀고 다시 협상 중으로. 차례는 푼 사람(by). 먼저 한 안전 확인과 서명은 무효이고 원문은 다시 합의할 때 새로 생긴다(API-CTR-21).
 * 마지막 제안(합의한 안, ACCEPTED)과 남은 역제안 수는 그대로 둔다. 협상 쓰기 화면(F3a, F3b)이 이 안의 조건을 처음 값으로 채운다(offerForm.ts refillTerms)
 * (푼 뒤 latestOffer.status 는 명세에 없음. 남은 수가 0 이면 쓰기 화면이 보내기를 막는다, src/api/MISSING.md 「다시 협상 요청과 결과」)
 */
function reopened(detail: ContractDetail, by: PartyRole, now: number): ContractDetail {
  return {
    ...detail,
    status: 'NEGOTIATING',
    contractNo: null,
    myAction: by === detail.myRole ? 'PROPOSE' : 'WAIT_OFFER',
    turnRole: by,
    turnExpiresAt: new Date(now + TURN_TTL_MS).toISOString(),
    mySafetyCheck: 'NONE',
    checks: null,
    document: null,
  };
}

/**
 * API-CTR-21 POST /contracts/{contractId}/reopen. 서명 단계(SIGNING)에서만, 두 사람 서명 전에만 받는다. 아니면 INVALID_STATE.
 * 요청의 합의안이 지금 것과 다르면 풀지 않고 VERSION_CONFLICT. 「다시 협상 응답 못 받음」 스위치면 서버는 풀었고 응답만 TIMEOUT
 */
export function reopen(contractId: number, body: ReopenRequest, flags: DevFlags, now = Date.now()): ReopenResult {
  maybeReagree(contractId, flags, now);
  const next = changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    checkOffer(detail, body.offerId);
    return reopened(detail, detail.myRole, now);
  });
  if (flags.reopenReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return { status: 'NEGOTIATING', turnRole: next.turnRole as PartyRole };
}

/**
 * API-CTR-20 POST /contracts/{contractId}/safety-check. 처음 맺는 약속이면 역할별 질문 3개로 가른다. 멈추는 답이 하나라도 있으면
 * STOPPED(ENDED, SAFETY_STOP), 빌리는 사람 셋째 질문이 UNSURE 면 RENEGOTIATE(저장하지 않음. 합의는 API-CTR-21 이 푼다), 모두 통과면 PASS.
 * 답이 빠졌으면 VALIDATION_FAILED. 처음이 아니면 답 없이 PASS. 앱은 UNSURE 를 싣지 않고 바로 API-CTR-21 을 부른다(12.23 이우진 답)
 * 답한 합의안이 지금 것과 다르면 저장하지 않고 VERSION_CONFLICT
 */
export function safetyCheck(contractId: number, body: SafetyCheckRequest, flags: DevFlags, now = Date.now()): SafetyCheckResult {
  let result: SafetyCheckResult = { result: 'PASS' };
  let answeredBefore = false;
  maybeReagree(contractId, flags, now);
  changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    checkOffer(detail, body.offerId);
    if (detail.mySafetyCheck === 'PASS') throw apiError('SAFETY_ALREADY_ANSWERED', '이미 답했어요.', 409);
    if (flags.safetyAnswered) {
      answeredBefore = true;
      return passed(detail);
    }
    if (!detail.firstWithPeer) return passed(detail);
    const questions: readonly SafetyQuestion[] = detail.myRole === 'LENDER' ? LENDER_QUESTIONS : BORROWER_QUESTIONS;
    const answers = Object.fromEntries((body.answers ?? []).map((item) => [item.questionCode, item.answer]));
    if (hasStopAnswer(questions, answers)) {
      result = { result: 'STOPPED', helpLines: HELP_LINES };
      return { ...ended(detail, 'SAFETY_STOP', detail.myRole, new Date(now).toISOString()), mySafetyCheck: 'STOPPED' };
    }
    if (!allAnswered(questions, answers)) throw apiError('VALIDATION_FAILED', '질문에 모두 답해 주세요.', 400);
    if (hasRenegotiateAnswer(questions, answers)) {
      result = { result: 'RENEGOTIATE' };
      return detail;
    }
    return passed(detail);
  });
  if (answeredBefore) throw apiError('SAFETY_ALREADY_ANSWERED', '이미 답했어요.', 409);
  // 「안전 확인 응답 못 받음」: 서버는 저장했고 응답만 늦어 끊긴 것
  if (flags.safetyReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return result;
}

/** 송금 기한(F-CTR-22 체결 + 24시간) */
const DISBURSE_TTL_MS = 24 * 60 * 60_000;

/** 서명에 쓴 포트원 인증 ID. 인증 한 건은 서명 한 번에만 쓴다(API-CTR-22). 「협상 목업 처음으로」와 상관없이 앱을 새로 열 때까지 남는다 */
const usedIdentityIds = new Set<string>();

/** 두 사람 서명이 다 모였으면 체결(CONCLUDED, 송금 기한 +24시간), 아니면 서명 단계 그대로(먼저 서명한 쪽은 기다림) */
function withSignatures(detail: ContractDetail, signatures: DocumentSignature[], now: number): ContractDetail {
  const document = { version: detail.document?.version ?? 1, signatures };
  const mine = signatures.some((item) => item.role === detail.myRole);
  if (signatures.length < 2) return { ...detail, document, myAction: mine ? 'WAIT_PEER_SIGN' : detail.myAction };
  const at = new Date(now).toISOString();
  return {
    ...detail,
    document,
    status: 'CONCLUDED',
    myAction: detail.myRole === 'LENDER' ? 'SEND_MONEY' : 'WAIT_MONEY',
    concludedAt: at,
    disburseDueAt: new Date(now + DISBURSE_TTL_MS).toISOString(),
  };
}

/** 목업 서명 요청(multipart 칸을 읽은 모양). signImageBytes = 손서명 그림 바이트 수 */
export type MockSignBody = {
  version: number;
  signImageBytes: number;
  docHash: string;
  consents: SignConsents;
  identityVerificationId: string;
};

/**
 * API-CTR-22 POST /contracts/{contractId}/sign(처음 차용증 version 1). 서버 규칙 순서대로 거른다.
 * 스위치: 「서명 저장 못 함」 → 503 UPSTREAM_UNAVAILABLE(저장 안 함, 같은 인증으로 다시 보낼 수 있음),
 * 「서명 지문 다름」 → 409 HASH_MISMATCH, 「서명 본인 아님」 → 403 IDENTITY_MISMATCH,
 * 「서명 응답 못 받음」 → 저장하고 응답만 TIMEOUT, 「서명 요청 사라짐」 → 서버에 닿지 않고 TIMEOUT(저장 안 함)
 */
export function sign(contractId: number, body: MockSignBody, flags: DevFlags, now = Date.now()): SignResult {
  if (flags.signRequestLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  if (flags.signUnavailable) throw apiError('UPSTREAM_UNAVAILABLE', '지금 서명을 저장하지 못했어요. 잠시 뒤 다시 보내 주세요.', 503);
  const next = changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    if (detail.mySafetyCheck !== 'PASS') throw apiError('SAFETY_CHECK_REQUIRED', '안전 확인을 먼저 해 주세요.', 409);
    const signatures = detail.document?.signatures ?? [];
    if (signatures.some((item) => item.role === detail.myRole)) throw apiError('ALREADY_SIGNED', '이미 서명했어요.', 409);
    if (body.version !== (detail.document?.version ?? 1)) return invalidState(detail);
    if (!body.consents.readAll || !body.consents.eSignAgree) throw apiError('CONSENT_REQUIRED', '필수 확인을 모두 체크해 주세요.', 422);
    if (body.signImageBytes <= 0) throw apiError('VALIDATION_FAILED', '서명을 다시 그려 주세요.', 400);
    // 서버 지문 = 서명 전 원문 바이트의 SHA-256(original.ts 가 준 docHash 와 같은 값)
    if (flags.signHashMismatch || body.docHash !== sha256Hex(mockOriginalBytes(contractId, flags, now))) throw apiError('HASH_MISMATCH', '원문이 바뀌었어요. 원문을 다시 열어 주세요.', 409);
    if (flags.signIdentityMismatch || !body.identityVerificationId || usedIdentityIds.has(body.identityVerificationId))
      throw apiError('IDENTITY_MISMATCH', '본인 확인이 안 됐어요.', 403);
    return withSignatures(detail, [...signatures, { role: detail.myRole, signedAt: new Date(now).toISOString() }], now);
  });
  usedIdentityIds.add(body.identityVerificationId);
  // 「서명 응답 못 받음」: 서버는 저장했고 응답만 늦어 끊긴 것
  if (flags.signReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return {
    status: next.status === 'CONCLUDED' ? 'CONCLUDED' : 'SIGNING',
    contractNo: next.contractNo as string,
    signatures: next.document?.signatures ?? [],
    disburseDueAt: next.disburseDueAt ?? null,
  };
}

export type PeerSignAction = 'quit' | 'reopen' | 'reagree' | 'sign';

/**
 * 서명 단계에서 상대가 할 일. 실제 API 에는 없는 개발용 함수다(DEV 패널).
 * - quit: 그만둠. 상대의 안전 멈춤도 서버가 같은 QUIT 으로 준다(API v0.6.46)
 * - reopen: 합의를 풀고 다시 협상(API-CTR-21). 차례는 푼 사람, 먼저 한 안전 확인과 서명은 무효
 * - reagree: 합의를 풀고 새 조건에 다시 합의한 것까지 한 번에(negotiate.ts). 합의안 번호가 바뀌고 안전 확인과 서명은 무효
 * - sign: 상대가 서명. 내가 먼저 서명했으면 체결(CONCLUDED)
 */
export function simulateSignPeer(contractId: number, action: PeerSignAction, flags: DevFlags, now = Date.now()): ContractDetail {
  if (action === 'reagree') return reagree(contractId, flags, now);
  return changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    const peer = otherRole(detail.myRole);
    const at = new Date(now).toISOString();
    if (action === 'quit') return ended(detail, 'QUIT', peer, at);
    if (action === 'reopen') return reopened(detail, peer, now);
    const signatures = detail.document?.signatures ?? [];
    if (signatures.some((item) => item.role === peer)) return invalidState(detail);
    return withSignatures(detail, [...signatures, { role: peer, signedAt: at }], now);
  });
}

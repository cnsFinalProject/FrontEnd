// 서명(F4) 목업, 주인 진성민. 안전 확인(API-CTR-20, 빌려주는 사람)과 다시 협상(API-CTR-21, F4c a3)이 있다. 서명(API-CTR-22)은 다음 PR.
// 계약 상태는 협상 목업(negotiate.ts)이 들고 있다. 협상에서 합의한 계약과 시작 번호(signSeeds.ts 4001~4005)를 같은 저장소에서 바꾼다.
// 상대가 할 일은 simulateSignPeer 로 한다(DEV 패널). 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { LENDER_QUESTIONS } from '../../../domain/safetyQuestions.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ContractDetail, HelpLine, PartyRole, ReopenResult, SafetyCheckRequest, SafetyCheckResult } from '../../../types/index.ts';
import { changeStoredContract, ended } from './negotiate.ts';

const HELP_LINES: HelpLine[] = [
  { name: '경찰', number: '112' },
  { name: '금융감독원', number: '1332' },
];

function invalidState(detail: ContractDetail): never {
  throw { ...apiError('INVALID_STATE', '지금 상태에서는 할 수 없어요.', 409), details: { status: detail.status } };
}

const otherRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

const passed = (detail: ContractDetail): ContractDetail => ({ ...detail, mySafetyCheck: 'PASS', myAction: 'SIGN' });

/** 협상 답 기한(F-CTR-14 하루) */
const TURN_TTL_MS = 24 * 60 * 60_000;

/**
 * 합의를 풀고 다시 협상 중으로. 차례는 푼 사람(by). 먼저 한 안전 확인과 서명은 무효이고 원문은 다시 합의할 때 새로 생긴다(API-CTR-21).
 * 마지막 제안(합의한 안, ACCEPTED)과 남은 역제안 수는 그대로 둔다. 지금 협상 쓰기 화면(F3b)은 이 안을 처음 값으로 채우지 않고 빈 칸으로 연다
 * (채울지는 F3 쪽에서 정함. 남은 수가 0 이면 쓰기 화면이 보내기를 막는다, src/api/MISSING.md 「다시 협상 요청과 결과」)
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
 * 「다시 협상 응답 못 받음」 스위치면 서버는 풀었고 응답만 TIMEOUT
 */
export function reopen(contractId: number, flags: DevFlags, now = Date.now()): ReopenResult {
  const next = changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    return reopened(detail, detail.myRole, now);
  });
  if (flags.reopenReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return { status: 'NEGOTIATING', turnRole: next.turnRole as PartyRole };
}

/**
 * API-CTR-20 POST /contracts/{contractId}/safety-check. 처음 맺는 약속이면 하나라도 YES 면 STOPPED(ENDED, SAFETY_STOP),
 * 모두 NO 면 PASS. 답이 빠졌으면 VALIDATION_FAILED. 처음이 아니면 답 없이 PASS. 빌리는 사람 쪽은 F4h(4.4.6)에서 만든다
 */
export function safetyCheck(contractId: number, body: SafetyCheckRequest, flags: DevFlags, now = Date.now()): SafetyCheckResult {
  let result: SafetyCheckResult = { result: 'PASS' };
  let answeredBefore = false;
  changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING' || detail.myRole !== 'LENDER') return invalidState(detail);
    if (detail.mySafetyCheck === 'PASS') throw apiError('SAFETY_ALREADY_ANSWERED', '이미 답했어요.', 409);
    if (flags.safetyAnswered) {
      answeredBefore = true;
      return passed(detail);
    }
    if (!detail.firstWithPeer) return passed(detail);
    const answers = LENDER_QUESTIONS.map(({ code }) => body.answers?.find((item) => item.questionCode === code)?.answer);
    if (answers.includes('YES')) {
      result = { result: 'STOPPED', helpLines: HELP_LINES };
      return { ...ended(detail, 'SAFETY_STOP', detail.myRole, new Date(now).toISOString()), mySafetyCheck: 'STOPPED' };
    }
    if (answers.some((answer) => answer !== 'NO')) throw apiError('VALIDATION_FAILED', '질문에 모두 답해 주세요.', 400);
    return passed(detail);
  });
  if (answeredBefore) throw apiError('SAFETY_ALREADY_ANSWERED', '이미 답했어요.', 409);
  // 「안전 확인 응답 못 받음」: 서버는 저장했고 응답만 늦어 끊긴 것
  if (flags.safetyReplyLost) throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
  return result;
}

export type PeerSignAction = 'quit' | 'reopen' | 'sign';

/**
 * 서명 단계에서 상대가 할 일. 실제 API 에는 없는 개발용 함수다(DEV 패널).
 * - quit: 그만둠. 상대의 안전 멈춤도 서버가 같은 QUIT 으로 준다(API v0.6.46)
 * - reopen: 합의를 풀고 다시 협상(API-CTR-21). 차례는 푼 사람, 먼저 한 안전 확인과 서명은 무효
 * - sign: 상대가 먼저 서명
 */
export function simulateSignPeer(contractId: number, action: PeerSignAction, flags: DevFlags, now = Date.now()): ContractDetail {
  return changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status !== 'SIGNING') return invalidState(detail);
    const peer = otherRole(detail.myRole);
    const at = new Date(now).toISOString();
    if (action === 'quit') return ended(detail, 'QUIT', peer, at);
    if (action === 'reopen') return reopened(detail, peer, now);
    const signatures = detail.document?.signatures ?? [];
    if (signatures.some((item) => item.role === peer)) return invalidState(detail);
    return { ...detail, document: { version: detail.document?.version ?? 1, signatures: [...signatures, { role: peer, signedAt: at }] } };
  });
}

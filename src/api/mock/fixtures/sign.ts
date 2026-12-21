// 서명(F4) 목업, 주인 진성민. 지금은 안전 확인(API-CTR-20, 빌려주는 사람)만 있다.
// 계약 상태는 협상 목업(negotiate.ts)이 들고 있다. 협상에서 합의한 계약과 시작 번호(signSeeds.ts 4001~4004)를 같은 저장소에서 바꾼다.
// 상대가 할 일은 simulateSignPeer 로 한다(DEV 패널). 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { LENDER_QUESTIONS } from '../../../domain/safetyQuestions.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ContractDetail, HelpLine, PartyRole, SafetyCheckRequest, SafetyCheckResult } from '../../../types/index.ts';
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
    if (action === 'reopen') {
      return {
        ...detail,
        status: 'NEGOTIATING',
        contractNo: null,
        myAction: 'WAIT_OFFER',
        turnRole: peer,
        turnExpiresAt: new Date(now + 24 * 60 * 60_000).toISOString(),
        mySafetyCheck: 'NONE',
        checks: null,
        document: null,
      };
    }
    const signatures = detail.document?.signatures ?? [];
    if (signatures.some((item) => item.role === peer)) return invalidState(detail);
    return { ...detail, document: { version: detail.document?.version ?? 1, signatures: [...signatures, { role: peer, signedAt: at }] } };
  });
}

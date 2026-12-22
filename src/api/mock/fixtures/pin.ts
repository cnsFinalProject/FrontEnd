// PIN 확인, 다시 정하기, 바꾸기(pin) 목업, 주인 탁유진
// 모양: API 명세 v0.6.41 API-USR-09 POST /me/pin/approvals, API-USR-10 POST /me/pin/reset, API-USR-23 PATCH /me/pin (12.19 더함).
// 백엔드에는 아직 이 API 가 없어 목업을 먼저 만들었다(src/api/MISSING.md).
// - 계정마다 PIN 과 틀린 횟수를 따로 둔다(키는 로그인 아이디, 로그인 전이면 박도윤). 가입을 마친 박도윤의 처음 PIN 은 MOCK_PIN(시험 값).
//   이 목업에서 가입한 사람은 가입 완료(API-USR-08) 때 정한 PIN 을 쓴다(user.ts 가 setMockPin 을 부름).
// - 가입 대기 계정(가입 완료 전인 가입자, 「주계좌 없음」 박도윤)은 PIN 을 정하기 전이라 승인(09)과 다시 정하기(10)를 PIN_NOT_SET(403)으로 거절한다(PR #52 코드레빗).
// - 틀리면 PIN_MISMATCH(422, details.remainingAttempts). 5번째로 틀리면 PIN_LOCKED(423). 잠긴 뒤에는 맞아도 PIN_LOCKED.
//   맞으면 틀린 횟수를 0 으로 되돌린다(명세에 없어 앱이 정한 가안, MISSING.md).
// - 「PIN 잠김」 스위치를 켜면 5번 틀린 것으로 본다. 그 계정이 F1j 로 새 PIN 을 정하면 새로 고치기 전까지 스위치가 켜져 있어도 풀린다.
// - 승인 토큰은 3분(명세 가안), 한 번만, 받은 계정과 용도, 대상에 묶인다. 새 PIN 을 정하면(10, 23) 그 계정의 남은 승인 토큰을 모두 버린다.
// - 어느 계정인지는 요청을 보낸 때의 로그인 아이디(loginId)로 정한다. api/pin.ts 가 300ms 기다리기 전에 읽어 넘긴다(PR #52 코드레빗).
//   넘기지 않으면(테스트) 지금 로그인한 아이디.
// PIN 은 이 파일 밖으로 내보내지 않고 로그에 쓰지 않는다. 페이지를 새로 열면 처음으로 돌아간다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { pinProblem } from '../../../domain/pinRules.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { PinApprovalRequest, PinApprovalResponse, PinChangeRequest, PinResetRequest } from '../../../types/index.ts';
import { checkMockResetPinToken, mockCurrentLoginId, mockDoyunPending, spendMockVerificationToken } from './auth.ts';
import { DOYUN } from './people.ts';
import { mockSignupPerson } from './signup.ts';

/** 박도윤의 처음 PIN(시험 값). 웹 목업에서 F1i, F10g 를 해 볼 때 누른다(docs/frontend.md) */
export const MOCK_PIN = '258036';

/** 승인 토큰 유효 시간(명세 가안 3분) */
export const PIN_APPROVAL_TTL_MS = 3 * 60_000;

const MAX_TRIES = 5;

type PinState = {
  pin: string;
  failed: number;
  /** F1j 로 새 PIN 을 정했는지. 정했으면 「PIN 잠김」 스위치를 따르지 않는다 */
  resetDone: boolean;
  /** 가입 완료(API-USR-08) 때 PIN 을 정했는지(setMockPin). 가입 대기 계정은 정하기 전까지 PIN_NOT_SET */
  chosen: boolean;
};

type Approval = { owner: string; purpose: PinApprovalRequest['purpose']; targetId: number | null; expiresAt: number };

const pinMock = {
  seq: 0,
  accounts: new Map<string, PinState>(),
  approvals: new Map<string, Approval>(),
};

/** 처음으로(테스트) */
export function resetPinMock(): void {
  pinMock.seq = 0;
  pinMock.accounts.clear();
  pinMock.approvals.clear();
}

function keyOf(loginId: string | null): string {
  return loginId ?? DOYUN.loginId;
}

function stateOf(loginId: string | null): PinState {
  const key = keyOf(loginId);
  let found = pinMock.accounts.get(key);
  if (!found) {
    found = { pin: MOCK_PIN, failed: 0, resetDone: false, chosen: false };
    pinMock.accounts.set(key, found);
  }
  return found;
}

/** 스위치까지 따진 틀린 횟수 */
function failedOf(flags: DevFlags, state: PinState): number {
  return flags.pinLocked && !state.resetDone ? MAX_TRIES : state.failed;
}

/** 가입 완료(API-USR-08) 때 정한 PIN 을 그 계정 PIN 으로 둔다 */
export function setMockPin(loginId: string | null, pin: string): void {
  const state = stateOf(loginId);
  state.pin = pin;
  state.failed = 0;
  state.chosen = true;
}

/**
 * 아직 PIN 을 정하지 않은 가입 대기 계정인지. 내 정보 목업(user.ts)의 PENDING 과 같은 기준:
 * 이 목업에서 가입하고 가입 완료 전인 사람, 또는 「주계좌 없음」으로 가입 대기인 박도윤. 가입 완료 때 PIN 을 정했으면 아니다
 */
function pinNotSet(flags: DevFlags, owner: string, state: PinState): boolean {
  if (state.chosen) return false;
  const person = mockSignupPerson(owner);
  if (person) return !person.active;
  return owner === DOYUN.loginId && mockDoyunPending(flags);
}

/** 내 정보(API-USR-19)의 pinFailedCount, pinLocked */
export function mockPinStatus(flags: DevFlags, loginId: string | null = mockCurrentLoginId()): { pinFailedCount: number; pinLocked: boolean } {
  const failed = failedOf(flags, stateOf(loginId));
  return { pinFailedCount: failed, pinLocked: failed >= MAX_TRIES };
}

/** 그 계정의 남은 승인 토큰을 모두 버린다(새 PIN 을 정했을 때) */
function dropApprovals(owner: string): void {
  for (const [token, approval] of pinMock.approvals) {
    if (approval.owner === owner) pinMock.approvals.delete(token);
  }
}

/** 새 PIN 규칙(API-USR-08 과 같음). 쉬운 번호, 두 번이 다름, 지금 PIN 과 같음 */
function checkNewPin(state: PinState, pin: string, pinConfirm: string, birthDate: string | null | undefined): void {
  if (!/^\d{6}$/.test(pin) || pinProblem(pin, birthDate) !== null) throw apiError('PIN_POLICY', '쓸 수 없는 PIN 이에요.', 422);
  if (pin !== pinConfirm) throw apiError('PIN_CONFIRM_MISMATCH', 'PIN 이 서로 달라요.', 422);
  if (pin === state.pin) throw apiError('PIN_SAME_AS_BEFORE', '지금 PIN 과 다른 번호로 정해 주세요.', 422);
}

/**
 * API-USR-09 PIN 승인. 맞으면 그 용도와 대상에만 쓸 승인 토큰을 준다.
 * DISBURSE, REPAY 는 targetId 가 있어야 하고 CHANGE_PIN 은 없어야 한다(아니면 VALIDATION_ERROR 400)
 */
export function mockApprovePin(flags: DevFlags, body: PinApprovalRequest, now = Date.now(), loginId = mockCurrentLoginId()): PinApprovalResponse {
  const needsTarget = body.purpose !== 'CHANGE_PIN';
  if (needsTarget !== (body.targetId !== undefined)) throw apiError('VALIDATION_ERROR', '요청 값을 확인해 주세요.', 400);
  const owner = keyOf(loginId);
  const state = stateOf(owner);
  if (pinNotSet(flags, owner, state)) throw apiError('PIN_NOT_SET', 'PIN 을 아직 정하지 않았어요.', 403);
  if (failedOf(flags, state) >= MAX_TRIES) throw apiError('PIN_LOCKED', 'PIN 입력이 잠겼어요.', 423);
  if (body.pin !== state.pin) {
    state.failed += 1;
    if (state.failed >= MAX_TRIES) throw apiError('PIN_LOCKED', 'PIN 입력이 잠겼어요.', 423);
    const wrong = apiError('PIN_MISMATCH', 'PIN이 맞지 않아요.', 422);
    wrong.details = { remainingAttempts: MAX_TRIES - state.failed };
    throw wrong;
  }
  state.failed = 0;
  pinMock.seq += 1;
  const approvalToken = `mock-pin-approval-${pinMock.seq}`;
  const expiresAt = now + PIN_APPROVAL_TTL_MS;
  pinMock.approvals.set(approvalToken, { owner, purpose: body.purpose, targetId: body.targetId ?? null, expiresAt });
  return { approvalToken, expiresAt: new Date(expiresAt).toISOString() };
}

/**
 * 갚기(API-TR-04) 목업이 승인 토큰을 쓴다(10번 F6a). 보낸 계정, 용도, 대상(targetId)에 묶인 끝나지 않은 토큰이면 버리고 true(한 번만 쓴다).
 * 아니면 false(부른 쪽이 PIN_APPROVAL_INVALID 403). 그 계정, 용도, 대상의 끝난 토큰만 버리고, 다른 계정이나 다른 용도, 대상의 토큰은 거절만 하고 남긴다
 */
export function spendMockApproval(
  approvalToken: string,
  purpose: PinApprovalRequest['purpose'],
  targetId: number,
  now = Date.now(),
  loginId = mockCurrentLoginId(),
): boolean {
  const owner = keyOf(loginId);
  const approval = pinMock.approvals.get(approvalToken);
  const mine = approval !== undefined && approval.owner === owner && approval.purpose === purpose && approval.targetId === targetId;
  if (!mine || approval.expiresAt <= now) {
    if (mine) pinMock.approvals.delete(approvalToken);
    return false;
  }
  pinMock.approvals.delete(approvalToken);
  return true;
}

/**
 * API-USR-10 PIN 다시 정하기(F1j). RESET_PIN 확인 토큰(로그인한 계정 것)으로.
 * 규칙에 맞을 때만 토큰을 쓰고, PIN 을 바꾸며 틀린 횟수를 0 으로, 남은 승인 토큰을 버린다.
 * 가입 대기 계정은 다시 정할 PIN 이 없어 저장하기 전에 PIN_NOT_SET(403)으로 거절한다(토큰도 쓰지 않음, PR #52 코드레빗).
 * birthDate: 쉬운 번호 검사에 쓸 그 계정 생년월일(api/pin.ts 가 내 정보 목업에서 넘김)
 */
export function mockResetPin(
  flags: DevFlags,
  body: PinResetRequest,
  birthDate: string | null | undefined,
  now = Date.now(),
  loginId = mockCurrentLoginId(),
): void {
  const owner = keyOf(loginId);
  const state = stateOf(owner);
  if (pinNotSet(flags, owner, state)) throw apiError('PIN_NOT_SET', 'PIN 을 아직 정하지 않았어요.', 403);
  checkMockResetPinToken(body.verificationToken, now, loginId);
  checkNewPin(state, body.pin, body.pinConfirm, birthDate);
  spendMockVerificationToken(body.verificationToken);
  state.pin = body.pin;
  state.failed = 0;
  state.resetDone = true;
  dropApprovals(owner);
}

/**
 * API-USR-23 PIN 바꾸기(F10g). CHANGE_PIN 승인 토큰(로그인한 계정 것, 끝나지 않음)이 아니면 PIN_APPROVAL_INVALID(403).
 * 규칙에 맞을 때만 토큰을 쓴다(쉬운 번호를 고쳐 다시 보낼 수 있게). 바꾸면 그 계정의 다른 승인 토큰도 버린다
 */
export function mockChangePin(body: PinChangeRequest, birthDate: string | null | undefined, now = Date.now(), loginId = mockCurrentLoginId()): void {
  const owner = keyOf(loginId);
  const approval = pinMock.approvals.get(body.approvalToken);
  if (!approval || approval.owner !== owner || approval.purpose !== 'CHANGE_PIN' || approval.expiresAt <= now) {
    // 이 계정의 CHANGE_PIN 토큰이 끝난 것일 때만 버린다. 다른 계정이나 다른 용도(송금, 갚기)의 토큰은 거절만 하고 남긴다(PR #52 코드레빗)
    if (approval && approval.owner === owner && approval.purpose === 'CHANGE_PIN') pinMock.approvals.delete(body.approvalToken);
    throw apiError('PIN_APPROVAL_INVALID', '확인 시간이 지났어요.', 403);
  }
  const state = stateOf(owner);
  checkNewPin(state, body.pin, body.pinConfirm, birthDate);
  state.pin = body.pin;
  dropApprovals(owner);
}

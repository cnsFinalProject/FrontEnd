import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { mockFindLoginId, mockResetPassword, mockVerifyIdentity, resetAuthMock, setMockCurrentLoginId } from './auth.ts';
import { MOCK_PIN, mockApprovePin, mockChangePin, mockPinStatus, mockResetPin, PIN_APPROVAL_TTL_MS, resetPinMock, setMockPin } from './pin.ts';
import { MOCK_SIGNUP_TERMS, mockAgreeTerms, mockStartSignup, mockSubmitIdentity, resetSignupMock } from './signup.ts';

const off = { pinLocked: false } as DevFlags;
const locked = { pinLocked: true } as DevFlags;
const T0 = Date.parse('2027-02-19T09:40:00Z');
/** 쉬운 번호 규칙에 걸리지 않는 다른 PIN(시험 값) */
const OTHER = '469027';
const NEXT = '360471';
const BIRTH = '1990-05-12';

function fresh() {
  resetAuthMock();
  resetPinMock();
}

function rejectsWith(run: () => unknown, code: string, status?: number) {
  assert.throws(run, (error: { code: string; status: number }) => {
    assert.equal(error.code, code);
    if (status !== undefined) assert.equal(error.status, status);
    return true;
  });
}

function resetToken(now = T0): string {
  return mockVerifyIdentity({ identityVerificationId: 'mock-iv-1', purpose: 'RESET_PIN' }, now).verificationToken;
}

test('틀리면 남은 횟수를 주고, 5번째에 잠기며, 잠긴 뒤에는 맞아도 잠김이다', () => {
  fresh();
  for (let left = 4; left >= 1; left -= 1) {
    assert.throws(
      () => mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0),
      (error: { code: string; status: number; details?: { remainingAttempts: number } }) => {
        assert.equal(error.code, 'PIN_MISMATCH');
        assert.equal(error.status, 422);
        assert.equal(error.details?.remainingAttempts, left);
        return true;
      },
    );
  }
  assert.deepEqual(mockPinStatus(off), { pinFailedCount: 4, pinLocked: false });
  rejectsWith(() => mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0), 'PIN_LOCKED', 423);
  rejectsWith(() => mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0), 'PIN_LOCKED', 423);
  assert.deepEqual(mockPinStatus(off), { pinFailedCount: 5, pinLocked: true });
});

test('맞으면 승인 토큰과 끝나는 때를 주고 틀린 횟수를 0 으로 되돌린다. 용도마다 대상 값을 본다', () => {
  fresh();
  rejectsWith(() => mockApprovePin(off, { pin: OTHER, purpose: 'REPAY', targetId: 7 }, T0), 'PIN_MISMATCH');
  const approval = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'REPAY', targetId: 7 }, T0);
  assert.match(approval.approvalToken, /^mock-pin-approval-/);
  assert.equal(Date.parse(approval.expiresAt), T0 + PIN_APPROVAL_TTL_MS);
  assert.equal(mockPinStatus(off).pinFailedCount, 0);
  rejectsWith(() => mockApprovePin(off, { pin: MOCK_PIN, purpose: 'DISBURSE' }, T0), 'VALIDATION_ERROR', 400);
  rejectsWith(() => mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN', targetId: 1 }, T0), 'VALIDATION_ERROR', 400);
});

test('「PIN 잠김」 스위치는 5번 틀린 것으로 보고, 다시 정하면 켜져 있어도 풀린다', () => {
  fresh();
  assert.deepEqual(mockPinStatus(locked), { pinFailedCount: 5, pinLocked: true });
  rejectsWith(() => mockApprovePin(locked, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0), 'PIN_LOCKED', 423);
  mockResetPin(off, { verificationToken: resetToken(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  assert.deepEqual(mockPinStatus(locked), { pinFailedCount: 0, pinLocked: false });
  assert.ok(mockApprovePin(locked, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0).approvalToken);
});

test('다시 정하기는 쉬운 번호, 다른 확인, 지금과 같은 번호를 막고 그때는 확인 토큰을 남긴다', () => {
  fresh();
  const token = resetToken();
  rejectsWith(() => mockResetPin(off, { verificationToken: token, pin: '111234', pinConfirm: '111234' }, BIRTH, T0), 'PIN_POLICY', 422);
  rejectsWith(() => mockResetPin(off, { verificationToken: token, pin: OTHER, pinConfirm: NEXT }, BIRTH, T0), 'PIN_CONFIRM_MISMATCH', 422);
  rejectsWith(() => mockResetPin(off, { verificationToken: token, pin: MOCK_PIN, pinConfirm: MOCK_PIN }, BIRTH, T0), 'PIN_SAME_AS_BEFORE', 422);
  mockResetPin(off, { verificationToken: token, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  // 확인 토큰은 한 번만
  rejectsWith(() => mockResetPin(off, { verificationToken: token, pin: NEXT, pinConfirm: NEXT }, BIRTH, T0), 'VERIFICATION_TOKEN_INVALID');
  rejectsWith(() => mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0), 'PIN_MISMATCH');
});

test('다시 정하면 그 전에 받은 승인 토큰은 쓸 수 없다', () => {
  fresh();
  const before = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0);
  mockResetPin(off, { verificationToken: resetToken(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  rejectsWith(() => mockChangePin({ approvalToken: before.approvalToken, pin: NEXT, pinConfirm: NEXT }, BIRTH, T0), 'PIN_APPROVAL_INVALID', 403);
});

test('바꾸기는 끝나지 않은 CHANGE_PIN 승인 토큰만 받고, 바꾸면 새 PIN 으로 승인된다', () => {
  fresh();
  const repay = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'REPAY', targetId: 7 }, T0);
  rejectsWith(() => mockChangePin({ approvalToken: repay.approvalToken, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0), 'PIN_APPROVAL_INVALID', 403);
  const old = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0);
  rejectsWith(() => mockChangePin({ approvalToken: old.approvalToken, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0 + PIN_APPROVAL_TTL_MS), 'PIN_APPROVAL_INVALID');
  const change = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0);
  rejectsWith(() => mockChangePin({ approvalToken: change.approvalToken, pin: MOCK_PIN, pinConfirm: MOCK_PIN }, BIRTH, T0), 'PIN_SAME_AS_BEFORE');
  mockChangePin({ approvalToken: change.approvalToken, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  rejectsWith(() => mockChangePin({ approvalToken: change.approvalToken, pin: NEXT, pinConfirm: NEXT }, BIRTH, T0), 'PIN_APPROVAL_INVALID');
  rejectsWith(() => mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0), 'PIN_MISMATCH');
  assert.ok(mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0).approvalToken);
});

test('요청을 보낸 때의 계정으로 처리한다(기다리는 사이 다른 계정으로 로그인해도 보낸 계정의 횟수와 토큰으로)', () => {
  fresh();
  setMockCurrentLoginId('harin_lee');
  // 박도윤(null)이 보낸 틀린 PIN 은 박도윤에게 센다
  rejectsWith(() => mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0, null), 'PIN_MISMATCH');
  assert.equal(mockPinStatus(off, null).pinFailedCount, 1);
  assert.equal(mockPinStatus(off, 'harin_lee').pinFailedCount, 0);
  // 하린이 받은 RESET_PIN 확인 토큰은 박도윤 요청으로 쓸 수 없고, 하린 요청으로는 된다
  rejectsWith(() => mockResetPin(off, { verificationToken: resetToken(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, null), 'VERIFICATION_TOKEN_INVALID');
  mockResetPin(off, { verificationToken: resetToken(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, 'harin_lee');
  // 박도윤의 PIN 은 그대로
  assert.ok(mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, null).approvalToken);
});

test('RESET_PIN 확인 토큰은 보낸 때의 계정에 묶인다(받는 사이 다른 계정으로 바뀌어도)', () => {
  fresh();
  // 박도윤(null)이 보낸 확인 요청의 응답이 오기 전에 하린으로 로그인이 바뀜
  setMockCurrentLoginId('harin_lee');
  const sent = () => mockVerifyIdentity({ identityVerificationId: 'mock-iv-1', purpose: 'RESET_PIN' }, T0, null).verificationToken;
  // 하린 요청으로는 쓸 수 없고(목업은 그 토큰을 버림), 보낸 박도윤 요청으로는 된다
  rejectsWith(() => mockResetPin(off, { verificationToken: sent(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, 'harin_lee'), 'VERIFICATION_TOKEN_INVALID');
  mockResetPin(off, { verificationToken: sent(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, null);
  assert.ok(mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0, null).approvalToken);
});

test('가입 대기 계정은 PIN 을 정하기 전이라 승인을 PIN_NOT_SET 으로 거절하고, 가입 완료 때 정한 PIN 으로는 승인한다', () => {
  fresh();
  resetSignupMock();
  // 「주계좌 없음」으로 가입 대기인 박도윤: 시험 PIN 도 받지 않는다
  const pending = { pinLocked: false, noMainAccount: true } as DevFlags;
  rejectsWith(() => mockApprovePin(pending, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, null), 'PIN_NOT_SET', 403);
  // 틀린 횟수도 세지 않는다
  assert.equal(mockPinStatus(pending, null).pinFailedCount, 0);
  // 가입 완료(setMockPin) 뒤에는 그 PIN 으로
  setMockPin(null, OTHER);
  rejectsWith(() => mockApprovePin(pending, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, null), 'PIN_MISMATCH');
  assert.ok(mockApprovePin(pending, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0, null).approvalToken);

  // 이 목업에서 가입한 사람(가입 완료 전)
  fresh();
  const flags = { pinLocked: false } as DevFlags;
  const { tokens } = mockStartSignup(flags, { loginId: 'newbie03', password: 'barobaro1!', passwordConfirm: 'barobaro1!' });
  const agreements = MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const { identityVerificationId } = mockAgreeTerms(flags, tokens.accessToken, { agreements });
  mockSubmitIdentity(flags, tokens.accessToken, { identityVerificationId });
  rejectsWith(() => mockApprovePin(flags, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, 'newbie03'), 'PIN_NOT_SET', 403);
  setMockPin('newbie03', NEXT);
  assert.ok(mockApprovePin(flags, { pin: NEXT, purpose: 'CHANGE_PIN' }, T0, 'newbie03').approvalToken);
  // 가입을 마친 박도윤(기본 계정)은 그대로 시험 PIN
  assert.ok(mockApprovePin(flags, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, null).approvalToken);
  resetSignupMock();
});

test('가입 대기 계정은 다시 정하기도 저장하기 전에 PIN_NOT_SET 으로 거절하고, 가입을 마치면 다시 정할 수 있다', () => {
  fresh();
  resetSignupMock();
  // 「주계좌 없음」 박도윤에게 「PIN 잠김」까지 켜도 다시 정하기가 되어 버리지 않는다(잘못된 끝 화면이 나오지 않게)
  const pendingLocked = { pinLocked: true, noMainAccount: true } as DevFlags;
  const token = resetToken();
  rejectsWith(() => mockResetPin(pendingLocked, { verificationToken: token, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0), 'PIN_NOT_SET', 403);
  // 저장하지 않았으므로 승인도 그대로 PIN_NOT_SET
  rejectsWith(() => mockApprovePin(pendingLocked, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0), 'PIN_NOT_SET', 403);
  // 가입을 마치면(setMockPin) 같은 확인 토큰으로 다시 정할 수 있다(거절할 때 토큰을 쓰지 않음)
  setMockPin(null, NEXT);
  mockResetPin(pendingLocked, { verificationToken: token, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  assert.ok(mockApprovePin(pendingLocked, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0).approvalToken);
  // 가입을 마친 계정(스위치 끔)의 다시 정하기는 그대로 된다
  fresh();
  mockResetPin(off, { verificationToken: resetToken(), pin: OTHER, pinConfirm: OTHER }, BIRTH, T0);
  assert.ok(mockApprovePin(off, { pin: OTHER, purpose: 'CHANGE_PIN' }, T0).approvalToken);
});

test('거절할 때 다른 계정이나 다른 용도의 토큰은 버리지 않는다(잘못 넘어온 요청이 따로 하던 절차를 끊지 않게)', () => {
  fresh();
  // 박도윤(null)의 CHANGE_PIN 승인 토큰을 하린 요청이 쓰면 거절만 되고, 박도윤은 그대로 쓸 수 있다
  const { approvalToken } = mockApprovePin(off, { pin: MOCK_PIN, purpose: 'CHANGE_PIN' }, T0, null);
  rejectsWith(() => mockChangePin({ approvalToken, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, 'harin_lee'), 'PIN_APPROVAL_INVALID', 403);
  mockChangePin({ approvalToken, pin: OTHER, pinConfirm: OTHER }, BIRTH, T0, null);
  // 비밀번호 재설정 토큰을 PIN 다시 정하기에 넘기면 거절만 되고, 비밀번호 재설정은 그대로 된다
  const found = mockFindLoginId(off, { verificationToken: mockVerifyIdentity({ identityVerificationId: 'mock-iv-2', purpose: 'FIND_LOGIN_ID' }, T0).verificationToken }, T0);
  const wrongUse = { verificationToken: found.passwordResetToken, pin: NEXT, pinConfirm: NEXT };
  rejectsWith(() => mockResetPin(off, wrongUse, BIRTH, T0, null), 'VERIFICATION_TOKEN_INVALID');
  mockResetPassword({ verificationToken: found.passwordResetToken, newPassword: 'newpass1!', newPasswordConfirm: 'newpass1!' }, T0);
});

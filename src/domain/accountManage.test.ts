import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canChangePassword,
  checkTokenAliveAfter,
  newPasswordProblem,
  PASSWORD_CHECK_MARGIN_MS,
  PASSWORD_CHECK_TTL_MS,
  passwordCheckAlive,
  RETENTION_ROWS,
  RETENTION_YEARS,
  SAME_AS_CURRENT,
  WITHDRAW_STEPS,
  changePasswordRejection,
  isResultUnknown,
  isUnknownResultError,
  withdrawGuide,
  withdrawHeadTitle,
  withdrawStepIndex,
} from './accountManage.ts';

test('확인 토큰은 5분에서 여유만큼 일찍 끝난 것으로 본다', () => {
  const at = 1_000;
  assert.equal(passwordCheckAlive(at, at), true);
  assert.equal(passwordCheckAlive(at, at + PASSWORD_CHECK_TTL_MS - PASSWORD_CHECK_MARGIN_MS - 1), true);
  assert.equal(passwordCheckAlive(at, at + PASSWORD_CHECK_TTL_MS - PASSWORD_CHECK_MARGIN_MS), false);
  assert.equal(passwordCheckAlive(at, at + PASSWORD_CHECK_TTL_MS), false);
});

test('새 비밀번호 칸 글: 덜 썼으면 없음, 규칙이 먼저, 규칙을 지키면 지금 것과 같은지', () => {
  assert.equal(newPasswordProblem('abc', 'barobaro1!', false), null);
  assert.equal(newPasswordProblem('abcdefgh', 'barobaro1!', true), '숫자를 하나 넣어 주세요');
  assert.equal(newPasswordProblem('barobaro1!', 'barobaro1!', true), SAME_AS_CURRENT);
  assert.equal(newPasswordProblem('newpass1!', 'barobaro1!', true), null);
});

test('비밀번호 바꾸기 버튼은 조건 4개가 다 맞을 때만', () => {
  const ok = { checked: true, current: 'barobaro1!', next: 'newpass1!', confirm: 'newpass1!' };
  assert.equal(canChangePassword(ok), true);
  assert.equal(canChangePassword({ ...ok, checked: false }), false);
  assert.equal(canChangePassword({ ...ok, next: 'short', confirm: 'short' }), false);
  assert.equal(canChangePassword({ ...ok, confirm: 'newpass1?' }), false);
  assert.equal(canChangePassword({ ...ok, next: 'barobaro1!', confirm: 'barobaro1!' }), false);
});

test('탈퇴 단계와 보관 동의 글', () => {
  assert.deepEqual(
    WITHDRAW_STEPS.map((item) => item.label),
    ['안내', '본인 확인', '보관 동의', '완료'],
  );
  assert.equal(withdrawStepIndex('guide'), 0);
  assert.equal(withdrawStepIndex('done'), 3);
  assert.equal(RETENTION_ROWS[1]?.value, `서명본은 ${RETENTION_YEARS}년`);
});

test('탈퇴 안내 모양: 못 읽음이 먼저, 그다음 읽는 중, 약속 수', () => {
  const base = { pending: false, refreshing: false, failed: false };
  assert.equal(withdrawGuide({ ...base, pending: true, activeCount: 0 }), 'loading');
  assert.equal(withdrawGuide({ ...base, failed: true, activeCount: 0 }), 'error');
  assert.equal(withdrawGuide({ ...base, pending: true, failed: true, activeCount: 0 }), 'error');
  assert.equal(withdrawGuide({ ...base, activeCount: 2 }), 'blocked');
  assert.equal(withdrawGuide({ ...base, activeCount: 0 }), 'open');
});

test('탈퇴 안내: 다시 읽는 동안 옛 0건으로 열지 않고, 옛 값이 있음이면 막아 둔다', () => {
  const base = { pending: false, refreshing: true, failed: false };
  assert.equal(withdrawGuide({ ...base, activeCount: 0 }), 'loading');
  assert.equal(withdrawGuide({ ...base, activeCount: 1 }), 'blocked');
});

test('탈퇴 머리 글: 막힘일 때만 진행 중 약속 글, 나머지는 단계대로', () => {
  assert.equal(withdrawHeadTitle('guide', 'blocked'), '아직 진행 중인\n약속이 있어요');
  assert.equal(withdrawHeadTitle('guide', 'open'), '탈퇴하기 전에\n확인해 주세요');
  assert.equal(withdrawHeadTitle('guide', 'loading'), '탈퇴하기 전에\n확인해 주세요');
  assert.equal(withdrawHeadTitle('check', 'open'), '본인인지\n확인할게요');
  assert.equal(withdrawHeadTitle('consent', 'open'), '남는 기록을\n확인해 주세요');
  assert.equal(withdrawHeadTitle('done', 'open'), '그동안\n고마웠어요');
});

test('결과를 모르는 오류: 끊김, 시간 넘김, Gateway 504', () => {
  for (const code of ['NETWORK_ERROR', 'TIMEOUT', 'HTTP_504']) assert.equal(isResultUnknown(code), true);
  for (const code of [undefined, 'HTTP_500', 'VERIFICATION_TOKEN_INVALID']) assert.equal(isResultUnknown(code), false);
});

test('던져진 오류의 결과 모름: 504 는 본문 코드가 있어도, ApiError 가 아니면 늘', () => {
  assert.equal(isUnknownResultError({ code: 'GATEWAY_TIMEOUT', message: '늦어요', status: 504 }), true);
  assert.equal(isUnknownResultError({ code: 'HTTP_504', message: '늦어요', status: 504 }), true);
  assert.equal(isUnknownResultError({ code: 'TIMEOUT', message: '늦어요', status: 0 }), true);
  assert.equal(isUnknownResultError({ code: 'NETWORK_ERROR', message: '끊김', status: 0 }), true);
  assert.equal(isUnknownResultError(new Error('끊김')), true);
  assert.equal(isUnknownResultError(undefined), true);
  for (const [code, status] of [
    ['VERIFICATION_TOKEN_INVALID', 401],
    ['PIN_POLICY', 400],
    ['HTTP_503', 503],
    ['HTTP_500', 500],
  ] as const) {
    assert.equal(isUnknownResultError({ code, message: '거절', status }), false);
  }
});

test('확인 토큰은 받은 뒤 4분 40초 전까지만 보낸다', () => {
  const edge = PASSWORD_CHECK_TTL_MS - PASSWORD_CHECK_MARGIN_MS;
  assert.equal(checkTokenAliveAfter(edge - 1_000), true);
  assert.equal(checkTokenAliveAfter(edge), false);
  assert.equal(checkTokenAliveAfter(Number.POSITIVE_INFINITY), false);
});

test('새 비밀번호 거절: 규칙과 지금 것과 같음은 새 비밀번호 칸, 확인 다름은 한 번 더 칸', () => {
  assert.equal(changePasswordRejection('PASSWORD_POLICY')?.field, 'next');
  // 보내기 전에 막을 때와 같은 글
  assert.deepEqual(changePasswordRejection('PASSWORD_SAME_AS_BEFORE'), { field: 'next', text: SAME_AS_CURRENT });
  assert.equal(changePasswordRejection('PASSWORD_CONFIRM_MISMATCH')?.field, 'confirm');
  assert.equal(changePasswordRejection('TIMEOUT'), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canChangePassword,
  newPasswordProblem,
  PASSWORD_CHECK_MARGIN_MS,
  PASSWORD_CHECK_TTL_MS,
  passwordCheckAlive,
  RETENTION_ROWS,
  RETENTION_YEARS,
  SAME_AS_CURRENT,
  WITHDRAW_STEPS,
  withdrawGuide,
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
  assert.equal(withdrawGuide({ pending: true, failed: false, activeCount: 0 }), 'loading');
  assert.equal(withdrawGuide({ pending: false, failed: true, activeCount: 0 }), 'error');
  assert.equal(withdrawGuide({ pending: true, failed: true, activeCount: 0 }), 'error');
  assert.equal(withdrawGuide({ pending: false, failed: false, activeCount: 2 }), 'blocked');
  assert.equal(withdrawGuide({ pending: false, failed: false, activeCount: 0 }), 'open');
});

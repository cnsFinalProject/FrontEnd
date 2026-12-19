import assert from 'node:assert/strict';
import { test } from 'node:test';

import { approvalAlive, approvalFailure, pinSaveFailure, remainingFrom, triesUsed, wrongPinText } from './pinCheck.ts';

test('남은 횟수를 오류 details 에서 읽는다', () => {
  assert.equal(remainingFrom({ remainingAttempts: 3 }), 3);
  assert.equal(remainingFrom({ remainingAttempts: '3' }), null);
  assert.equal(remainingFrom(undefined), null);
});

test('틀린 횟수는 남은 횟수가 있으면 5 에서 빼고, 없으면 내 정보 값을 쓴다', () => {
  assert.equal(triesUsed(3, 0), 2);
  assert.equal(triesUsed(null, 4), 4);
  assert.equal(triesUsed(null, undefined), 0);
  assert.equal(triesUsed(-1, 0), 5);
  assert.equal(triesUsed(9, 0), 0);
});

test('a1 글은 잠기기까지 남은 번 수를 말한다', () => {
  assert.equal(wrongPinText(2), '3번 더 틀리면 송금과 갚기가 잠겨요.');
  assert.equal(wrongPinText(4), '1번 더 틀리면 송금과 갚기가 잠겨요.');
});

test('PIN 확인 실패를 나눈다', () => {
  assert.equal(approvalFailure('PIN_MISMATCH'), 'wrong');
  assert.equal(approvalFailure('PIN_MISMATCH', 1), 'wrong');
  assert.equal(approvalFailure('PIN_MISMATCH', 0), 'locked');
  assert.equal(approvalFailure('PIN_LOCKED'), 'locked');
  assert.equal(approvalFailure('PIN_NOT_SET'), 'notSet');
  assert.equal(approvalFailure('NETWORK_ERROR'), 'retry');
  assert.equal(approvalFailure(undefined), 'retry');
});

test('새 PIN 저장 실패를 나눈다', () => {
  assert.equal(pinSaveFailure('PIN_POLICY'), 'notAllowed');
  assert.equal(pinSaveFailure('PIN_SAME_AS_BEFORE'), 'same');
  assert.equal(pinSaveFailure('PIN_CONFIRM_MISMATCH'), 'mismatch');
  assert.equal(pinSaveFailure('VERIFICATION_TOKEN_INVALID'), 'expired');
  assert.equal(pinSaveFailure('PIN_APPROVAL_INVALID'), 'expired');
  assert.equal(pinSaveFailure('TIMEOUT'), 'retry');
});

test('승인 토큰은 끝나기 20초 전부터 쓰지 않는다', () => {
  const end = Date.parse('2027-02-19T10:03:00Z');
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', end - 21_000), true);
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', end - 20_000), false);
  assert.equal(approvalAlive('엉뚱한 값', end), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canFinishCode,
  canRequestCode,
  codeLeftMs,
  codeTimeRatio,
  formatBirthDate,
  formatCode,
  formatPhone,
  isValidBirthDate,
  isValidPhone,
  localToday,
} from './identityForm.ts';

test('생년월일과 휴대폰은 치는 동안 점과 줄표를 넣는다', () => {
  assert.equal(formatBirthDate('1999'), '1999');
  assert.equal(formatBirthDate('19990'), '1999.0');
  assert.equal(formatBirthDate('1999.04.12'), '1999.04.12');
  assert.equal(formatBirthDate('199904123'), '1999.04.12');
  assert.equal(formatPhone('010'), '010');
  assert.equal(formatPhone('0101234'), '010-1234');
  assert.equal(formatPhone('01012342280'), '010-1234-2280');
  assert.equal(formatPhone('0111234567'), '011-123-4567');
  assert.equal(formatCode('48a1-29 99'), '481299');
});

test('달력에 없는 날, 오늘 뒤, 짧은 번호는 받지 않는다', () => {
  assert.equal(isValidBirthDate('1999.04.12', '2026-12-17'), true);
  assert.equal(isValidBirthDate('1999.02.30', '2026-12-17'), false);
  assert.equal(isValidBirthDate('2027.01.01', '2026-12-17'), false);
  assert.equal(isValidPhone('010-1234-2280'), true);
  assert.equal(isValidPhone('010-123'), false);
  assert.equal(
    canRequestCode({ carrier: 'SKT', name: '박도윤', birthDate: '1999.04.12', phone: '010-1234-2280' }, '2026-12-17'),
    true,
  );
  assert.equal(canRequestCode({ carrier: 'SKT', name: '박', birthDate: '1999.04.12', phone: '010-1234-2280' }, '2026-12-17'), false);
});

test('남은 시간 막대는 0~1', () => {
  assert.equal(codeTimeRatio(180_000), 1);
  assert.equal(codeTimeRatio(90_000), 0.5);
  assert.equal(codeTimeRatio(-5), 0);
});

test('「인증 완료」는 누른 순간이 3분 안일 때만 받는다(1초 표본이 늦어도)', () => {
  const sentAt = 1_000_000;
  assert.equal(codeLeftMs(null, sentAt), null);
  assert.equal(codeLeftMs(sentAt, sentAt + 60_000), 120_000);
  assert.equal(codeLeftMs(sentAt, sentAt + 200_000), 0);
  assert.equal(canFinishCode(sentAt, '123456', sentAt + 179_999), true);
  // 마지막 표본은 179.5초라 아직 남았다고 보여도, 누른 때가 180.1초면 받지 않는다
  assert.equal(canFinishCode(sentAt, '123456', sentAt + 179_500), true);
  assert.equal(canFinishCode(sentAt, '123456', sentAt + 180_100), false);
  assert.equal(canFinishCode(sentAt, '123456', sentAt + 180_000), false);
  assert.equal(canFinishCode(sentAt, '12345', sentAt + 1_000), false);
  assert.equal(canFinishCode(null, '123456', sentAt), false);
});

test('오늘 날짜는 기기 시각으로 YYYY-MM-DD', () => {
  assert.equal(localToday(new Date(2027, 1, 5, 23, 59)), '2027-02-05');
  assert.equal(localToday(new Date(2026, 11, 31, 0, 0)), '2026-12-31');
});

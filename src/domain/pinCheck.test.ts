import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  approvalAlive,
  approvalFailure,
  confirmPinLayout,
  confirmPinTitle,
  PIN_RETRY_TEXT,
  pinSaveFailure,
  pinSaveOutcome,
  pinSaveUnknownText,
  remainingFrom,
  triesCountText,
  triesUsed,
  wrongPinText,
} from './pinCheck.ts';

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
  const got = end - 180_000;
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', got, end - 21_000), true);
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', got, end - 20_000), false);
  assert.equal(approvalAlive('엉뚱한 값', got, end), false);
});

test('새 PIN 저장: 결과 모름(504, 끊김)을 본문 코드보다 먼저 본다', () => {
  const fail = (status: number, code: string) => ({ code, message: '서버 글', status });
  // 504 는 본문 코드가 무엇이든 결과 모름(확정 거절로 가지 않음)
  for (const code of ['PIN_APPROVAL_INVALID', 'VERIFICATION_TOKEN_INVALID', 'PIN_POLICY', 'PIN_SAME_AS_BEFORE', 'PIN_CONFIRM_MISMATCH', 'GATEWAY_TIMEOUT', 'HTTP_504']) {
    assert.equal(pinSaveOutcome(fail(504, code)), 'unknown', code);
  }
  // 응답을 못 받음
  assert.equal(pinSaveOutcome(fail(0, 'NETWORK_ERROR')), 'unknown');
  assert.equal(pinSaveOutcome(fail(0, 'TIMEOUT')), 'unknown');
  assert.equal(pinSaveOutcome(new TypeError('끊김')), 'unknown');
  assert.equal(pinSaveOutcome(undefined), 'unknown');
  // 504 가 아닌 확정 거절은 그대로
  assert.equal(pinSaveOutcome(fail(403, 'PIN_APPROVAL_INVALID')), 'expired');
  assert.equal(pinSaveOutcome(fail(422, 'VERIFICATION_TOKEN_INVALID')), 'expired');
  assert.equal(pinSaveOutcome(fail(400, 'VERIFICATION_TOKEN_INVALID')), 'expired');
  assert.equal(pinSaveOutcome(fail(422, 'PIN_POLICY')), 'notAllowed');
  assert.equal(pinSaveOutcome(fail(422, 'PIN_SAME_AS_BEFORE')), 'same');
  assert.equal(pinSaveOutcome(fail(422, 'PIN_CONFIRM_MISMATCH')), 'mismatch');
  // 503 은 서버가 처리하지 않았다고 답함: 같은 토큰으로 다시 보낼 수 있음
  assert.equal(pinSaveOutcome(fail(503, 'UPSTREAM_UNAVAILABLE')), 'retry');
});

test('결과 모름 토스트는 504 본문 글을 쓰지 않는다', () => {
  assert.equal(pinSaveUnknownText({ code: 'PIN_POLICY', message: '쓸 수 없는 PIN 이에요.', status: 504 }), PIN_RETRY_TEXT);
  assert.equal(pinSaveUnknownText({ code: 'HTTP_504', message: '요청을 처리하지 못했어요.', status: 504 }), PIN_RETRY_TEXT);
  assert.equal(pinSaveUnknownText({ code: 'NETWORK_ERROR', message: '인터넷 연결을 확인해 주세요.', status: 0 }), '인터넷 연결을 확인해 주세요.');
  assert.equal(pinSaveUnknownText(new TypeError('끊김')), PIN_RETRY_TEXT);
  // 서버 응답(504)의 본문 코드가 TIMEOUT, NETWORK_ERROR 여도 그 글을 쓰지 않는다(앱이 만든 오류는 status 0)
  assert.equal(pinSaveUnknownText({ code: 'TIMEOUT', message: '쓸 수 없는 PIN 이에요.', status: 504 }), PIN_RETRY_TEXT);
  assert.equal(pinSaveUnknownText({ code: 'NETWORK_ERROR', message: '쓸 수 없는 PIN 이에요.', status: 504 }), PIN_RETRY_TEXT);
  assert.equal(pinSaveUnknownText({ code: 'TIMEOUT', message: '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', status: 0 }), '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.');
});

test('PIN 이 없는 계정(PIN_NOT_SET)은 다시 정하기, 바꾸기에서도 notSet', () => {
  assert.equal(pinSaveFailure('PIN_NOT_SET'), 'notSet');
  assert.equal(pinSaveOutcome({ code: 'PIN_NOT_SET', message: '서버 글', status: 403 }), 'notSet');
  assert.equal(pinSaveOutcome({ code: 'PIN_NOT_SET', message: '서버 글', status: 504 }), 'unknown');
});

test('시계가 맞는 범위에서도 받은 뒤 기기 시계를 뒤로 돌리면 지난 시간으로 막는다', () => {
  const iso = '2027-02-19T10:03:00Z';
  const end = Date.parse(iso);
  const got = end - 180_000;
  // 받은 직후
  assert.equal(approvalAlive(iso, got, got + 1_000, 1_000), true);
  // 200초가 지났는데 기기 시계는 100초 뒤로 감(기기 시계로는 100초만 지난 것으로 보임)
  assert.equal(approvalAlive(iso, got, got + 100_000, 200_000), false);
  // 지난 시간이 받은 때 남은 시간에서 20초 넘게 남았을 때까지만
  assert.equal(approvalAlive(iso, got, got + 100_000, 159_999), true);
  assert.equal(approvalAlive(iso, got, got + 100_000, 160_000), false);
});

test('휴대폰 시계가 어긋나면 expiresAt 대신 받은 뒤 지난 시간으로 잰다(가안 3분에서 20초 전까지)', () => {
  const iso = '2027-02-19T10:03:00Z';
  const end = Date.parse(iso);
  // 휴대폰이 2분 빠름: 받은 때 1분만 남은 것으로 보인다
  const fast = end - 60_000;
  assert.equal(approvalAlive(iso, fast, fast + 5_000), true);
  assert.equal(approvalAlive(iso, fast, fast + 180_000), false);
  // 휴대폰이 20분 느림: 받은 때 23분 남은 것으로 보인다
  const slow = end - 23 * 60_000;
  assert.equal(approvalAlive(iso, slow, slow + 5_000), true);
  assert.equal(approvalAlive(iso, slow, slow + 180_000), false);
  // 경계: 2분 40초 바로 전까지
  assert.equal(approvalAlive(iso, slow, slow + 159_999), true);
  assert.equal(approvalAlive(iso, slow, slow + 160_000), false);
  // 시계를 뒤로 돌림: 앱 시계로 잰 지난 시간이 있으면 그것으로, 없으면 끝난 것으로 본다
  assert.equal(approvalAlive(iso, slow, slow - 60_000), false);
  assert.equal(approvalAlive(iso, slow, slow - 60_000, 30_000), true);
  assert.equal(approvalAlive(iso, slow, slow - 60_000, 200_000), false);
  assert.equal(approvalAlive(iso, slow, slow + 5_000, Number.NaN), false);
});

test('휴대폰 시계가 크게 어긋나도 받은 직후는 앱에서 막지 않는다', () => {
  const end = Date.parse('2027-02-19T10:03:00Z');
  // 휴대폰이 4분 빠름: 받은 때 이미 지난 것으로 보인다
  const fast = end + 60_000;
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', fast, fast + 5_000), true);
  // 휴대폰이 20분 느림
  const slow = end - 23 * 60_000;
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', slow, slow + 5_000), true);
  // 1분 빠름 정도는 그대로 잰다(조금 일찍 다시 묻는다)
  const bit = end - 120_000;
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', bit, end - 30_000), true);
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', bit, end - 10_000), false);
  // 2분 30초 빠름: 받은 때 30초만 남은 것으로 보인다. 새 PIN 을 두 번 누르는 동안 되돌아가지 않게 받은 뒤 지난 시간으로 잰다
  const quick = end - 30_000;
  assert.equal(approvalAlive('2027-02-19T10:03:00Z', quick, end + 60_000), true);
});

test('받은 때 남은 시간 경계(1분 30초, 10분)', () => {
  const end = Date.parse('2027-02-19T10:03:00Z');
  const iso = '2027-02-19T10:03:00Z';
  // 1분 30초 바로 아래는 받은 뒤 지난 시간으로, 1분 30초부터는 expiresAt 을 휴대폰 시계로 잰다
  assert.equal(approvalAlive(iso, end - 89_999, end), true);
  assert.equal(approvalAlive(iso, end - 90_000, end - 20_001), true);
  assert.equal(approvalAlive(iso, end - 90_000, end - 20_000), false);
  // 10분까지는 재고, 10분을 넘으면 받은 뒤 지난 시간으로 잰다
  assert.equal(approvalAlive(iso, end - 600_000, end - 20_000), false);
  assert.equal(approvalAlive(iso, end - 600_001, end - 600_001 + 5_000), true);
  assert.equal(approvalAlive(iso, end - 600_001, end), false);
  // 1분 30초 바로 아래도 받은 뒤 2분 40초까지만
  assert.equal(approvalAlive(iso, end - 89_999, end - 89_999 + 160_000), false);
});

test('경계 값: 이상한 남은 횟수, 소수, 범위 밖', () => {
  assert.equal(remainingFrom({ remainingAttempts: Number.NaN }), null);
  assert.equal(remainingFrom({ remainingAttempts: Number.POSITIVE_INFINITY }), null);
  assert.equal(remainingFrom({ remainingAttempts: '3' }), null);
  assert.equal(remainingFrom(undefined), null);
  assert.equal(triesUsed(2.7, undefined), 2);
  assert.equal(triesUsed(-1, undefined), 5);
  assert.equal(triesUsed(9, undefined), 0);
  assert.equal(approvalFailure('PIN_MISMATCH', -1), 'locked');
  assert.equal(wrongPinText(0), '5번 더 틀리면 송금과 갚기가 잠겨요.');
  assert.equal(wrongPinText(5), '1번 더 틀리면 송금과 갚기가 잠겨요.');
});

test('갚기 모양 a1 은 피그마처럼 「틀리면」 뒤에서 줄을 바꾸고, 틀린 횟수 글은 n/5', () => {
  assert.equal(wrongPinText(2, true), '3번 더 틀리면\n송금과 갚기가 잠겨요.');
  assert.equal(wrongPinText(2), '3번 더 틀리면 송금과 갚기가 잠겨요.');
  assert.equal(triesCountText(2), '틀린 횟수 2/5');
  assert.equal(triesCountText(0), '틀린 횟수 0/5');
});

test('F1i 위 제목: 갚기 모양은 보내는 돈 카드가 빠지는 900 아래부터 받는 사람과 금액을 올린다', () => {
  const send = { peerName: '박도윤', amount: 30_000 };
  const titleAt = (height: number, repay: boolean) => {
    const layout = confirmPinLayout(height, repay);
    return { layout, title: confirmPinTitle({ ...send, repay, moneyShown: layout.moneyShown }) };
  };
  // 900 이상은 카드에 보여서 「PIN 확인」
  assert.deepEqual(titleAt(900, true), { layout: { compact: false, tight: false, small: false, moneyShown: true }, title: 'PIN 확인' });
  // 790~900(844 피그마 판)은 큰 제목은 남고 카드가 빠지므로 위 제목에 올린다(붙여 쓴 금액)
  for (const height of [899, 844, 790]) {
    const { layout, title } = titleAt(height, true);
    assert.equal(layout.moneyShown, false, `${height}`);
    assert.equal(layout.tight, false, `${height}`);
    assert.equal(title, '도윤님께 3만원', `${height}`);
  }
  // 790 아래는 큰 제목까지 빠지고 위 제목은 그대로
  assert.equal(titleAt(789, true).title, '도윤님께 3만원');
  assert.equal(titleAt(711, true).title, '도윤님께 3만원');
});

test('F1i 갚기 모양: 어느 높이든 카드나 위 제목 하나에는 받는 사람과 금액이 보인다', () => {
  const send = { peerName: '박도윤', amount: 30_000 };
  for (const height of [1000, 900, 899, 844, 790, 789, 712, 711, 568]) {
    const layout = confirmPinLayout(height, true);
    const title = confirmPinTitle({ ...send, repay: true, moneyShown: layout.moneyShown });
    assert.ok(layout.moneyShown || title === '도윤님께 3만원', `${height}`);
    // 카드와 위 제목에 둘 다 보이지는 않는다
    assert.ok(!(layout.moneyShown && title !== 'PIN 확인'), `${height}`);
  }
});

test('F1i 대여 송금: 712~900 은 보내기 전 확인 판에 보여서 그대로, 712 아래만 올린다(띄어 쓴 금액)', () => {
  const send = { peerName: '박도윤', amount: 30_000 };
  const title = (height: number) => confirmPinTitle({ ...send, repay: false, moneyShown: confirmPinLayout(height, false).moneyShown });
  assert.equal(title(900), 'PIN 확인');
  assert.equal(title(844), 'PIN 확인');
  assert.equal(title(789), 'PIN 확인');
  assert.equal(title(712), 'PIN 확인');
  assert.equal(title(711), '도윤님께 3만 원');
  assert.deepEqual(confirmPinLayout(789, false), { compact: true, tight: true, small: false, moneyShown: true });
});

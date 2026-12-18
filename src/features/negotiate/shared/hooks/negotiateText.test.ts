import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scheduleFromDue } from '../../../../domain/schedule.ts';
import {
  agreeBorrowerBody,
  changedDays,
  dayText,
  hourMinuteLeft,
  offeredOn,
  sendCounterBody,
  sendFirstBody,
  shortDay,
  sumMismatchBody,
} from './negotiateText.ts';

const TODAY = '2026-12-18';
const terms = (due: string) => ({ amount: 300_000, dueDate: due, installments: scheduleFromDue(300_000, due, 3) });

test('알림창 글은 피그마 글에 금액 띄어쓰기(30만 원)', () => {
  assert.equal(sendFirstBody(terms('2027-04-30'), TODAY), '30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.');
  assert.equal(sendCounterBody(terms('2027-04-15'), 3, TODAY), '30만 원, 4월 15일까지 3번, 매달 10만 원. 지금 역제안이 3번 남았어요.');
  assert.equal(sendCounterBody(terms('2027-04-15'), null, TODAY), '30만 원, 4월 15일까지 3번, 매달 10만 원.');
  assert.equal(
    agreeBorrowerBody(terms('2027-03-31'), TODAY),
    '30만 원, 3번, 매달 10만 원(1/31, 2/28, 3/31). 합의하면 이 조건으로 차용증 원문이 만들어져요.',
  );
  assert.equal(sumMismatchBody(250_000, 300_000, '빌릴 돈'), '회차 금액을 더하면 25만 원이에요. 빌릴 돈 30만 원과 같아야 보낼 수 있어요.');
});

test('금액이 다르면 「매달」을 빼고, 남은 시간은 시:분', () => {
  const uneven = { ...terms('2027-04-30'), installments: [{ seq: 1, dueDate: '2027-03-31', amount: 200_000 }, { seq: 2, dueDate: '2027-04-30', amount: 100_000 }] };
  assert.equal(sendCounterBody(uneven, 1, TODAY), '30만 원, 4월 30일까지 2번. 지금 역제안이 1번 남았어요.');
  assert.equal(hourMinuteLeft(23 * 3_600_000 + 58 * 60_000 + 30_000), '23:58');
  assert.equal(hourMinuteLeft(-1), '0:00');
});

test('한 번에 갚으면 금액이 하나여도 「매달」을 붙이지 않는다', () => {
  const once = { amount: 300_000, dueDate: '2027-04-30', installments: scheduleFromDue(300_000, '2027-04-30', 1) };
  assert.equal(sendCounterBody(once, 3, TODAY), '30만 원, 4월 30일까지 1번. 지금 역제안이 3번 남았어요.');
  assert.equal(agreeBorrowerBody(once, TODAY), '30만 원, 1번(4/30). 합의하면 이 조건으로 차용증 원문이 만들어져요.');
});

test('바뀐 날짜: 해만 바뀌어도 두 글이 다르고, 1년 안의 월, 일 변경은 피그마 글 그대로', () => {
  assert.deepEqual(changedDays('2027-04-30', '2028-04-30', TODAY), { before: '2027.04.30', after: '2028.04.30' });
  assert.deepEqual(changedDays('2027-04-30', '2027-03-31', TODAY), { before: '4월 30일', after: '3월 31일' });
  // 둘 다 같은 해여도 1년 넘게 남았으면 해를 붙인다
  assert.deepEqual(changedDays('2028-04-30', '2028-03-31', TODAY), { before: '2028.04.30', after: '2028.03.31' });
  assert.deepEqual(changedDays('2027-01-31', '2026-12-31', TODAY), { before: '2027.01.31', after: '2026.12.31' });
});

test('날짜 하나: 1년 안이면 「4월 30일」, 1년 뒤 같은 날부터는 해를 붙인다', () => {
  assert.equal(dayText('2027-04-30', TODAY), '4월 30일');
  assert.equal(dayText('2027-12-17', TODAY), '12월 17일');
  assert.equal(dayText('2027-12-18', TODAY), '2027년 12월 18일');
  assert.equal(shortDay('2027-02-28', TODAY), '2/28');
  assert.equal(shortDay('2028-02-29', TODAY), '2028.02.29');
  assert.equal(sendFirstBody(terms('2028-04-30'), TODAY), '30만 원, 2028년 4월 30일까지 3번. 보내면 고칠 수 없어요.');
});

test('제안 시각이 없거나 읽을 수 없어도 멈추지 않고, 날짜에는 해를 붙인다', () => {
  assert.equal(offeredOn({ createdAt: '2026-12-17T15:30:00Z' }), '2026-12-18');
  for (const createdAt of [null, undefined, '', '잘못된 값']) assert.equal(offeredOn({ createdAt }), '');
  assert.equal(dayText('2027-04-30', ''), '2027년 4월 30일');
  assert.equal(shortDay('2027-02-28', ''), '2027.02.28');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scheduleFromDue } from '../../../../domain/schedule.ts';
import { agreeBorrowerBody, hourMinuteLeft, sendCounterBody, sendFirstBody, sumMismatchBody } from './negotiateText.ts';

const terms = (due: string) => ({ amount: 300_000, dueDate: due, installments: scheduleFromDue(300_000, due, 3) });

test('알림창 글은 피그마 글에 금액 띄어쓰기(30만 원)', () => {
  assert.equal(sendFirstBody(terms('2027-04-30')), '30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.');
  assert.equal(sendCounterBody(terms('2027-04-15'), 3), '30만 원, 4월 15일까지 3번, 매달 10만 원. 보내면 역제안이 2번 남아요.');
  assert.equal(sendCounterBody(terms('2027-04-15'), null), '30만 원, 4월 15일까지 3번, 매달 10만 원.');
  assert.equal(
    agreeBorrowerBody(terms('2027-03-31')),
    '30만 원, 3번, 매달 10만 원(1/31, 2/28, 3/31). 합의하면 이 조건으로 차용증 원문이 만들어져요.',
  );
  assert.equal(sumMismatchBody(250_000, 300_000, '빌릴 돈'), '회차 금액을 더하면 25만 원이에요. 빌릴 돈 30만 원과 같아야 보낼 수 있어요.');
});

test('금액이 다르면 「매달」을 빼고, 남은 시간은 시:분', () => {
  const uneven = { ...terms('2027-04-30'), installments: [{ seq: 1, dueDate: '2027-03-31', amount: 200_000 }, { seq: 2, dueDate: '2027-04-30', amount: 100_000 }] };
  assert.equal(sendCounterBody(uneven, 1), '30만 원, 4월 30일까지 2번. 보내면 역제안이 0번 남아요.');
  assert.equal(hourMinuteLeft(23 * 3_600_000 + 58 * 60_000 + 30_000), '23:58');
  assert.equal(hourMinuteLeft(-1), '0:00');
});

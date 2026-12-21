import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  baseContract,
  baseInstallmentList,
  doneSplitRequest,
  expiredRequest,
  MOCK_TODAY,
  OVERDUE_DUE_DATE,
  postponeRequest,
  postponeRequestFor,
  rejectedRequest,
  storyDueDate,
} from './contract.ts';

const sum = (items: readonly { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

test('목업 회차: 합계 = 원금, 갚은 돈 + 남은 돈 = 원금', () => {
  const { principal, paid, remaining, installments } = baseInstallmentList;
  assert.equal(sum(installments), principal);
  assert.equal(sum(installments.filter((item) => item.status === 'PAID')), paid);
  assert.equal(paid + remaining, principal);
  // 상환일 전 회차라 갚기 버튼이 꺼져 있다(payable 은 서버 값)
  assert.ok(installments.every((item) => item.payable === false));
});

test('목업 변경 요청: 바꾸기 전후 합계가 같고 남은 횟수는 서버 값 모양', () => {
  for (const change of [doneSplitRequest, postponeRequest, rejectedRequest, expiredRequest]) {
    assert.equal(sum(change.after), sum(change.before));
  }
  assert.equal(sum(postponeRequest.before), baseInstallmentList.remaining);
  assert.deepEqual(baseContract.changeLimits, {
    changesUsed: 1,
    changesMax: 3,
    requestsInCurrent: 0,
    requestsMax: 3,
    splitsUsed: 1,
    splitsMax: 3,
  });
});

test('거절됨, 만료됨 스위치용 요청: 끝난 요청이라 상태와 답한 시각, 거절 이유가 명세 코드 값', () => {
  assert.equal(rejectedRequest.status, 'REJECTED');
  assert.equal(rejectedRequest.rejectReasonCode, 'DATE');
  assert.ok(rejectedRequest.answeredAt);
  assert.equal(expiredRequest.status, 'EXPIRED');
  assert.equal(expiredRequest.answeredAt, null);
  assert.ok(Date.parse(expiredRequest.expiresAt) > Date.parse(expiredRequest.createdAt));
});

test('변경 요청 답 기다림 + 오늘 갚는 날(갚기 확인 중), 연체: 요청의 바꾸기 전 2-2회차 기한이 회차 목록과 같다', () => {
  const before22 = (due: 'today' | 'overdue' | 'none') => postponeRequestFor(due).before.find((item) => item.label === '2-2')?.dueDate;
  assert.equal(storyDueDate('today'), MOCK_TODAY);
  assert.equal(storyDueDate('overdue'), OVERDUE_DUE_DATE);
  assert.equal(before22('today'), MOCK_TODAY);
  assert.equal(before22('overdue'), OVERDUE_DUE_DATE);
  assert.equal(postponeRequestFor('none'), postponeRequest);
  // 바꾸기 전 날짜만 맞추고 금액과 바꾼 뒤는 그대로
  for (const due of ['today', 'overdue'] as const) {
    const change = postponeRequestFor(due);
    assert.equal(sum(change.before), sum(postponeRequest.before));
    assert.deepEqual(change.after, postponeRequest.after);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitPlan, fitScale, nextNatural, splitAfter } from './fitScale.ts';

test('칸이 넉넉하거나 아직 재지 못했으면 원래 크기(배율 1)', () => {
  assert.equal(fitScale(114, 158), 1);
  assert.equal(fitScale(158, 158), 1);
  assert.equal(fitScale(0, 158), 1);
  assert.equal(fitScale(114, 0), 1);
  assert.equal(fitScale(Number.NaN, 100), 1);
});

test('칸이 모자라면 칸 폭 / 글 폭으로 줄이고, 줄인 글은 칸을 넘지 않는다', () => {
  // 폭 320: 「남은 돈」 카드 안 금액 칸 약 88 에 「130만원」(Black 38, 약 134)
  const scale = fitScale(134, 88);
  assert.ok(scale < 1);
  assert.ok(134 * scale <= 88);
  assert.ok(88 - 134 * scale < 0.2);
  // 문서 번호 「R-20270228-0002」(Medium 13, 약 106)를 칸 80 에
  assert.ok(106 * fitScale(106, 80) <= 80);
});

test('다시 잰 폭이 1 안에서 맞으면 원래 글 폭을 그대로 둔다(재기가 되풀이되지 않게)', () => {
  assert.equal(nextNatural(0, 114, 1), 114);
  assert.equal(nextNatural(134, 88.4, 0.656), 134);
  assert.equal(nextNatural(134, 100, 0.656), 100 / 0.656);
  assert.equal(nextNatural(134, 0, 1), 134);
});

test('가장 작은 글자 크기 아래로는 줄이지 않고, 나눌 자리가 있으면 줄을 바꾼다', () => {
  // 문서 번호 Medium 13, 가장 작은 본문 11: 폭 320 의 칸 79 에 「R-20270228-0002」(약 106)
  const min = 11 / 13;
  assert.deepEqual(fitPlan(106, 79, min, true), { scale: min, wrap: true });
  assert.deepEqual(fitPlan(106, 79, min, false), { scale: min, wrap: false });
  // 조금만 모자라면 줄이기만(11 이상)
  const plan = fitPlan(106, 100, min, true);
  assert.equal(plan.wrap, false);
  assert.ok(plan.scale >= min && plan.scale < 1);
  // 390 폭(칸 넉넉)은 원래 크기 그대로
  assert.deepEqual(fitPlan(106, 150, min, true), { scale: 1, wrap: false });
  // 아직 재지 못했으면 원래 크기 한 줄
  assert.deepEqual(fitPlan(0, 79, min, true), { scale: 1, wrap: false });
  // 가장 작은 크기가 없으면(큰 금액) 칸에 맞을 때까지 줄이고 줄은 바꾸지 않는다
  const amount = fitPlan(112, 90, 0, false);
  assert.equal(amount.wrap, false);
  assert.ok(112 * amount.scale <= 90);
});

test('하이픈 바로 뒤에서만 나눈다(숫자 중간은 나누지 않음)', () => {
  assert.deepEqual(splitAfter('R-20270228-0002', '-'), ['R-', '20270228-', '0002']);
  assert.deepEqual(splitAfter('L-20261119-0042-2', '-'), ['L-', '20261119-', '0042-', '2']);
  assert.deepEqual(splitAfter('13만원', '-'), ['13만원']);
  assert.deepEqual(splitAfter('R-0001-', '-'), ['R-', '0001-']);
  assert.deepEqual(splitAfter('R-0001', ''), ['R-0001']);
});

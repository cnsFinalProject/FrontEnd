import assert from 'node:assert/strict';
import { test } from 'node:test';

import { amountFit, roughWidth } from './amountFit.ts';

// 390 폭: 이름 줄 315 - 알약 118 - 사이 8 = 189, 320 폭: 119
test('재기 전: 짧은 금액은 바로 그리고, 알약 옆에 넘칠 것 같은 긴 금액만 감춘다', () => {
  assert.deepEqual(amountFit('30만원', null, 189, 38), { scale: 1, hidden: false });
  assert.deepEqual(amountFit('30만원', null, 119, 38), { scale: 1, hidden: false });
  assert.deepEqual(amountFit('5만원', null, 119, 38), { scale: 1, hidden: false });
  assert.equal(amountFit('1,234,567원', null, 189, 38).hidden, true);
  assert.equal(amountFit('28,500원', null, 119, 38).hidden, true);
  assert.equal(amountFit('', null, 0, 38).hidden, false);
});

test('잰 뒤: 자리에 들어가면 그대로, 넘치면 글자 크기만 줄이고 보인다', () => {
  assert.deepEqual(amountFit('30만원', 112, 189, 38), { scale: 1, hidden: false });
  const long = amountFit('1,234,567원', 210, 189, 38);
  assert.equal(long.hidden, false);
  assert.ok(long.scale < 1 && 210 * long.scale <= 189);
});

test('폭 어림은 「30만원」 실측(112)에 가깝다', () => {
  const width = roughWidth('30만원', 38);
  assert.ok(width > 105 && width < 119, String(width));
});
